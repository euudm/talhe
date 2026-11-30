import '@fontsource/instrument-serif/latin-400.css';
import '@fontsource/instrument-serif/latin-400-italic.css';
import '@fontsource-variable/geologica';
import '@fontsource-variable/azeret-mono';
import './style.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const faixa = (p, a, b) => clamp01((p - a) / (b - a));
const suave = (t) => t * t * (3 - 2 * t);
// interpola por chaves [[p, v], ...] com transição suave entre elas
const chaves = (p, ks) => {
  if (p <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) {
    if (p <= ks[i][0]) return ks[i - 1][1] + (ks[i][1] - ks[i - 1][1]) * suave(faixa(p, ks[i - 1][0], ks[i][0]));
  }
  return ks[ks.length - 1][1];
};

const mmCel = matchMedia('(max-width: 900px)');
const toque = matchMedia('(pointer: coarse)').matches;
const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = new URLSearchParams(location.search);

document.body.classList.add('carregando');
const carga = (v) => {
  $('.js-carga').textContent = Math.round(v);
  $('.loader-risco i').style.setProperty('--p', v / 100);
};

// ---------- rolagem suave (só desktop com mouse) ----------
let lenis = null;
if (!toque && !reduzido) {
  lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.9 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
  window.__lenis = lenis; // usado nos testes com Playwright
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const alvo = a.getAttribute('href').length > 1 && $(a.getAttribute('href'));
  if (!alvo) return;
  e.preventDefault();
  const y = alvo.id === 'inicio' ? 0 : alvo.getBoundingClientRect().top + scrollY;
  if (lenis) lenis.scrollTo(y, { duration: 1.6 });
  else scrollTo({ top: y, behavior: reduzido ? 'auto' : 'smooth' });
});

// ---------- WebGL? ----------
function temWebGL() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}
const comGL = temWebGL() && !params.has('lite');
if (!comGL) document.body.classList.add('sem-webgl');

const fontes = Promise.race([
  Promise.all([
    document.fonts.load("400 60px 'Instrument Serif'"),
    document.fonts.load("italic 400 60px 'Instrument Serif'"),
    document.fonts.load("400 16px 'Geologica Variable'"),
    document.fonts.load("400 12px 'Azeret Mono Variable'"),
  ]),
  new Promise((ok) => setTimeout(ok, 3500)),
]);

// ---------- configurador (estado da escolha) ----------
const NOMES = {
  modelo: { solitario: 'Solitário 4 garras', seis: 'Solitário 6 garras', halo: 'Halo', meia: 'Meia aliança', aparador: 'Solitário com aparador' },
  metal: { branco: 'ouro branco 18k', amarelo: 'ouro amarelo 18k', rose: 'ouro rosé 18k' },
  pedra: { diamante: 'diamante', esmeralda: 'esmeralda', safira: 'safira', rubi: 'rubi', aguamarinha: 'água-marinha', ametista: 'ametista', morganita: 'morganita' },
  lapidacao: { redonda: 'redonda', oval: 'oval', princesa: 'princesa' },
  quilate: { '0.5': '0,5 ct', '1.0': '1 ct', '1.5': '1,5 ct' },
};
const escolha = { modelo: 'solitario', metal: 'branco', pedra: 'diamante', lapidacao: 'redonda', quilate: '1.0', acabamento: 'polido', aro: '16', gravacao: '' };
const zap = (txt) => `https://wa.me/?text=${encodeURIComponent(txt)}`;
// numeração brasileira de aro
const selAro = $('.js-aro');
for (let n = 10; n <= 30; n++) selAro.add(new Option(`nº ${n}`, String(n), n === 16, n === 16));
function atualizarEscolha() {
  const e = escolha;
  const princesa6 = e.modelo === 'seis' && e.lapidacao === 'princesa';
  const modelo = princesa6 ? 'Solitário 4 garras (a princesa pede garras nos cantos)' : NOMES.modelo[e.modelo];
  const frase = `${modelo} em ${NOMES.metal[e.metal]}${e.acabamento === 'escovado' ? ' escovado' : ''}, ${NOMES.pedra[e.pedra]} ${NOMES.lapidacao[e.lapidacao]} de ${NOMES.quilate[e.quilate]}.`;
  $('.js-resumo').textContent = frase;
  const extra = [`Aro nº ${e.aro}.`, e.gravacao.trim() ? `Gravação: "${e.gravacao.trim()}".` : ''].filter(Boolean).join(' ');
  $('.js-zap').href = zap(`Olá, Talhe! Montei um anel no site e quero um orçamento: ${frase} ${extra}`);
  zonaCfg = null;   // força reaplicar no próximo aplicar()
  aplicar();
}
// a escolha do visitante só vale do configurador para baixo; antes disso o anel é o da bancada
const PADRAO = { metal: 'branco', pedra: 'diamante', lapidacao: 'redonda', quilate: '1.0', acabamento: 'polido' };
let zonaCfg = null;
function configurarPorZona(z) {
  const minha = z === 'monte' || z === 'visita';
  if (zonaCfg === minha) return;
  zonaCfg = minha;
  const e = minha ? escolha : PADRAO;
  pedra?.configurar({ metal: e.metal, pedra: e.pedra, lapidacao: e.lapidacao, quilate: e.quilate, acabamento: e.acabamento });
}
const lerCampo = (e) => {
  if (!e.target.name) return;
  escolha[e.target.name] = e.target.value;
  atualizarEscolha();
};
$('.monte-painel').addEventListener('change', lerCampo);
$('.monte-painel').addEventListener('input', (e) => { if (e.target.name === 'gravacao') lerCampo(e); });
$('.js-zap-visita').href = zap('Olá, Talhe! Quero marcar uma visita ao ateliê.');

