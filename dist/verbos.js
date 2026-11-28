// Sección de verbos: lista, ficha con todas las conjugaciones, práctica escrita con repetición espaciada
// y ejercicios de «¿qué tiempo va aquí?». Se conecta con app.js mediante setupVerbos(ctx).
import { TIEMPOS, TIEMPO, PERSONAS, PERSONA_LABEL, IMPERATIVO_PERSONAS, MODELOS, conjugate, participes, parseInf, full, grade, itemKey, auxOf } from './conjugador.js?v=1';
import { review, pickSession, stats, cleanDeck, isMastered } from './srs.js?v=1';

let ctx, verbos = [], byId = new Map(), byInf = new Map(), uso = [], frases = [];
const NIVELES = ['A1', 'A2', 'B1'];
const SET_LABEL = { a1: 'Verbos A1', a2: 'Verbos A1 + A2', todos: 'Todos los verbos', top20: 'Los 20 más frecuentes', top50: 'Los 50 más frecuentes', irregulares: 'Solo irregulares (3.er grupo)', pronominales: 'Solo pronominales', errores: 'Mis errores' };
const TYPE_LABEL = { conj: 'Conjugar (escribir la forma)', frase: 'Completar frases reales', aux: '¿Avoir o être?', uso: '¿Qué tiempo va aquí?' };
const ACCENTS = ['é', 'è', 'ê', 'à', 'â', 'ç', 'î', 'ï', 'ô', 'û', 'ù', 'ë', 'œ'];

export function setupVerbos(context) { ctx = context; }
export function loadVerbos(data, usoData, frasesData) {
  verbos = data.verbos;
  byId = new Map(verbos.map(v => [v.id, v]));
  byInf = new Map(verbos.map(v => [v.inf, v]));
  uso = Array.isArray(usoData?.ejercicios) ? usoData.ejercicios : [];
  frases = Array.isArray(frasesData?.frases) ? frasesData.frases.filter(f => byInf.has(f.inf) && TIEMPO[f.tiempo]) : [];
}
export const verbCount = () => verbos.length;
export const isVerbosPath = path => path === '/verbos' || path.startsWith('/verbo/') || path === '/practicar' || path === '/practicar/sesion';

// ---------- mazo de repetición espaciada ----------
const deck = () => cleanDeck(ctx.read('srs', {}));
const saveDeck = d => ctx.write('srs', d);
const allKeys = (list = verbos, tiempos = TIEMPOS.map(t => t.id)) => {
  const keys = [];
  for (const v of list) for (const t of tiempos) conjugate(v, t).forEach((e, p) => { if (e) keys.push(itemKey(v.inf, t, p)); });
  return keys;
};
const parseKey = k => { const [inf, t, p] = k.split('|'); return { verb: byInf.get(inf), tiempo: t, p: Number(p) }; };
export function dueCount() {
  const d = deck(), now = Date.now();
  return Object.entries(d).filter(([k, s]) => s.due <= now && byInf.has(k.split('|')[0])).length;
}
export function tenseStats() {
  const d = deck();
  return TIEMPOS.map(t => ({ ...t, ...stats(allKeys(verbos, [t.id]), d) }));
}
function verbMastery(v, d) {
  const keys = allKeys([v]);
  const m = keys.filter(k => isMastered(d[k])).length;
  return keys.length ? m / keys.length : 0;
}

// ---------- utilidades de interfaz ----------
const esc = s => ctx.esc(s);
const chip = (text, cls = '') => `<span class="fr-chip ${cls}">${esc(text)}</span>`;
const auxLabel = v => (parseInf(v.inf).pron ? 'être (pronominal)' : v.aux === 'ambos' ? 'être / avoir' : v.aux === 'etre' ? 'être' : 'avoir');
function verbChips(v) {
  return [chip(v.nivel, 'lvl'), v.grupo === 3 ? chip('irregular', 'irr') : chip(v.grupo + '.º grupo'), v.aux !== 'avoir' || v.pron ? chip(auxLabel(v), 'aux') : ''].join('');
}
const speakBtn = (text, label = 'Escuchar') => `<button type="button" class="fr-speak" data-action="speak" data-text="${esc(text)}" aria-label="${esc(label)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM16 8.5a4.5 4.5 0 0 1 0 7M18.5 6a8 8 0 0 1 0 12"/></svg></button>`;
export function speak(text) {
  try {
    const synth = window.speechSynthesis; if (!synth) return false;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'fr-FR'; u.rate = 0.9;
    const voice = synth.getVoices().find(x => /^fr(-|_)FR/i.test(x.lang)) || synth.getVoices().find(x => /^fr/i.test(x.lang));
    if (voice) u.voice = voice;
    synth.speak(u);
    return true;
  } catch { return false; }
}
// Sujeto que se muestra al practicar (sin elisión, para no dar pistas): je, que je, (tu)…
function promptSubject(tiempo, p) {
  if (tiempo === 'imperatif') return `(${PERSONAS[p]})`;
  if (tiempo === 'gerondif') return '';
  const base = PERSONAS[p];
  return tiempo === 'subjonctif' ? (p === 2 || p === 5 ? 'qu\'' + base : 'que ' + base) : base;
}

