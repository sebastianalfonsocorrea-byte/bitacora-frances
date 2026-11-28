import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { conjugate, participes, parseInf, full, grade, MODELOS, TIEMPOS, items } from '../dist/conjugador.js';

const { verbos } = JSON.parse(readFileSync(new URL('../content/verbos/verbos.json', import.meta.url), 'utf8'));
const ref = JSON.parse(readFileSync(new URL('./fixtures/conjugaisons.json', import.meta.url), 'utf8')).verbos;
const SIMPLE = ['present', 'imparfait', 'futur_simple', 'conditionnel', 'subjonctif', 'imperatif'];
const base = v => ({ ...v, inf: parseInf(v.inf).base });
const bare = e => e.form;

test('formas simples y participios coinciden con la referencia (verbecc) en todos los verbos', () => {
  const errores = [];
  for (const v of verbos) {
    const r = ref[v.inf]; assert.ok(r, 'falta en la fixture: ' + v.inf);
    const b = base(v);
    for (const t of SIMPLE) {
      const ours = conjugate(b, t);
      for (let p = 0; p < 6; p++) {
        const exp = r[t][p];
        // Desviación deliberada: pleuvoir solo se practica en 3.ª persona del singular (il pleut).
        if (!exp || exp.includes('-') || (v.inf === 'pleuvoir' && p !== 2)) continue;
        const got = ours[p] && [ours[p].form, ...ours[p].alt];
        if (!got || !got.some(f => exp.includes(f))) errores.push(`${v.inf} ${t} ${p}: ${got} ≠ ${exp}`);
      }
    }
    const { pp, ppres } = participes(b);
    if (r.pp.length && !r.pp.includes(pp)) errores.push(`${v.inf} pp: ${pp} ≠ ${r.pp}`);
    if (r.ppres.length && !r.ppres.includes(ppres)) errores.push(`${v.inf} ppres: ${ppres} ≠ ${r.ppres}`);
  }
  assert.deepEqual(errores, []);
});

const V = inf => verbos.find(v => v.inf === inf);
const line = (inf, t, p) => full(conjugate(V(inf), t)[p]);

test('tiempos compuestos: auxiliar, concordancia y verbos pronominales', () => {
  assert.equal(line('manger', 'passe_compose', 0), "j'ai mangé");
  assert.equal(line('aller', 'passe_compose', 2), 'il est allé');
  assert.deepEqual(conjugate(V('aller'), 'passe_compose')[3].alt, ['sommes allées']);
  assert.equal(line('se lever', 'passe_compose', 0), 'je me suis levé');
  assert.ok(conjugate(V('se lever'), 'passe_compose')[0].alt.includes('me suis levée'));
  assert.equal(line("s'asseoir", 'passe_compose', 5), 'ils se sont assis');
  assert.equal(line('naître', 'plus_que_parfait', 0), "j'étais né");
  assert.equal(line('devoir', 'plus_que_parfait', 3), 'nous avions dû');
  assert.ok(conjugate(V('sortir'), 'passe_compose')[0].alt.includes('ai sorti'), 'sortir admite también avoir');
  assert.equal(line('falloir', 'passe_compose', 2), 'il a fallu');
  assert.equal(conjugate(V('falloir'), 'present')[0], null);
});

test('elisión, pronombres reflexivos, perífrasis e imperativo', () => {
  assert.equal(line("s'appeler", 'present', 0), "je m'appelle");
  assert.equal(line("s'habiller", 'present', 2), "il s'habille");
  assert.equal(line('habiter', 'present', 0), "j'habite");
  assert.equal(line('avoir', 'subjonctif', 0), "que j'aie");
  assert.equal(line('être', 'subjonctif', 2), "qu'il soit");
  assert.equal(line('se lever', 'futur_proche', 3), 'nous allons nous lever');
  assert.equal(line('arriver', 'passe_recent', 0), "je viens d'arriver");
  assert.equal(line('finir', 'passe_recent', 4), 'vous venez de finir');
  assert.equal(conjugate(V('manger'), 'imperatif')[1].form, 'mange');
  assert.equal(conjugate(V('aller'), 'imperatif')[1].form, 'va');
  assert.equal(conjugate(V('se lever'), 'imperatif')[1].form, 'lève-toi');
  assert.equal(conjugate(V('pouvoir'), 'imperatif').filter(Boolean).length, 0);
  assert.equal(conjugate(V('faire'), 'gerondif')[0].form, 'en faisant');
  assert.equal(conjugate(V("s'asseoir"), 'gerondif')[0].form, "en s'asseyant");
  assert.equal(conjugate(V('manger'), 'imparfait')[3].form, 'mangions');
  assert.equal(conjugate(V('commencer'), 'subjonctif')[3].form, 'commencions');
  assert.ok(conjugate(V('payer'), 'present')[0].alt.includes('paye'));
});

test('corrección: exacta, solo acentos, sujeto incluido y errores', () => {
  const e = conjugate(V('préférer'), 'present')[0];
  assert.equal(grade(e, 'préfère'), 'ok');
  assert.equal(grade(e, 'je préfère'), 'ok');
  assert.equal(grade(e, '  PRÉFÈRE '), 'ok');
  assert.equal(grade(e, 'prefere'), 'casi');
  assert.equal(grade(e, 'préféré'), 'casi');
  assert.equal(grade(e, 'préfèrent'), 'mal');
  assert.equal(grade(e, ''), 'mal');
  const j = conjugate(V('jeter'), 'present')[0];
  assert.equal(grade(j, 'jette'), 'ok', 'el sujeto «je» no se confunde con el principio de la forma');
  const a = conjugate(V('avoir'), 'present')[0];
  assert.equal(grade(a, "j'ai"), 'ok');
  assert.equal(grade(a, 'j’ai'), 'ok');
  const f = conjugate(V('aller'), 'passe_compose')[2];
  assert.equal(grade(f, 'est allée'), 'ok');
});

test('datos de los verbos: campos válidos y sin duplicados', () => {
  const seen = new Set();
  for (const v of verbos) {
    assert.ok(!seen.has(v.inf), 'duplicado ' + v.inf); seen.add(v.inf);
    assert.ok(typeof v.es === 'string' && v.es.trim(), 'sin traducción ' + v.inf);
    assert.ok(MODELOS[v.modelo], 'modelo ' + v.inf);
    assert.ok(['avoir', 'etre', 'ambos'].includes(v.aux), 'aux ' + v.inf);
    assert.ok(['A1', 'A2', 'B1'].includes(v.nivel), 'nivel ' + v.inf);
    if (parseInf(v.inf).pron) assert.equal(v.aux, 'etre', 'pronominal con être ' + v.inf);
    assert.ok(items(v, TIEMPOS.map(t => t.id)).length > 0);
  }
  assert.ok(verbos.length >= 120);
});