// ---------- jornada: progresso 0..1 -> pedra + textos ----------
// a jornada é a lapidação (I a IV); os 4 Cs e o engaste têm seções próprias
const K = 1;
const k = (v) => v * K;
const BATIDAS = [
  ['.b-intro', -1, 0, k(0.08), k(0.12)],
  ['.b-desbaste', k(0.13), k(0.16), k(0.27), k(0.30)],
  ['.b-mesa', k(0.31), k(0.335), k(0.39), k(0.41)],
  ['.b-coroa', k(0.415), k(0.435), k(0.52), k(0.54)],
  ['.b-pavilhao', k(0.545), k(0.565), k(0.64), k(0.665)],
  ['.b-polimento', k(0.69), k(0.73), 2, 3],
].map(([s, a, b, c, d]) => ({ el: $(s), a, b, c, d, vis: null }));
const ENGASTE = { el: $('.b-engaste'), vis: null };

const facetDe = (p) => chaves(p, [[0.32, 0], [0.39, 1], [0.425, 1], [0.525, 33], [0.555, 33], [0.655, 57]]);

// pose do anel inteiro na tela (desktop: à direita; celular: faixa de cima)
// cel: [centro do anel em fração da altura da tela, a partir do topo; altura do anel em fração da tela]
function poseAnel(pedra, { escalaMax = 0.56, lado = 0.36, alturaUtil = 0.8, cel = [0.43, 0.4] } = {}) {
  const H = pedra.meiaAltura(), W = pedra.meiaLargura();
  const M = pedra.MED;
  const alto = 0.62 - M.fundo;                   // altura do anel (topo da pedra até o fundo do aro)
  const centro = (0.62 + M.fundo) / 2;            // centro vertical do anel, no espaço da pedra
  if (mmCel.matches) {
    const baixa = innerHeight < 720;
    const esc = Math.min(escalaMax, (cel[1] * (baixa ? 0.9 : 1) * 2 * H) / alto);
    const yCel = H * (1 - 2 * cel[0]);
    return { x: 0, y: yCel - centro * esc, escala: esc };
  }
  const esc = Math.min(escalaMax, (2 * H * alturaUtil) / alto);
  return { x: W * lado, y: -centro * esc - 0.05, escala: esc };
}

function estadoJornada(p) {
  const pS = Math.min(1, p / K);                  // progresso da lapidação
  const cel = mmCel.matches;
  // celular: a pedra ocupa a faixa livre entre o contador (topo) e o texto (base)
  const H = pedra ? pedra.meiaAltura() : 3.6;
  const baixa = innerHeight < 720;
  const faixaCel = (baixa ? 0.36 : 0.40) * 2 * H;
  const yCel = H * (1 - 2 * (baixa ? 0.40 : 0.37));
  const escB = Math.min(1.05, faixaCel / 2.9), escP = Math.min(1.4, faixaCel / 2.05);
  const e = {
    desbaste: faixa(pS, 0.12, 0.30),
    facet: facetDe(pS),
    polish: faixa(pS, 0.69, 0.84),
    inclina: chaves(pS, [[0.1, 0.3], [0.3, 0.5], [0.34, 0.8], [0.53, 0.72], [0.56, -0.62], [0.66, -0.55], [0.74, 1.08]]),
    giroVel: chaves(pS, [[0.3, 0.2], [0.34, 0.1], [0.66, 0.1], [0.76, 0.07]]),
    x: cel ? 0 : chaves(pS, [[0.1, 1.25], [0.3, 1.05], [0.66, 1.0], [0.76, 0.35]]),
    y: cel ? yCel : chaves(pS, [[0.66, 0.05], [0.76, 0.12]]),
    escala: cel ? chaves(pS, [[0.1, escB], [0.3, escB * 1.25], [0.7, escB * 1.25], [0.8, escP]]) : chaves(pS, [[0.1, 1.0], [0.3, 1.18], [0.68, 1.18], [0.8, 1.42]]),
    anel: 0, abre: 1, halo: 0, meia: 0, apar: 0, seis: 0, luzParede: 1,
    ...CS_IDEAL,
  };
  return e;
}

