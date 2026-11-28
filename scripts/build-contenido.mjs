// Valida el contenido de content/ y publica los JSON que usa la web en dist/.
//  - content/verbos/verbos.json   → dist/verbos.json (cada verbo se conjuga entero para detectar errores)
//  - content/lecciones/*.json     → dist/lecciones/<id>.json + dist/lecciones/index.json
//  - content/ejercicios/uso.json  → dist/uso.json (¿qué tiempo va aquí?)
//  - content/frases/frases.json    → dist/frases.json (frases reales de Tatoeba con hueco)
import { readFile, writeFile, mkdir, readdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { validateLeccion } from '../dist/core.js';
import { conjugateAll, parseInf, slug, MODELOS, TIEMPO } from '../dist/conjugador.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const readJson = async file => JSON.parse(await readFile(path.join(root, file), 'utf8'));
const onlyCheck = process.argv.includes('--check');
const fail = msg => { throw Error(msg); };

// ---- verbos ----
const { verbos } = await readJson('content/verbos/verbos.json');
const seen = new Set();
const verbosOut = verbos.map((v, i) => {
  if (seen.has(v.inf)) fail('Verbo duplicado: ' + v.inf);
  seen.add(v.inf);
  if (!MODELOS[v.modelo]) fail(`Modelo desconocido en ${v.inf}: ${v.modelo}`);
  if (!['avoir', 'etre', 'ambos'].includes(v.aux) || !['A1', 'A2', 'B1'].includes(v.nivel) || !v.es) fail('Datos incompletos en ' + v.inf);
  conjugateAll(v);
  return { id: slug(v.inf), rank: i + 1, ...v, grupo: MODELOS[v.modelo].grupo, pron: parseInf(v.inf).pron };
});

// ---- lecciones ----
const dir = path.join(root, 'content/lecciones');
const files = (await readdir(dir).catch(() => [])).filter(f => /^\d{2}-[a-z0-9-]+\.json$/.test(f)).sort();
const lecciones = [];
for (const f of files) {
  const l = validateLeccion(JSON.parse(await readFile(path.join(dir, f), 'utf8')));
  if (f.slice(3, -5) !== l.id) fail(`El archivo ${f} debe llamarse NN-${l.id}.json`);
  if (l.tiempo !== undefined && !TIEMPO[l.tiempo]) fail(`Tiempo desconocido en ${l.id}: ${l.tiempo}`);
  if (lecciones.some(x => x.id === l.id)) fail('Lección duplicada: ' + l.id);
  lecciones.push(l);
}

// ---- ejercicios de uso ----
const usoSrc = await readJson('content/ejercicios/uso.json').catch(() => ({ ejercicios: [] }));
const usoIds = new Set();
for (const e of usoSrc.ejercicios) {
  const ok = e && typeof e.id === 'string' && !usoIds.has(e.id) && typeof e.tema === 'string' && typeof e.text === 'string' && e.text.includes('___') &&
    Array.isArray(e.options) && e.options.length >= 2 && e.options.length <= 4 && e.options.every(o => typeof o === 'string' && o.trim()) &&
    new Set(e.options).size === e.options.length && Number.isInteger(e.correct) && e.correct >= 0 && e.correct < e.options.length &&
    typeof e.why === 'string' && e.why.trim() && ['A1', 'A2', 'B1'].includes(e.nivel) && (e.es === undefined || typeof e.es === 'string');
  if (!ok) fail('Ejercicio de uso mal formado: ' + JSON.stringify(e));
  usoIds.add(e.id);
}

// ---- frases de Tatoeba ----
const frasesSrc = await readJson('content/frases/frases.json').catch(() => ({ frases: [] }));
const byInfV = new Map(verbosOut.map(v => [v.inf, v]));
const fraseIds = new Set();
for (const f of frasesSrc.frases) {
  const ok = f && typeof f.id === 'string' && !fraseIds.has(f.id) && byInfV.has(f.inf) && TIEMPO[f.tiempo] && Number.isInteger(f.p) && f.p >= 0 && f.p <= 5 &&
    typeof f.text === 'string' && f.text.split('___').length === 2 && typeof f.answer === 'string' && f.answer.trim() && typeof f.es === 'string' &&
    Number.isInteger(f.src) && typeof f.autor === 'string' && (f.srcEs === undefined || Number.isInteger(f.srcEs));
  if (!ok) fail('Frase mal formada: ' + JSON.stringify(f));
  fraseIds.add(f.id);
}

if (!onlyCheck) {
  const out = path.join(root, 'dist');
  await writeFile(path.join(out, 'verbos.json'), JSON.stringify({ verbos: verbosOut }));
  await rm(path.join(out, 'lecciones'), { recursive: true, force: true });
  await mkdir(path.join(out, 'lecciones'), { recursive: true });
  for (const l of lecciones) await writeFile(path.join(out, 'lecciones', l.id + '.json'), JSON.stringify(l));
  const index = lecciones.map((l, i) => ({ id: l.id, n: i, title: l.title, unit: l.unit, level: l.level, tiempo: l.tiempo, minutes: l.minutes, why: l.intro.why, goals: (l.intro.goals || []).slice(0, 3), sections: l.sections.length, quiz: l.sections.reduce((n, s) => n + (s.quiz?.length || 0), 0) }));
  await writeFile(path.join(out, 'lecciones', 'index.json'), JSON.stringify({ lecciones: index }));
  await writeFile(path.join(out, 'uso.json'), JSON.stringify({ ejercicios: usoSrc.ejercicios }));
  // fuera las frases sin contexto suficiente («Nous ___.»): menos de tres palabras además del hueco
  const conContexto = frasesSrc.frases.filter(f => f.text.replace('___', '').trim().split(/\s+/).length >= 3);
  await writeFile(path.join(out, 'frases.json'), JSON.stringify({ frases: conContexto }));
}
console.log(`${verbosOut.length} verbos · ${lecciones.length} lecciones · ${usoSrc.ejercicios.length} ejercicios de uso · ${frasesSrc.frases.length} frases`);
