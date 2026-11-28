import test from 'node:test';
import assert from 'node:assert/strict';
import { shuffle, formatTime, remaining, swipeDirection, validateLeccion, ICONS } from '../dist/core.js';

const leccion = () => ({
  id: 'present', title: 'Le présent', unit: 'Los tiempos verbales', level: 'A1', tiempo: 'present',
  intro: { why: 'Es el tiempo más usado.', goals: ['Conjugar los verbos en -er'] },
  sections: [{ id: 'formacion', title: 'Cómo se forma', blocks: [{ type: 'p', text: 'Se quita **-er**.' }, { type: 'table', head: ['Persona', 'Forma'], rows: [['je', 'parle']] }],
    quiz: [{ text: 'je ___ (parler)', options: ['parle', 'parles'], correct: 0, why: 'Con je, -e.' }] }],
  summary: ['Raíz + terminación']
});

test('shuffle crea una permutación nueva sin modificar el original', () => { const a = [1, 2, 3, 4]; const b = shuffle(a, () => 0); assert.deepEqual(a, [1, 2, 3, 4]); assert.deepEqual([...b].sort(), a); assert.notDeepEqual(a, b); });
test('formato de tiempo y gesto de deslizar se conservan del motor original', () => {
  assert.equal(formatTime(61000), '01:01'); assert.equal(remaining(5, 10), 0);
  assert.equal(swipeDirection(-60, 5), 1); assert.equal(swipeDirection(60, 5), -1); assert.equal(swipeDirection(20, 0), 0);
  assert.ok(Object.keys(ICONS).length > 10);
});
test('una lección válida se acepta', () => assert.equal(validateLeccion(leccion()).id, 'present'));
test('las lecciones mal formadas se rechazan', () => {
  for (const mutate of [l => { l.level = 'C2'; }, l => { l.sections = []; }, l => { l.sections[0].blocks[0].type = 'video'; }, l => { l.sections[0].quiz[0].correct = 5; },
    l => { l.sections[0].quiz[0].why = ''; }, l => { l.sections[0].blocks[1].rows = [['je']]; }, l => { l.sections.push({ ...l.sections[0] }); }, l => { l.intro.why = ' '; }, l => { l.id = 'Le Présent'; }]) {
    const l = leccion(); mutate(l); assert.throws(() => validateLeccion(l));
  }
});