// ---------- V · os 4 Cs ----------
const CS_IDEAL = { amarelo: 0, incl: 0, ct4: 1, pav: 1, lupa: 0 };
const CS = ['cor', 'pureza', 'quilate', 'corte'];
const csValor = { cor: 0, pureza: 0, quilate: 0.34, corte: 0 };
const csMexido = { cor: false, pureza: false, quilate: false, corte: false };
const CORES = ['D', 'E', 'F', 'G', 'H', 'I', 'J', 'K'];
const PUREZAS = ['IF', 'VVS1', 'VVS2', 'VS1', 'VS2', 'SI1', 'SI2', 'I1'];
const ctDe = (v) => 0.5 + 1.5 * v;
const notaCs = {
  cor: (v) => { const i = Math.round(v * 7); return `${CORES[i]} · ${i < 2 ? 'incolor' : i < 4 ? 'quase incolor' : i < 6 ? 'leve tom' : 'amarelada'}`; },
  pureza: (v) => { const i = Math.round(v * 7); return `${PUREZAS[i]} · ${i === 0 ? 'sem marcas na lupa' : i < 3 ? 'marcas difíceis de achar' : i < 5 ? 'marcas pequenas' : i < 7 ? 'marcas visíveis na lupa' : 'marcas a olho nu'}`; },
  quilate: (v) => { const ct = ctDe(v); return `${ct.toFixed(2).replace('.', ',')} ct · ${(6.5 * Math.cbrt(ct / 1.02)).toFixed(1).replace('.', ',')} mm`; },
  corte: (v) => (v < -0.25 ? 'raso · a luz vaza pelo fundo' : v > 0.25 ? 'fundo · a luz escapa pelos lados' : 'excelente · a luz volta pela mesa'),
};
const elsPasso = $$('.c-passo').map((el, i) => ({ el, i, vis: null }));
const elsRange = Object.fromEntries($$('.js-c').map((el) => [el.dataset.c, el]));
const elsNota = Object.fromEntries($$('.js-nota').map((el) => [el.dataset.c, el]));
let passoCs = -1;
// sem mexer na régua, a rolagem demonstra sozinha: vai ao pior e volta ao ideal
const autoCs = {
  cor: (t) => Math.sin(Math.PI * t),
  pureza: (t) => Math.sin(Math.PI * t),
  quilate: (t) => 0.34 + 0.66 * Math.sin(Math.PI * t),
  corte: (t) => Math.sin(2 * Math.PI * t) * 0.9,
};
function passosCs(pcs) {
  const cel = mmCel.matches;
  const n = Math.min(3, Math.floor(pcs * 4));
  elsPasso.forEach((b) => {
    const a = b.i / 4, z = (b.i + 1) / 4;
    const ent = b.i === 0 ? 1 : faixa(pcs, a, a + 0.04);
    const sai = b.i === 3 ? 0 : faixa(pcs, z - 0.04, z);
    mostra(b, ent * (1 - sai), (1 - ent) * 30 - sai * 30, cel ? '0px' : '-20%');
  });
  passoCs = n;
  const c = CS[n];
  const t = clamp01((pcs - n / 4) / 0.25);
  if (!csMexido[c]) {
    csValor[c] = autoCs[c](clamp01((t - 0.12) / 0.76));
    elsRange[c].value = csValor[c];
  }
  elsNota[c].textContent = notaCs[c](csValor[c]);
}
CS.forEach((c) => {
  elsRange[c].addEventListener('input', () => { csMexido[c] = true; csValor[c] = +elsRange[c].value; aplicar(); });
});
function estadoCs() {
  const cel = mmCel.matches;
  const H = pedra.meiaAltura(), W = pedra.meiaLargura();
  const c = CS[Math.max(0, passoCs)], v = csValor[c];
  const e = {
    desbaste: 1, facet: 57, polish: 1, anel: 0, abre: 1, halo: 0, meia: 0, apar: 0, seis: 0, luzParede: 0.55,
    x: cel ? 0 : W * 0.3, y: cel ? H * (1 - 2 * 0.36) : 0.05,
    escala: cel ? Math.min(1.0, (0.28 * 2 * H) / 2.05) : 1.08,
    inclina: 1.0, giroVel: 0.04,
    ...CS_IDEAL, lupa: 1,
    lupaR: cel ? Math.min(innerWidth * 0.2, 90) : Math.min(innerWidth, innerHeight) * 0.15,
  };
  if (c === 'cor') e.amarelo = v;
  if (c === 'pureza') e.incl = v;
  if (c === 'quilate') e.ct4 = Math.cbrt(ctDe(v) / 1.02);
  if (c === 'corte') e.pav = v >= 0 ? 1 + 0.75 * v : 1 + 0.55 * v;
  return e;
}

