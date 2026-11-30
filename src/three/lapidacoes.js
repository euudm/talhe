import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';

// Lapidação princesa: pedra quadrada definida só por planos (n·x <= d).
// Os mesmos planos vão para o shader (o raio quica dentro deles), então o fogo é calculado igual ao do brilhante.
// Medidas casadas com a cabeça de garras: cantos a ~1,06 do centro na altura da cinta (y = 0,279).
export function planosPrincesa() {
  const a = 0.75;                 // meia largura do quadrado
  const yGt = 0.30, yGb = 0.26;   // cinta (topo e base)
  const yT = 0.5;                 // mesa
  const t = 0.62 * a;             // meia largura da mesa
  const prof = 0.66;              // profundidade do pavilhão
  const yC = yGb - prof;          // culet
  const P = [];
  const add = (n, ponto) => { n.normalize(); P.push(new THREE.Vector4(n.x, n.y, n.z, n.dot(ponto))); };

  add(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, yT, 0));                       // mesa
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {                          // cinta: 4 lados retos
    add(new THREE.Vector3(x, 0, z), new THREE.Vector3(x * a, 0, z * a));
  }
  // coroa e pavilhão em 16 azimutes: cada um ajustado para fechar na mesa e na cinta niveladas
  for (let i = 0; i < 16; i++) {
    const az = (i / 16) * Math.PI * 2;
    const dir = new THREE.Vector3(Math.cos(az), 0, Math.sin(az));
    const m = Math.max(Math.abs(dir.x), Math.abs(dir.z));
    const borda = a / m;                         // distância até a borda do quadrado nesse azimute
    const run = (a - t) / m;
    const varia = i % 2 ? 1.05 : 0.95;           // alterna a inclinação: é isso que desenha os "chevrons"
    const beta = Math.atan2((yT - yGt) * varia, run);
    add(new THREE.Vector3(dir.x * Math.sin(beta), Math.cos(beta), dir.z * Math.sin(beta)), dir.clone().multiplyScalar(borda).setY(yGt));
    const alfa = Math.atan2(prof * (i % 2 ? 0.97 : 1.03), borda);
    add(new THREE.Vector3(dir.x * Math.sin(alfa), -Math.cos(alfa), dir.z * Math.sin(alfa)), new THREE.Vector3(0, yC, 0));
  }
  return P;
}

// vértices = interseções de 3 planos que ficam dentro de todos; o casco convexo vira a malha
export function geometriaPrincesa(planos, np) {
  const pts = [];
  const n = planos.map((p) => new THREE.Vector3(p.x, p.y, p.z));
  const m = new THREE.Matrix3();
  for (let i = 0; i < planos.length; i++) for (let j = i + 1; j < planos.length; j++) for (let k = j + 1; k < planos.length; k++) {
    m.set(n[i].x, n[i].y, n[i].z, n[j].x, n[j].y, n[j].z, n[k].x, n[k].y, n[k].z);
    if (Math.abs(m.determinant()) < 1e-6) continue;
    const v = new THREE.Vector3(planos[i].w, planos[j].w, planos[k].w).applyMatrix3(m.clone().invert());
    if (planos.every((p) => p.x * v.x + p.y * v.y + p.z * v.z <= p.w + 1e-5)) pts.push(v);
  }
  const geo = new ConvexGeometry(pts);
  const c = geo.attributes.position.count;
  // atributos que o shader da pedra espera (já cortada e polida: sem transição)
  geo.setAttribute('aPre', geo.attributes.position.clone());
  geo.setAttribute('aBru', geo.attributes.position.clone());
  geo.setAttribute('aPreN', geo.attributes.normal.clone());
  geo.setAttribute('aBruN', geo.attributes.normal.clone());
  geo.setAttribute('aOrdem', new THREE.BufferAttribute(new Float32Array(c).fill(0), 1));
  geo.setAttribute('aBorda', new THREE.BufferAttribute(new Float32Array(c).fill(1), 1));
  if (geo.attributes.uv) geo.deleteAttribute('uv');
  geo.computeBoundingSphere();
  // o shader tem um número fixo de planos: completa repetindo a mesa (plano repetido não muda nada)
  const lista = planos.slice(0, np);
  while (lista.length < np) lista.push(planos[0].clone());
  return { geo, planos: lista };
}
