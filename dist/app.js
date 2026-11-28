// Bitácora Français. Derivado de Bitácora Ciber (py-qwerty/bitacora-ciberseguridad): se conservan el guardado
// local con respaldo en memoria, el enrutado por fragmento, el diálogo accesible, el formato de los temas
// (bloques y esquemas) y el diseño. El contenido y las secciones son propios del francés.
import { ICONS, validateLeccion } from './core.js?v=2';
import { TIEMPO } from './conjugador.js?v=1';
import { setupVerbos, loadVerbos, isVerbosPath, verbosRoute, afterRender, onAction, onInput, onChange, onKeydown, dueCount, tenseStats, startReview, verbCount } from './verbos.js?v=2';

const $ = s => document.querySelector(s);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PREFIX = 'bitacora-fr:v1:';
const APP = 'Bitácora Français';
const memory = new Map();
let storageFailed = false;
function warnStorage() {
  storageFailed = true;
  $('#notice').hidden = false;
  $('#notice').textContent = 'No se puede guardar el progreso en este navegador. Puedes continuar, pero se perderá al cerrar esta página.';
}
function read(key, fallback = null) {
  if (storageFailed && memory.has(key)) return memory.get(key);
  let raw;
  try { raw = localStorage.getItem(PREFIX + key); }
  catch { warnStorage(); return memory.get(key) ?? fallback; }
  if (!raw) return memory.get(key) ?? fallback;
  try { return JSON.parse(raw); }
  catch {
    $('#notice').hidden = false;
    $('#notice').textContent = 'Se han descartado datos guardados no válidos. Puedes continuar con normalidad.';
    return memory.get(key) ?? fallback;
  }
}
function write(key, value) {
  memory.set(key, value);
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); }
  catch { warnStorage(); }
}
const main = $('#main');
let ready = false, leccionIndex = [];
const leccionCache = new Map();
const currentRoute = () => {
  const [path, query = ''] = (location.hash.slice(1) || '/inicio').split('?');
  return { path, params: new URLSearchParams(query) };
};
const rich = value => esc(value).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`([^`\n]+)`/g, '<code class="ic">$1</code>').replace(/\n/g, '<br>');
function heading(title, text) {
  return `<div class="page-heading"><h1>${title}</h1>${text ? `<p class="lead">${text}</p>` : ''}</div>`;
}
function notFound() { return `${heading('No encontramos esa página.', 'Puede que el enlace sea antiguo.')}<a class="btn" href="#/inicio">Volver al inicio</a>`; }

// ---------- bloques de las lecciones (mismo formato que los temas de Bitácora Ciber) ----------
const dgIcon = name => `<svg class="dg-ico" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name] || ''}</svg>`;
const dgNode = (n, tone, tag = 'div', extra = '') => `<${tag} class="dg-node${n.tone || tone ? ` tone-${n.tone || tone}` : ''}${extra}"><span class="dg-icon">${dgIcon(n.icon)}</span><span class="dg-text"><b>${rich(n.title)}</b>${n.text ? `<small>${rich(n.text)}</small>` : ''}</span></${tag}>`;
const dgLine = (dir, label) => `<span class="dg-wire dg-wire-${dir}" aria-hidden="true"></span>${label ? `<span class="dg-wire-label">${rich(label)}</span>` : ''}`;
function diagramBlock(b) {
  const cap = `<figcaption><b>${rich(b.title)}</b>${b.caption ? `<span>${rich(b.caption)}</span>` : ''}</figcaption>`;
  let body = '';
  if (b.kind === 'flow') body = `<ol class="dg-flow">${b.items.map((n, i) => `<li>${dgNode(n, '')}</li>${i < b.items.length - 1 ? `<li class="dg-link">${dgLine('out', b.links?.[i])}</li>` : ''}`).join('')}</ol>`;
  else if (b.kind === 'compare') body = `<div class="dg-compare">${b.columns.map(c => `<section class="dg-col tone-${c.tone || 'accent'}">${dgNode(c, '', 'div', ' dg-plain')}<ul>${c.items.map(i => `<li>${rich(i)}</li>`).join('')}</ul></section>`).join('')}</div>`;
  else if (b.kind === 'tree') { const tree = t => `<div class="dg-tree">${dgNode(t.question, '', 'div', ' dg-solid dg-q')}<ul class="dg-branches">${t.branches.map(br => `<li><span class="dg-branch-label">${rich(br.label)}</span>${br.tree ? tree(br.tree) : dgNode(br.result, '')}</li>`).join('')}</ul></div>`; body = tree(b); }
  else if (b.kind === 'layers') { const nest = i => `<div class="dg-layer" style="--d:${i}">${dgNode(b.items[i], '', 'div', ' dg-plain')}${i < b.items.length - 1 ? nest(i + 1) : ''}</div>`; body = nest(0); }
  else body = `<ul class="dg-members">${(b.items || b.members || []).map(m => `<li>${dgNode(m, '')}</li>`).join('')}</ul>`;
  return `<figure class="tb-diagram dg-${b.kind}">${cap}<div class="dg-body">${body}</div></figure>`;
}
function temaBlock(b) {
  const title = b.title ? `<h4>${rich(b.title)}</h4>` : '';
  switch (b.type) {
    case 'p': return `<p>${rich(b.text)}</p>`;
    case 'analogy': return `<aside class="tb tb-analogy"><span class="tb-label">Imagínalo así</span>${title}<p>${rich(b.text)}</p></aside>`;
    case 'term': return `<dl class="tb tb-term"><dt>${rich(b.term)}</dt><dd>${rich(b.text)}</dd></dl>`;
    case 'list': return `<div class="tb-list">${title}<ul>${b.items.map(i => `<li>${rich(i)}</li>`).join('')}</ul></div>`;
    case 'steps': return `<div class="tb-list">${title}<ol class="tb-steps">${b.items.map(i => `<li>${rich(i)}</li>`).join('')}</ol></div>`;
    case 'table': return `<div class="tb-table">${title}<div class="table-wrap"><table><thead><tr>${b.head.map(h => `<th scope="col">${rich(h)}</th>`).join('')}</tr></thead><tbody>${b.rows.map(r => `<tr>${r.map((c, i) => i === 0 ? `<th scope="row">${rich(c)}</th>` : `<td>${rich(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`;
    case 'example': return `<aside class="tb tb-example"><span class="tb-label">Ejemplo</span>${title}<p>${rich(b.text)}</p></aside>`;
    case 'exam': return `<aside class="tb tb-exam"><span class="tb-label">Ojo: error típico</span>${title}<p>${rich(b.text)}</p></aside>`;
    case 'code': return `<figure class="tb-code">${b.title ? `<figcaption>${rich(b.title)}</figcaption>` : ''}<pre><code>${esc(b.text)}</code></pre></figure>`;
    case 'diagram': return diagramBlock(b);
    case 'figure': return `<figure class="tb-diagram tb-figure"><figcaption><b>${rich(b.title)}</b>${b.caption ? `<span>${rich(b.caption)}</span>` : ''}</figcaption><div class="fig-body"><img src="${esc(b.src)}" alt="${esc(b.alt)}" loading="lazy"></div></figure>`;
    case 'key': return `<aside class="tb tb-key"><span class="tb-label">Idea clave</span><p>${rich(b.text)}</p></aside>`;
    default: return '';
  }
}

// ---------- lecciones ----------
const leccionProgress = id => {
  const v = read('leccion:' + id, null); const studied = {};
  if (v && typeof v === 'object' && v.studied && typeof v.studied === 'object') for (const [k, x] of Object.entries(v.studied)) if (x === true) studied[k] = true;
  return { studied, last: v && typeof v.last === 'string' ? v.last : '' };
};
const saveLeccionProgress = (id, p) => write('leccion:' + id, { studied: p.studied, last: p.last, at: Date.now() });
function loadLeccion(id) {
  if (!leccionIndex.some(l => l.id === id)) return null;
  const cached = leccionCache.get(id); if (cached) return cached;
  const entry = { status: 'loading', data: null }; leccionCache.set(id, entry);
  fetch(`lecciones/${encodeURIComponent(id)}.json?v=1`, { signal: AbortSignal.timeout(15000) })
    .then(r => { if (!r.ok) throw Error('HTTP ' + r.status); return r.json(); })
    .then(data => { validateLeccion(data); entry.status = 'ready'; entry.data = data; })
    .catch(() => { entry.status = 'error'; })
    .finally(() => { if (currentRoute().path === '/leccion/' + id) render(false); });
  return entry;
}
const lqPicked = new Map(); // respuestas de los mini tests durante la visita
function quizItem(lid, sid, q, i) {
  const key = `${lid}/${sid}/${i}`, picked = lqPicked.get(key);
  const done = picked !== undefined;
  return `<div class="lq${done ? (picked === q.correct ? ' lq-ok' : ' lq-bad') : ''}" data-lq="${esc(key)}"><p class="lq-text">${rich(q.text)}</p><div class="lq-options" role="group" aria-label="Opciones">${q.options.map((o, k) => `<button type="button" class="tq-opt${done && k === picked ? ' is-picked' : ''}${done && k === q.correct ? ' is-right' : ''}" data-action="lq-pick" data-key="${esc(key)}" data-k="${k}" ${done ? 'disabled' : ''}><span class="option-letter">${'ABCD'[k]}</span><span>${rich(o)}</span></button>`).join('')}</div>${done ? `<div class="tq-verdict ${picked === q.correct ? 'is-ok' : 'is-bad'}"><b>${picked === q.correct ? 'Correcto' : 'No es esa'}</b><span>${rich(q.why)}</span></div><button type="button" class="tq-retry" data-action="lq-retry" data-key="${esc(key)}">Volver a intentarlo</button>` : ''}</div>`;
}
const sectionHref = (id, s) => `#/leccion/${id}?apartado=${encodeURIComponent(s)}`;
function leccionPage(id) {
  const meta = leccionIndex.find(l => l.id === id); if (!meta) return notFound();
  const entry = loadLeccion(id); const back = '<a class="back-link" href="#/lecciones">← Lecciones</a>';
  if (entry.status === 'loading') return `${back}<div class="loading"><span class="spinner" aria-hidden="true"></span><p>Cargando la lección…</p></div>`;
  if (entry.status === 'error') return `${back}${heading('No se ha podido cargar la lección.', 'Comprueba tu conexión y vuelve a intentarlo.')}<button class="btn" data-action="leccion-retry" data-id="${esc(id)}">Volver a intentarlo</button>`;
  const l = entry.data, prog = leccionProgress(id), ids = l.sections.map(s => s.id), doneN = ids.filter(s => prog.studied[s]).length, lastIdx = ids.indexOf(prog.last);
  const t = l.tiempo && TIEMPO[l.tiempo];
  const pos = leccionIndex.findIndex(x => x.id === id), next = leccionIndex[pos + 1];
  return `${back}<header class="tema-hero"><div class="tema-hero-main"><p class="tema-kicker">Lección ${meta.n ?? ''} · ${esc(l.unit)} · ${esc(l.level)}</p><h1 lang="fr">${esc(l.title)}</h1><ul class="tema-facts"><li><b>${l.sections.length}</b> apartados</li>${l.minutes ? `<li><b>${l.minutes}</b> min</li>` : ''}<li><b>${meta.quiz}</b> preguntas</li></ul><p class="tema-why">${rich(l.intro.why)}</p>
<div class="tema-progress"><p class="tema-progress-text"><b>${doneN}</b> de ${ids.length} apartados estudiados</p><progress max="${ids.length}" value="${doneN}" aria-label="Apartados estudiados"></progress>${lastIdx >= 0 ? `<a class="btn secondary tema-resume" href="${sectionHref(id, prog.last)}" data-resume="${esc(prog.last)}">Continuar donde lo dejaste · apartado ${lastIdx + 1}</a>` : ''}</div></div>
${l.intro.before || l.intro.goals ? `<div class="tema-intro">${l.intro.before ? `<section class="tema-before"><h2>Antes de empezar</h2><ul>${l.intro.before.map(i => `<li>${rich(i)}</li>`).join('')}</ul></section>` : ''}${l.intro.goals ? `<section class="tema-goals"><h2>Al terminar sabrás</h2><ul>${l.intro.goals.map(i => `<li>${rich(i)}</li>`).join('')}</ul></section>` : ''}</div>` : ''}</header>
${guide('leccion', 'Cómo estudiar esta lección', '', [['Lee los apartados en orden', 'El índice de la izquierda te dice dónde estás. Fíjate en las tablas (la terminación va en negrita) y en los recuadros «Ojo: error típico».'], ['Comprueba cada apartado', 'Responde el mini test del final: si fallas, la explicación te dice por qué. Después marca «He estudiado este apartado» y tu avance se guarda.'], [t ? 'Practica el ' + t.label : 'Pasa a la práctica', t ? 'Al terminar, practica solo este tiempo. Las formas que escribas entran en tu repaso diario hasta que las domines.' : 'Al terminar, empieza por practicar el présent desde la sección Practicar.']])}<div class="tema-layout"><nav class="tema-index" aria-label="Apartados de la lección"><details open><summary>Apartados</summary><ol>${l.sections.map((s, i) => `<li data-section-li="${esc(s.id)}"${prog.studied[s.id] ? ' class="is-studied"' : ''}><a href="${sectionHref(id, s.id)}" data-section="${esc(s.id)}"><span class="tema-index-number">${i + 1}</span><span>${esc(s.title)}</span>${s.quiz?.length ? `<small>${s.quiz.length} preg.</small>` : ''}<span class="tema-index-done" aria-hidden="true">✓</span></a></li>`).join('')}${l.summary ? `<li><a href="${sectionHref(id, 'resumen')}" data-section="resumen"><span class="tema-index-number">✓</span><span>Resumen</span></a></li>` : ''}</ol></details>${t ? `<a class="btn secondary full" href="#/practicar?tiempos=${esc(t.id)}">Practicar el ${esc(t.label)} →</a>` : ''}</nav>
<article class="tema-body">${l.sections.map((s, i) => `<section class="tema-section" id="apartado-${esc(s.id)}" aria-labelledby="titulo-${esc(s.id)}"><div class="tema-section-content"><header class="tema-section-head"><span class="tema-section-number" aria-hidden="true">${i + 1}</span><div><h2 id="titulo-${esc(s.id)}"><span class="sr-only">Apartado ${i + 1}. </span>${esc(s.title)}</h2></div></header>${s.blocks.map(temaBlock).join('')}<div class="studied-row"><button type="button" class="studied-toggle" data-action="leccion-studied" data-id="${esc(id)}" data-section="${esc(s.id)}" aria-pressed="${prog.studied[s.id] ? 'true' : 'false'}"><span class="studied-box" aria-hidden="true"></span>He estudiado este apartado</button></div></div>${s.quiz?.length ? `<aside class="tema-section-questions" aria-label="Comprueba el apartado ${i + 1}"><h3>Comprueba lo que has aprendido</h3>${s.quiz.map((q, k) => quizItem(id, s.id, q, k)).join('')}</aside>` : ''}</section>`).join('')}
${l.summary ? `<section class="tema-section tema-summary" id="apartado-resumen"><div class="tema-section-content"><h2>Resumen: lo que tienes que saber</h2><ul>${l.summary.map(i => `<li>${rich(i)}</li>`).join('')}</ul>${t ? `<a class="btn" href="#/practicar?tiempos=${esc(t.id)}">Practicar el ${esc(t.label)} →</a>` : ''}${next ? ` <a class="btn secondary" href="#/leccion/${esc(next.id)}">Siguiente lección: ${esc(next.title)} →</a>` : ''}</div></section>` : ''}
<p class="local-note">Explicación propia escrita para hispanohablantes. Consulta los créditos para ver las fuentes abiertas utilizadas.</p></article></div>`;
}
// Guía plegable al principio de cada sección: qué vas a hacer y cómo sacarle partido. Se recuerda si la ocultas.
function guide(id, title, intro, steps) {
  const closed = read('guide:' + id, false) === true;
  return '<details class="fr-guide" data-guide="' + esc(id) + '"' + (closed ? '' : ' open') + '><summary><b>' + esc(title) + '</b></summary><div class="fr-guide-body">' + (intro ? '<p>' + rich(intro) + '</p>' : '') + '<ol class="fr-steps" style="--n:' + steps.length + '">' + steps.map(([t, d]) => '<li><span><b>' + esc(t) + '</b>' + rich(d) + '</span></li>').join('') + '</ol></div></details>';
}
const NIVEL_INFO = {
  A1: { title: 'A1 · Primeros pasos', text: 'Presentarte, hablar de tu día a día en presente y contar lo que acabas de hacer o vas a hacer.' },
  A2: { title: 'A2 · Contar y planear', text: 'Contar lo que pasó y cómo era, hablar del futuro, dar instrucciones y pedir las cosas con cortesía.' },
  B1: { title: 'B1 · Matizar y opinar', text: 'Expresar deseos, dudas e hipótesis, encadenar varios tiempos en un relato y defender tu opinión.' }
};
const lessonDone = l => Object.keys(leccionProgress(l.id).studied).length >= l.sections;
function leccionesPage() {
  if (!leccionIndex.length) return heading('Lecciones', 'Todavía no hay lecciones publicadas.');
  const levels = [...new Set(leccionIndex.map(l => l.level))];
  return heading('Lecciones', 'La teoría de cada tiempo verbal, explicada desde el español.') +
    guide('lecciones', 'Cómo funcionan las lecciones', 'Hay una lección por tiempo verbal, en el orden en que conviene aprenderlos. Cada una responde a tres preguntas: **cómo se forma**, **cuándo se usa** y **en qué se diferencia del español**.', [
      ['Lee un apartado', 'Son cortos, con tablas y ejemplos traducidos. Los recuadros «Ojo» avisan de los errores típicos de hispanohablantes.'],
      ['Haz el mini test', 'Al final de cada apartado hay preguntas que se corrigen al momento y explican por qué.'],
      ['Practica el tiempo', 'Cuando termines, el botón «Practicar» te lleva a ejercicios solo de ese tiempo, que luego entran en tu repaso diario.']
    ]) +
    levels.map(lv => '<header class="fr-level-head"><h2>' + esc(NIVEL_INFO[lv]?.title || lv) + '</h2><p>' + esc(NIVEL_INFO[lv]?.text || '') + '</p></header><section class="fr-lesson-list">' +
      leccionIndex.filter(l => l.level === lv).map(l => { const p = leccionProgress(l.id); const done = Math.min(Object.keys(p.studied).length, l.sections);
        return '<a class="fr-lesson' + (done >= l.sections ? ' is-done' : '') + '" href="#/leccion/' + esc(l.id) + '"><span class="fr-lesson-n" aria-hidden="true">' + (done >= l.sections ? '✓' : (l.n ?? 0)) + '</span><div><h3 lang="fr">' + esc(l.title) + '</h3>' + (l.goals?.length ? '<ul>' + l.goals.map(g => '<li>' + rich(g.replace(/^Al terminar sabrás\s*/i, '')) + '</li>').join('') + '</ul>' : '') + '<small>' + l.sections + ' apartados · ' + l.quiz + ' preguntas' + (l.minutes ? ' · ' + l.minutes + ' min' : '') + (done ? ' · ' + done + '/' + l.sections + ' estudiados' : '') + '</small></div><span class="row-arrow" aria-hidden="true">›</span></a>'; }).join('') + '</section>').join('');
}

// ---------- inicio ----------
function home() {
  const due = dueCount();
  const stats = tenseStats();
  const started = stats.filter(t => t.seen);
  const nextL = leccionIndex.find(l => !lessonDone(l));
  const current = nextL?.level || 'B1';
  const route = ['A1', 'A2', 'B1'].map(lv => { const ls = leccionIndex.filter(l => l.level === lv); const done = ls.filter(lessonDone).length;
    return '<li class="fr-level' + (lv === current ? ' is-current' : '') + '"><span>' + lv + '</span><div><b>' + esc(NIVEL_INFO[lv].title.split(' · ')[1]) + '</b><p>' + esc(NIVEL_INFO[lv].text) + '</p><div class="fr-level-links">' + ls.map(l => '<a href="#/leccion/' + esc(l.id) + '" lang="fr">' + (lessonDone(l) ? '✓ ' : '') + esc(l.title) + '</a>').join('') + '</div>' + (ls.length ? '<progress max="' + ls.length + '" value="' + done + '" aria-label="Lecciones de ' + lv + ' terminadas"></progress>' : '') + '</div></li>'; }).join('');
  const today = due
    ? '<div class="fr-today-main"><p class="eyebrow">Repaso de hoy</p><h2><b>' + due + '</b> ' + (due === 1 ? 'forma te toca' : 'formas te tocan') + ' repasar</h2><button type="button" class="btn full" data-action="review-today">Empezar el repaso →</button></div>'
    : '<div class="fr-today-main"><p class="eyebrow">Repaso de hoy</p><h2>' + (started.length ? 'Nada pendiente. ¡Bien hecho!' : 'Empieza tu primera práctica') + '</h2><a class="btn full" href="' + (started.length ? '#/practicar' : '#/practicar?tiempos=present') + '">' + (started.length ? 'Practicar formas nuevas' : 'Practicar el présent') + ' →</a></div>';
  return heading('Bonjour !', 'Tu objetivo: el B1. Esta app se centra en lo que más cuesta: conjugar los verbos y saber qué tiempo usar.') +
    guide('inicio', 'Cómo usar la app: 15 minutos al día', 'La idea es simple: entender un tiempo verbal, practicarlo hasta que salga solo y repasarlo justo antes de olvidarlo.', [
      ['Aprende', 'En **Lecciones**, un tiempo verbal cada vez: cómo se forma, cuándo se usa y en qué se diferencia del español.'],
      ['Practica', 'En **Practicar**, escribe formas, completa frases reales y elige el tiempo correcto. Los acentos tienen botones.'],
      ['Repasa', 'Cada día, el **Repaso de hoy** te trae solo las formas que te tocan. Lo que fallas vuelve pronto; lo que dominas, cada vez más tarde.'],
      ['Consulta', 'En **Verbos** tienes las tablas completas de 143 verbos, con audio, para mirar cualquier duda.']
    ]) +
    '<section class="fr-today">' + today + (nextL ? '<a class="fr-next" href="#/leccion/' + esc(nextL.id) + '"><span class="eyebrow">Siguiente lección</span><b lang="fr">' + esc(nextL.title) + '</b><small>' + esc(nextL.goals?.[0]?.replace(/^Al terminar sabrás\s*/i, '') || nextL.unit) + '</small></a>' : '') + '</section>' +
    '<section class="fr-route" aria-labelledby="fr-route-title"><h2 id="fr-route-title">Tu ruta hasta el B1</h2><ol>' + route + '</ol></section>' +
    '<div class="fr-home"><section class="fr-progress" aria-labelledby="fr-progress-title"><h2 id="fr-progress-title">Tu dominio por tiempo verbal</h2><ul>' + stats.map(t => { const pct = t.total ? Math.round(100 * t.mastered / t.total) : 0, seen = t.total ? Math.round(100 * t.seen / t.total) : 0; return '<li><a href="#/practicar?tiempos=' + t.id + '"><span class="fr-progress-name"><b lang="fr">' + esc(t.label) + '</b><small>' + t.nivel + ' · ' + t.mastered + '/' + t.total + ' dominadas' + (t.due ? ' · ' + t.due + ' para hoy' : '') + '</small></span><span class="fr-bar" aria-hidden="true"><span class="fr-bar-seen" style="width:' + seen + '%"></span><span class="fr-bar-ok" style="width:' + pct + '%"></span></span><span class="sr-only">' + pct + '% dominado</span></a></li>'; }).join('') + '</ul><p class="small fr-muted">Barra clara: formas que ya has practicado. Barra oscura: formas dominadas (acertadas varias veces seguidas en días distintos). Toca un tiempo para practicarlo.</p></section>' +
    '<section class="topic-list" aria-label="Secciones"><a class="topic-card" href="#/verbos"><span class="unit-number">' + verbCount() + '</span><div><h2>Verbos</h2><p>Tablas completas con audio para consultar</p></div><span class="row-arrow" aria-hidden="true">›</span></a><a class="topic-card" href="#/lecciones"><span class="unit-number">' + leccionIndex.length + '</span><div><h2>Lecciones</h2><p>La teoría de cada tiempo, desde el español</p></div><span class="row-arrow" aria-hidden="true">›</span></a><a class="topic-card" href="#/practicar"><span class="unit-number">✎</span><div><h2>Practicar</h2><p>Elige tiempos y verbos y a escribir</p></div><span class="row-arrow" aria-hidden="true">›</span></a></section></div>' +
    '<p class="local-note">Tu progreso se guarda solo en este navegador.</p>';
}

function creditosPage() {
  return `${heading('Créditos y fuentes', 'De dónde sale cada cosa y con qué licencia.')}<section class="prose">
<h2>La app</h2><p>Basada en <a href="https://github.com/py-qwerty/bitacora-ciberseguridad" target="_blank" rel="noopener">Bitácora Ciber</a> de Pablo (py-qwerty), que a su vez parte de Bitácora PER. Se reutilizan su motor de estudio, el formato de los temas y el diseño. Tipografías Manrope y Barlow Condensed (SIL Open Font License). Iconos de Tabler Icons (MIT).</p>
<h2>Datos de los verbos</h2><ul><li><b>Orden por frecuencia:</b> <a href="http://www.lexique.org/" target="_blank" rel="noopener">Lexique 3.83</a> (New, Pallier et al.), licencia CC BY-SA 4.0. La lista ordenada de verbos (content/verbos/verbos.json) se publica con la misma licencia.</li><li><b>Frases de ejemplo:</b> <a href="https://tatoeba.org/" target="_blank" rel="noopener">Tatoeba</a>, licencia CC BY 2.0 FR. Cada frase muestra su número y su autor, con enlace al original.</li><li><b>Conjugaciones:</b> generadas por el conjugador propio de la app. Se comprueban, sin publicarse sus datos, contra <a href="https://github.com/bretttolbert/verbecc" target="_blank" rel="noopener">verbecc</a>.</li></ul>
<h2>Explicaciones</h2><p>Las lecciones son textos propios en español. Para contrastar se han consultado <a href="https://utexas.pressbooks.pub/texfrenchgrammar/" target="_blank" rel="noopener">Tex's French Grammar</a> y <a href="https://laits.utexas.edu/fi/" target="_blank" rel="noopener">Français interactif</a> (Universidad de Texas en Austin, CC BY).</p>
<h2>Para practicar fuera de la app</h2><ul><li><a href="https://francaisfacile.rfi.fr/" target="_blank" rel="noopener">RFI · Le français facile</a>: noticias en francés sencillo con audio y transcripción.</li><li><a href="https://apprendre.tv5monde.com/" target="_blank" rel="noopener">TV5Monde Apprendre</a>: vídeos con ejercicios por nivel.</li><li><a href="https://www.france-education-international.fr/diplome/delf-tout-public/niveau-b1/exemples-sujets" target="_blank" rel="noopener">Ejemplos oficiales del DELF B1</a> (France Éducation International).</li></ul>
<h2>Tu progreso</h2><p>Se guarda solo en este navegador (localStorage), sin cuentas ni analítica. Borrar los datos del navegador lo elimina.</p>
<h2>Audio</h2><p>La pronunciación usa la síntesis de voz de tu navegador o sistema (voz francesa si está instalada).</p></section>`;
}

// ---------- enrutado ----------
function render(focus = true) {
  if (!ready) return;
  const { path, params } = currentRoute();
  const nav = path === '/inicio' || path === '/' ? 'inicio' : path === '/verbos' || path.startsWith('/verbo/') ? 'verbos' : path.startsWith('/practicar') ? 'practicar' : path.startsWith('/leccion') ? 'lecciones' : '';
  document.querySelectorAll('[data-nav]').forEach(a => { if (a.dataset.nav === nav) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  const wide = /^\/leccion\/[a-z0-9-]+$/.test(path) || path.startsWith('/verbo/');
  main.className = wide ? 'wide-main' : path.startsWith('/practicar/') ? 'fr-narrow' : '';
  document.body.classList.toggle('route-wide', wide);
  if (path === '/inicio' || path === '/') main.innerHTML = home();
  else if (path === '/lecciones') main.innerHTML = leccionesPage();
  else if (/^\/leccion\/[a-z0-9-]+$/.test(path)) main.innerHTML = leccionPage(path.split('/')[2]);
  else if (path === '/creditos') main.innerHTML = creditosPage();
  else if (isVerbosPath(path)) main.innerHTML = verbosRoute(path, params) ?? notFound();
  else main.innerHTML = notFound();
  document.title = (main.querySelector('h1')?.innerText.replace(/\s+/g, ' ') || 'Estudiar') + ' · ' + APP;
  if (focus) { window.scrollTo(0, 0); main.focus({ preventScroll: true }); }
  const target = params.get('apartado'); if (target) scrollToSection(target, false);
  markCurrentSection();
  afterRender(path);
}
function markCurrentSection(save = false) {
  const index = document.querySelector?.('.tema-index'); if (!index) return;
  const sections = [...document.querySelectorAll('.tema-section[id^="apartado-"]')]; if (!sections.length) return;
  const line = innerHeight * .3; let current = sections[0]; let reached = false;
  for (const s of sections) { if (s.getBoundingClientRect().top <= line) { current = s; reached = true; } else break; }
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) { current = sections[sections.length - 1]; reached = true; }
  const id = current.id.slice(9); const link = index.querySelector(`a[data-section="${CSS.escape(id)}"]`);
  if (!link || link.getAttribute('aria-current')) return;
  index.querySelectorAll('a[aria-current]').forEach(a => a.removeAttribute('aria-current')); link.setAttribute('aria-current', 'location');
  if (save && reached && id !== 'resumen') { const m = currentRoute().path.match(/^\/leccion\/([a-z0-9-]+)$/); if (m) { const p = leccionProgress(m[1]); if (p.last !== id) { p.last = id; saveLeccionProgress(m[1], p); } } }
}
let sectionFrame = 0;
window.addEventListener('scroll', () => { if (!sectionFrame) sectionFrame = requestAnimationFrame(() => { sectionFrame = 0; markCurrentSection(true); }); }, { passive: true });
function scrollToSection(id, smooth = true) {
  const el = document.getElementById?.('apartado-' + id); if (!el) return;
  el.scrollIntoView({ behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto', block: 'start' });
  el.querySelector('h2')?.setAttribute('tabindex', '-1'); el.querySelector('h2')?.focus({ preventScroll: true });
}

// ---------- diálogo ----------
let dialogAction, dialogTrigger;
function ask(title, description, confirmLabel, action, cancelLabel = 'Cancelar') {
  dialogTrigger = document.activeElement; dialogAction = action;
  $('#dialog-title').textContent = title; $('#dialog-description').textContent = description;
  $('#dialog-confirm').textContent = confirmLabel; $('#dialog-cancel').textContent = cancelLabel;
  $('#dialog').showModal(); $('#dialog-cancel').focus();
}
$('#dialog-cancel').addEventListener('click', () => $('#dialog').close());
$('#dialog-confirm').addEventListener('click', () => { const action = dialogAction; $('#dialog').close(); action?.(); });
$('#dialog').addEventListener('close', () => { if (dialogTrigger?.isConnected) dialogTrigger.focus(); });

// ---------- eventos ----------
document.addEventListener('input', e => { onInput(e); });
document.addEventListener('toggle', e => { const g = e.target?.dataset?.guide; if (g) write('guide:' + g, !e.target.open); }, true);
document.addEventListener('change', e => { onChange(e); });
document.addEventListener('keydown', e => { if (!e.altKey && !e.ctrlKey && !e.metaKey) onKeydown(e); });
document.addEventListener('click', e => {
  if (e.target.closest('.skip')) { e.preventDefault(); main.focus(); return; }
  const sectionLink = e.target.closest('.tema-index a[data-section], a[data-resume]');
  if (sectionLink) { e.preventDefault(); history.replaceState(null, '', sectionLink.getAttribute('href')); scrollToSection(sectionLink.dataset.section || sectionLink.dataset.resume); if (matchMedia('(max-width: 1023px)').matches) sectionLink.closest('details')?.removeAttribute('open'); return; }
  const button = e.target.closest('[data-action]'); if (!button || button.disabled) return;
  const a = button.dataset.action;
  if (a === 'lq-pick' || a === 'lq-retry') {
    const key = button.dataset.key; const [lid, sid, i] = key.split('/');
    if (a === 'lq-pick') { if (!lqPicked.has(key)) lqPicked.set(key, Number(button.dataset.k)); } else lqPicked.delete(key);
    const l = leccionCache.get(lid)?.data; const q = l?.sections.find(s => s.id === sid)?.quiz?.[Number(i)];
    const el = document.querySelector(`[data-lq="${CSS.escape(key)}"]`);
    if (q && el) el.outerHTML = quizItem(lid, sid, q, Number(i));
    return;
  }
  if (a === 'leccion-studied') {
    const id = button.dataset.id, s = button.dataset.section; const p = leccionProgress(id);
    if (p.studied[s]) delete p.studied[s]; else p.studied[s] = true; saveLeccionProgress(id, p);
    const on = !!p.studied[s]; button.setAttribute('aria-pressed', String(on));
    document.querySelector(`.tema-index li[data-section-li="${CSS.escape(s)}"]`)?.classList.toggle('is-studied', on);
    const total = document.querySelectorAll('.studied-toggle').length, done = document.querySelectorAll('.studied-toggle[aria-pressed="true"]').length;
    const text = document.querySelector('.tema-progress-text'); if (text) text.innerHTML = `<b>${done}</b> de ${total} apartados estudiados`;
    const bar = document.querySelector('.tema-progress progress'); if (bar) bar.value = done;
    return;
  }
  if (a === 'leccion-retry') { leccionCache.delete(button.dataset.id); render(); return; }
  if (a === 'review-today') { startReview(); return; }
  if (a === 'reload') { location.reload(); return; }
  onAction(a, button);
});
window.addEventListener('hashchange', () => render());

setupVerbos({ read, write, esc, rich, heading, guide, notFound, render, ask, currentRoute, storageFailed: () => storageFailed });
async function init() {
  try {
    const get = url => fetch(url, { signal: AbortSignal.timeout(15000) }).then(r => { if (!r.ok) throw Error('HTTP ' + r.status); return r.json(); });
    const [verbos, idx, uso, frases] = await Promise.all([get('verbos.json?v=1'), get('lecciones/index.json?v=1').catch(() => ({ lecciones: [] })), get('uso.json?v=1').catch(() => ({ ejercicios: [] })), get('frases.json?v=1').catch(() => ({ frases: [] }))]);
    if (!Array.isArray(verbos?.verbos) || !verbos.verbos.length) throw Error('Sin verbos');
    loadVerbos(verbos, uso, frases);
    leccionIndex = Array.isArray(idx?.lecciones) ? idx.lecciones : [];
    ready = true;
    render(false);
  } catch {
    document.title = 'No se pudo cargar · ' + APP;
    main.innerHTML = '<div class="empty-state"><h1>No se han podido cargar los datos.</h1><p>Comprueba tu conexión y vuelve a intentarlo. Tu progreso guardado sigue en este navegador.</p><button class="btn" data-action="reload">Volver a cargar</button></div>';
  }
}
init();
