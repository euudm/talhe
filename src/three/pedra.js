import * as THREE from 'three';
import { NB, YPAV, vert, frag, metalVert, metalFrag, sombraVert, sombraFrag } from './pedra.shaders.js';
import { criarAneis, criarDesenho, MED } from './anel.js';
import { planosPrincesa, geometriaPrincesa } from './lapidacoes.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z).normalize();

// ---------- ambientes de luz ("onde ele vai brilhar") ----------
// cada ambiente é uma lista de caixas de luz; o shader recebe sempre NB caixas e o loop atravessa de um para o outro
function luzDoDia(add) {
  add(v3(-1, 0.3, 0.35), v3(0, 1, 0), 0.62, 0.85, 0.01, 6.5, [0.95, 0.98, 1.04]);          // janela grande
  add(v3(-1, 0.3, 0.35), v3(0, 1, 0), 0.025, 0.9, 0.004, -1);                               // caixilho vertical
  add(v3(-1, 0.3, 0.35), v3(0, 1, 0), 0.7, 0.025, 0.004, -1);                               // caixilho horizontal
  add(v3(-0.8, 0.62, 0.25), v3(0, 1, 0), 0.03, 0.03, 0.006, 70, [1, 0.95, 0.84]);           // sol
  add(v3(0, 1, 0.1), v3(0, 0, 1), 0.8, 0.8, 0.02, 1.4, [0.82, 0.9, 1.05]);                  // céu
  add(v3(0.2, -1, 0.2), v3(0, 0, 1), 0.7, 0.4, 0.02, 0.9, [1, 0.93, 0.84]);                 // chão de madeira
  add(v3(0.95, 0.2, -0.2), v3(0, 1, 0), 0.3, 0.6, 0.02, 1.2, [1, 0.98, 0.95]);              // parede clara
  [[-0.7, 0.5, 0.6], [-0.9, 0.45, -0.1], [0.3, 0.8, 0.5]].forEach((p) => add(v3(...p), v3(0, 1, 0), 0.025, 0.025, 0.006, 40));
}
function aLuzDeVela(add) {
  // três chamas baixas e quentes (tremulam no loop) + o brilho delas na mesa
  const chamas = [[0.55, 0.12, 0.6], [-0.6, 0.08, 0.45], [0.15, 0.06, -0.9], [0.8, 0.3, -0.3], [-0.3, 0.35, 0.85]];
  chamas.forEach((p) => add(v3(...p), v3(0, 1, 0), 0.02, 0.034, 0.006, 110, [1, 0.62, 0.28], true));
  [[0.55, 0.12, 0.6], [-0.6, 0.08, 0.45], [0.15, 0.06, -0.9]].forEach((p) => add(v3(...p), v3(0, 1, 0), 0.16, 0.16, 0.08, 0.5, [1, 0.5, 0.2], true));
  add(v3(0.1, -1, 0.2), v3(0, 0, 1), 0.6, 0.4, 0.03, 0.35, [1, 0.55, 0.3]);                  // toalha clara na mesa
  add(v3(0, 1, 0), v3(0, 0, 1), 0.9, 0.9, 0.02, -1);                                         // teto escuro
  add(v3(0, -0.1, 1), v3(0, 1, 0), 0.9, 0.5, 0.02, -1);                                      // sala escura atrás de você
}
function escritorio(add) {
  [[-0.35, 1, 0.3], [0.35, 1, 0.3], [-0.35, 1, -0.35], [0.35, 1, -0.35]].forEach((p) => add(v3(...p), v3(1, 0, 0), 0.04, 0.55, 0.004, 8, [0.9, 0.97, 1]));
  add(v3(1, 0.1, 0.1), v3(0, 1, 0), 0.5, 0.35, 0.01, 2.2, [0.92, 0.96, 1]);                 // janela ao fundo
  add(v3(0.1, -1, 0.2), v3(0, 0, 1), 0.7, 0.4, 0.02, 1.0, [0.95, 0.96, 0.97]);               // mesa branca
  add(v3(-1, 0.1, -0.2), v3(0, 1, 0), 0.6, 0.6, 0.02, 0.6, [0.85, 0.87, 0.9]);               // divisória
  add(v3(0, 0.1, 1), v3(0, 1, 0), 0.5, 0.3, 0.02, -1);                                       // monitor desligado
}
function montarCaixas(preencher) {
  const L = [];
  const add = (c, up, sx, sy, suave, k, cor = [1, 0.98, 0.95], chama = false) => L.push({ c, up, sx, sy, suave, k, cor, chama });
  preencher(add);
  if (L.length > NB) throw new Error(`ambiente com ${L.length} luzes, o shader aceita ${NB}`);
  while (L.length < NB) add(v3(0, 1, 0), v3(0, 0, 1), 0, 0, 0.001, 0);
  return L.map((l) => {
    const r = new THREE.Vector3().crossVectors(l.up, l.c).normalize();
    const u = new THREE.Vector3().crossVectors(l.c, r).normalize();
    return { C: new THREE.Vector4(l.c.x, l.c.y, l.c.z, l.k), R: r, U: u, S: new THREE.Vector4(l.sx, l.sy, l.suave, l.sx * l.sy * 4), Cor: new THREE.Vector3(...l.cor), chama: l.chama };
  });
}