// ---------- lista de verbos ----------
let listFilter = { q: '', nivel: '' };
function verbRows() {
  const d = deck();
  const q = listFilter.q.trim().toLowerCase();
  const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const list = verbos.filter(v => (!listFilter.nivel || v.nivel === listFilter.nivel) && (!q || norm(v.inf).includes(norm(q)) || norm(v.es).includes(norm(q))));
  if (!list.length) return '<p class="empty-inline">Ningún verbo coincide con la búsqueda.</p>';
  return list.map(v => {
    const m = Math.round(verbMastery(v, d) * 100);
    return `<a class="fr-verb-row" href="#/verbo/${esc(v.id)}"><span class="fr-rank">${v.rank}</span><span class="fr-verb-main"><b lang="fr">${esc(v.inf)}</b><small>${esc(v.es)}</small><span class="fr-chips">${verbChips(v)}</span></span><span class="fr-mastery" title="Dominado: ${m}%"><span style="width:${m}%"></span></span><span class="row-arrow" aria-hidden="true">›</span></a>`;
  }).join('');
}
function verbosPage() {
  const seg = ['', ...NIVELES].map(n => `<button type="button" class="${listFilter.nivel === n ? 'active' : ''}" data-action="verb-level" data-level="${n}" aria-pressed="${listFilter.nivel === n}">${n || 'Todos'}</button>`).join('');
  return `${ctx.heading('Verbos', `Los ${verbos.length} verbos más útiles del francés, ordenados de más a menos frecuente.`)}${ctx.guide('verbos', 'Para qué sirve esta sección', 'Es tu **libro de conjugación**: aquí se consulta, la práctica está en «Practicar». Los primeros verbos de la lista son los que más vas a oír y usar, así que conviene dominarlos antes.', [['Busca', 'En francés o en español («tener», «avoir»), o filtra por nivel.'], ['Abre la ficha', 'Verás los 11 tiempos hasta el B1, el participio, el auxiliar y el modelo que sigue el verbo, con audio en cada tiempo.'], ['Practica ese verbo', 'Desde la ficha puedes practicar solo ese verbo. La barra verde de la lista indica cuánto lo dominas.']])}
<div class="fr-toolbar"><label class="sr-only" for="verb-search">Buscar verbo</label><input id="verb-search" type="search" placeholder="Buscar en francés o en español…" value="${esc(listFilter.q)}" autocomplete="off" spellcheck="false"><div class="segmented" role="group" aria-label="Filtrar por nivel">${seg}</div></div>
<section class="fr-verb-list" id="verb-list" aria-label="Lista de verbos">${verbRows()}</section>
<p class="local-note">La barra de cada verbo indica qué parte de sus formas tienes dominada en el repaso.</p>`;
}

// ---------- ficha de un verbo ----------
function tenseTable(v, t) {
  const forms = conjugate(v, t.id);
  const rows = forms.map((e, p) => e ? `<tr><th scope="row">${t.id === 'imperatif' ? `<span class="fr-muted">(${PERSONAS[p]})</span>` : t.id === 'gerondif' ? '' : esc(p === 2 && e.subj === 'il' ? 'il / elle / on' : p === 5 && e.subj === 'ils' ? 'ils / elles' : e.subj)}</th><td lang="fr">${esc(e.form)}${e.alt.length && t.id !== 'passe_compose' && t.id !== 'plus_que_parfait' ? ` <span class="fr-muted">o ${esc(e.alt.join(' / '))}</span>` : ''}</td></tr>` : '').join('');
  if (!rows) return '';
  const spoken = forms.filter(Boolean).map(full).join('. ');
  return `<section class="fr-tense" aria-labelledby="t-${t.id}"><header><h3 id="t-${t.id}">${esc(t.label)}</h3><span class="fr-muted">${esc(t.es)}</span>${speakBtn(spoken, 'Escuchar ' + t.label)}</header><table class="fr-conj"><tbody>${rows}</tbody></table></section>`;
}
function verboPage(id) {
  const v = byId.get(id); if (!v) return ctx.notFound();
  const { pp, ppres } = participes(v);
  const model = MODELOS[v.modelo];
  const aux = auxOf(v);
  const agree = aux === 'etre' ? ` Con être, el participio concuerda con el sujeto: elle ${parseInf(v.inf).pron ? "s'est " : 'est '}${esc(pp + 'e')}, ils ${parseInf(v.inf).pron ? 'se sont ' : 'sont '}${esc(pp.endsWith('s') ? pp : pp + 's')}.` : '';
  const ambos = v.aux === 'ambos' && !v.pron ? ` Con complemento directo usa avoir: «j'ai ${esc(pp)} …».` : '';
  const pos = verbos.indexOf(v);
  const prev = verbos[pos - 1], next = verbos[pos + 1];
  return `<a class="back-link" href="#/verbos">← Verbos</a>
<header class="fr-verb-hero"><p class="small fr-muted fr-verb-help">Aquí tienes todas las formas de este verbo. Cada tiempo tiene un botón para escucharlo; las formas grises son alternativas igual de válidas.</p><p class="eyebrow">Verbo n.º ${v.rank} · ${esc(v.nivel)}</p><h1 lang="fr">${esc(v.inf)} ${speakBtn(v.inf, 'Escuchar el infinitivo')}</h1><p class="lead">${esc(v.es)}</p><p class="fr-chips">${verbChips(v)}</p>
<dl class="fr-facts"><div><dt>Participio pasado</dt><dd lang="fr">${esc(pp)}</dd></div><div><dt>Participio presente</dt><dd lang="fr">${esc(ppres || '—')}</dd></div><div><dt>Auxiliar</dt><dd>${esc(auxLabel(v))}</dd></div></dl>
<p class="fr-model"><b>Modelo:</b> ${esc(model.nota)}.${agree}${ambos}</p>
<div class="fr-actions"><a class="btn" href="#/practicar?verbo=${esc(v.id)}">Practicar este verbo →</a></div></header>
<div class="fr-tenses">${TIEMPOS.map(t => tenseTable(v, t)).join('')}</div>
<nav class="exp-pager" aria-label="Otros verbos">${prev ? `<a class="btn secondary" href="#/verbo/${esc(prev.id)}">← ${esc(prev.inf)}</a>` : '<span></span>'}${next ? `<a class="btn secondary" href="#/verbo/${esc(next.id)}">${esc(next.inf)} →</a>` : ''}</nav>
<p class="local-note">Formas generadas por el conjugador de la app y comprobadas contra un conjugador de referencia. El audio usa la voz francesa de tu navegador.</p>`;
}