// ---------- VI · engaste: a pedra recua para a pose do anel, o aro sobe e as garras fecham ----------
function estadoEngaste(pe) {
  const cel = mmCel.matches;
  const H = pedra.meiaAltura(), W = pedra.meiaLargura();
  const A = poseAnel(pedra);
  const de = { x: cel ? 0 : W * 0.3, y: cel ? H * (1 - 2 * 0.36) : 0.05, escala: cel ? Math.min(1.0, (0.28 * 2 * H) / 2.05) : 1.08, inclina: 1.0 };
  const s = suave(faixa(pe, 0, 0.35));
  return {
    desbaste: 1, facet: 57, polish: 1, halo: 0, meia: 0, apar: 0, seis: 0, ...CS_IDEAL,
    x: de.x + (A.x - de.x) * s, y: de.y + (A.y - de.y) * s, escala: de.escala + (A.escala - de.escala) * s,
    inclina: de.inclina + (0.3 - de.inclina) * s, giroVel: 0.05 + 0.09 * s,
    anel: faixa(pe, 0.08, 0.42), abre: 1 - faixa(pe, 0.48, 0.82), luzParede: 0.55,
  };
}
const elGarras = $('.js-garras');
function textoEngaste(pe) {
  const ent = faixa(pe, 0.04, 0.14);
  mostra(ENGASTE, ent, (1 - ent) * 40, mmCel.matches ? '0px' : '-50%');
  const g = String(Math.round(4 * faixa(pe, 0.48, 0.82)));
  if (elGarras.textContent !== g) elGarras.textContent = g;
}

function estadoColecao(pc) {
  const A = poseAnel(pedra, { cel: [0.44, 0.38] });
  const halo = chaves(pc, [[0.28, 0], [0.38, 1], [0.6, 1], [0.7, 0]]);
  const apar = chaves(pc, [[0.62, 0], [0.74, 1]]);
  return {
    desbaste: 1, facet: 57, polish: 1, anel: 1, abre: 0, halo, meia: 0, seis: 0, apar, luzParede: 0.6, ...CS_IDEAL,
    x: A.x, y: A.y, escala: A.escala,
    inclina: 0.3 + 0.12 * apar, giroVel: 0.16,
  };
}
// modelo escolhido -> peças do anel ligadas
const pecasDo = (m) => ({ halo: +(m === 'halo'), meia: +(m === 'meia'), apar: +(m === 'aparador'), seis: +(m === 'seis') });
function estadoMonte() {
  const A = poseAnel(pedra, { lado: 0.32, escalaMax: 0.6, alturaUtil: 0.82, cel: [0.235, 0.3] });
  const p = pecasDo(escolha.modelo);
  return { desbaste: 1, facet: 57, polish: 1, anel: 1, abre: 0, ...p, ...CS_IDEAL, luzParede: 0.5, x: A.x, y: A.y, escala: A.escala, inclina: 0.32 + 0.1 * p.apar, giroVel: 0.22 };
}
function estadoVisita() {
  const A = poseAnel(pedra, { lado: 0.3, escalaMax: 0.46, alturaUtil: 0.66, cel: [0.27, 0.34] });
  return { desbaste: 1, facet: 57, polish: 1, anel: 1, abre: 0, ...pecasDo(escolha.modelo), ...CS_IDEAL, luzParede: 0.75, x: A.x, y: A.y, escala: A.escala, inclina: 0.26, giroVel: 0.12 };
}

