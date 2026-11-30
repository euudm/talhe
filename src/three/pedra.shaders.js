// Shaders da pedra. Tudo em espaço do objeto; o ambiente de estúdio é calculado
// (softboxes por função, sem cubemap, sem PMREM) e girado pelo mouse via uObjToEnv.

export const NB = 16; // caixas de luz/cartões do estúdio
export const YPAV = 0.2629; // base da cinta do brilhante: abaixo dela é pavilhão

// inclusões (4 Cs, pureza): centro xyz e limiar de aparição w (aparecem conforme uIncl passa do limiar)
export const INCLUSOES = [
  [0.18, 0.05, 0.12, 0.0], [-0.22, -0.08, -0.1, 0.2], [0.05, -0.25, -0.18, 0.4],
  [-0.1, 0.12, 0.28, 0.55], [0.3, -0.12, -0.22, 0.7], [-0.28, 0.02, 0.05, 0.85],
];

export const ambienteGLSL = /* glsl */ `
uniform vec4 uBoxC[${NB}];   // xyz: direção do centro, w: intensidade (negativa = cartão preto)
uniform vec3 uBoxR[${NB}];
uniform vec3 uBoxU[${NB}];
uniform vec4 uBoxS[${NB}];   // x,y: meia largura/altura (tangente), z: suavidade, w: área p/ difuso
uniform vec3 uBoxCor[${NB}];

float caixa(vec3 w, int i){
  float z = dot(w, uBoxC[i].xyz);
  if (z <= 0.02) return 0.0;
  vec2 q = vec2(dot(w, uBoxR[i]), dot(w, uBoxU[i])) / z;
  vec2 d = abs(q) - uBoxS[i].xy;
  float s = uBoxS[i].z;
  return 1.0 - smoothstep(-s, s, max(d.x, d.y));
}

vec3 ambiente(vec3 w){
  float y = w.y;
  vec3 c = mix(vec3(0.018, 0.017, 0.016), vec3(0.10, 0.10, 0.10), smoothstep(-0.35, 0.95, y));
  c += vec3(0.06, 0.055, 0.05) * smoothstep(-0.2, -0.8, y);         // mesa escura embaixo
  for (int i = 0; i < ${NB}; i++) {
    float m = caixa(w, i);
    float k = uBoxC[i].w;
    if (k < 0.0) c *= 1.0 - m * 0.96;                                // cartão preto
    else c += uBoxCor[i] * (m * k);
  }
  return c;
}

// irradiância aproximada das mesmas caixas (para a pedra fosca)
vec3 irradiancia(vec3 n){
  vec3 c = mix(vec3(0.16, 0.155, 0.15), vec3(0.34, 0.33, 0.32), n.y * 0.5 + 0.5);
  c += vec3(0.16, 0.15, 0.14) * clamp(-n.y, 0.0, 1.0);
  for (int i = 0; i < ${NB}; i++) {
    float k = uBoxC[i].w;
    if (k <= 0.0) continue;
    float l = dot(n, uBoxC[i].xyz);
    c += uBoxCor[i] * (k * uBoxS[i].w * max(l * 0.8 + 0.2, 0.0) * 0.2);
  }
  return c;
}
`;

export const vert = /* glsl */ `
attribute vec3 aPre;
attribute vec3 aBru;
attribute vec3 aPreN;
attribute vec3 aBruN;
attribute float aOrdem;
attribute float aBorda;

uniform float uDesbaste;
uniform float uFacet;
uniform float uPav;      // 4 Cs: profundidade do pavilhão (1 = ideal, >1 fundo, <1 raso)

varying vec3 vObj;
varying vec3 vN;
varying vec3 vBru;
varying float vCorte;
varying float vFlash;
varying float vBorda;
varying float vOrdem;

void main(){
  float k = aOrdem < 0.0 ? smoothstep(0.7, 1.0, uDesbaste) : clamp(uFacet - aOrdem, 0.0, 1.0);
  float c = k * k * (3.0 - 2.0 * k);
  vec3 pf = mix(aPre, position, c);
  vec3 p = mix(aBru, pf, uDesbaste);
  vec3 nf = normalize(mix(aPreN, normal, c));
  vN = normalize(mix(aBruN, nf, uDesbaste));
  // pavilhão esticado em volta da base da cinta (os planos do raio são ajustados igual no JS)
  if (p.y < ${YPAV.toFixed(4)}) { p.y = ${YPAV.toFixed(4)} + (p.y - ${YPAV.toFixed(4)}) * uPav; vN = normalize(vec3(vN.x, vN.y / uPav, vN.z)); }
  vObj = p;
  vBru = aBru;
  vCorte = c;
  vFlash = aOrdem < 0.0 ? 0.0 : sin(3.14159 * k);
  vBorda = aBorda;
  vOrdem = aOrdem;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

export const frag = (np, quiques) => /* glsl */ `
precision highp float;
#define NP ${np}
#define QUIQUES ${quiques}

