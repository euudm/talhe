import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Medidas no espaço da pedra principal: raio da cinta = 1, cinta em y = 0,279,
// ponta do pavilhão (culet) em y = -0,597, mesa em y = 0,597.
export const MED = {
  cinta: 0.279,
  culet: -0.597,
  ri: 1.6,          // raio interno do aro
  esp: 0.2,         // espessura do aro
  larg: 0.44,       // largura do aro (eixo z)
};
MED.yc = MED.culet - 0.12 - MED.ri - MED.esp;       // centro do aro
MED.fundo = MED.yc - MED.ri - MED.esp;              // ponto mais baixo do anel

// perfil "comfort fit": arredondado por dentro, levemente abaulado por fora
function aro(ri, esp, larg, seg = 128) {
  const g = new THREE.LatheGeometry(perfilAro(ri, esp, larg), seg);
  g.rotateX(Math.PI / 2);                  // círculo no plano XY, eixo em z
  g.deleteAttribute('uv');
  return g;
}
function perfilAro(ri, esp, larg) {
  const pts = [];
  const n = 14;
  for (let i = 0; i <= n; i++) {           // lado de fora (abaulado)
    const t = i / n, z = (t - 0.5) * larg;
    const bojo = Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2));
    pts.push(new THREE.Vector2(ri + esp * (0.72 + 0.28 * bojo), z));
  }
  for (let i = n; i >= 0; i--) {           // lado de dentro (conforto)
    const t = i / n, z = (t - 0.5) * larg;
    const bojo = Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2));
    pts.push(new THREE.Vector2(ri - esp * 0.12 * bojo, z));
  }
  pts.push(pts[0].clone());
  return pts;
}

// ---------- desenho técnico (linhas) ----------
// aro: perfil a cada 10° + 6 linhas correndo em volta
function linhasAro(ri, esp, larg) {
  const pts = perfilAro(ri, esp, larg);
  const v = [];
  const P = (r, z, a) => [r * Math.cos(a), r * Math.sin(a), z];
  const NA = 36;
  for (let i = 0; i < NA; i++) {
    const a = (i / NA) * Math.PI * 2;
    for (let k = 0; k < pts.length - 1; k++) v.push(...P(pts[k].x, pts[k].y, a), ...P(pts[k + 1].x, pts[k + 1].y, a));
  }
  const corridas = [0, 4, 7, 10, 14, 22];
  for (const k of corridas) {
    for (let i = 0; i < 128; i++) {
      const a0 = (i / 128) * Math.PI * 2, a1 = ((i + 1) / 128) * Math.PI * 2;
      v.push(...P(pts[k].x, pts[k].y, a0), ...P(pts[k].x, pts[k].y, a1));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  return g;
}
export function criarDesenho({ matLinha, geoPedra }) {
  const aroL = new THREE.LineSegments(linhasAro(MED.ri, MED.esp, MED.larg), matLinha);
  aroL.position.y = MED.yc;
  // garra: arestas de um tubo de 6 lados (dá as linhas longitudinais, como num desenho)
  const c = garra().userData.curva;
  const garraL = new THREE.EdgesGeometry(new THREE.TubeGeometry(c, 24, 0.064, 6, false), 20);
  const cestoL = new THREE.EdgesGeometry(mergeGeometries([argola(0.5, 0.038, -0.4, 6, 24), argola(0.76, 0.034, -0.1, 6, 32)]), 20);
  const cab = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const m = new THREE.LineSegments(garraL, matLinha);
    m.rotation.y = Math.PI / 4 + (i * Math.PI) / 2;
    cab.add(m);
  }
  cab.add(new THREE.LineSegments(cestoL, matLinha));
  // pedra: só as arestas das facetas (triângulos do mesmo plano não viram linha)
  const pedraL = new THREE.LineSegments(new THREE.EdgesGeometry(geoPedra, 2), matLinha);
  return { aroL, cab, pedraL };
}

// garra: tubo que sobe do aro, abraça a cinta e dobra sobre a coroa
const PIVO = new THREE.Vector2(1.06, 0.17);
function garra() {
  const c = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.2, -0.82, 0),
    new THREE.Vector3(0.42, -0.46, 0),
    new THREE.Vector3(0.8, -0.04, 0),
    new THREE.Vector3(1.065, 0.22, 0),
    new THREE.Vector3(1.08, 0.33, 0),
    new THREE.Vector3(0.94, 0.425, 0),
  ], false, 'catmullrom', 0.5);
  const seg = 56, rad = 10, r = 0.064;
  const tubo = new THREE.TubeGeometry(c, seg, r, rad, false);
  const dobra = new Float32Array(tubo.attributes.position.count);
  for (let i = 0; i <= seg; i++) {
    const y = c.getPointAt(i / seg).y;
    const d = THREE.MathUtils.smoothstep(y, PIVO.y - 0.03, PIVO.y + 0.12);
    for (let k = 0; k <= rad; k++) dobra[i * (rad + 1) + k] = d;
  }
  tubo.setAttribute('aDobra', new THREE.BufferAttribute(dobra, 1));
  tubo.deleteAttribute('uv');
  // ponta arredondada
  const ponta = new THREE.SphereGeometry(r * 1.08, 12, 8);
  ponta.translate(0.94, 0.425, 0);
  ponta.deleteAttribute('uv');
  ponta.setAttribute('aDobra', new THREE.BufferAttribute(new Float32Array(ponta.attributes.position.count).fill(1), 1));
  // base arredondada (entra no aro)
  const base = new THREE.SphereGeometry(r, 10, 6);
  base.translate(0.2, -0.82, 0);
  base.deleteAttribute('uv');
  base.setAttribute('aDobra', new THREE.BufferAttribute(new Float32Array(base.attributes.position.count), 1));
  const g = mergeGeometries([tubo, ponta, base]);
  g.userData.curva = c;
  return g;
}