// ---------- textos ----------
const elN = $('.js-n'), elDe = $('.js-de'), elNome = $('.js-nome'), elMedida = $('.js-medida');
const trilho = $$('.trilho li');
let nomes = [];
let ultimoTxt = '';
function textosContador(p) {
  const pS = Math.min(1, p / K);
  const f = facetDe(pS);
  let n = Math.min(57, Math.floor(f + 0.02));
  let de = ' de 57 facetas', nome, medida;
  if (pS < 0.12) { nome = 'pedra bruta'; medida = '2,10 ct · sem corte'; }
  else if (pS < 0.31) {
    const ct = 2.10 - 1.08 * suave(faixa(pS, 0.12, 0.30));
    nome = 'desbaste'; medida = `${ct.toFixed(2).replace('.', ',')} ct · contorno redondo`;
  } else if (pS < 0.68) {
    nome = n === 0 ? 'marcando a mesa' : `faceta ${String(n).padStart(2, '0')} · ${nomes[n - 1] || ''}`;
    medida = pS < 0.41 ? 'mesa 56% do diâmetro' : pS < 0.545 ? 'ângulo da coroa 34,5°' : 'ângulo do pavilhão 40,8°';
  } else { nome = 'polimento'; medida = '1,02 ct · dispersão 0,044'; }
  const txt = n + de + nome + medida;
  if (txt === ultimoTxt) return;
  ultimoTxt = txt;
  elN.textContent = n;
  elDe.textContent = de;
  elNome.textContent = nome;
  elMedida.textContent = medida;
  const etapa = pS < 0.12 ? 0 : pS < 0.31 ? 1 : pS < 0.68 ? 2 : 3;
  trilho.forEach((li, i) => li.classList.toggle('ativa', i === etapa));
}

function mostra(b, o, dy, base) {
  const vis = o > 0.001;
  if (vis !== b.vis) { b.el.style.visibility = vis ? 'visible' : 'hidden'; b.vis = vis; }
  if (!vis) return;
  b.el.style.opacity = o.toFixed(3);
  b.el.style.transform = `translate3d(0, calc(${base} + ${dy.toFixed(1)}px), 0)`;
}
function batidas(p) {
  const cel = mmCel.matches;
  for (const b of BATIDAS) {
    const ent = b.a < 0 ? 1 : faixa(p, b.a, b.b);
    const sai = faixa(p, b.c, b.d);
    const base = cel || b.el.classList.contains('b-polimento') ? '0px' : '-50%';
    mostra(b, ent * (1 - sai), (1 - ent) * 40 - sai * 40, base);
  }
}

// coleção: três peças, uma por terço
const PECAS = $$('.colecao .peca').map((el, i) => ({ el, i, vis: null }));
const elPecaN = $('.js-peca-n');
let ultimaPeca = -1;
function pecas(pc) {
  const cel = mmCel.matches;
  const jan = [[-1, 0, 0.27, 0.33], [0.33, 0.39, 0.6, 0.66], [0.66, 0.72, 2, 3]];
  PECAS.forEach((b) => {
    const [a, bb, c, d] = jan[b.i];
    const ent = a < 0 ? 1 : faixa(pc, a, bb);
    const sai = faixa(pc, c, d);
    mostra(b, ent * (1 - sai), (1 - ent) * 30 - sai * 30, cel ? '0px' : '-20%');
  });
  const atual = pc < 0.33 ? 0 : pc < 0.66 ? 1 : 2;
  if (atual !== ultimaPeca) { ultimaPeca = atual; elPecaN.textContent = `0${atual + 1}`; }
}

