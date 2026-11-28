// Genera content/frases/frases.json: ejercicios de huecos con frases reales de Tatoeba (francés → español).
//
// Entrada (descargas en bruto, solo en local; fuentes/ está en .gitignore):
//   fuentes/tatoeba/fra_sentences_detailed.tsv   https://downloads.tatoeba.org/exports/per_language/fra/fra_sentences_detailed.tsv.bz2
//   fuentes/tatoeba/spa_sentences_detailed.tsv   https://downloads.tatoeba.org/exports/per_language/spa/spa_sentences_detailed.tsv.bz2
//   fuentes/tatoeba/fra-spa_links.tsv            https://downloads.tatoeba.org/exports/per_language/fra/fra-spa_links.tsv.bz2
// (descomprimidos; formato: id, idioma, texto, usuario, fecha de alta, fecha de cambio / id francés, id español)
//
// Para cada verbo de content/verbos/verbos.json y cada tiempo practicado se buscan frases que contengan
// una forma conjugada completa (sujeto + forma, como la genera dist/conjugador.js), como palabras enteras
// y sin distinguir mayúsculas. Solo se aceptan coincidencias sin ambigüedad (ver «Reglas» más abajo).
//
// Uso: node scripts/build-frases.mjs [--seed N]
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { conjugate, full, parseInf, TIEMPO } from '../dist/conjugador.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SRC = path.join(root, 'fuentes', 'tatoeba');
const OUT = path.join(root, 'content', 'frases', 'frases.json');

const TIEMPOS = ['present', 'passe_compose', 'imparfait', 'futur_simple', 'conditionnel', 'subjonctif', 'futur_proche', 'passe_recent', 'plus_que_parfait'];
const MAIN = new Set(['present', 'passe_compose', 'imparfait', 'futur_simple']);
const TOP = 60; // los 60 verbos más frecuentes reciben más frases
const quota = (rank, t) => (MAIN.has(t) ? (rank < TOP ? 6 : 4) : (rank < TOP ? 4 : 2));
const MAX_TOTAL = 2500;
const seedArg = process.argv.indexOf('--seed');
const SEED = seedArg > 0 ? Number(process.argv[seedArg + 1]) : 1;