function argola(raio, tubo, y, rs = 8, ts = 72) {
  const g = new THREE.TorusGeometry(raio, tubo, rs, ts);
  g.rotateX(Math.PI / 2);
  g.translate(0, y, 0);
  g.deleteAttribute('uv');
  return g;
}

// cabeça de n garras + cesto, para uma pedra de raio 1 (escala pelo grupo)
function cabeca(geoGarra, geoCesto, mat, n = 4) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(geoGarra, mat);
    m.rotation.y = Math.PI / n + (i * 2 * Math.PI) / n;
    g.add(m);
  }
  g.add(new THREE.Mesh(geoCesto, mat));
  return g;
}

// pedrinha cravada: pivô posicionado/girado, gema escalada dentro
function cravar(grupo, criarGema, pos, rotZ, rotX, esc) {
  const piv = new THREE.Group();
  piv.position.copy(pos);
  piv.rotation.set(rotX, 0, rotZ);
  piv.scale.setScalar(esc);
  piv.add(criarGema());
  grupo.add(piv);
  return piv;
}

/**
 * Monta os três anéis da coleção em volta da pedra principal.
 * criarGema(escala) devolve um Mesh de pedra já com material próprio.
 */
export function criarAneis({ matMetal, criarGema }) {
  const geoGarra = garra();
  const geoCesto = mergeGeometries([argola(0.5, 0.038, -0.4), argola(0.76, 0.034, -0.1)]);

  // ---- solitário: aro + cabeça da pedra principal (a pedra é a da jornada) ----
  const solitario = new THREE.Group();
  const aroS = new THREE.Mesh(aro(MED.ri, MED.esp, MED.larg), matMetal);
  aroS.position.y = MED.yc;
  solitario.add(aroS);
  // cabeça da pedra principal: recebe a mesma escala da pedra (quilate, oval)
  const cabecaG = new THREE.Group();
  const cab4 = cabeca(geoGarra, geoCesto, matMetal, 4);
  const cab6 = cabeca(geoGarra, geoCesto, matMetal, 6);
  cab6.visible = false;
  cabecaG.add(cab4, cab6);
  solitario.add(cabecaG);

  // ---- halo: auréola de 16 pedrinhas em volta da cinta, sobre um aro fino ----
  const halo = new THREE.Group();
  const haloRedondo = new THREE.Mesh(argola(1.2, 0.07, MED.cinta - 0.16), matMetal);
  // halo quadrado (para a princesa): tubo fechado num quadrado de cantos arredondados
  const q = 0.98, cq = 0.22;
  const cantos = [];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const cx = Math.sign(Math.cos(a)) * (q - cq), cz = Math.sign(Math.sin(a)) * (q - cq);
    for (let k = 0; k <= 4; k++) {
      const t = a - Math.PI / 4 + (k / 4) * (Math.PI / 2);
      cantos.push(new THREE.Vector3(cx + Math.cos(t) * cq, MED.cinta - 0.16, cz + Math.sin(t) * cq));
    }
  }
  const haloQuadrado = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cantos, true), 120, 0.07, 8, true), matMetal);
  halo.add(haloRedondo, haloQuadrado);
  const pedrasHalo = [];
  const NH = 24;
  for (let i = 0; i < NH; i++) pedrasHalo.push(cravar(halo, criarGema, new THREE.Vector3(), 0, 0, 0.14));
  cabecaG.add(halo);
  // posiciona a auréola conforme a lapidação (círculo ou quadrado)
  const formarHalo = (forma) => {
    const quad = forma === 'princesa';
    haloRedondo.visible = !quad; haloQuadrado.visible = quad;
    pedrasHalo.forEach((p, i) => {
      const a = (i / NH) * Math.PI * 2;
      let x = Math.cos(a), z = Math.sin(a), r = 1.22;
      if (quad) { const m = Math.max(Math.abs(x), Math.abs(z)); r = q / m; }
      p.position.set(x * r, MED.cinta - 0.1, z * r);
      p.rotation.set(0, -a, 0);
      p.rotateZ(-0.35);                    // mesa levemente virada para fora
    });
  };
  formarHalo('redonda');

  // ---- meia aliança: pedrinhas cravadas na metade de cima do aro ----
  const meia = new THREE.Group();
  const sM = 0.085;
  for (const lado of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const a = lado * (0.36 + i * 0.13);
      const r = MED.ri + MED.esp + (-MED.culet) * sM * 0.35;
      cravar(meia, criarGema, new THREE.Vector3(Math.sin(a) * r, MED.yc + Math.cos(a) * r, 0), -a, 0, sM);
    }
  }
  solitario.add(meia);

  // ---- aparador: aro fino na frente com 9 pedrinhas em trilho ----
  const aparador = new THREE.Group();
  const esp2 = 0.17, larg2 = 0.26;
  const aroA = new THREE.Mesh(aro(MED.ri + 0.01, esp2, larg2), matMetal);
  aroA.position.y = MED.yc;
  aparador.add(aroA);
  // trilho: duas bordas finas que seguram as pedrinhas
  for (const z of [-1, 1]) {
    const borda = new THREE.Mesh(new THREE.TorusGeometry(MED.ri + esp2 + 0.012, 0.022, 6, 128, Math.PI * 0.52), matMetal);
    borda.rotation.z = Math.PI / 2 - Math.PI * 0.26;
    borda.position.set(0, MED.yc, z * (larg2 / 2 - 0.02));
    aparador.add(borda);
  }
  const sP = 0.1;
  const nP = 9;
  for (let i = 0; i < nP; i++) {
    const a = ((i / (nP - 1)) - 0.5) * 1.2;
    const r = MED.ri + esp2 + (-MED.culet) * sP * 0.55;
    const piv = new THREE.Group();
    piv.position.set(Math.sin(a) * r, MED.yc + Math.cos(a) * r, 0);
    piv.rotation.z = -a;
    piv.scale.setScalar(sP);
    piv.add(criarGema());
    aparador.add(piv);
  }
  aparador.position.z = 0.42;

  return { solitario, cabecaG, cab4, cab6, halo, formarHalo, meia, aparador, PIVO };
}