// ---------- configuración de la práctica ----------
const defaultOpts = () => ({ tiempos: ['present', 'passe_compose'], set: 'a1', size: 15, types: ['conj', 'frase', 'aux', 'uso'], verbo: '' });
function readOpts() {
  const o = { ...defaultOpts(), ...(ctx.read('drillOpts', {}) || {}) };
  o.tiempos = Array.isArray(o.tiempos) ? o.tiempos.filter(t => TIEMPO[t]) : [];
  if (!o.tiempos.length) o.tiempos = ['present'];
  o.types = Array.isArray(o.types) ? o.types.filter(t => TYPE_LABEL[t]) : ['conj'];
  if (!o.types.length) o.types = ['conj'];
  if (!SET_LABEL[o.set]) o.set = 'a1';
  if (![10, 15, 20, 30].includes(o.size)) o.size = 15;
  return o;
}
function verbSet(o, d = deck()) {
  if (o.verbo && byId.has(o.verbo)) return [byId.get(o.verbo)];
  switch (o.set) {
    case 'a1': return verbos.filter(v => v.nivel === 'A1');
    case 'a2': return verbos.filter(v => v.nivel !== 'B1');
    case 'top20': return verbos.slice(0, 20);
    case 'top50': return verbos.slice(0, 50);
    case 'irregulares': return verbos.filter(v => v.grupo === 3);
    case 'pronominales': return verbos.filter(v => v.pron);
    case 'errores': { const bad = new Set(Object.entries(d).filter(([, s]) => s.bad > 0 && s.box < 3).map(([k]) => k.split('|')[0])); return verbos.filter(v => bad.has(v.inf)); }
    default: return verbos;
  }
}
function practicarPage(params) {
  const o = readOpts();
  if (params.get('verbo') && byId.has(params.get('verbo'))) { o.verbo = params.get('verbo'); }
  else if (params.has('tiempos')) { const t = params.get('tiempos').split(',').filter(x => TIEMPO[x]); if (t.length) o.tiempos = t; o.verbo = ''; }
  else o.verbo = '';
  ctx.write('drillOpts', o);
  const d = deck();
  const keys = allKeys(verbSet(o, d), o.tiempos);
  const st = stats(keys, d);
  const active = activeDrill();
  const v = o.verbo ? byId.get(o.verbo) : null;
  const tChecks = TIEMPOS.map(t => `<label class="fr-check"><input type="checkbox" name="drill-tiempo" value="${t.id}" ${o.tiempos.includes(t.id) ? 'checked' : ''}><span><b>${esc(t.label)}</b><small>${esc(t.es)} · ${t.nivel}</small></span></label>`).join('');
  const types = Object.entries(TYPE_LABEL).map(([k, l]) => `<label class="fr-check"><input type="checkbox" name="drill-type" value="${k}" ${o.types.includes(k) ? 'checked' : ''}><span><b>${esc(l)}</b><small>${k === 'conj' ? 'Escribes la forma; entra en tu repaso diario' : k === 'frase' ? `${frases.length} frases de Tatoeba con el verbo en contexto` : k === 'aux' ? 'Elige el auxiliar del passé composé' : `${uso.length} frases para elegir el tiempo correcto`}</small></span></label>`).join('');
  return `${ctx.heading('Practicar', 'Aquí es donde los verbos se quedan: escribiendo, no solo leyendo.')}${ctx.guide('practicar', 'Cómo funciona la práctica', 'Cada sesión mezcla los ejercicios que elijas. **Primero salen las formas que te toca repasar** y después formas nuevas. Si fallas una forma, vuelve pronto; si la aciertas varias veces seguidas, se espacia (1, 2, 4, 8… días) hasta que se considera dominada.', [['Elige los verbos', 'Empieza por «Verbos A1» o «Los 20 más frecuentes». Ya irás ampliando.'], ['Elige los tiempos', 'Mejor pocos y bien: los que hayas visto en las lecciones. Los botones rápidos marcan los de cada nivel.'], ['Elige los ejercicios', '**Conjugar**: escribes la forma suelta. **Frases reales**: el verbo en contexto. **Avoir o être**: el auxiliar del passé composé. **¿Qué tiempo va aquí?**: eliges el tiempo correcto en una frase.']])}
${active ? `<a class="resume-link" href="#/practicar/sesion"><span><b>Práctica en curso</b><small>${active.index} de ${active.cards.length} hechas</small></span><span aria-hidden="true">→</span></a>` : ''}
<form class="fr-setup" id="drill-setup" novalidate>
${v ? `<div class="fr-only-verb"><p>Solo el verbo <b lang="fr">${esc(v.inf)}</b> (${esc(v.es)}).</p><a href="#/practicar" class="btn text">Elegir otros verbos</a></div>` : `<label class="field-label" for="drill-set">Verbos</label><select id="drill-set" name="set">${Object.entries(SET_LABEL).map(([k, l]) => `<option value="${k}" ${o.set === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`}
<fieldset class="fr-fieldset"><legend>Tiempos</legend><div class="fr-quick"><button type="button" class="btn text" data-action="drill-tiempos" data-tiempos="present,passe_compose,futur_proche,passe_recent">Nivel A1</button><button type="button" class="btn text" data-action="drill-tiempos" data-tiempos="present,passe_compose,imparfait,futur_simple,conditionnel,imperatif">Hasta A2</button><button type="button" class="btn text" data-action="drill-tiempos" data-tiempos="${TIEMPOS.map(t => t.id).join(',')}">Todos</button></div><div class="fr-checks">${tChecks}</div></fieldset>
<fieldset class="fr-fieldset"><legend>Tipo de ejercicio</legend><div class="fr-checks">${types}</div></fieldset>
<label class="field-label" for="drill-size">Número de preguntas</label><select id="drill-size" name="size">${[10, 15, 20, 30].map(n => `<option value="${n}" ${o.size === n ? 'selected' : ''}>${n}</option>`).join('')}</select>
<div class="progress-summary fr-setup-stats"><span><b>${st.due}</b> para repasar hoy</span><span><b>${st.total - st.seen}</b> formas nuevas</span><span><b>${st.mastered}</b> dominadas de ${st.total}</span></div>
<button type="button" class="btn full" data-action="drill-start" ${keys.length ? '' : 'disabled'}>${active ? 'Empezar otra práctica' : 'Empezar'} →</button>
${keys.length ? '' : '<p class="small">No hay formas con esta selección. Prueba con otros verbos o tiempos.</p>'}
</form>
<p class="local-note">Las formas que aciertas se repasan cada vez más espaciadas (1, 2, 4, 8… días). Las que fallas vuelven pronto. Todo se guarda en este navegador.</p>`;
}

// ---------- sesión de práctica ----------
function activeDrill() {
  const s = ctx.read('drill', null);
  if (!s || !Array.isArray(s.cards) || !Number.isInteger(s.index) || !Array.isArray(s.answers) || s.finishedAt) return null;
  return validCards(s.cards) ? s : null;
}
function currentDrill() {
  const s = ctx.read('drill', null);
  return s && Array.isArray(s.cards) && Array.isArray(s.answers) && Number.isInteger(s.index) && validCards(s.cards) ? s : null;
}
function validCards(cards) {
  return cards.every(c => c && (c.type === 'conj' ? parseKey(c.key).verb && TIEMPO[parseKey(c.key).tiempo] && conjugate(parseKey(c.key).verb, parseKey(c.key).tiempo)[parseKey(c.key).p]
    : c.type === 'aux' ? byInf.has(c.inf) : c.type === 'uso' ? uso.some(u => u.id === c.id) : c.type === 'frase' ? frases.some(f => f.id === c.id) : false));
}
const saveDrill = s => ctx.write('drill', s);

export function buildCards(o, d = deck(), random = Math.random) {
  const list = verbSet(o, d);
  const n = o.size;
  const names = new Set(list.map(v => v.inf));
  const frasePool = frases.filter(f => names.has(f.inf) && o.tiempos.includes(f.tiempo));
  const types = o.types.filter(t => t !== 'uso' || uso.length).filter(t => t !== 'frase' || frasePool.length).filter(t => t !== 'aux' || o.tiempos.some(x => x === 'passe_compose' || x === 'plus_que_parfait'));
  if (!types.length) types.push('conj');
  // reparto: la mitad para escribir formas sueltas (si está elegido) y el resto a partes iguales
  const counts = { conj: 0, frase: 0, aux: 0, uso: 0 };
  const others = types.filter(t => t !== 'conj');
  counts.conj = types.includes('conj') ? (others.length ? Math.round(n * 0.5) : n) : 0;
  others.forEach((t, i) => { counts[t] = i === others.length - 1 ? n - counts.conj - others.slice(0, -1).reduce((s, x) => s + counts[x], 0) : Math.round((n - counts.conj) / others.length); });
  if (counts.frase > frasePool.length) { const extra = counts.frase - frasePool.length; counts.frase = frasePool.length; if (types.includes('conj')) counts.conj += extra; }
  const cards = [];
  if (counts.conj) pickSession(allKeys(list, o.tiempos), d, counts.conj, Date.now(), { random }).forEach(key => cards.push({ type: 'conj', key }));
  if (counts.aux) {
    const pool = [...list].sort(() => random() - 0.5);
    for (let i = 0; i < counts.aux && pool.length; i++) cards.push({ type: 'aux', inf: pool[i % pool.length].inf, p: Math.floor(random() * 6) });
  }
  if (counts.uso) {
    const levels = new Set(list.map(v => v.nivel));
    let pool = uso.filter(u => levels.has(u.nivel) || levels.size === 0);
    if (!pool.length) pool = uso;
    pool = [...pool].sort(() => random() - 0.5);
    for (let i = 0; i < counts.uso && i < pool.length; i++) cards.push({ type: 'uso', id: pool[i].id });
  }
  if (counts.frase) {
    // primero frases de formas que tocan repasar, después el resto al azar
    const now = Date.now();
    const pool = [...frasePool].sort(() => random() - 0.5).sort((a, b) => { const da = d[itemKey(a.inf, a.tiempo, a.p)], db = d[itemKey(b.inf, b.tiempo, b.p)]; return (da && da.due <= now ? 0 : 1) - (db && db.due <= now ? 0 : 1); });
    pool.slice(0, counts.frase).forEach(f => cards.push({ type: 'frase', id: f.id }));
  }
  for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
  return cards;
}
function startDrill(cards, opts, label) {
  if (!cards.length) return false;
  saveDrill({ id: String(Date.now()), cards, index: 0, answers: [], startedAt: Date.now(), finishedAt: null, label: label || '' , opts });
  location.hash = '/practicar/sesion';
  return true;
}

function cardView(card, answer) {
  if (card.type === 'conj') {
    const { verb, tiempo, p } = parseKey(card.key);
    const entry = conjugate(verb, tiempo)[p];
    const t = TIEMPO[tiempo];
    const subj = promptSubject(tiempo, p);
    const done = !!answer;
    const verdict = done ? `<div class="fr-verdict is-${answer.result}" role="status"><b>${answer.result === 'ok' ? '✓ Correcto' : answer.result === 'casi' ? '≈ Casi: revisa los acentos' : '✕ No es así'}</b><p lang="fr" class="fr-solution">${esc(full(entry))} ${speakBtn(full(entry))}</p>${answer.result !== 'ok' && answer.answer ? `<p class="small">Escribiste: <span lang="fr">${esc(answer.answer)}</span></p>` : ''}${entry.alt.length && tiempo !== 'passe_compose' && tiempo !== 'plus_que_parfait' ? `<p class="small">También vale: <span lang="fr">${esc(entry.alt.join(' / '))}</span></p>` : ''}<a class="fr-link" href="#/verbo/${esc(verb.id)}">Ver la conjugación completa de ${esc(verb.inf)} →</a></div>` : '';
    return `<p class="eyebrow">${esc(t.label)} <span class="fr-muted">· ${esc(t.es)}</span></p>
<h2 class="exam-question fr-prompt"><span lang="fr">${esc(verb.inf)}</span> <small>${esc(verb.es)}</small></h2>
<div class="fr-answer-line"><span class="fr-subj" lang="fr">${esc(subj)}</span><input id="drill-input" class="fr-input${done ? ' is-' + answer.result : ''}" type="text" lang="fr" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="${done ? 'next' : 'done'}" aria-label="Escribe la forma de ${esc(verb.inf)} en ${esc(t.label)} para ${esc(PERSONA_LABEL[p])}" value="${done ? esc(answer.answer) : ''}" ${done ? 'readonly' : ''}></div>
${done ? '' : `<div class="fr-accents" role="group" aria-label="Insertar letra con acento">${ACCENTS.map(a => `<button type="button" data-action="accent" data-char="${a}" tabindex="-1">${a}</button>`).join('')}</div>`}
${verdict}`;
  }
  if (card.type === 'frase') {
    const f = frases.find(x => x.id === card.id);
    const v = byInf.get(f.inf), t = TIEMPO[f.tiempo];
    const done = !!answer;
    const [a, b] = f.text.split('___');
    const gap = done ? `<mark lang="fr">${esc(f.answer)}</mark>` : `<input id="drill-input" class="fr-input fr-inline" type="text" lang="fr" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="Forma de ${esc(v.inf)} en ${esc(t.label)}">`;
    const credit = `<p class="fr-credit">Frase <a href="https://tatoeba.org/es/sentences/show/${f.src}" target="_blank" rel="noopener">n.º ${f.src}</a> de ${esc(f.autor)}${f.srcEs ? `, traducción <a href="https://tatoeba.org/es/sentences/show/${f.srcEs}" target="_blank" rel="noopener">n.º ${f.srcEs}</a> de ${esc(f.autorEs || '')}` : ''} · Tatoeba, CC BY 2.0 FR</p>`;
    return `<p class="eyebrow">Frase real · ${esc(t.label)}</p><p class="fr-frase-verb"><span lang="fr">${esc(v.inf)}</span> <small>${esc(v.es)}</small></p>
<p class="exam-question fr-sentence fr-frase" lang="fr">${esc(a)}${gap}${esc(b ?? '')}</p><p class="fr-muted small">${esc(f.es)}</p>
${done ? '' : `<div class="fr-accents" role="group" aria-label="Insertar letra con acento">${ACCENTS.map(c => `<button type="button" data-action="accent" data-char="${c}" tabindex="-1">${c}</button>`).join('')}</div>`}
${done ? `<div class="fr-verdict is-${answer.result}" role="status"><b>${answer.result === 'ok' ? '✓ Correcto' : answer.result === 'casi' ? '≈ Casi: revisa los acentos' : '✕ No es así'}</b><p lang="fr" class="fr-solution">${esc(f.text.replace('___', f.answer))} ${speakBtn(f.text.replace('___', f.answer), 'Escuchar la frase')}</p>${answer.result !== 'ok' && answer.answer ? `<p class="small">Escribiste: <span lang="fr">${esc(answer.answer)}</span></p>` : ''}<a class="fr-link" href="#/verbo/${esc(v.id)}">Ver la conjugación completa de ${esc(v.inf)} →</a>${credit}</div>` : ''}`;
  }
  if (card.type === 'aux') {
    const v = byInf.get(card.inf);
    const correct = auxOf(v) === 'etre' ? 'être' : 'avoir';
    const pp = participes(v).pp;
    const done = !!answer;
    const entry = conjugate(v, 'passe_compose')[card.p] || conjugate(v, 'passe_compose').find(Boolean);
    return `<p class="eyebrow">Passé composé · ¿qué auxiliar?</p><h2 class="exam-question fr-prompt"><span lang="fr">${esc(v.inf)}</span> <small>${esc(v.es)} · participio <span lang="fr">${esc(pp)}</span></small></h2>
<div class="fr-options">${['avoir', 'être'].map(o => `<button type="button" class="fr-option${done && o === correct ? ' is-right' : ''}${done && answer.answer === o && o !== correct ? ' is-wrong' : ''}" data-action="drill-choose" data-value="${o}" ${done ? 'disabled' : ''}>${o}</button>`).join('')}</div>
${done ? `<div class="fr-verdict is-${answer.result}" role="status"><b>${answer.result === 'ok' ? '✓ Correcto' : '✕ No es así'}</b><p lang="fr" class="fr-solution">${esc(full(entry))} ${speakBtn(full(entry))}</p><p class="small">${parseInf(v.inf).pron ? 'Todos los verbos pronominales forman el passé composé con être.' : v.aux === 'ambos' ? 'Sin complemento directo va con être (je suis sorti); con complemento directo, con avoir (j\'ai sorti le chien).' : correct === 'être' ? 'Es uno de los verbos de movimiento o cambio de estado que van con être: el participio concuerda con el sujeto.' : 'La gran mayoría de verbos forman el passé composé con avoir.'}</p></div>` : ''}`;
  }
  const u = uso.find(x => x.id === card.id);
  const done = !!answer;
  const [a, b] = u.text.split('___');
  const filled = done ? `<mark lang="fr">${esc(u.options[u.correct])}</mark>` : '<span class="fr-gap">_____</span>';
  return `<p class="eyebrow">¿Qué tiempo va aquí? · ${esc(u.nivel)}</p><h2 class="exam-question fr-sentence" lang="fr">${esc(a)}${filled}${esc(b ?? '')}</h2>
<div class="fr-options">${u.options.map((o, i) => `<button type="button" class="fr-option${done && i === u.correct ? ' is-right' : ''}${done && answer.answer === String(i) && i !== u.correct ? ' is-wrong' : ''}" data-action="drill-choose" data-value="${i}" lang="fr" ${done ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div>
${done ? `<div class="fr-verdict is-${answer.result}" role="status"><b>${answer.result === 'ok' ? '✓ Correcto' : '✕ No es así'}</b><p>${ctx.rich(u.why)}</p>${u.es ? `<p class="small fr-muted">${esc(u.es)}</p>` : ''}${speakBtn(u.text.replace('___', u.options[u.correct]), 'Escuchar la frase')}</div>` : ''}`;
}

function sesionPage() {
  const s = currentDrill();
  if (!s) return `${ctx.heading('No hay una práctica en marcha', 'Prepara una nueva desde la pantalla de práctica.')}<a class="btn" href="#/practicar">Preparar práctica →</a>`;
  if (s.finishedAt) return resultsView(s);
  const card = s.cards[s.index];
  const answer = s.answers[s.index];
  const done = s.answers.filter(Boolean).length;
  return `<a class="back-link" href="#/practicar">← Practicar</a>
<div class="practice-heading"><div><p class="eyebrow">${esc(s.label || 'Práctica de verbos')}</p><h1>Pregunta ${s.index + 1}<span> / ${s.cards.length}</span></h1></div><span class="saved-label">${ctx.storageFailed() ? 'Sin guardar' : 'Guardado'}</span></div>
<progress class="practice-progress" value="${done}" max="${s.cards.length}" aria-label="Preguntas respondidas"></progress>
<section class="question-panel practice-panel fr-card">${cardView(card, answer)}
<div class="fr-card-actions">${answer ? `<button type="button" class="btn full" data-action="drill-next" id="drill-next">${s.index === s.cards.length - 1 ? 'Ver resultado' : 'Siguiente →'}</button>` : card.type === 'conj' || card.type === 'frase' ? `<button type="button" class="btn full" data-action="drill-check">Comprobar</button><button type="button" class="btn text" data-action="drill-skip">No lo sé · ver la respuesta</button>` : ''}</div>
<p class="small fr-hint">${card.type === 'conj' || card.type === 'frase' ? (answer ? 'Pulsa Intro para seguir.' : 'Escribe solo la forma verbal (el sujeto es opcional) y pulsa Intro.') : ''}</p></section>`;
}
function resultsView(s) {
  const total = s.cards.length;
  const ok = s.answers.filter(a => a?.result === 'ok').length;
  const casi = s.answers.filter(a => a?.result === 'casi').length;
  const fails = s.cards.map((c, i) => ({ c, a: s.answers[i] })).filter(x => x.a && x.a.result !== 'ok');
  const line = ({ c, a }) => {
    if (c.type === 'conj') { const { verb, tiempo, p } = parseKey(c.key); const e = conjugate(verb, tiempo)[p]; return `<li><span lang="fr"><b>${esc(full(e))}</b></span> <span class="fr-muted">${esc(verb.inf)} · ${esc(TIEMPO[tiempo].label)}${a.answer ? ` · escribiste «${esc(a.answer)}»` : ''}</span></li>`; }
    if (c.type === 'frase') { const f = frases.find(x => x.id === c.id); return `<li lang="fr">${esc(f.text.replace('___', f.answer))}${a.answer ? ` <span class="fr-muted">· escribiste «${esc(a.answer)}»</span>` : ''}</li>`; }
    if (c.type === 'aux') { const v = byInf.get(c.inf); return `<li><span lang="fr"><b>${esc(v.inf)}</b> → ${auxOf(v) === 'etre' ? 'être' : 'avoir'}</span></li>`; }
    const u = uso.find(x => x.id === c.id); return `<li lang="fr">${esc(u.text.replace('___', u.options[u.correct]))}</li>`;
  };
  return `${ctx.heading('Práctica terminada', `${ok + casi} de ${total} bien${casi ? ` (${casi} con fallos de acentos)` : ''}`)}
<section class="practice-result"><span class="practice-score">${ok}<small>/${total}</small></span><h2>${ok === total ? '¡Perfecto!' : ok / total >= 0.7 ? 'Muy bien, sigue así' : 'Cada fallo es un repaso que vuelve pronto'}</h2>
${fails.length ? `<div class="fr-fails"><h3>Para repasar</h3><ul>${fails.map(line).join('')}</ul></div><button type="button" class="btn full" data-action="drill-retry">Repetir los fallos (${fails.length})</button>` : ''}
<a class="btn ${fails.length ? 'secondary' : ''} full" href="#/practicar">Nueva práctica</a><a class="btn text full" href="#/inicio">Volver al inicio</a></section>`;
}

function answerCurrent(value, isText) {
  const s = currentDrill(); if (!s || s.finishedAt || s.answers[s.index]) return;
  const card = s.cards[s.index];
  let result;
  if (card.type === 'conj') {
    const { verb, tiempo, p } = parseKey(card.key);
    result = isText ? grade(conjugate(verb, tiempo)[p], value) : 'mal';
    const d = deck(); d[card.key] = review(d[card.key], result); saveDeck(d);
  } else if (card.type === 'frase') {
    const f = frases.find(x => x.id === card.id);
    const v = byInf.get(f.inf);
    const entry = conjugate(v, f.tiempo)[f.p];
    // vale la forma de la frase o cualquier forma correcta de esa persona y tiempo (p. ej. otro género)
    result = isText ? grade({ subj: '', form: f.answer, alt: entry ? [entry.form, ...entry.alt] : [] }, value) : 'mal';
    const key = itemKey(f.inf, f.tiempo, f.p);
    if (entry) { const d = deck(); d[key] = review(d[key], result); saveDeck(d); }
  } else if (card.type === 'aux') {
    const v = byInf.get(card.inf);
    result = value === (auxOf(v) === 'etre' ? 'être' : 'avoir') ? 'ok' : 'mal';
  } else {
    const u = uso.find(x => x.id === card.id);
    result = Number(value) === u.correct ? 'ok' : 'mal';
  }
  s.answers[s.index] = { answer: String(value ?? ''), result };
  saveDrill(s);
  ctx.render(false);
  setTimeout(() => document.getElementById('drill-next')?.focus({ preventScroll: true }), 0);
}
function nextCard() {
  const s = currentDrill(); if (!s || !s.answers[s.index]) return;
  if (s.index >= s.cards.length - 1) s.finishedAt = Date.now(); else s.index++;
  saveDrill(s);
  ctx.render(false);
  window.scrollTo?.(0, 0);
  setTimeout(() => document.getElementById('drill-input')?.focus({ preventScroll: true }), 0);
}

// ---------- enrutado y eventos ----------
export function verbosRoute(path, params) {
  if (path === '/verbos') return verbosPage();
  if (path.startsWith('/verbo/')) return verboPage(decodeURIComponent(path.slice(7)));
  if (path === '/practicar') return practicarPage(params);
  if (path === '/practicar/sesion') return sesionPage();
  return null;
}
export function afterRender(path) {
  if (path === '/practicar/sesion') {
    const input = document.getElementById?.('drill-input');
    if (input && !input.readOnly && document.activeElement !== input) input.focus({ preventScroll: true });
  }
}
function setOpt(change) { const o = readOpts(); change(o); ctx.write('drillOpts', o); }
export function onInput(e) {
  if (e.target.id === 'verb-search') { listFilter.q = e.target.value; const list = document.getElementById('verb-list'); if (list) list.innerHTML = verbRows(); return true; }
  return false;
}
export function onChange(e) {
  const t = e.target;
  if (t.name === 'drill-tiempo') { setOpt(o => { o.tiempos = [...document.querySelectorAll('input[name="drill-tiempo"]:checked')].map(x => x.value); }); ctx.render(false); return true; }
  if (t.name === 'drill-type') { setOpt(o => { o.types = [...document.querySelectorAll('input[name="drill-type"]:checked')].map(x => x.value); }); return true; }
  if (t.id === 'drill-set') { setOpt(o => { o.set = t.value; }); ctx.render(false); return true; }
  if (t.id === 'drill-size') { setOpt(o => { o.size = Number(t.value); }); return true; }
  return false;
}
export function onKeydown(e) {
  if (e.key !== 'Enter' || ctx.currentRoute().path !== '/practicar/sesion') return false;
  const s = currentDrill(); if (!s || s.finishedAt) return false;
  if (s.answers[s.index]) { e.preventDefault(); nextCard(); return true; }
  if (e.target.id === 'drill-input') { e.preventDefault(); answerCurrent(e.target.value, true); return true; }
  return false;
}
export function onAction(a, button) {
  switch (a) {
    case 'speak': speak(button.dataset.text || ''); return true;
    case 'verb-level': listFilter.nivel = button.dataset.level || ''; ctx.render(false); return true;
    case 'drill-tiempos': setOpt(o => { o.tiempos = button.dataset.tiempos.split(','); }); history.replaceState?.(null, '', '#/practicar'); ctx.render(false); return true;
    case 'drill-start': {
      const o = readOpts();
      const params = ctx.currentRoute().params;
      if (params.get('verbo') && byId.has(params.get('verbo'))) o.verbo = params.get('verbo'); else o.verbo = '';
      const go = () => startDrill(buildCards(o), o, o.verbo ? 'Práctica de ' + byId.get(o.verbo).inf : SET_LABEL[o.set]);
      if (activeDrill()) ctx.ask('¿Empezar otra práctica?', 'La práctica en curso se descartará. Lo que ya respondiste sigue contando en tu repaso.', 'Empezar otra', go, 'Seguir con la actual');
      else go();
      return true;
    }
    case 'accent': {
      const input = document.getElementById('drill-input'); if (!input || input.readOnly) return true;
      const ch = button.dataset.char, start = input.selectionStart ?? input.value.length, end = input.selectionEnd ?? input.value.length;
      input.value = input.value.slice(0, start) + ch + input.value.slice(end);
      input.focus(); input.setSelectionRange?.(start + ch.length, start + ch.length);
      return true;
    }
    case 'drill-check': { const input = document.getElementById('drill-input'); answerCurrent(input?.value ?? '', true); return true; }
    case 'drill-skip': answerCurrent('', false); return true;
    case 'drill-choose': answerCurrent(button.dataset.value, false); return true;
    case 'drill-next': nextCard(); return true;
    case 'drill-retry': {
      const s = currentDrill(); if (!s) return true;
      const cards = s.cards.filter((c, i) => s.answers[i] && s.answers[i].result !== 'ok');
      startDrill(cards, s.opts, 'Repaso de fallos');
      return true;
    }
    default: return false;
  }
}

// Repaso del día desde la pantalla de inicio: solo formas pendientes.
export function startReview(size = 20) {
  const d = deck(), now = Date.now();
  const keys = Object.keys(d).filter(k => d[k].due <= now && parseKey(k).verb && TIEMPO[parseKey(k).tiempo]);
  const cards = pickSession(keys, d, size, now, { dueOnly: true }).map(key => ({ type: 'conj', key }));
  return startDrill(cards, readOpts(), 'Repaso de hoy');
}
export const nextLessonTense = () => tenseStats().find(t => t.seen < t.total * 0.5)?.id || 'present';
export { IMPERATIVO_PERSONAS };