uniform vec4 uPlanos[NP];
uniform vec3 uCamObj;
uniform mat3 uObjToEnv;
uniform float uDesbaste;
uniform float uPolish;
uniform float uFacet;
uniform vec3 uIor;
uniform float uF0;      // reflexão de frente (depende do índice de refração)
uniform vec3 uAbs;      // absorção por unidade de caminho (0 = diamante incolor)
uniform float uAmarelo; // 4 Cs, cor: 0 = D (incolor) .. 1 = K (amarelada)
uniform float uIncl;    // 4 Cs, pureza: 0 = IF .. 1 = I1
uniform float uExpo;
uniform vec3 uCobre;

varying vec3 vObj;
varying vec3 vN;
varying vec3 vBru;
varying float vCorte;
varying float vFlash;
varying float vBorda;
varying float vOrdem;

${ambienteGLSL}

const vec4 INC[${INCLUSOES.length}] = vec4[](${INCLUSOES.map((v) => `vec4(${v.map((x) => x.toFixed(3)).join(', ')})`).join(', ')});

float h31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ruido(vec3 x){
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z);
}

vec3 amb(vec3 dObj){ return ambiente(normalize(uObjToEnv * dObj)); }

// brilhante polido: reflexão de frente + luz que entra, quica nos planos de dentro
// e sai por canal (IOR diferente em R, G e B = fogo)
vec3 joia(vec3 p, vec3 N, vec3 V){
  float ci = clamp(-dot(V, N), 0.0, 1.0);
  float F0 = uF0;
  float F = F0 + (1.0 - F0) * pow(1.0 - ci, 5.0);
  vec3 cor = amb(reflect(V, N)) * F;
  vec3 dir = refract(V, N, 1.0 / uIor.g);
  vec3 thr = vec3(1.0 - F);
  vec3 pos = p;
  for (int b = 0; b < QUIQUES; b++) {
    float tMin = 1e6;
    vec3 nHit = vec3(0.0, 1.0, 0.0);
    for (int i = 0; i < NP; i++) {
      vec4 pl = uPlanos[i];
      float dn = dot(dir, pl.xyz);
      if (dn > 1e-4) {
        float t = (pl.w - dot(pos, pl.xyz)) / dn;
        if (t < tMin) { tMin = t; nHit = pl.xyz; }
      }
    }
    // inclusões: pontinhos escuros (cristais) e claros (nuvens) que o raio atravessa
    if (uIncl > 0.0) {
      for (int k = 0; k < ${INCLUSOES.length}; k++) {
        vec4 inc = INC[k];
        float r = 0.075 * smoothstep(inc.w, inc.w + 0.2, uIncl) * (0.6 + 0.4 * uIncl);
        if (r <= 0.0) continue;
        float tt = clamp(dot(inc.xyz - pos, dir), 0.0, tMin);
        float dd = length(pos + dir * tt - inc.xyz);
        float m = 1.0 - smoothstep(r * 0.55, r, dd);
        if (mod(float(k), 2.0) < 0.5) thr *= 1.0 - 0.92 * m;
        else { cor += thr * m * 0.35; thr *= 1.0 - 0.5 * m; }
      }
    }
    pos += dir * tMin;
    thr *= exp(-(uAbs + uAmarelo * vec3(0.0, 0.09, 0.42)) * tMin);   // pedra de cor (e o amarelado da cor K)
    // saída por canal: vermelho e azul refratam em ângulos diferentes (o verde fica entre os dois)
    vec3 oR = refract(dir, -nHit, uIor.r);
    vec3 oG = refract(dir, -nHit, uIor.g);
    vec3 oB = refract(dir, -nHit, uIor.b);
    bool vR = dot(oR, oR) > 0.0, vG = dot(oG, oG) > 0.0, vB = dot(oB, oB) > 0.0;
    if (vR || vB) {
      vec3 eR = vR ? amb(oR) : vec3(0.0);
      vec3 eB = vB ? amb(oB) : vec3(0.0);
      vec3 fr3 = vec3(F0) + (1.0 - F0) * pow(1.0 - clamp(vec3(dot(oR, nHit), dot(oG, nHit), dot(oB, nHit)), 0.0, 1.0), vec3(5.0));
      if (vR) { cor.r += thr.r * (1.0 - fr3.r) * eR.r; thr.r *= fr3.r; }
      if (vG) { float eg = vR && vB ? 0.5 * (eR.g + eB.g) : (vR ? eR.g : eB.g); cor.g += thr.g * (1.0 - fr3.g) * eg; thr.g *= fr3.g; }
      if (vB) { cor.b += thr.b * (1.0 - fr3.b) * eB.b; thr.b *= fr3.b; }
    }
    if (max(thr.r, max(thr.g, thr.b)) < 0.04) break;
    dir = reflect(dir, nHit);
  }
  cor += thr * amb(dir) * 0.75;
  return cor;
}

vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }

void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(vObj - uCamObj);
  if (dot(N, V) > 0.0) N = normalize(N - V * dot(N, V) * 1.02);
  vec3 Ne = normalize(uObjToEnv * N);
  vec3 Ve = normalize(uObjToEnv * V);
  float fr = pow(1.0 - clamp(-dot(N, V), 0.0, 1.0), 3.0);

  // ---- pedra bruta: casca fosca, cinza-oliva, grão de lixa e marcas triangulares ----
  float g1 = ruido(vBru * 9.0);
  float g2 = ruido(vBru * 46.0);
  float g3 = ruido(vBru * 140.0);
  vec3 alb = mix(vec3(0.27, 0.27, 0.25), vec3(0.42, 0.41, 0.37), g1) * (0.80 + 0.24 * g2 + 0.14 * g3);
  vec3 irr = irradiancia(Ne);
  vec3 bruta = alb * irr + vec3(0.50, 0.51, 0.49) * fr * 0.30 * irr;   // borda cerosa
  bruta += min(ambiente(reflect(Ve, Ne)), vec3(1.2)) * 0.02;
  // a pré-forma (já desbastada) fica um pouco mais clara que a casca
  bruta *= 1.0 + 0.22 * uDesbaste;

  // ---- faceta cortada, ainda sem polimento: cinza claro acetinado, riscos da serra ----
  float risco = ruido(vObj * vec3(220.0, 6.0, 220.0) + vOrdem * 3.1);
  vec3 albC = vec3(0.66, 0.67, 0.69) * (0.92 + 0.10 * risco + 0.04 * g2);
  vec3 cortada = albC * irr * 0.95 + min(ambiente(reflect(Ve, Ne)), vec3(3.0)) * 0.16 + vec3(0.6) * fr * 0.12;

  vec3 cor = mix(bruta, cortada, vCorte * uDesbaste);

  // ---- polimento: cada faceta vira espelho num tempo levemente diferente ----
  float sorteio = fract(sin((vOrdem + 3.0) * 78.233) * 43758.5453);
  float pol = clamp(uPolish * 1.8 - sorteio * 0.8, 0.0, 1.0);
  if (pol > 0.0) {
    vec3 j = joia(vObj, N, V);
    cor = mix(cor, j, pol * pol * (3.0 - 2.0 * pol));
  }

  // ---- traço de cobre na faceta que está sendo cortada ----
  float w = fwidth(vBorda);
  float linha = 1.0 - smoothstep(w * 0.6, w * 1.9, vBorda);
  float guia = vCorte * (1.0 - uPolish) * 0.55;
  cor = mix(cor, uCobre * 0.55, linha * guia);
  cor += uCobre * vFlash * (0.30 + linha * 3.0);

  cor = aces(cor * uExpo);
  gl_FragColor = vec4(pow(cor, vec3(1.0 / 2.2)), 1.0);
}
`;

// ---------- metal do anel: o mesmo estúdio refletido, mais a sala clara (papel) ----------
// uAbre dobra as garras para fora em volta de um pivô (só nas peças de garra)
export const metalVert = /* glsl */ `
uniform float uAbre;
uniform vec2 uPivo;      // (raio, altura) do ponto onde a garra dobra, no plano local da garra
attribute float aDobra;  // 0 = não dobra, 1 = dobra inteira
varying vec3 vPw;
varying vec3 vNw;
void main(){
  vec3 p = position;
  vec3 n = normal;
  float a = -uAbre * aDobra * 0.95;
  if (a != 0.0) {
    float c = cos(a), s = sin(a);
    vec2 q = p.xy - uPivo;
    p.xy = uPivo + vec2(c * q.x - s * q.y, s * q.x + c * q.y);
    n.xy = vec2(c * n.x - s * n.y, s * n.x + c * n.y);
  }
  vec4 w = modelMatrix * vec4(p, 1.0);
  vPw = w.xyz;
  vNw = normalize(mat3(modelMatrix) * n);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
export const metalFrag = /* glsl */ `
precision highp float;
uniform mat3 uMundoEnv;
uniform vec3 uMetal;     // F0 do metal (cor)
uniform float uRugo;
uniform float uExpo;
uniform float uSala;     // quanto do papel claro da sala aparece no reflexo
// "do desenho ao anel": cera verde, metal bruto da fundição e o nível da cera enchendo o molde
uniform float uCera;
uniform float uBruto;
uniform float uNivel;    // altura (mundo) até onde o metal/cera já existe
varying vec3 vPw;
varying vec3 vNw;
${ambienteGLSL}
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
float hm(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main(){
  if (vPw.y > uNivel) discard;
  vec3 N = normalize(vNw);
  vec3 V = normalize(vPw - cameraPosition);
  if (dot(N, V) > 0.0) N = normalize(N - V * dot(N, V) * 1.02);
  vec3 R = reflect(V, N);
  vec3 Re = normalize(uMundoEnv * R);
  vec3 Ne = normalize(uMundoEnv * N);
  float ci = clamp(-dot(V, N), 0.0, 1.0);
  vec3 F = uMetal + (1.0 - uMetal) * pow(1.0 - ci, 5.0);
  // sala: papel quente em volta, mais escuro embaixo (a mesa)
  vec3 sala = vec3(0.78, 0.75, 0.70) * (0.55 + 0.45 * smoothstep(-0.6, 0.7, Re.y)) * uSala;
  vec3 esp = ambiente(Re) + sala;
  vec3 dif = irradiancia(Ne) * 1.3 + sala * 0.8;
  vec3 cor = F * mix(esp, dif, uRugo);
  if (uBruto > 0.0) {
    // metal saído do gesso: fosco, escuro, com grão de areia
    float g = hm(floor(vPw * 90.0)) * 0.6 + hm(floor(vPw * 23.0)) * 0.4;
    vec3 base = mix(vec3(0.16, 0.14, 0.12), uMetal * 0.5, 0.45) * (0.55 + 0.6 * g);
    vec3 bruto = base * (irradiancia(Ne) * 0.75 + sala * 0.18) + uMetal * min(ambiente(Re), vec3(2.0)) * 0.025;
    cor = mix(cor, bruto, uBruto);
  }
  if (uCera > 0.0) {
    // cera de modelagem: verde, fosca, com um brilho leve de parafina
    vec3 verde = vec3(0.07, 0.2, 0.11);
    float envolve = clamp(dot(Ne, normalize(vec3(-0.4, 0.8, 0.5))) * 0.5 + 0.5, 0.0, 1.0);
    vec3 cera = verde * (irradiancia(Ne) * 0.9 + sala * 0.35 + 0.35 * envolve);
    cera += vec3(0.05) * min(ambiente(Re), vec3(2.0)) * (0.04 + 0.96 * pow(1.0 - ci, 5.0));
    cor = mix(cor, cera, uCera);
  }
  cor = aces(cor * uExpo);
  gl_FragColor = vec4(pow(cor, vec3(1.0 / 2.2)), 1.0);
}
`;

// sombra macia + manchas de fogo projetadas na "mesa"
export const sombraVert = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
export const sombraFrag = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uForca;
uniform float uFogo;
uniform float uGiro;
vec3 hsv(float h){ return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
void main(){
  float r = length(vUv);
  float a = smoothstep(1.0, 0.0, r);
  a = a * a * uForca;
  // pontinhos de fogo que a pedra joga na mesa; giram com a luz
  float ang = atan(vUv.y, vUv.x) + uGiro * 0.35;
  vec2 pc = vec2(ang * 7.0, r * 16.0);
  vec2 cel = floor(pc);
  vec2 f = fract(pc) - 0.5;
  float hh = fract(sin(dot(cel, vec2(127.1, 311.7))) * 43758.5453);
  float tam = 0.12 + 0.18 * fract(hh * 13.7);
  float pt = (1.0 - smoothstep(tam * 0.3, tam, length(f * vec2(1.6, 1.0)))) * step(0.9, hh);
  float anel = smoothstep(0.2, 0.32, r) * smoothstep(0.62, 0.4, r);
  float pontos = pt * anel * uFogo;
  vec3 c = hsv(fract(hh * 5.3 + uGiro * 0.05));
  gl_FragColor = vec4(mix(vec3(0.16, 0.13, 0.11), c, min(pontos * 2.0, 1.0)), max(a, pontos * 0.42));
}
`;
