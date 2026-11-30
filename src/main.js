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
  modelo: { solitario: 'Solitário', tres: 'Três pedras', aparador: 'Solitário com aparador' },
  metal: { branco: 'ouro branco 18k', amarelo: 'ouro amarelo 18k', rose: 'ouro rosé 18k' },
  pedra: { diamante: 'diamante', esmeralda: 'esmeralda', safira: 'safira', rubi: 'rubi' },
};
const escolha = { modelo: 'solitario', metal: 'branco', pedra: 'diamante' };
const zap = (txt) => `https://wa.me/?text=${encodeURIComponent(txt)}`;
function atualizarEscolha() {
  const frase = `${NOMES.modelo[escolha.modelo]} em ${NOMES.metal[escolha.metal]} com ${NOMES.pedra[escolha.pedra]}.`;
  $('.js-resumo').textContent = frase;
  $('.js-zap').href = zap(`Olá, Talhe! Montei um anel no site e quero um orçamento: ${frase}`);
  pedra?.configurar({ metal: escolha.metal, pedra: escolha.pedra });
  // o contador do engaste também fala do metal escolhido
  ultimoTxt = '';
  aplicar();
}
$('.monte-painel').addEventListener('change', (e) => {
  if (!e.target.name) return;
  escolha[e.target.name] = e.target.value;
  atualizarEscolha();
});
$('.js-zap-visita').href = zap('Olá, Talhe! Quero marcar uma visita ao ateliê.');

// ---------- jornada: progresso 0..1 -> pedra + textos ----------
// a lapidação (I a IV) ocupa os primeiros 74% da jornada; o engaste (V), o resto
const K = 0.74;
const k = (v) => v * K;
const BATIDAS = [
  ['.b-intro', -1, 0, k(0.08), k(0.12)],
  ['.b-desbaste', k(0.13), k(0.16), k(0.27), k(0.30)],
  ['.b-mesa', k(0.31), k(0.335), k(0.39), k(0.41)],
  ['.b-coroa', k(0.415), k(0.435), k(0.52), k(0.54)],
  ['.b-pavilhao', k(0.545), k(0.565), k(0.64), k(0.665)],
  ['.b-polimento', k(0.69), k(0.73), 0.735, 0.76],
  ['.b-engaste', 0.775, 0.81, 2, 3],
].map(([s, a, b, c, d]) => ({ el: $(s), a, b, c, d, vis: null }));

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
    anel: 0, abre: 1, tres: 0, apar: 0, luzParede: 1,
  };
  // V · engaste: a pedra recua para a pose do anel, o aro sobe e as garras fecham
  const sobe = suave(faixa(p, 0.755, 0.84));
  if (sobe > 0 && pedra) {
    const A = poseAnel(pedra);
    e.x += (A.x - e.x) * sobe;
    e.y += (A.y - e.y) * sobe;
    e.escala += (A.escala - e.escala) * sobe;
    e.inclina += (0.3 - e.inclina) * sobe;
    e.giroVel += (0.14 - e.giroVel) * sobe;
    e.anel = faixa(p, 0.77, 0.86);
    e.abre = 1 - faixa(p, 0.87, 0.96);
    e.luzParede = 1 - 0.35 * sobe;
  }
  return e;
}