// ---------- VII · do desenho ao anel ----------
const FASES = $$('.fase').map((el, i) => ({ el, i, vis: null }));
const elFaseN = $('.js-fase-n');
let ultimaFase = -1;
function fases(po) {
  const cel = mmCel.matches;
  FASES.forEach((b) => {
    const a = b.i / 4, z = (b.i + 1) / 4;
    const ent = b.i === 0 ? 1 : faixa(po, a, a + 0.05);
    const sai = b.i === 3 ? 0 : faixa(po, z - 0.05, z);
    mostra(b, ent * (1 - sai), (1 - ent) * 30 - sai * 30, cel ? '0px' : '-20%');
  });
  const n = Math.min(3, Math.floor(po * 4));
  if (n !== ultimaFase) { ultimaFase = n; elFaseN.textContent = `0${n + 1}`; }
}
function estadoOficio(po) {
  const A = poseAnel(pedra, { cel: [0.44, 0.38] });
  return {
    desbaste: 1, facet: 57, polish: 1, anel: 1, abre: 0, halo: 0, meia: 0, apar: 0, seis: 0, ...CS_IDEAL,
    x: A.x, y: A.y, escala: A.escala, inclina: 0.32, giroVel: 0.12,
    linhas: chaves(po, [[0.25, 1], [0.45, 0.4], [0.56, 0.12], [0.84, 0.12], [0.92, 0]]),
    nivel: chaves(po, [[0.27, 0], [0.47, 1]]),
    cera: chaves(po, [[0.5, 1], [0.58, 0]]),
    bruto: chaves(po, [[0.5, 0], [0.58, 1], [0.78, 1], [0.92, 0]]),
    pedraVis: chaves(po, [[0.86, 0], [0.96, 1]]),
    luzParede: chaves(po, [[0.8, 0.25], [0.95, 0.6]]),
  };
}
const OFICIO_FIM = { linhas: 0, nivel: 1, cera: 0, bruto: 0, pedraVis: 1 };

// ---------- VIII · onde ele vai brilhar ----------
const AMB = ['dia', 'vela', 'escritorio'];
const AMB_TXT = {
  dia: ['Mora na janela da cozinha às oito da manhã. A luz do dia é a mais honesta: mostra a cor da pedra como ela é.', 'luz larga e fria · cor fiel'],
  vela: ['Mora num jantar comprido, com a luz baixa. Vela é ponto de luz pequeno e quente, e é aí que o fogo da pedra mais aparece.', 'pontos quentes · fogo no máximo'],
  escritorio: ['Mora no teclado, de segunda a sexta. Tubo de luz no teto desenha linhas longas nas facetas: um brilho discreto, que não pede licença.', 'tubos no teto · brilho em linhas'],
};
const btnsAmb = $$('.js-amb');
let ambEscolhido = null, ambMostrado = null;
btnsAmb.forEach((b) => b.addEventListener('click', () => { ambEscolhido = b.dataset.amb; aplicar(); }));
function ambienteDe(pw) { return ambEscolhido || AMB[Math.min(2, Math.floor(pw * 3))]; }
function textoOnde(pw) {
  const a = ambienteDe(pw);
  if (a === ambMostrado) return;
  ambMostrado = a;
  $('.js-onde-texto').textContent = AMB_TXT[a][0];
  $('.js-onde-nota').textContent = AMB_TXT[a][1];
  btnsAmb.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.amb === a)));
}
function estadoOnde() {
  const A = poseAnel(pedra, { lado: 0.3, cel: [0.3, 0.38] });
  return {
    desbaste: 1, facet: 57, polish: 1, anel: 1, abre: 0, halo: 0, meia: 0, apar: 0, seis: 0, ...CS_IDEAL,
    x: A.x, y: A.y, escala: A.escala, inclina: 0.42, giroVel: 0.1, luzParede: 0.7,
  };
}

// ---------- X · sua pedra, nosso corte (relapidação) ----------
const ETAPAS_R = $$('.etapa-r').map((el, i) => ({ el, i, vis: null }));
const elRN = $('.js-r-n');
let ultimaR = -1;
function etapasR(pr) {
  const cel = mmCel.matches;
  ETAPAS_R.forEach((b) => {
    const a = b.i / 4, z = (b.i + 1) / 4;
    const ent = b.i === 0 ? 1 : faixa(pr, a, a + 0.05);
    const sai = b.i === 3 ? 0 : faixa(pr, z - 0.05, z);
    mostra(b, ent * (1 - sai), (1 - ent) * 30 - sai * 30, cel ? '0px' : '-20%');
  });
  const n = Math.min(3, Math.floor(pr * 4));
  if (n !== ultimaR) { ultimaR = n; elRN.textContent = `0${n + 1}`; }
}
// a pedra sai do anel; chega "cansada" (pré-forma abaulada, polimento gasto), é marcada, recortada e polida de novo
function estadoRelapidar(pr) {
  const cel = mmCel.matches;
  const H = pedra.meiaAltura(), W = pedra.meiaLargura();
  return {
    desbaste: 1, halo: 0, meia: 0, apar: 0, seis: 0, ...CS_IDEAL,
    anel: chaves(pr, [[0.0, 1], [0.08, 0]]), abre: chaves(pr, [[0.0, 0], [0.05, 1]]),
    facet: chaves(pr, [[0.08, 57], [0.12, 0], [0.52, 0], [0.74, 57]]),
    polish: chaves(pr, [[0.08, 1], [0.14, 0.62], [0.3, 0.62], [0.42, 0], [0.78, 0], [0.92, 1]]),
    x: cel ? 0 : W * 0.32, y: cel ? H * (1 - 2 * 0.36) : 0.05,
    escala: cel ? Math.min(1.0, (0.3 * 2 * H) / 2.05) : 1.15,
    inclina: chaves(pr, [[0.1, 0.5], [0.5, 0.85], [0.8, 0.9]]), giroVel: chaves(pr, [[0.5, 0.12], [0.6, 0.06], [0.9, 0.08]]),
    luzParede: 0.8,
  };
}

