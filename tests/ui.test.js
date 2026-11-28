// Ejecuta app.js y verbos.js con un DOM mínimo simulado (mismo enfoque que los tests de Bitácora Ciber).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as core from '../dist/core.js';
import * as conj from '../dist/conjugador.js';
import * as verbosMod from '../dist/verbos.js';
import { slug, parseInf, MODELOS } from '../dist/conjugador.js';

const src = JSON.parse(readFileSync(new URL('../content/verbos/verbos.json', import.meta.url), 'utf8')).verbos;
const verbos = { verbos: src.map((v, i) => ({ id: slug(v.inf), rank: i + 1, ...v, grupo: MODELOS[v.modelo].grupo, pron: parseInf(v.inf).pron })) };
const frases = { frases: [{ id: 't1-0', inf: 'aller', tiempo: 'passe_compose', p: 2, text: 'Hier, elle ___ au cinéma.', answer: 'est allée', es: 'Ayer fue al cine.', src: 1, autor: 'ana', srcEs: 2, autorEs: 'luis' }] };
const uso = { ejercicios: [{ id: 'u1', tema: 'pc-imparfait', nivel: 'A1', text: 'Hier, il ___ toute la journée.', options: ['a plu', 'pleuvait'], correct: 0, why: 'Acción acotada.', es: 'Ayer llovió todo el día.' }] };

function runtime() {
  const elements = new Map(); const events = {}; const storage = new Map();
  const element = () => ({ hidden: true, open: false, innerHTML: '', textContent: '', value: '', className: '', dataset: {}, classList: { toggle() {}, remove() {}, add() {} }, style: { removeProperty() {} }, addEventListener() {}, focus() {}, setAttribute() {}, removeAttribute() {}, querySelector(sel) { if (sel === 'h1') { const m = this.innerHTML.match(/<h1[^>]*>(.*?)<\/h1>/s); return m ? { innerText: m[1].replace(/<[^>]+>/g, '') } : null; } return null; }, querySelectorAll() { return []; }, showModal() { this.open = true; }, close() { this.open = false; } });
  const get = s => { if (!elements.has(s)) elements.set(s, element()); return elements.get(s); };
  const document = { querySelector: get, querySelectorAll: () => [], getElementById: id => elements.get('#' + id) || null, addEventListener: (k, fn) => { (events[k] ??= []).push(fn); }, activeElement: null, documentElement: { scrollHeight: 0 }, body: element(), title: '' };
  Object.assign(globalThis, {
    document, window: { addEventListener() {}, scrollTo() {}, speechSynthesis: null, scrollX: 0, scrollY: 0 }, location: { hash: '#/inicio' }, history: { replaceState() {} },
    localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v), key: i => [...storage.keys()][i], get length() { return storage.size; } },
    innerHeight: 700, scrollY: 0, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: true }), CSS: { escape: s => s }
  });
  const code = readFileSync(new URL('../dist/app.js', import.meta.url), 'utf8').replace(/^import .*?;\n/gm, '').replace(/init\(\);\s*$/, '');
  const fn = vm.runInThisContext(`(function(api){const {ICONS,validateLeccion,TIEMPO,setupVerbos,loadVerbos,isVerbosPath,verbosRoute,afterRender,onAction,onInput,onChange,onKeydown,dueCount,tenseStats,startReview,verbCount}=api;\n${code}\nreturn {render,read,write,home,leccionesPage,creditosPage,seed(v,u,idx,f){loadVerbos(v,u,f);leccionIndex=idx||[];ready=true;}};})`);
  const app = fn({ ...core, ...conj, ...verbosMod });
  app.seed(verbos, uso, [], frases);
  const click = button => { for (const cb of events.click) cb({ target: { closest: s => (s === '[data-action]' ? button : null) }, preventDefault() {} }); };
  return { app, get, events, storage, click };
}