function estadoColecao(pc) {
  const A = poseAnel(pedra, { cel: [0.44, 0.38] });
  const tres = chaves(pc, [[0.28, 0], [0.38, 1], [0.6, 1], [0.7, 0]]);
  const apar = chaves(pc, [[0.62, 0], [0.74, 1]]);
  return {
    desbaste: 1, facet: 57, polish: 1, anel: 1, abre: 0, tres, apar, luzParede: 0.6,
    x: A.x, y: A.y, escala: A.escala,
    inclina: 0.3 + 0.12 * apar, giroVel: 0.16,
  };
}
const MODELO = { solitario: [0, 0], tres: [1, 0], aparador: [0, 1] };
function estadoMonte() {
  const A = poseAnel(pedra, { lado: 0.3, escalaMax: 0.6, alturaUtil: 0.82, cel: [0.255, 0.32] });
  const [tres, apar] = MODELO[escolha.modelo];
  return { desbaste: 1, facet: 57, polish: 1, anel: 1, abre: 0, tres, apar, luzParede: 0.5, x: A.x, y: A.y, escala: A.escala, inclina: 0.32 + 0.1 * apar, giroVel: 0.22 };
}
function estadoVisita() {
  const A = poseAnel(pedra, { lado: 0.3, escalaMax: 0.46, alturaUtil: 0.66, cel: [0.27, 0.34] });
  const [tres, apar] = MODELO[escolha.modelo];
  return { desbaste: 1, facet: 57, polish: 1, anel: 1, abre: 0, tres, apar, luzParede: 0.75, x: A.x, y: A.y, escala: A.escala, inclina: 0.26, giroVel: 0.12 };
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
  } else if (p < 0.77) { nome = 'polimento'; medida = '1,02 ct · dispersão 0,044'; }
  else {
    n = Math.round(4 * faixa(p, 0.87, 0.96));
    de = ' de 4 garras';
    nome = 'engaste';
    medida = `aro em ${NOMES.metal[escolha.metal]}`;
  }
  const txt = n + de + nome + medida;
  if (txt === ultimoTxt) return;
  ultimoTxt = txt;
  elN.textContent = n;
  elDe.textContent = de;
  elNome.textContent = nome;
  elMedida.textContent = medida;
  const etapa = pS < 0.12 ? 0 : pS < 0.31 ? 1 : pS < 0.68 ? 2 : p < 0.77 ? 3 : 4;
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
const PECAS = $$('.peca').map((el, i) => ({ el, i, vis: null }));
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

// ---------- orquestra: qual seção manda na cena ----------
let pedra = null;
let pJ = 0, pC = 0;
const secoes = { colecao: $('#colecao'), monte: $('#monte'), visita: $('#visita') };
function zona() {
  const meio = innerHeight * 0.5;
  if (secoes.visita.getBoundingClientRect().top < meio) return 'visita';
  if (secoes.monte.getBoundingClientRect().top < meio) return 'monte';
  if (secoes.colecao.getBoundingClientRect().top < meio * 1.6) return 'colecao';
  return 'jornada';
}
function aplicar() {
  batidas(pJ);
  textosContador(pJ);
  pecas(pC);
  if (!pedra) return;
  const z = zona();
  const e = z === 'jornada' ? estadoJornada(pJ) : z === 'colecao' ? estadoColecao(pC) : z === 'monte' ? estadoMonte() : estadoVisita();
  pedra.definir(e);
}

ScrollTrigger.create({ trigger: '.jornada', start: 'top top', end: 'bottom bottom', onUpdate: (s) => { pJ = s.progress; aplicar(); } });
ScrollTrigger.create({ trigger: '.colecao', start: 'top top', end: 'bottom bottom', onUpdate: (s) => { pC = s.progress; aplicar(); } });
ScrollTrigger.create({ trigger: '.monte', start: 'top bottom', end: 'bottom top', onUpdate: aplicar });
ScrollTrigger.create({ trigger: '.visita', start: 'top bottom', end: 'bottom top', onUpdate: aplicar });
mmCel.addEventListener('change', aplicar);

// ---------- luz: mouse no desktop, arrastar no celular ----------
const luz = { x: 0, y: 0 };
if (toque) {
  $('.js-dica-luz').textContent = 'arraste para girar a luz';
  let x0 = null, base = 0;
  const alvoToque = document.body;
  alvoToque.addEventListener('pointerdown', (e) => { if (e.target.closest('a, button, label, input')) return; x0 = e.clientX; base = luz.x; });
  alvoToque.addEventListener('pointermove', (e) => {
    if (x0 === null) return;
    luz.x = base + ((e.clientX - x0) / innerWidth) * 2.4;
    pedra?.definir({ luzX: luz.x });
  });
  const solta = () => { x0 = null; };
  alvoToque.addEventListener('pointerup', solta);
  alvoToque.addEventListener('pointercancel', solta);
} else {
  addEventListener('pointermove', (e) => {
    const f = 0.25 + 0.75 * (zona() === 'jornada' ? faixa(pJ, k(0.66), k(0.8)) : 1);
    luz.x = ((e.clientX / innerWidth) - 0.5) * 2 * f;
    luz.y = ((e.clientY / innerHeight) - 0.5) * 2 * f;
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
})();