// estúdio de joalheria: softboxes, réguas de luz, pontos de brilho, um cartão cobre e cartões pretos
function estudioLuzes(add) {
  // bordas nítidas de propósito: a refração do diamante amplia qualquer borda macia e vira mancha
  add(v3(-0.55, 0.75, 0.55), v3(0, 1, 0), 0.42, 0.26, 0.008, 5.0);                      // softbox principal
  add(v3(0.92, 0.18, 0.25), v3(0, 1, 0), 0.05, 0.95, 0.006, 8.0);                        // régua direita
  add(v3(0.05, 1, 0.08), v3(0, 0, 1), 0.36, 0.36, 0.008, 3.2, [1, 1, 1]);                 // teto
  add(v3(0.25, 0.35, -1), v3(0, 1, 0), 0.9, 0.04, 0.006, 7.0, [0.95, 0.97, 1]);           // régua de fundo
  add(v3(-0.85, 0.05, -0.45), v3(0, 1, 0), 0.2, 0.36, 0.01, 2.6, [1, 0.46, 0.2]);        // cartão cobre
  add(v3(0.1, -1, 0.15), v3(0, 0, 1), 0.55, 0.28, 0.008, 1.6, [1, 0.97, 0.93]);          // mesa de luz embaixo
  add(v3(-0.4, -0.7, -0.5), v3(0, 1, 0), 0.06, 0.6, 0.006, 2.4);                         // filete de luz baixo
  add(v3(0, -0.15, 1), v3(0, 1, 0), 0.75, 0.32, 0.02, -1);                               // cartão preto da câmera
  add(v3(-0.2, 0.5, -0.8), v3(0, 1, 0), 0.32, 0.4, 0.02, -1);                            // cartão preto de trás
  // pontos de brilho (cintilação: é deles que sai a maior parte do fogo)
  const pontos = [[0.6, 0.6, 0.5], [-0.3, 0.9, -0.2], [0.85, 0.45, -0.3], [-0.75, 0.55, 0.1], [0.2, 0.7, 0.75], [0.45, 0.85, -0.6]];
  pontos.forEach((p) => add(v3(...p), v3(0, 1, 0), 0.035, 0.035, 0.008, 45));
}
const AMBIENTES = {
  estudio: montarCaixas(estudioLuzes),
  dia: montarCaixas(luzDoDia),
  vela: montarCaixas(aLuzDeVela),
  escritorio: montarCaixas(escritorio),
};
// cor da parede (a sala) em cada ambiente
function estudio() {
  const A = AMBIENTES.estudio;
  return {
    uBoxC: { value: A.map((b) => b.C.clone()) }, uBoxR: { value: A.map((b) => b.R.clone()) }, uBoxU: { value: A.map((b) => b.U.clone()) },
    uBoxS: { value: A.map((b) => b.S.clone()) }, uBoxCor: { value: A.map((b) => b.Cor.clone()) },
  };
}

function gerarGeometria(N) {
  return new Promise((ok, erro) => {
    const w = new Worker(new URL('./brilhante.worker.js', import.meta.url), { type: 'module' });
    w.onmessage = (e) => { ok(e.data); w.terminate(); };
    w.onerror = (e) => { erro(e); w.terminate(); };
    w.postMessage({ N });
  });
}

function geometriaPedra(d) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(d.pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(d.nor, 3));
  geo.setAttribute('aPre', new THREE.BufferAttribute(d.pre, 3));
  geo.setAttribute('aBru', new THREE.BufferAttribute(d.bru, 3));
  geo.setAttribute('aPreN', new THREE.BufferAttribute(d.preN, 3));
  geo.setAttribute('aBruN', new THREE.BufferAttribute(d.bruN, 3));
  geo.setAttribute('aOrdem', new THREE.BufferAttribute(d.ordem, 1));
  geo.setAttribute('aBorda', new THREE.BufferAttribute(d.borda, 1));
  geo.computeBoundingSphere();
  geo.boundingSphere.radius = 1.9; // a bruta é maior que a lapidada
  return geo;
}

// ---------- materiais que o configurador troca ----------
// F0 e absorção por canal; o índice de refração muda o quanto a luz fica presa dentro da pedra
const ior3 = (n, disp) => new THREE.Vector3(n - disp / 2, n, n + disp / 2);
const f0 = (n) => ((n - 1) / (n + 1)) ** 2;
export const PEDRAS = {
  diamante: { ior: ior3(2.42, 0.05), f0: f0(2.42), abs: new THREE.Vector3(0, 0, 0), tom: new THREE.Vector3(1, 1, 1) },
  esmeralda: { ior: ior3(1.576, 0.012), f0: f0(1.576), abs: new THREE.Vector3(2.4, 0.32, 1.7), tom: new THREE.Vector3(0.55, 1, 0.68) },
  safira: { ior: ior3(1.766, 0.018), f0: f0(1.766), abs: new THREE.Vector3(2.3, 1.25, 0.16), tom: new THREE.Vector3(0.55, 0.72, 1) },
  rubi: { ior: ior3(1.766, 0.018), f0: f0(1.766), abs: new THREE.Vector3(0.1, 2.6, 1.4), tom: new THREE.Vector3(1, 0.5, 0.56) },
  // brasileiras
  aguamarinha: { ior: ior3(1.577, 0.014), f0: f0(1.577), abs: new THREE.Vector3(0.5, 0.1, 0.04), tom: new THREE.Vector3(0.72, 0.95, 1) },
  ametista: { ior: ior3(1.544, 0.013), f0: f0(1.544), abs: new THREE.Vector3(0.42, 1.25, 0.14), tom: new THREE.Vector3(0.85, 0.6, 1) },
  morganita: { ior: ior3(1.585, 0.014), f0: f0(1.585), abs: new THREE.Vector3(0.015, 0.24, 0.17), tom: new THREE.Vector3(1, 0.8, 0.76) },
};
// tamanho da pedra: o diâmetro cresce com a raiz cúbica do peso
export const QUILATES = { '0.5': Math.cbrt(0.5 / 1.02), '1.0': 1, '1.5': Math.cbrt(1.5 / 1.02) };
const OVAL = [1.28, 0.84];
export const METAIS = {
  amarelo: new THREE.Vector3(1.0, 0.74, 0.33),
  branco: new THREE.Vector3(0.8, 0.79, 0.77),
  rose: new THREE.Vector3(0.96, 0.62, 0.5),
};