// ---------- utilidades ----------
const LETTER = /[\p{L}\p{N}]/u;
const isLetter = c => c !== undefined && LETTER.test(c);
// misma longitud que el original para poder recortar por posiciones
const norm = s => s.toLowerCase().replace(/[’ʼ`´]/g, "'").replace(/[\s  ]/g, ' ');
const words = s => s.split(/\s+/).filter(Boolean);
function hash(str) { let h = 2166136261 ^ SEED; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

function readTsv(file, onRow) {
  const p = path.join(SRC, file);
  if (!existsSync(p)) throw Error(`Falta ${p}. Descarga y descomprime los archivos de Tatoeba (ver cabecera del script).`);
  const text = readFileSync(p, 'utf8');
  let start = 0;
  while (start < text.length) {
    let end = text.indexOf('\n', start); if (end < 0) end = text.length;
    const line = text.slice(start, end).replace(/\r$/, '');
    if (line) onRow(line.split('\t'));
    start = end + 1;
  }
}

// ---------- filtros de calidad ----------
// Solo letras, espacios y puntuación simple; nada de comillas, paréntesis, cifras, barras, etc.
const CLEAN_FR = /^[\p{L} '’,.;:!?\-  ]+$/u;
const CLEAN_ES = /^[\p{L} '’,.;:!?¡¿\-  ]+$/u;
const multiSentence = s => /[.!?…;:]\s*\S/.test(s.replace(/\.\.\.$|…$/, '').replace(/[.!?…]+\s*$/, '')) || /\.\.\./.test(s);
const allCaps = s => words(s).some(w => { const l = w.replace(/[^\p{L}]/gu, ''); return l.length >= 2 && l === l.toUpperCase() && l !== l.toLowerCase(); });
// temas poco adecuados para una app de estudio
const BLOCK = /(foutre|fous|fout|putain|merde|merdes|con|conne|cons|connard|connasse|salope|salaud|bite|cul|encul\p{L}*|chier|niquer?|bordel|putes?|chattes?|préservatifs?|sexe|sexuel(le)?s?|baiser|baisé|suicid\p{L}*|viol|violée?s?|violer|drogues?|nazis?|hitler)|\p{L}+ l'amour/iu;
function okFr(s) {
  if (BLOCK.test(s)) return false;
  if (!s || s.length > 110 || !CLEAN_FR.test(s) || multiSentence(s) || allCaps(s)) return false;
  if (!/^\p{Lu}/u.test(s) || !/[.!?]$/.test(s)) return false;
  const n = words(s).length;
  return n >= 3 && n <= 14;
}
function okEs(s) {
  return !!s && s.length <= 130 && CLEAN_ES.test(s) && !multiSentence(s.replace(/^[¡¿]/, '')) && !allCaps(s);
}

// ---------- datos ----------
const { verbos } = JSON.parse(readFileSync(path.join(root, 'content/verbos/verbos.json'), 'utf8'));
const rankOf = new Map(verbos.map((v, i) => [v.inf, i]));

const links = new Map(); // fra id → [spa id]
readTsv('fra-spa_links.tsv', ([f, s]) => { const a = links.get(+f); a ? a.push(+s) : links.set(+f, [+s]); });
const spaWanted = new Set([...links.values()].flat());
const spa = new Map();
readTsv('spa_sentences_detailed.tsv', ([id, lang, text, user]) => {
  if (lang === 'spa' && spaWanted.has(+id) && user && user !== '\\N' && okEs(text)) spa.set(+id, { text: text.trim(), user });
});
const fra = [];
readTsv('fra_sentences_detailed.tsv', ([id, lang, text, user]) => {
  if (lang !== 'fra' || !links.has(+id) || !user || user === '\\N') return;
  text = text.trim();
  if (!okFr(text)) return;
  // traducción: la más corta entre las enlazadas que pasan el filtro
  const es = links.get(+id).map(s => spa.has(s) ? { id: s, ...spa.get(s) } : null).filter(Boolean).sort((a, b) => a.text.length - b.text.length || a.id - b.id)[0];
  if (es) fra.push({ id: +id, text, user, es });
});

// ---------- índice de formas ----------
// clave (minúsculas) → lecturas [{inf, tiempo, p, subj, form}]
const index = new Map();
const add = (key, r) => { const a = index.get(key); a ? a.push(r) : index.set(key, [r]); };
// sujetos alternativos: il → elle / on, ils → elles (también tras «qu'»)
const subjVariants = (subj, p) => p === 2 ? [subj, subj.replace(/il$/, 'elle'), subj.replace(/il$/, 'on')] : p === 5 ? [subj, subj.replace(/ils$/, 'elles')] : [subj];
const formsOf = e => (e ? [e.form, ...e.alt] : []);
const SIMPLE_AUX = new Set(['present', 'imparfait', 'futur_simple', 'conditionnel', 'subjonctif']);

for (const v of verbos) {
  const pres = conjugate(v, 'present'), imp = conjugate(v, 'imparfait');
  for (const t of TIEMPOS) {
    conjugate(v, t).forEach((e, p) => {
      if (!e) return;
      for (const form of formsOf(e)) {
        // Regla: un subjuntivo idéntico al presente o al imperfecto de la misma persona (que je mange,
        // que nous mangions) no se puede distinguir por la forma; no se indexa.
        if (t === 'subjonctif' && (formsOf(pres[p]).includes(form) || formsOf(imp[p]).includes(form))) continue;
        for (const s of new Set(subjVariants(e.subj, p))) {
          add(norm(full({ subj: s, form })), { inf: v.inf, tiempo: t, p, subj: s, form });
        }
      }
    });
  }
}
const subjFormsOf = (inf, p) => formsOf(conjugate(verbos[rankOf.get(inf)], 'subjonctif')[p]);
const firstWords = new Set([...index.keys()].map(k => k.split(/[ ']/)[0]));
const maxWords = Math.max(...[...index.keys()].map(k => k.split(' ').length));

// ---------- reglas de contexto ----------
const PRONOUNS = new Set(['je', "j'", 'tu', 'il', 'elle', 'on', 'nous', 'vous', 'ils', 'elles', 'me', "m'", 'te', "t'", 'se', "s'", 'le', 'la', "l'", 'les', 'lui', 'leur', 'y', 'en', 'ne', "n'"]);
const CLITICS = new Set(['le', 'la', "l'", 'les', 'lui', 'leur', 'y', 'en', 'me', "m'", 'te', "t'", 'se', "s'", 'nous', 'vous']);
const ADVERBS = new Set(['déjà', 'bien', 'mal', 'beaucoup', 'toujours', 'jamais', 'souvent', 'enfin', 'vraiment', 'trop', 'peu', 'encore', 'tout', 'tous', 'presque', 'sûrement', 'certainement', 'probablement', 'rarement', 'longtemps', 'vite', 'aussi', 'même', 'pas', 'plus', 'point', 'assez', 'mieux', 'finalement', 'soudain', 'peut-être', 'juste', 'seulement', 'récemment', 'complètement', 'totalement', 'immédiatement', 'aussitôt', 'tôt', 'tard', 'ensuite', 'alors', 'donc', 'là', 'ici', 'hier', 'ainsi', 'très', 'si', 'tellement']);
// palabras que acaban como un participio pero no lo son
const NOT_PP = new Set(['ici', 'aussi', 'ceci', 'parmi', 'ami', 'amie', 'amis', 'amies', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'midi', 'minuit', 'nuit', 'petit', 'petite', 'petits', 'petites', 'tout', 'tous', 'plus', 'du', 'au', 'aux', 'sous', 'lui', 'celui', 'oui', 'ni', 'si', 'gris', 'prix', 'avis', 'pays', 'fois', 'mois', 'trois', 'jamais', 'mais', 'très', 'peu', 'joli', 'jolie', 'jolis', 'jolies', 'poli', 'polie', 'lit', 'esprit', 'droit', 'fruit', 'bruit', 'gratuit', 'gratuite', 'dessus', 'dessous', 'depuis', 'puis', 'aujourd\'hui', 'appétit', 'tu', 'abri', 'souci', 'cri', 'ennui', 'tissu', 'menu', 'bus', 'virus', 'cactus', 'jus', 'bleu', 'bleue', 'bleus', 'feu', 'jeu', 'lieu', 'dieu']);
const PP_END = /(é|ée|és|ées|i|ie|is|ies|u|ue|us|ues|û|ît|it|ite|its|ites|ert|erte|erts|ertes|int|inte|ints|intes|ort|orte|orts|ortes|ait|aite|aits|aites|ise|ises)$/;
const isPP = w => !!w && !NOT_PP.has(w) && !/eau$/.test(w) && PP_END.test(w) && w.length > 1;
const ppSet = new Set();
for (const v of verbos) {
  const e = conjugate(v, 'passe_compose');
  e.forEach(x => x && formsOf(x).forEach(f => { const w = f.split(' ').pop(); ppSet.add(w); }));
}
const looksPP = w => !!w && (ppSet.has(w) || isPP(w));
const isInf = w => !!w && /(er|ir|re|oir)$/.test(w) && w.length > 3;

// Pasado simple con la misma forma que el presente en singular (il finit, il dit, je vis = voir).
const PS_SAME = new Set(['finir', 'choisir', 'réussir', 'grandir', 'dire', 'rire', 'sourire', 'vivre']);
const ES_NOT_PRET = new Set(['qué', 'sé', 'café', 'bebé', 'josé', 'fe', 'té', 'olé', 'puré', 'sí', 'aquí', 'allí', 'ahí', 'mí', 'así', 'aquí', 'rubí', 'jabalí', 'esquí', 'maniquí', 'tú', 'ojalá', 'está', 'mamá', 'papá', 'sofá', 'más', 'allá', 'acá', 'jamás', 'también', 'quién', 'según', 'algún', 'ningún', 'aún', 'menú']);
const spanishPreterite = es => words(norm(es).replace(/[^\p{L} ]/gu, ' ')).some(w => !ES_NOT_PRET.has(w) && w.length > 2 && (/ó$/.test(w) || /(aste|iste)$/.test(w) || /[^q]u?é$/.test(w) && w.length > 4 || /í$/.test(w) && w.length > 3));

const HABITUAL = /(chaque|tous les|toutes les|souvent|d'habitude|habituellement|parfois|toujours|généralement|le (lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|matin|soir|week-end))/;
const reasons = {};
const reject = r => { reasons[r] = (reasons[r] || 0) + 1; return false; };

function contextOk(m, sentence, lowered) {
  const r = m.r;
  const before = lowered.slice(0, m.start).trimEnd();
  const prevWord = (before.match(/(\p{L}+'?|\p{L}*')$/u) || [''])[0];
  const after = words(lowered.slice(m.end).replace(/[^\p{L}' -]/gu, ' '));
  const [n1, n2, n3] = after;
  // el sujeto no puede ir precedido de otro pronombre (nous nous sommes…, je vous dis…)
  // (salvo «s'il» = si + il, y «l'on»)
  const okPrev = (prevWord === "s'" && /^ils?$/.test(r.subj)) || (prevWord === "l'" && r.subj === 'on');
  if (PRONOUNS.has(prevWord) && !okPrev) return reject('pronombre delante del sujeto');
  if (/-$/.test(before)) return reject('guion delante');
  const simpleAux = (r.inf === 'avoir' || r.inf === 'être') && SIMPLE_AUX.has(r.tiempo);
  const passiveCompound = r.inf === 'être' && (r.tiempo === 'passe_compose' || r.tiempo === 'plus_que_parfait');
  if (simpleAux || passiveCompound) {
    // avoir/être + participio = tiempo compuesto (o pasiva) de otro verbo: il a fumé, il est fatigué, il a été vu
    if (looksPP(n1)) return reject('auxiliar + participio');
    const adv = w => !!w && (ADVERBS.has(w) || /ment$/.test(w));
    if (adv(n1) && (looksPP(n2) || (adv(n2) && looksPP(n3)))) return reject('auxiliar + adverbio + participio');
  }
  // je suis = être o suivre: solo être, y nunca seguido de participio (ya cubierto) ni con «sigo» en la traducción
  if (r.inf === 'être' && r.p === 0 && r.form === 'suis' && /\bsig(o|uiendo)\b/i.test(sentence.es.text)) return reject('je suis = suivre');
  // aller en presente + infinitivo = futur proche de otro verbo; venir en presente + de = passé récent
  if (r.inf === 'aller' && r.tiempo === 'present' && (isInf(n1) || (CLITICS.has(n1) && isInf(n2)) || /^[mtsl]'/.test(n1 || ''))) return reject('aller + infinitivo');
  if ((r.inf === 'venir' || r.inf === 'revenir') && r.tiempo === 'present' && /^(de|d')/.test(n1 || '')) return reject('venir de');
  // aller + infinitivo con valor habitual (elle va courir chaque matin) no es futur proche
  if (r.tiempo === 'futur_proche' && HABITUAL.test(lowered)) return reject('futur proche habitual');
  // presente/imperfecto tras «que» con la misma forma que el subjuntivo: ambiguo
  if ((r.tiempo === 'present' || r.tiempo === 'imparfait') && /(^|[^\p{L}])qu(e |')$/u.test(lowered.slice(0, m.start)) && subjFormsOf(r.inf, r.p).includes(r.form)) return reject('que + forma igual al subjuntivo');
  // pasado simple idéntico al presente: se descarta si la traducción va en pretérito indefinido
  if (r.tiempo === 'present' && r.p <= 2 && PS_SAME.has(r.inf) && spanishPreterite(sentence.es.text)) return reject('posible passé simple');
  // futur simple/conditionnel de être/avoir/aller + infinitivo es normal; nada más que comprobar
  return true;
}

// ---------- búsqueda ----------
const candidates = new Map(); // inf|tiempo → [cand]
let matchedSentences = 0;
for (const s of fra) {
  const lowered = norm(s.text);
  const starts = [];
  for (let i = 0; i < lowered.length; i++) if (isLetter(lowered[i]) && !isLetter(lowered[i - 1])) starts.push(i);
  const ends = [];
  for (let i = 1; i <= lowered.length; i++) if (isLetter(lowered[i - 1]) && !isLetter(lowered[i])) ends.push(i);
  const found = [];
  for (const st of starts) {
    const fw = lowered.slice(st).match(/^[\p{L}]+'?/u)[0];
    if (!firstWords.has(fw.replace(/'$/, '')) && !firstWords.has(fw)) continue;
    let count = 0;
    for (const en of ends) {
      if (en <= st) continue;
      if (lowered[en - 1] === ' ') continue;
      const key = lowered.slice(st, en);
      if (key.split(' ').length > maxWords) break;
      const nx = lowered[en];
      if (nx === "'" || nx === '-') continue; // palabra entera: nada pegado detrás
      const rs = index.get(key);
      if (rs) found.push({ start: st, end: en, key, rs });
      if (++count > 40) break;
    }
  }
  if (!found.length) continue;
  matchedSentences++;
  // la lectura más larga gana: «il a» dentro de «il a mangé», «je vais» dentro de «je vais manger»
  const kept = found.filter(m => !found.some(o => o !== m && o.start <= m.start && o.end >= m.end && (o.end - o.start) > (m.end - m.start)));
  for (const m of kept) {
    // ambigua: varias lecturas con distinto verbo, tiempo o persona (il a plu = plaire / pleuvoir)
    const ids = new Set(m.rs.map(r => `${r.inf}|${r.tiempo}|${r.p}`));
    if (ids.size > 1) { reject('forma ambigua'); continue; }
    m.r = m.rs[0];
    if (s.text.slice(m.start, m.end).includes('-')) { reject('guion'); continue; }
    if (!contextOk(m, s, lowered)) continue;
    const subjLen = m.r.subj.length + (m.r.subj.endsWith("'") ? 0 : 1);
    const fs = m.start + subjLen;
    const answer = s.text.slice(fs, m.end);
    const text = s.text.slice(0, fs) + '___' + s.text.slice(m.end);
    const n = words(s.text).length;
    // puntuación: frases de 4 a 12 palabras primero, luego más cortas; desempate pseudoaleatorio estable
    const score = (n >= 4 && n <= 12 ? 0 : 100) + Math.abs(n - 7) * 2 + (s.es.text.length > 80 ? 10 : 0) + (kept.length > 1 ? 3 : 0) + (words(text.replace('___', ' ')).length < 3 ? 20 : 0);
    const k = m.r.inf + '|' + m.r.tiempo;
    const c = { s, r: m.r, answer, text, score, tie: hash(s.id + k) };
    candidates.has(k) ? candidates.get(k).push(c) : candidates.set(k, [c]);
  }
}

// ---------- selección equilibrada ----------
// Se rellenan primero las casillas (verbo × tiempo) con menos candidatas, para que las frases que
// sirven a varias no se las lleve un verbo frecuente. Dentro de cada casilla se alternan las personas.
const used = new Set();
// casi duplicados dentro de una casilla: mismo comienzo hasta el hueco y mismas dos palabras después
// (dos claves: lo que va antes del hueco + dos palabras después, y la respuesta + tres palabras después)
const near = c => { const [a, b] = norm(c.text).split('___'); const w = words(b.replace(/[^\p{L}' ]/gu, ' ')); return [a + '___' + w.slice(0, 2).join(' '), norm(c.answer) + '___' + w.slice(0, 3).join(' '), norm(c.s.es.text)]; };
const chosen = [];
const cells = [];
for (const v of verbos) for (const t of TIEMPOS) {
  const list = (candidates.get(v.inf + '|' + t) || []).sort((a, b) => a.score - b.score || a.tie - b.tie);
  if (list.length) cells.push({ v, t, list, q: quota(rankOf.get(v.inf), t) });
}
cells.sort((a, b) => a.list.length - b.list.length);
for (const cell of cells) {
  const byP = new Map();
  for (const c of cell.list) { if (!byP.has(c.r.p)) byP.set(c.r.p, []); byP.get(c.r.p).push(c); }
  const queues = [...byP.values()].sort((a, b) => a[0].score - b[0].score || a[0].tie - b[0].tie);
  let got = 0, progress = true;
  const seenText = new Set();
  while (got < cell.q && progress) {
    progress = false;
    for (const q of queues) {
      while (q.length && (used.has(q[0].s.id) || near(q[0]).some(k => seenText.has(k)))) q.shift();
      if (!q.length || got >= cell.q) continue;
      const c = q.shift();
      used.add(c.s.id); near(c).forEach(k => seenText.add(k));
      chosen.push(c); got++; progress = true;
    }
  }
}
// tope global: se recorta empezando por los verbos menos frecuentes y los tiempos secundarios
if (chosen.length > MAX_TOTAL) {
  const prio = c => (MAIN.has(c.r.tiempo) ? 0 : 1000) + rankOf.get(c.r.inf);
  chosen.sort((a, b) => prio(a) - prio(b));
  chosen.length = MAX_TOTAL;
}
const tOrder = Object.fromEntries(TIEMPOS.map((t, i) => [t, i]));
chosen.sort((a, b) => rankOf.get(a.r.inf) - rankOf.get(b.r.inf) || tOrder[a.r.tiempo] - tOrder[b.r.tiempo] || a.r.p - b.r.p || a.s.id - b.s.id);

const frases = chosen.map(c => ({
  id: `t${c.s.id}-0`, inf: c.r.inf, tiempo: c.r.tiempo, p: c.r.p, text: c.text, answer: c.answer,
  es: c.s.es.text, src: c.s.id, autor: c.s.user, srcEs: c.s.es.id, autorEs: c.s.es.user
}));
const out = {
  _nota: 'Generado por scripts/build-frases.mjs a partir de las exportaciones de Tatoeba (frases en francés con su traducción al español). No editar a mano: se regenera. Cada frase conserva su número de Tatoeba y su autor (src/autor; srcEs/autorEs para la traducción), como exige la licencia.',
  licencia: 'CC BY 2.0 FR',
  fuente: 'https://tatoeba.org',
  frases
};
mkdirSync(path.dirname(OUT), { recursive: true });
// una frase por línea: diffs legibles y archivo compacto
const body = '{\n' + ['_nota', 'licencia', 'fuente'].map(k => `  ${JSON.stringify(k)}: ${JSON.stringify(out[k])},`).join('\n') +
  '\n  "frases": [\n' + frases.map(f => '    ' + JSON.stringify(f)).join(',\n') + '\n  ]\n}\n';
writeFileSync(OUT, body);

// ---------- estadísticas ----------
const LV = ['A1', 'A2', 'B1'];
const lvl = f => LV[Math.max(LV.indexOf(verbos[rankOf.get(f.inf)].nivel), LV.indexOf(TIEMPO[f.tiempo].nivel))];
const countBy = (arr, fn) => arr.reduce((m, x) => (m[fn(x)] = (m[fn(x)] || 0) + 1, m), {});
console.log(`Frases francesas con traducción válida: ${fra.length} · con alguna forma: ${matchedSentences}`);
console.log(`Ejercicios: ${frases.length} · ${(Buffer.byteLength(body) / 1024).toFixed(0)} KB · verbos con frases: ${new Set(frases.map(f => f.inf)).size}/${verbos.length}`);
console.log('Por tiempo:', countBy(frases, f => f.tiempo));
console.log('Por nivel del verbo:', countBy(frases, f => verbos[rankOf.get(f.inf)].nivel));
console.log('Por nivel (máx. verbo/tiempo):', countBy(frases, lvl));
console.log('Por persona:', countBy(frases, f => f.p));
console.log('Descartes por regla:', reasons);
if (process.argv.includes('--sample')) {
  const n = Number(process.argv[process.argv.indexOf('--sample') + 1]) || 25;
  const pick = [...frases].sort((a, b) => hash(a.id + 'x') - hash(b.id + 'x')).slice(0, n);
  for (const f of pick) console.log(`${f.inf} | ${f.tiempo} | p${f.p} | ${f.text} → ${f.answer} | ${f.es}`);
}
