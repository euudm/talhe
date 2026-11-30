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
  const g = new THREE.LatheGeometry(pts, seg);
  g.rotateX(Math.PI / 2);                  // círculo no plano XY, eixo em z
  g.deleteAttribute('uv');
  return g;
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
  return mergeGeometries([tubo, ponta, base]);
}

function argola(raio, tubo, y) {
  const g = new THREE.TorusGeometry(raio, tubo, 8, 72);
  g.rotateX(Math.PI / 2);
  g.translate(0, y, 0);
  g.deleteAttribute('uv');
  return g;
}

// cabeça de 4 garras + cesto, para uma pedra de raio 1 (escala pelo grupo)
function cabeca(geoGarra, geoCesto, mat) {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(geoGarra, mat);
    m.rotation.y = Math.PI / 4 + (i * Math.PI) / 2;
    g.add(m);
  }
  g.add(new THREE.Mesh(geoCesto, mat));
  return g;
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
  const cab = cabeca(geoGarra, geoCesto, matMetal);
  solitario.add(cab);

  // ---- três pedras: duas laterais de 0,55 com cabeça própria ----
  const laterais = new THREE.Group();
  const sLat = 0.55;
  const phi = 0.52;                       // ângulo no aro a partir do topo: encostadas na pedra do meio
  const dist = MED.ri + MED.esp + (-MED.culet) * sLat + 0.06;
  for (const lado of [-1, 1]) {
    const piv = new THREE.Group();
    piv.position.set(Math.sin(phi) * dist * lado, MED.yc + Math.cos(phi) * dist, 0);
    piv.rotation.z = -phi * lado;
    piv.scale.setScalar(sLat);
    piv.add(cabeca(geoGarra, geoCesto, matMetal));
    const gema = criarGema();
    piv.add(gema);
    piv.userData.base = sLat;
    laterais.add(piv);
  }
  solitario.add(laterais);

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

  return { solitario, laterais, aparador, cabecaPrincipal: cab, PIVO };
}
