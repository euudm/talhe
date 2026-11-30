// Gera o brilhante redondo de 57 facetas e os dois estados anteriores a ele:
//  - "pre" (pré-forma): cada faceta estufada como almofada; o corte achata a almofada
//  - "bruta": a pré-forma empurrada para fora até virar um octaedro arredondado e irregular
// Tudo sai em Float32Array (transferível), sem índice: cada faceta tem seus próprios vértices.

const D2R = Math.PI / 180;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// ---------- ruído de valor 3D (determinístico) ----------
function hash(x, y, z) {
  let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
const sstep = (t) => t * t * (3 - 2 * t);
function noise(p) {
  const xi = Math.floor(p[0]), yi = Math.floor(p[1]), zi = Math.floor(p[2]);
  const xf = sstep(p[0] - xi), yf = sstep(p[1] - yi), zf = sstep(p[2] - zi);
  const l = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash(xi + dx, yi + dy, zi + dz);
  return l(
    l(l(c(0, 0, 0), c(1, 0, 0), xf), l(c(0, 1, 0), c(1, 1, 0), xf), yf),
    l(l(c(0, 0, 1), c(1, 0, 1), xf), l(c(0, 1, 1), c(1, 1, 1), xf), yf),
    zf,
  ) * 2 - 1;
}
function fbm(p, oct = 4) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += a * noise(mul(p, f)); f *= 2.03; a *= 0.5; }
  return s;
}