test('las pantallas principales se generan y el título se actualiza', () => {
  const { app, get } = runtime();
  for (const [hash, text] of [['#/inicio', /Bonjour/], ['#/verbos', /143 verbos/], ['#/verbo/etre', /Participio pasado/], ['#/practicar', /Tiempos/], ['#/creditos', /Lexique/], ['#/lecciones', /Lecciones/]]) {
    location.hash = hash; app.render(false); assert.match(get('#main').innerHTML, text, hash);
  }
  location.hash = '#/verbo/no-existe'; app.render(false);
  assert.match(get('#main').innerHTML, /No encontramos/); assert.match(document.title, /Bitácora Français/);
});
test('la ficha de un verbo muestra sus formas y escapa el texto', () => {
  const { app, get } = runtime();
  location.hash = '#/verbo/s-asseoir'; app.render(false);
  const html = get('#main').innerHTML;
  assert.match(html, /je m&#39;assieds/); assert.match(html, /nous nous sommes assis/); assert.match(html, /assieds-toi/);
});
test('una práctica completa: corregir, guardar en el repaso y ver el resultado', () => {
  const { app, get, click } = runtime();
  app.write('drillOpts', { tiempos: ['present'], set: 'top20', size: 10, types: ['conj'], verbo: '' });
  location.hash = '#/practicar'; app.render(false);
  click({ dataset: { action: 'drill-start' } });
  assert.equal(location.hash, '/practicar/sesion');
  location.hash = '#/practicar/sesion'; app.render(false);
  const drill = app.read('drill'); assert.equal(drill.cards.length, 10); assert.ok(drill.cards.every(c => c.type === 'conj'));
  const [inf, t, p] = drill.cards[0].key.split('|');
  const v = verbos.verbos.find(x => x.inf === inf); const right = conj.conjugate(v, t)[Number(p)].form;
  get('#drill-input').value = right;
  click({ dataset: { action: 'drill-check' } });
  assert.equal(app.read('drill').answers[0].result, 'ok');
  assert.equal(app.read('srs')[drill.cards[0].key].box, 1);
  assert.match(get('#main').innerHTML, /Correcto/);
  click({ dataset: { action: 'drill-next' } });
  for (let i = 1; i < 10; i++) { get('#drill-input').value = 'zzz'; click({ dataset: { action: 'drill-check' } }); click({ dataset: { action: 'drill-next' } }); }
  assert.ok(app.read('drill').finishedAt);
  assert.match(get('#main').innerHTML, /Práctica terminada/); assert.match(get('#main').innerHTML, /Repetir los fallos \(9\)/);
  location.hash = '#/inicio'; app.render(false);
  assert.match(get('#main').innerHTML, /9<\/b> formas te tocan/);
});
test('un fallo de acentos cuenta como «casi»', () => {
  const { app, get, click } = runtime();
  app.write('drill', { id: 'x', cards: [{ type: 'conj', key: 'préférer|present|0' }], index: 0, answers: [], startedAt: 1, finishedAt: null, opts: {} });
  location.hash = '#/practicar/sesion'; app.render(false);
  get('#drill-input').value = 'prefere'; click({ dataset: { action: 'drill-check' } });
  assert.equal(app.read('drill').answers[0].result, 'casi'); assert.match(get('#main').innerHTML, /revisa los acentos/);
});
test('si no se puede guardar, el progreso sigue en memoria y se avisa', () => {
  const { app, get } = runtime();
  localStorage.setItem = () => { throw Error('bloqueado'); };
  app.write('sample', { v: 7 }); assert.equal(app.read('sample').v, 7);
  assert.equal(get('#notice').hidden, false); assert.match(get('#notice').textContent, /se perderá al cerrar/);
});
test('datos guardados corruptos no rompen la práctica', () => {
  const { app, get, storage } = runtime();
  storage.set('bitacora-fr:v1:srs', '{malo'); storage.set('bitacora-fr:v1:drill', JSON.stringify({ cards: [{ type: 'conj', key: 'inventado|present|0' }], index: 0, answers: [] }));
  location.hash = '#/practicar/sesion'; app.render(false);
  assert.match(get('#main').innerHTML, /No hay una práctica en marcha/);
  location.hash = '#/inicio'; app.render(false); assert.match(get('#main').innerHTML, /Repaso de hoy/);
});

test('frases reales: se corrigen, admiten otra forma válida y citan la fuente', () => {
  const { app, get, click } = runtime();
  app.write('drill', { id: 'f', cards: [{ type: 'frase', id: 't1-0' }, { type: 'frase', id: 't1-0' }], index: 0, answers: [], startedAt: 1, finishedAt: null, opts: {} });
  location.hash = '#/practicar/sesion'; app.render(false);
  assert.match(get('#main').innerHTML, /Hier, elle <input/);
  get('#drill-input').value = 'est allée'; click({ dataset: { action: 'drill-check' } });
  assert.equal(app.read('drill').answers[0].result, 'ok');
  assert.match(get('#main').innerHTML, /tatoeba\.org\/es\/sentences\/show\/1/); assert.match(get('#main').innerHTML, /CC BY 2\.0 FR/);
  assert.equal(app.read('srs')['aller|passe_compose|2'].box, 1);
  click({ dataset: { action: 'drill-next' } });
  get('#drill-input').value = 'est alle'; click({ dataset: { action: 'drill-check' } });
  assert.equal(app.read('drill').answers[1].result, 'casi');
});