const telaVert = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }
`;

// ---------- parede: a luz que a própria pedra joga no fundo ----------
// facetas: feixes finos saem da pedra (um por faceta cortada); polimento: lascas de luz com franja de arco-íris
const paredeFrag = /* glsl */`
  precision highp float;
  uniform vec2 uCentro;     // centro da pedra na tela (0..1)
  uniform float uAsp, uRaio, uFacet, uPolish, uGiro, uLuzY, uTempo, uLuz;
  uniform vec3 uPapel, uCobre, uTom;
  varying vec2 vUv;
  #define TAU 6.2831853
  // hash sem seno (bem mais barato por pixel)
  float h1(float n) { n = fract(n * 0.1031); n *= n + 33.33; n *= n + n; return fract(n); }
  float h2(vec2 p) { vec3 p3 = fract(p.xyx * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  vec3 espectro(float t) {
    t = clamp(t, 0.0, 1.0);
    return clamp(vec3(1.5 - abs(t * 4.0 - 0.6), 1.5 - abs(t * 4.0 - 2.0), 1.5 - abs(t * 4.0 - 3.4)), 0.0, 1.0);
  }
  float angDif(float a, float b) { return abs(mod(a - b + 3.14159265, TAU) - 3.14159265); }
  void main() {
    vec2 p = (vUv - uCentro) * vec2(uAsp, 1.0);
    float d = length(p);
    float ang = atan(p.y, p.x);
    float fora = smoothstep(uRaio * 0.85, uRaio * 1.25, d);   // nada nasce de dentro da pedra
    float corte = clamp(uFacet / 57.0, 0.0, 1.0);

    // a sala escurece um pouco conforme a pedra ganha brilho, para a luz aparecer no papel claro
    float vin = smoothstep(0.15, 1.1, length((vUv - 0.5) * vec2(uAsp, 1.0)));
    vec3 cor = uPapel * (1.0 - (0.05 + 0.1 * vin) * max(corte, uPolish) * (0.4 + 0.6 * uLuz));

    // feixes: 64 setores, cada um acende quando "a sua" faceta é cortada
    float NS = 64.0;
    float s = floor((mod(ang - uGiro * 0.35 + 3.14159265, TAU) / TAU) * NS);
    float luz = 0.0, flash = 0.0;
    for (int k = -1; k <= 1; k++) {
      float sk = mod(s + float(k), NS);
      if (h1(sk + 37.0) > 0.55) continue;   // só parte das facetas manda luz para a parede
      float ordem = h1(sk + 3.0) * 57.0;
      float aceso = smoothstep(ordem, ordem + 0.6, uFacet);
      if (aceso <= 0.0) continue;
      float a0 = ((sk + 0.5 + (h1(sk + 11.0) - 0.5) * 0.7) / NS - 0.5) * TAU + uGiro * 0.35;
      float larg = 0.003 + 0.007 * h1(sk + 17.0);
      float feixe = 1.0 - smoothstep(larg * 0.3, larg, angDif(ang, a0));
      float alcance = 0.12 + 0.3 * h1(sk + 23.0) * h1(sk + 31.0);
      feixe *= fora * exp(-max(0.0, d - uRaio) / alcance);
      luz += feixe * aceso * (0.55 + 0.45 * h1(sk + 29.0));
      // a faceta que acabou de ser cortada pisca em cobre
      flash += feixe * smoothstep(1.6, 0.0, uFacet - ordem) * step(ordem, uFacet);
    }
    float feixes = luz * (1.0 - 0.75 * uPolish) * uLuz;
    cor = mix(cor, vec3(1.0, 0.985, 0.96), clamp(feixes * 0.4, 0.0, 0.6));
    cor = mix(cor, uCobre, clamp(flash * 0.5, 0.0, 0.55) * (1.0 - uPolish));

    // cáustica: pequena, irregular e quase branca, com franja de cor; anéis giram em velocidades diferentes
    if (uPolish > 0.0 && uLuz > 0.0 && d < uRaio * 4.2) {
      vec3 tinta = vec3(0.0); float peso = 0.0;
      for (int j = 0; j < 4; j++) {
        float fj = float(j);
        float N = 34.0 + fj * 14.0;
        float r0 = uRaio * (1.3 + fj * 0.6);
        float giroAnel = uGiro * (0.45 + 0.2 * fj) * (mod(fj, 2.0) < 0.5 ? 1.0 : -1.0) + uLuzY * 0.4;
        float c = floor(mod(ang - giroAnel + 3.14159265, TAU) / TAU * N);
        for (int k = -1; k <= 1; k++) {
          float ck = mod(c + float(k), N);
          vec2 id = vec2(ck, fj + 0.37);
          if (h2(id) > 0.42 + 0.1 * (3.0 - fj)) continue;
          float aC = ((ck + 0.5 + (h2(id + 1.7) - 0.5) * 0.9) / N - 0.5) * TAU + giroAnel;
          float rC = r0 + (h2(id + 3.1) - 0.5) * uRaio * 0.75;
          float tor = (h2(id + 4.4) - 0.5) * 1.6;   // cada lasca tem um ângulo próprio (não forma flor)
          vec2 dirR = vec2(cos(aC), sin(aC));
          vec2 dirL = vec2(cos(aC + tor), sin(aC + tor));
          vec2 q = p - dirR * rC;
          float u = dot(q, dirL), v = dot(q, vec2(-dirL.y, dirL.x));
          float tam = h2(id + 5.3);
          float L = uRaio * (0.035 + 0.11 * tam * tam);
          float W = L * (0.25 + 0.45 * h2(id + 7.9));
          float e = abs(u) / L * (u > 0.0 ? 0.8 : 1.25) + abs(v) / W;
          float forma = 1.0 - smoothstep(0.82, 1.0, e);
          if (forma <= 0.0) continue;
          float pisca = 0.55 + 0.45 * sin(uTempo * (0.7 + 1.4 * h2(id + 9.1)) + h2(id) * 20.0 + uGiro * 4.0);
          vec3 sp = espectro(0.5 + dot(q, dirR) / L * 0.55);
          sp = mix(sp, vec3(1.0), 0.35 + 0.5 * step(0.55, h2(id + 13.3)));
          float f = forma * pisca * (0.55 + 0.45 * (1.0 - fj / 3.0));
          tinta += sp * f;
          peso += f;
        }
      }
      float a = clamp(peso, 0.0, 1.0) * smoothstep(0.0, 1.0, uPolish) * uLuz;
      vec3 sp = peso > 0.0 ? tinta / max(peso, 1e-3) : vec3(1.0);
      sp *= uTom;   // pedra de cor joga luz da sua cor
      float escuro = 1.0 - dot(uPapel, vec3(0.333));   // na sala escura (vela) a luz da pedra aparece mais
      vec3 tingido = min(vec3(1.0), uPapel * mix(vec3(1.0), sp * 1.18, 0.5) + sp * (0.12 + 0.55 * escuro));
      cor = mix(cor, tingido, a * 0.9);
    }
    gl_FragColor = vec4(cor, 1.0);
  }
`;

export async function criarPedra(alvo, { movel = false, parede = true } = {}) {
  const [dados, dadosP] = await Promise.all([gerarGeometria(movel ? 6 : 7), gerarGeometria(1)]);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  const dprMax = movel ? 1.6 : 1.75;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, dprMax));
  renderer.setClearColor(0x000000, 0);
  alvo.appendChild(renderer.domElement);

  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  camera.position.set(0, 0.9, 7.2);
  camera.lookAt(0, 0, 0);

  const np = dados.planos.length / 4;
  const planos = [];
  for (let i = 0; i < np; i++) planos.push(new THREE.Vector4(...dados.planos.subarray(i * 4, i * 4 + 4)));

  const caixas = estudio();
  // valores que o configurador troca (compartilhados por todas as pedras)
  const tipo = { uIor: { value: PEDRAS.diamante.ior.clone() }, uF0: { value: PEDRAS.diamante.f0 }, uAbs: { value: new THREE.Vector3() } };
  const uExpo = { value: 1.15 };
  const uCobre = { value: new THREE.Color('#c0602f') };

  const uni = {
    uPlanos: { value: planos },
    uCamObj: { value: new THREE.Vector3() },
    uObjToEnv: { value: new THREE.Matrix3() },
    uDesbaste: { value: 0 },
    uFacet: { value: 0 },
    uPolish: { value: 0 },
    uPav: { value: 1 }, uAmarelo: { value: 0 }, uIncl: { value: 0 },
    ...tipo, uExpo, uCobre,
    ...caixas,
  };
  // 4 Cs: planos do pavilhão esticados em y em volta da base da cinta (mesma conta do vertex shader)
  const planosPav = planos.map((p) => p.clone());
  let pavFeito = 1;
  const esticarPavilhao = (s) => {
    planos.forEach((p, i) => {
      if (p.y > -0.01) { planosPav[i].copy(p); return; }      // coroa, mesa e cinta não mudam
      const ny = p.y / s;
      const L = Math.hypot(p.x, ny, p.z);
      planosPav[i].set(p.x / L, ny / L, p.z / L, (p.w - p.y * YPAV * (1 - 1 / s)) / L);
    });
    pavFeito = s;
  };
  const pedra = new THREE.Mesh(geometriaPedra(dados), new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag(np, movel ? 4 : 5), uniforms: uni }));

  // pedras secundárias (laterais e pedrinhas do aparador): já polidas, geometria simples
  const geoP = geometriaPedra(dadosP);
  // mesmo código da pedra principal = mesmo programa compilado (compilar shader de joia é caro)
  const fragP = frag(np, movel ? 4 : 5);
  const gemas = [{ mesh: pedra, u: uni }];
  // pedrinhas de acompanhamento são sempre diamante (como na joalheria de verdade)
  const tipoDiamante = { uIor: { value: PEDRAS.diamante.ior.clone() }, uF0: { value: PEDRAS.diamante.f0 }, uAbs: { value: new THREE.Vector3() } };
  const criarGema = () => {
    const u = {
      uPlanos: { value: planos }, uCamObj: { value: new THREE.Vector3() }, uObjToEnv: { value: new THREE.Matrix3() },
      uDesbaste: { value: 1 }, uFacet: { value: 99 }, uPolish: { value: 1 },
      uPav: { value: 1 }, uAmarelo: { value: 0 }, uIncl: { value: 0 },
      ...tipoDiamante, uExpo, uCobre, ...caixas,
    };
    const m = new THREE.Mesh(geoP, new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: fragP, uniforms: u }));
    gemas.push({ mesh: m, u });
    return m;
  };

  // metal: um material para tudo (aro, cesto e garras)
  const metalUni = {
    uMundoEnv: { value: new THREE.Matrix3() },
    uMetal: { value: METAIS.branco.clone() },
    uRugo: { value: 0.1 },
    uExpo,
    uSala: { value: 0.55 },
    uAbre: { value: 1 },
    uPivo: { value: new THREE.Vector2() },
    uCera: { value: 0 }, uBruto: { value: 0 }, uNivel: { value: 1e3 },
    ...caixas,
  };
  const matMetal = new THREE.ShaderMaterial({ vertexShader: metalVert, fragmentShader: metalFrag, uniforms: metalUni });
  const aneis = criarAneis({ matMetal, criarGema });
  metalUni.uPivo.value.copy(aneis.PIVO);
  // as pedrinhas guardam a escala base (para entrar e sair crescendo)
  aneis.meia.children.forEach((p) => { p.userData.base = p.scale.x; });

  // lapidações da pedra principal: redonda (a da jornada), oval (redonda esticada) e princesa (planos próprios)
  const geoRedonda = pedra.geometry;
  const princesa = geometriaPrincesa(planosPrincesa(), np);
  let formaAtual = 'redonda';
  const centro = new THREE.Group();    // escala de quilate/oval da pedra principal (a cabeça acompanha)
  centro.add(pedra);
  const escPedra = new THREE.Vector3(1, 1, 1), escAlvo = new THREE.Vector3(1, 1, 1);

  const inclina = new THREE.Group();   // inclinação (x)
  const gira = new THREE.Group();      // giro (y)
  const posto = new THREE.Group();     // posição/escala na tela
  gira.add(centro, aneis.solitario, aneis.aparador);

  // desenho técnico em linhas de cobre (seção "do desenho ao anel")
  const linhaUni = { uA: { value: 0 }, uCor: { value: new THREE.Color('#a4471f') } };
  const matLinha = new THREE.ShaderMaterial({
    vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uA; uniform vec3 uCor; void main(){ gl_FragColor = vec4(uCor, uA); }',
    uniforms: linhaUni, transparent: true, depthTest: false, depthWrite: false,
  });
  const desenho = criarDesenho({ matLinha, geoPedra: geoRedonda });
  aneis.solitario.add(desenho.aroL);
  aneis.cabecaG.add(desenho.cab);
  const centroL = new THREE.Group();   // as linhas da pedra ficam mesmo quando a pedra sai de cena
  centroL.add(desenho.pedraL);
  gira.add(centroL);
  const grupoLinhas = [desenho.aroL, desenho.cab, centroL];
  inclina.add(gira); posto.add(inclina);
  cena.add(posto);

  const sombraUni = { uForca: { value: 0.32 }, uFogo: { value: 0 }, uGiro: { value: 0 } };
  const sombra = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 3.6),
    new THREE.ShaderMaterial({ vertexShader: sombraVert, fragmentShader: sombraFrag, uniforms: sombraUni, transparent: true, depthWrite: false }),
  );
  sombra.rotation.x = -Math.PI / 2;
  sombra.position.y = -1.35;
  sombra.renderOrder = -1;
  posto.add(sombra);

  // ---------- parede de luz (meia resolução numa textura, copiada para a tela) ----------
  const hex = (h) => new THREE.Vector3(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255);
  let paredeUni = null, rtParede = null;
  const cenaParede = new THREE.Scene();
  const tamParede = new THREE.Vector2();
  if (parede) {
    paredeUni = {
      uCentro: { value: new THREE.Vector2(0.5, 0.5) }, uAsp: { value: 1 }, uRaio: { value: 0.2 },
      uFacet: { value: 0 }, uPolish: { value: 0 }, uGiro: { value: 0 }, uLuzY: { value: 0 }, uTempo: { value: 0 }, uLuz: { value: 1 },
      uPapel: { value: hex(0xe2ddd4) }, uCobre: { value: hex(0xc0602f) }, uTom: { value: new THREE.Vector3(1, 1, 1) },
    };
    rtParede = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    const malha = new THREE.Mesh(new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({ vertexShader: telaVert, fragmentShader: paredeFrag, uniforms: paredeUni, depthTest: false, depthWrite: false }));
    malha.frustumCulled = false;
    cenaParede.add(malha);
    const copia = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      vertexShader: telaVert,
      fragmentShader: 'uniform sampler2D uT; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(uT, vUv).rgb, 1.0); }',
      uniforms: { uT: { value: rtParede.texture } }, depthTest: false, depthWrite: false,
    }));
    copia.frustumCulled = false;
    copia.renderOrder = -10;
    cena.add(copia);
  }

  // ---------- lupa (4 Cs): a mesma cena ampliada num recorte da câmera, desenhada num círculo ----------
  const rtLupa = new THREE.WebGLRenderTarget(4, 4);
  const cenaLupa = new THREE.Scene();
  const lupaUni = { uT: { value: rtLupa.texture }, uC: { value: new THREE.Vector2() }, uS: { value: new THREE.Vector2() }, uA: { value: 0 }, uCobre: { value: hex(0xa4471f) } };
  const lupa = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    vertexShader: 'uniform vec2 uC, uS; varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(uC + position.xy * uS, 0.0, 1.0); }',
    fragmentShader: `precision highp float; uniform sampler2D uT; uniform float uA; uniform vec3 uCobre; varying vec2 vUv;
      void main(){
        float d = length(vUv * 2.0 - 1.0);
        if (d > 1.0) discard;
        float w = fwidth(d);
        vec3 c = texture2D(uT, vUv).rgb * (1.0 - 0.18 * smoothstep(0.7, 0.98, d));   // vidro escurece na borda
        // reflexo do vidro: um arco claro no alto à esquerda
        vec2 q = vUv * 2.0 - 1.0;
        float arco = smoothstep(0.08, 0.0, abs(length(q - vec2(0.18, -0.18)) - 0.78)) * smoothstep(0.1, 0.6, -q.x + q.y);
        c = mix(c, vec3(1.0), arco * 0.35);
        float aro = smoothstep(0.9 - w, 0.9, d);                                     // aro de cobre
        c = mix(c, uCobre * (0.8 + 0.4 * (1.0 - vUv.y)), aro);
        gl_FragColor = vec4(c, uA * (1.0 - smoothstep(1.0 - w * 1.5, 1.0, d)));
      }`,
    uniforms: lupaUni, transparent: true, depthTest: false, depthWrite: false,
  }));
  lupa.frustumCulled = false;
  cenaLupa.add(lupa);
  const papelCor = new THREE.Color(0xe2ddd4);

  // ---------- estado (o main.js escreve, o loop persegue) ----------
  const alvoE = {
    desbaste: 0, facet: 0, polish: 0, inclina: 0.32, x: 0, y: 0, escala: 1, giroVel: 0.18, luzX: 0, luzY: 0,
    anel: 0, abre: 1, halo: 0, meia: 0, apar: 0, seis: 0, luzParede: 1,
    // 4 Cs
    pav: 1, amarelo: 0, incl: 0, ct4: 1, lupa: 0, lupaX: 0, lupaY: 0, lupaR: 120,
    // do desenho ao anel
    linhas: 0, cera: 0, bruto: 0, nivel: 1, pedraVis: 1,
  };
  const atual = { ...alvoE };
  const CHAVES = ['desbaste', 'facet', 'polish', 'inclina', 'x', 'y', 'escala', 'giroVel', 'anel', 'abre', 'halo', 'meia', 'apar', 'luzParede',
    'pav', 'amarelo', 'incl', 'ct4', 'lupa', 'lupaR', 'linhas', 'cera', 'bruto', 'nivel', 'pedraVis'];
  // configurador: alvo e atual de metal e pedra (as cores atravessam suavemente)
  const cfgAlvo = {
    metal: METAIS.branco.clone(), ior: PEDRAS.diamante.ior.clone(), f0: PEDRAS.diamante.f0, abs: new THREE.Vector3(), tom: new THREE.Vector3(1, 1, 1),
    forma: 'redonda', ct: 1, rugo: 0.1,
  };
  const cfg = { tom: new THREE.Vector3(1, 1, 1) };
  let giro = 0.6;
  // ambiente de luz: as caixas atravessam do atual para o alvo; chamas tremulam
  let ambAlvo = 'estudio';
  const base = AMBIENTES.estudio.map((b) => ({ C: b.C.clone(), R: b.R.clone(), U: b.U.clone(), S: b.S.clone(), Cor: b.Cor.clone(), chama: 0 }));
  const SALAS = {
    estudio: { papel: hex(0xe2ddd4), sala: 0.55, expo: 1.15 },
    dia: { papel: new THREE.Vector3(0.93, 0.925, 0.9), sala: 0.7, expo: 1.1 },
    vela: { papel: new THREE.Vector3(0.14, 0.1, 0.075), sala: 0.06, expo: 1.35 },
    escritorio: { papel: new THREE.Vector3(0.83, 0.845, 0.85), sala: 0.5, expo: 1.1 },
  };
  let tAmb = 0;
  function atravessarAmbiente(dt) {
    const T = AMBIENTES[ambAlvo], f = Math.min(1, dt * 2.2);
    tAmb += dt;
    for (let i = 0; i < NB; i++) {
      const b = base[i], t = T[i];
      b.C.lerp(t.C, f); b.R.lerp(t.R, f).normalize(); b.U.lerp(t.U, f).normalize(); b.S.lerp(t.S, f); b.Cor.lerp(t.Cor, f);
      b.chama += ((t.chama ? 1 : 0) - b.chama) * f;
      const dir = tmpV.set(b.C.x, b.C.y, b.C.z).normalize();
      caixas.uBoxC.value[i].set(dir.x, dir.y, dir.z, b.C.w * (1 + b.chama * (0.22 * Math.sin(tAmb * 9.1 + i * 1.7) + 0.12 * Math.sin(tAmb * 23.3 + i * 4.1))));
      caixas.uBoxR.value[i].copy(b.R); caixas.uBoxU.value[i].copy(b.U);
      caixas.uBoxS.value[i].copy(b.S); caixas.uBoxCor.value[i].copy(b.Cor);
    }
    const S = SALAS[ambAlvo];
    if (paredeUni) paredeUni.uPapel.value.lerp(S.papel, f);
    metalUni.uSala.value += (S.sala - metalUni.uSala.value) * f;
    uExpo.value += (S.expo - uExpo.value) * f;
  }
  const envRot = new THREE.Matrix4();
  const tmpM = new THREE.Matrix4();
  const tmpE = new THREE.Euler();
  const tmpV = new THREE.Vector3();
  let tempo = 0;

  const tamanho = () => {
    const w = alvo.clientWidth || innerWidth, h = alvo.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // em tela estreita afasta a câmera para a pedra caber na largura
    camera.position.z = 7.2 * Math.max(1, 0.9 / camera.aspect);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  };
  tamanho();
  addEventListener('resize', tamanho);

  const segue = (k, f) => { atual[k] += (alvoE[k] - atual[k]) * f; };
  const visivelDe = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  const suave = (t) => t * t * (3 - 2 * t);

  function quadro(dt, desenhar = true) {
    const f = Math.min(1, dt * 5.5);
    for (const k of CHAVES) segue(k, f);
    segue('luzX', Math.min(1, dt * 3)); segue('luzY', Math.min(1, dt * 3));
    if (Math.abs(atual.facet - alvoE.facet) < 0.002) atual.facet = alvoE.facet;
    const fc = Math.min(1, dt * 4);
    metalUni.uMetal.value.lerp(cfgAlvo.metal, fc);
    tipo.uIor.value.lerp(cfgAlvo.ior, fc);
    tipo.uF0.value += (cfgAlvo.f0 - tipo.uF0.value) * fc;
    tipo.uAbs.value.lerp(cfgAlvo.abs, fc);
    cfg.tom.lerp(cfgAlvo.tom, fc);

    atravessarAmbiente(dt);
    giro += dt * atual.giroVel;
    gira.rotation.y = giro;
    inclina.rotation.x = atual.inclina;
    posto.position.set(atual.x, atual.y, 0);
    posto.scale.setScalar(atual.escala);

    const d = atual.desbaste;
    uni.uDesbaste.value = d * d * (3 - 2 * d);
    uni.uFacet.value = atual.facet;
    uni.uPolish.value = atual.polish;

    metalUni.uRugo.value += (cfgAlvo.rugo - metalUni.uRugo.value) * fc;
    segue('lupaX', Math.min(1, dt * 12)); segue('lupaY', Math.min(1, dt * 12));
    uni.uAmarelo.value = atual.amarelo;
    uni.uIncl.value = atual.incl;
    uni.uPav.value = formaAtual === 'redonda' ? atual.pav : 1;

    // lapidação e quilate só valem com a pedra pronta (na jornada ela é sempre a redonda de 1 ct)
    const pronta = atual.desbaste > 0.995 && atual.facet > 56.5 && atual.polish > 0.99;
    const forma = pronta ? cfgAlvo.forma : 'redonda';
    if (forma !== formaAtual) {
      const prin = forma === 'princesa';
      pedra.geometry = prin ? princesa.geo : geoRedonda;
      uni.uPlanos.value = prin ? princesa.planos : planos;
      aneis.formarHalo(forma);
      // troca com um "pulo" de escala, para não parecer um corte seco
      escPedra.multiplyScalar(0.82);
      formaAtual = forma;
    }
    if (formaAtual === 'redonda') {
      const pv = uni.uPav.value;
      if (Math.abs(pv - 1) < 0.002) uni.uPlanos.value = planos;
      else {
        if (Math.abs(pv - pavFeito) > 0.002) esticarPavilhao(pv);
        uni.uPlanos.value = planosPav;
      }
    }
    const s = (pronta ? cfgAlvo.ct : 1) * atual.ct4;
    escAlvo.set(s, s, s);
    if (forma === 'oval') { escAlvo.x *= OVAL[0]; escAlvo.z *= OVAL[1]; }
    escPedra.lerp(escAlvo, Math.min(1, dt * 6));
    // a ponta da pedra fica no mesmo lugar (a pedra maior sobe, a menor desce até o aro)
    const dy = MED.culet * (1 - escPedra.y);
    const pv = suave(Math.min(1, Math.max(0, atual.pedraVis)));
    centro.visible = pv > 0.01;
    centro.scale.copy(escPedra).multiplyScalar(Math.max(1e-3, pv)); centro.position.y = dy;
    centroL.scale.copy(escPedra); centroL.position.y = dy;
    aneis.cabecaG.scale.copy(escPedra); aneis.cabecaG.position.y = dy;

    // desenho, cera, fundição
    linhaUni.uA.value = Math.min(1, Math.max(0, atual.linhas)) * 0.9;
    grupoLinhas.forEach((g) => { g.visible = atual.linhas > 0.01; });
    metalUni.uCera.value = Math.min(1, Math.max(0, atual.cera));
    metalUni.uBruto.value = Math.min(1, Math.max(0, atual.bruto));

    // anel: sobe de baixo; garras fecham; halo, meia aliança e aparador entram
    const an = suave(Math.min(1, Math.max(0, atual.anel)));
    aneis.solitario.visible = an > 0.002;
    aneis.solitario.position.y = (1 - an) * -9;
    metalUni.uAbre.value = Math.min(1, Math.max(0, atual.abre));
    const seis = alvoE.seis > 0.5 && forma !== 'princesa';   // princesa leva 4 garras nos cantos
    aneis.cab4.visible = !seis; aneis.cab6.visible = seis;
    const th = suave(Math.min(1, Math.max(0, atual.halo)));
    aneis.halo.visible = th > 0.002;
    aneis.halo.scale.setScalar(Math.max(1e-4, th));
    const tm = suave(Math.min(1, Math.max(0, atual.meia)));
    aneis.meia.visible = tm > 0.002;
    aneis.meia.children.forEach((p) => p.scale.setScalar(Math.max(1e-4, p.userData.base * tm)));
    const ap = suave(Math.min(1, Math.max(0, atual.apar)));
    aneis.aparador.visible = ap > 0.002 && an > 0.5;
    aneis.aparador.position.set(0, (1 - ap) * -8, 0.42);   // sobe de baixo, como o aro no engaste

    cena.updateMatrixWorld();
    // nível da cera enchendo o molde: do fundo do aro até o topo das garras, em altura de mundo
    if (atual.nivel >= 0.999) metalUni.uNivel.value = 1e3;
    else {
      const yb = tmpV.set(0, MED.fundo - 0.05, 0).applyMatrix4(gira.matrixWorld).y;
      const yt = tmpV.set(0, 0.7, 0).applyMatrix4(gira.matrixWorld).y;
      metalUni.uNivel.value = yb + (yt - yb) * Math.max(0, atual.nivel);
    }
    // ambiente gira com a luz (mouse) e um pouco com a pedra
    tmpE.set(atual.luzY * 0.55, atual.luzX * 1.6 + giro * 0.15, 0, 'YXZ');
    envRot.makeRotationFromEuler(tmpE).invert();
    metalUni.uMundoEnv.value.setFromMatrix4(envRot);
    for (const g of gemas) {
      if (!visivelDe(g.mesh)) continue;
      tmpM.copy(g.mesh.matrixWorld).invert();
      g.u.uCamObj.value.copy(camera.position).applyMatrix4(tmpM);
      tmpM.extractRotation(g.mesh.matrixWorld).premultiply(envRot);
      g.u.uObjToEnv.value.setFromMatrix4(tmpM);
    }

    if (paredeUni) {
      tempo += dt;
      tmpV.set(0, 0, 0).applyMatrix4(pedra.matrixWorld).project(camera);
      paredeUni.uCentro.value.set(tmpV.x * 0.5 + 0.5, tmpV.y * 0.5 + 0.5);
      paredeUni.uAsp.value = camera.aspect;
      // raio da pedra em "alturas de tela" (cinta com raio ~1 no espaço da pedra)
      const H = Math.tan((camera.fov * Math.PI) / 360) * camera.position.distanceTo(posto.position);
      paredeUni.uRaio.value = atual.escala / (2 * H);
      paredeUni.uFacet.value = atual.facet;
      paredeUni.uPolish.value = atual.polish;
      paredeUni.uGiro.value = giro + atual.luzX * 1.6;
      paredeUni.uLuzY.value = atual.luzY;
      paredeUni.uTempo.value = tempo;
      paredeUni.uLuz.value = atual.luzParede;
      paredeUni.uTom.value.copy(cfg.tom);
    }

    sombraUni.uFogo.value = atual.polish * (1 - an);
    sombraUni.uGiro.value = atual.luzX * 3 + giro * 0.4;
    sombraUni.uForca.value = (0.26 + 0.1 * (1 - d)) * (0.25 + 0.75 * Math.min(1, Math.max(0, atual.nivel)));
    sombra.position.y = -1.35 + 0.25 * d * (1 - an) + an * (MED.fundo - 0.12 + 1.35);
    sombra.scale.setScalar(1 + an * 1.1);

    if (!desenhar) return;
    if (rtParede) {
      renderer.getDrawingBufferSize(tamParede);
      const fw = Math.max(4, Math.ceil(tamParede.x * 0.5)), fh = Math.max(4, Math.ceil(tamParede.y * 0.5));
      if (rtParede.width !== fw || rtParede.height !== fh) rtParede.setSize(fw, fh);
      renderer.setRenderTarget(rtParede);
      renderer.render(cenaParede, camera);
      renderer.setRenderTarget(null);
    }
    renderer.render(cena, camera);

    // lupa: recorte da câmera em volta do ponteiro, ampliado 3x, sem a parede (fundo papel)
    if (atual.lupa > 0.01) {
      const W = alvo.clientWidth || innerWidth, Ht = alvo.clientHeight || innerHeight;
      const R = atual.lupaR, zoom = 1.9, w = (2 * R) / zoom;
      const lado = Math.max(4, Math.round(2 * R * renderer.getPixelRatio()));
      if (rtLupa.width !== lado) rtLupa.setSize(lado, lado);
      camera.setViewOffset(W, Ht, atual.lupaX - w / 2, atual.lupaY - w / 2, w, w);
      const copia = cena.children.find((o) => o.renderOrder === -10);
      if (copia) copia.visible = false;
      renderer.setClearColor(papelCor, 1);
      renderer.setRenderTarget(rtLupa);
      renderer.clear();
      renderer.render(cena, camera);
      renderer.setRenderTarget(null);
      renderer.setClearColor(0x000000, 0);
      if (copia) copia.visible = true;
      camera.clearViewOffset();
      lupaUni.uC.value.set((atual.lupaX / W) * 2 - 1, 1 - (atual.lupaY / Ht) * 2);
      lupaUni.uS.value.set((R / W) * 2, (R / Ht) * 2);
      lupaUni.uA.value = Math.min(1, atual.lupa);
      renderer.autoClear = false;
      renderer.render(cenaLupa, camera);
      renderer.autoClear = true;
    }
  }

  // ---------- loop (pausa fora da tela e com a aba escondida) ----------
  let rodando = false, visivel = true, ultimo = 0, raf = 0;
  // resolução adaptativa: se a pedra polida pesar, baixa a densidade de pixels aos poucos
  let pr = renderer.getPixelRatio(), soma = 0, nq = 0;
  const prMin = movel ? 0.9 : 0.75;
  const passo = (t) => {
    raf = requestAnimationFrame(passo);
    const bruto = (t - ultimo) / 1000 || 0.016;
    const dt = Math.min(0.05, bruto);
    ultimo = t;
    quadro(dt);
    if (atual.polish > 0.3 && bruto < 0.25) {
      soma += bruto; nq++;
      if (nq === 90) {
        if (soma / nq > 1 / 40 && pr > prMin) { pr = Math.max(prMin, pr - 0.25); renderer.setPixelRatio(pr); tamanho(); }
        soma = 0; nq = 0;
      }
    }
  };
  const avaliar = () => {
    const deve = visivel && !document.hidden;
    if (deve && !rodando) { rodando = true; ultimo = performance.now(); raf = requestAnimationFrame(passo); }
    if (!deve && rodando) { rodando = false; cancelAnimationFrame(raf); }
  };
  document.addEventListener('visibilitychange', avaliar);

  // ---------- aquecimento: compila e desenha com tudo ligado (inclusive os anéis) ----------
  async function aquecer() {
    const tudo = { desbaste: 1, facet: 57, polish: 1, anel: 1, abre: 0, halo: 1, meia: 1, apar: 1, lupa: 1, lupaX: 200, lupaY: 200 };
    Object.assign(atual, tudo);
    quadro(0.016, false);                          // só posiciona (deixa tudo visível)
    await renderer.compileAsync(cena, camera);     // compila em paralelo, sem travar a página
    await renderer.compileAsync(cenaParede, camera);
    await renderer.compileAsync(cenaLupa, camera);
    quadro(0.016);
    Object.assign(atual, { desbaste: 0, facet: 0, polish: 0, anel: 0, abre: 1, halo: 0, meia: 0, apar: 0, lupa: 0 });
    quadro(0.016);
  }

  // a lupa desenha numa textura: os materiais ganham outra versão compilada.
  // Roda depois que o site abre (em paralelo, sem travar); a lupa só aparece bem mais abaixo.
  async function aquecerLupa() {
    const antes = { ...atual };
    Object.assign(atual, { desbaste: 1, facet: 57, polish: 1, anel: 1, abre: 0, halo: 1, meia: 1, apar: 1 });
    quadro(0, false);
    rtLupa.setSize(64, 64);
    renderer.setRenderTarget(rtLupa);
    await renderer.compileAsync(cena, camera);
    renderer.setRenderTarget(null);
    Object.assign(atual, antes);
    quadro(0, false);
  }

  return {
    alvo: alvoE,
    aquecerLupa,
    nomes: dados.nomes,
    msGeometria: dados.ms,
    aquecer,
    definir(e) { Object.assign(alvoE, e); },
    pular(e) { Object.assign(alvoE, e); Object.assign(atual, e); },
    configurar({ metal, pedra: p, lapidacao, quilate, acabamento }) {
      if (metal && METAIS[metal]) cfgAlvo.metal.copy(METAIS[metal]);
      if (lapidacao) cfgAlvo.forma = lapidacao;
      if (quilate && QUILATES[quilate]) cfgAlvo.ct = QUILATES[quilate];
      if (acabamento) cfgAlvo.rugo = acabamento === 'escovado' ? 0.3 : 0.1;
      if (p && PEDRAS[p]) {
        const P = PEDRAS[p];
        cfgAlvo.ior.copy(P.ior); cfgAlvo.f0 = P.f0; cfgAlvo.abs.copy(P.abs); cfgAlvo.tom.copy(P.tom);
      }
    },
    // onde a pedra está na tela (px), para a lupa começar em cima dela
    centroTela() {
      tmpV.set(0, 0, 0).applyMatrix4(pedra.matrixWorld).project(camera);
      const W = alvo.clientWidth || innerWidth, Ht = alvo.clientHeight || innerHeight;
      return { x: (tmpV.x * 0.5 + 0.5) * W, y: (0.5 - tmpV.y * 0.5) * Ht };
    },
    // desenha um quadro e devolve a imagem (usado para gerar a imagem de quem não tem WebGL)
    ambiente(nome) { if (AMBIENTES[nome]) ambAlvo = nome; },
    retrato() { quadro(0.016); return renderer.domElement.toDataURL('image/png'); },
    visivel(v) { visivel = v; avaliar(); },
    iniciar() { avaliar(); },
    tamanho,
    // meia altura visível (em unidades do mundo) no plano da pedra
    meiaAltura: () => Math.tan((camera.fov * Math.PI) / 360) * camera.position.z,
    meiaLargura: () => Math.tan((camera.fov * Math.PI) / 360) * camera.position.z * camera.aspect,
    MED,
  };
}