function gerar(N) {
  // ---------- proporções (corte ideal aproximado, raio da cinta = 1) ----------
  const rt = 0.56;                       // mesa 56% do diâmetro
  const g = 0.016;                       // meia espessura da cinta
  const yT = g + (1 - rt) * Math.tan(34.5 * D2R);   // coroa 34,5°
  const yC = -g - Math.tan(40.75 * D2R);            // pavilhão 40,75°
  const c22 = Math.cos(22.5 * D2R);
  const rs = rt * c22 + 0.5 * (1 - rt * c22);       // estrelas com 50%
  const rl = 0.78;                                  // meias inferiores com 78%
  const dy = -(yT + yC) / 2;                        // centraliza a altura
  const P = (r, a, y) => [r * Math.cos(a * D2R), y + dy, r * Math.sin(a * D2R)];

  const T = [], S = [], L = [], G = [], Gb = [];
  for (let j = 0; j < 8; j++) {
    const a = 45 * j;
    T[j] = P(rt, a, yT);
    const m = rs * c22;                                     // altura que deixa o bezel plano
    S[j] = P(rs, a + 22.5, yT + ((m - rt) / (1 - rt)) * (g - yT));
    const ml = rl * c22;                                    // altura que deixa o pavilhão plano
    L[j] = P(rl, a + 22.5, yC + ml * (-g - yC));
  }
  for (let k = 0; k < 16; k++) { G[k] = P(1, 22.5 * k, g); Gb[k] = P(1, 22.5 * k, -g); }
  const C = [0, yC + dy, 0];
  const w = (i, n) => ((i % n) + n) % n;

  // ordem de corte: mesa, coroa (bezéis, estrelas, cinta superior), pavilhão (principais, cinta inferior)
  const seq = [0, 4, 2, 6, 1, 5, 3, 7];
  const facetas = [];
  const push = (verts, tipo, ordem) => facetas.push({ verts, tipo, ordem });
  let n = 0;
  push(T.slice(), 'mesa', n++);
  seq.forEach((j) => push([T[j], S[w(j - 1, 8)], G[2 * j], S[j]], 'bezel', n++));
  seq.forEach((j) => push([T[j], T[w(j + 1, 8)], S[j]], 'estrela', n++));
  seq.forEach((j) => {
    push([S[j], G[2 * j], G[2 * j + 1]], 'cinta superior', n++);
    push([S[j], G[2 * j + 1], G[w(2 * j + 2, 16)]], 'cinta superior', n++);
  });
  seq.forEach((j) => push([C, L[w(j - 1, 8)], Gb[2 * j], L[j]], 'pavilhão', n++));
  seq.forEach((j) => {
    push([L[j], Gb[2 * j], Gb[2 * j + 1]], 'cinta inferior', n++);
    push([L[j], Gb[2 * j + 1], Gb[w(2 * j + 2, 16)]], 'cinta inferior', n++);
  });
  for (let k = 0; k < 16; k++) push([G[k], G[w(k + 1, 16)], Gb[w(k + 1, 16)], Gb[k]], 'cinta', -1);

  const O = [0, 0.1, 0];   // ponto interno de referência

  // ---------- prepara cada faceta: normal, plano, arestas ----------
  for (const f of facetas) {
    let c = [0, 0, 0];
    f.verts.forEach((v) => { c = add(c, v); });
    c = mul(c, 1 / f.verts.length);
    let nn = [0, 0, 0];
    f.verts.forEach((v, i) => { nn = add(nn, cross(v, f.verts[(i + 1) % f.verts.length])); });
    nn = norm(nn);
    if (dot(nn, sub(c, O)) < 0) { nn = mul(nn, -1); f.verts.reverse(); }
    f.c = c; f.n = nn; f.d = dot(nn, c);
    f.arestas = f.verts.map((a, i) => {
      const b = f.verts[(i + 1) % f.verts.length];
      const dir = norm(sub(b, a));
      let m = norm(cross(nn, dir));
      if (dot(m, sub(c, a)) < 0) m = mul(m, -1);
      return { a, m };
    });
    f.inraio = Math.min(...f.arestas.map((e) => dot(sub(c, e.a), e.m)));
    f.b0 = f.arestas.reduce((s, e) => s * dot(sub(c, e.a), e.m), 1);
    f.altura = f.ordem < 0 ? 0 : 0.34 * f.inraio;
  }

  // ---------- pedra bruta: octaedro arredondado, levemente torto, com ruído ----------
  const ang = 0.35, ang2 = 0.22;
  const ca = Math.cos(ang), sa = Math.sin(ang), cb = Math.cos(ang2), sb = Math.sin(ang2);
  const girar = (d) => {
    const x1 = d[0] * ca - d[1] * sa, y1 = d[0] * sa + d[1] * ca;
    return [x1, y1 * cb - d[2] * sb, y1 * sb + d[2] * cb];
  };
  const bruta = (q) => {
    const v = sub(q, O);
    const l = len(v);
    const d = mul(v, 1 / l);
    const e = girar(d);
    const p = 1.3;
    const oct = 1 / Math.pow(Math.abs(e[0]) ** p + Math.abs(e[1]) ** p + Math.abs(e[2]) ** p, 1 / p);
    let R = 1.34 * oct * (1 + 0.085 * fbm(mul(d, 1.7), 3) + 0.028 * fbm(add(mul(d, 5.5), [3.1, 7.7, 1.3]), 3));
    const m = l + 0.07;
    const k = 0.12;                          // máximo suave: nunca entra na pré-forma
    const h = Math.max(k - Math.abs(R - m), 0) / k;
    R = Math.max(R, m) + h * h * k * 0.25;
    return add(O, mul(d, R));
  };

  // ---------- subdivide e calcula os atributos por vértice ----------
  const tris = [];   // { f, p:[3 vértices de corte] }
  for (const f of facetas) {
    for (let i = 0; i < f.verts.length; i++) {
      const A = f.c, B = f.verts[i], Cc = f.verts[(i + 1) % f.verts.length];
      const pt = (a, b) => add(A, add(mul(sub(B, A), a / N), mul(sub(Cc, A), b / N)));
      for (let a = 0; a < N; a++) {
        for (let b = 0; b < N - a; b++) {
          tris.push({ f, p: [pt(a, b), pt(a + 1, b), pt(a, b + 1)] });
          if (a + b < N - 1) tris.push({ f, p: [pt(a + 1, b), pt(a + 1, b + 1), pt(a, b + 1)] });
        }
      }
    }
  }

  const chave = (v) => `${Math.round(v[0] * 1e5)},${Math.round(v[1] * 1e5)},${Math.round(v[2] * 1e5)}`;
  const cache = new Map();
  const dados = (f, p) => {
    const k = f.ordem + '|' + chave(p);
    let r = cache.get(k);
    if (r) return r;
    const ds = f.arestas.map((e) => Math.max(0, dot(sub(p, e.a), e.m)));
    const bolha = Math.pow(Math.min(1, ds.reduce((s, x) => s * x, 1) / f.b0), 0.55);
    const pre = add(p, mul(f.n, f.altura * bolha));
    r = { pre, bru: bruta(pre), borda: Math.min(...ds) / f.inraio };
    cache.set(k, r);
    return r;
  };

  const nv = tris.length * 3;
  const pos = new Float32Array(nv * 3), pre = new Float32Array(nv * 3), bru = new Float32Array(nv * 3);
  const nor = new Float32Array(nv * 3), preN = new Float32Array(nv * 3), bruN = new Float32Array(nv * 3);
  const ordem = new Float32Array(nv), borda = new Float32Array(nv);

  const accPre = new Map(), accBru = new Map();
  const acumula = (mapa, k, v) => { const a = mapa.get(k); if (a) { a[0] += v[0]; a[1] += v[1]; a[2] += v[2]; } else mapa.set(k, v.slice()); };

  const infos = tris.map((t) => t.p.map((p) => dados(t.f, p)));
  tris.forEach((t, i) => {
    const d = infos[i];
    const np = cross(sub(d[1].pre, d[0].pre), sub(d[2].pre, d[0].pre));
    const nb = cross(sub(d[1].bru, d[0].bru), sub(d[2].bru, d[0].bru));
    d.forEach((x) => {
      acumula(accPre, t.f.ordem + '|' + chave(x.pre), np);
      acumula(accBru, chave(x.bru), nb);
    });
  });

  let o = 0;
  tris.forEach((t, i) => {
    const d = infos[i];
    for (let v = 0; v < 3; v++, o++) {
      const p = t.p[v], x = d[v];
      const npn = norm(accPre.get(t.f.ordem + '|' + chave(x.pre)));
      const nbn = norm(accBru.get(chave(x.bru)));
      pos.set(p, o * 3); pre.set(x.pre, o * 3); bru.set(x.bru, o * 3);
      nor.set(t.f.n, o * 3); preN.set(npn, o * 3); bruN.set(nbn, o * 3);
      ordem[o] = t.f.ordem; borda[o] = x.borda;
    }
  });

  const planos = new Float32Array(facetas.length * 4);
  facetas.forEach((f, i) => { planos.set([f.n[0], f.n[1], f.n[2], f.d], i * 4); });

  const nomes = facetas.filter((f) => f.ordem >= 0).sort((a, b) => a.ordem - b.ordem).map((f) => f.tipo);

  return { pos, pre, bru, nor, preN, bruN, ordem, borda, planos, nomes, altura: yT - yC };
}

self.onmessage = (e) => {
  const t0 = performance.now();
  const r = gerar(e.data?.N ?? 7);
  r.ms = performance.now() - t0;
  self.postMessage(r, [r.pos.buffer, r.pre.buffer, r.bru.buffer, r.nor.buffer, r.preN.buffer, r.bruN.buffer, r.ordem.buffer, r.borda.buffer, r.planos.buffer]);
};