// ---------- orquestra: qual seção manda na cena ----------
let pedra = null;
let pJ = 0, pC = 0, pCs = 0, pE = 0, pO = 0, pW = 0, pR = 0;
const secoes = { cs: $('#quatro-cs'), engaste: $('#engaste'), oficio: $('#oficio'), onde: $('#onde'), colecao: $('#colecao'), relapidar: $('#relapidar'), monte: $('#monte'), visita: $('#visita') };
function zona() {
  const meio = innerHeight * 0.5;
  const topo = (s) => secoes[s].getBoundingClientRect().top;
  if (topo('visita') < meio) return 'visita';
  if (topo('monte') < meio) return 'monte';
  if (topo('relapidar') < meio * 1.6) return 'relapidar';
  if (topo('colecao') < meio * 1.6) return 'colecao';
  if (topo('onde') < meio * 1.6) return 'onde';
  if (topo('oficio') < meio * 1.6) return 'oficio';
  if (topo('engaste') < meio * 1.6) return 'engaste';
  if (topo('cs') < meio * 1.6) return 'cs';
  return 'jornada';
}
// lupa: segue o ponteiro; sem ponteiro, fica em cima da pedra
const ponteiro = { x: 0, y: 0, ativo: false };
let zonaAtual = 'jornada';
function aplicar() {
  batidas(pJ);
  textosContador(pJ);
  passosCs(pCs);
  textoEngaste(pE);
  fases(pO);
  textoOnde(pW);
  pecas(pC);
  etapasR(pR);
  if (!pedra) return;
  const z = zona();
  zonaAtual = z;
  configurarPorZona(z);
  const e = z === 'jornada' ? estadoJornada(pJ) : z === 'cs' ? estadoCs() : z === 'engaste' ? estadoEngaste(pE)
    : z === 'oficio' ? estadoOficio(pO) : z === 'onde' ? estadoOnde() : z === 'colecao' ? estadoColecao(pC) : z === 'relapidar' ? estadoRelapidar(pR) : z === 'monte' ? estadoMonte() : estadoVisita();
  if (z !== 'oficio') Object.assign(e, OFICIO_FIM);
  const amb = z === 'onde' ? ambienteDe(pW) : 'estudio';
  pedra.ambiente(amb);
  document.body.classList.toggle('noite', amb === 'vela');
  document.body.classList.toggle('topo-solido', z === 'monte' || z === 'visita');
  if (z === 'cs') {
    // sem ponteiro, a lupa fica sobre a coroa (onde tem mais brilho), não no centro liso da mesa
    const c = pedra.centroTela();
    const p = ponteiro.ativo ? ponteiro : { x: c.x + e.lupaR * 0.9, y: c.y - e.lupaR * 0.55 };
    e.lupaX = p.x; e.lupaY = p.y;
  }
  pedra.definir(e);
}

ScrollTrigger.create({ trigger: '.jornada', start: 'top top', end: 'bottom bottom', onUpdate: (s) => { pJ = s.progress; aplicar(); } });
ScrollTrigger.create({ trigger: '.cs', start: 'top top', end: 'bottom bottom', onUpdate: (s) => { pCs = s.progress; aplicar(); } });
ScrollTrigger.create({ trigger: '.engaste', start: 'top top', end: 'bottom bottom', onUpdate: (s) => { pE = s.progress; aplicar(); } });
ScrollTrigger.create({ trigger: '.oficio', start: 'top top', end: 'bottom bottom', onUpdate: (s) => { pO = s.progress; aplicar(); } });
ScrollTrigger.create({ trigger: '.onde', start: 'top top', end: 'bottom bottom', onUpdate: (s) => { pW = s.progress; aplicar(); } });
ScrollTrigger.create({ trigger: '.colecao', start: 'top top', end: 'bottom bottom', onUpdate: (s) => { pC = s.progress; aplicar(); } });
ScrollTrigger.create({ trigger: '.relapidar', start: 'top top', end: 'bottom bottom', onUpdate: (s) => { pR = s.progress; aplicar(); } });
ScrollTrigger.create({ trigger: '.monte', start: 'top bottom', end: 'bottom top', onUpdate: aplicar });
ScrollTrigger.create({ trigger: '.visita', start: 'top bottom', end: 'bottom top', onUpdate: aplicar });
mmCel.addEventListener('change', aplicar);

// ---------- luz: mouse no desktop, arrastar no celular ----------
const luz = { x: 0, y: 0 };
if (toque) {
  $('.js-dica-luz').textContent = 'arraste para girar a luz';
  $('.js-dica-lupa').textContent = 'toque e arraste na pedra para mover a lupa';
  let x0 = null, base = 0;
  const alvoToque = document.body;
  // nos 4 Cs o dedo leva a lupa (um pouco acima do dedo, para não tampar); no resto, gira a luz
  const lupaNoDedo = (e) => { ponteiro.x = e.clientX; ponteiro.y = e.clientY - 70; ponteiro.ativo = true; aplicar(); };
  alvoToque.addEventListener('pointerdown', (e) => {
    if (e.target.closest('a, button, label, input, select')) return;
    if (zonaAtual === 'cs') { lupaNoDedo(e); return; }
    x0 = e.clientX; base = luz.x;
  });
  alvoToque.addEventListener('pointermove', (e) => {
    if (ponteiro.ativo && zonaAtual === 'cs') { lupaNoDedo(e); return; }
    if (x0 === null) return;
    luz.x = base + ((e.clientX - x0) / innerWidth) * 2.4;
    pedra?.definir({ luzX: luz.x });
  });
  const solta = () => { x0 = null; if (ponteiro.ativo) { ponteiro.ativo = false; aplicar(); } };
  alvoToque.addEventListener('pointerup', solta);
  alvoToque.addEventListener('pointercancel', solta);
} else {
  addEventListener('pointermove', (e) => {
    const f = 0.25 + 0.75 * (zonaAtual === 'jornada' ? faixa(pJ, k(0.66), k(0.8)) : 1);
    luz.x = ((e.clientX / innerWidth) - 0.5) * 2 * f;
    luz.y = ((e.clientY / innerHeight) - 0.5) * 2 * f;
    // nos 4 Cs a lupa segue o mouse (só fora do texto da esquerda)
    ponteiro.x = e.clientX; ponteiro.y = e.clientY;
    ponteiro.ativo = e.clientX > innerWidth * 0.42;
    if (zonaAtual === 'cs') { aplicar(); pedra?.definir({ luzX: luz.x * 0.3, luzY: luz.y * 0.3 }); return; }
    pedra?.definir({ luzX: luz.x, luzY: luz.y });
  }, { passive: true });
}

// ---------- carga ----------
function abrir() {
  carga(100);
  atualizarEscolha();
  $('#loader').classList.add('saiu');
  document.body.classList.remove('carregando');
  lenis?.start();
  if (!reduzido) {
    gsap.from('.titulo-hero .linha > span', { yPercent: 105, duration: 1.1, stagger: 0.12, ease: 'expo.out', delay: 0.15 });
    gsap.from('.b-intro .sub, .b-intro .dica, .b-intro .eyebrow, .contador, .trilho', { opacity: 0, y: 16, duration: 0.9, stagger: 0.06, delay: 0.45, ease: 'power2.out' });
  }
  ScrollTrigger.refresh();
}

carga(5);
(async () => {
  await fontes;
  carga(25);
  if (!comGL) { abrir(); return; }
  try {
    const { criarPedra } = await import('./three/pedra.js');
    carga(45);
    pedra = await criarPedra($('#cena'), { movel: mmCel.matches || toque, parede: !params.has('semparede') });
    nomes = pedra.nomes;
    carga(75);
    pedra.pular(estadoJornada(0));
    await pedra.aquecer();
    carga(95);
    pedra.iniciar();
    addEventListener('resize', aplicar);
    window.__pedra = pedra;
  } catch (err) {
    console.error(err);
    document.body.classList.add('sem-webgl');
  }
  abrir();
  // compila a versão da lupa em segundo plano, com o site já aberto
  if (pedra) setTimeout(() => pedra.aquecerLupa().catch(() => {}), 1200);
})();
