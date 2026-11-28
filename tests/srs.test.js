import test from 'node:test';
import assert from 'node:assert/strict';
import { review, pickSession, stats, cleanDeck, INTERVALS, MAX_BOX, isMastered } from '../dist/srs.js';

const DAY = 86400000, now = 1_700_000_000_000;
test('acertar sube de caja y espacia el repaso; fallar vuelve a la caja 0', () => {
  let s = review(undefined, 'ok', now);
  assert.equal(s.box, 1); assert.equal(s.due, now + INTERVALS[1]); assert.equal(s.ok, 1);
  s = review(s, 'ok', now); assert.equal(s.box, 2); assert.equal(s.due, now + 2 * DAY);
  s = review(s, 'mal', now); assert.equal(s.box, 0); assert.equal(s.due, now); assert.equal(s.bad, 1);
});
test('«casi» (acentos) cuenta como acierto pero no sube de caja', () => {
  const s = review({ box: 2, due: now, ok: 3, bad: 0 }, 'casi', now);
  assert.equal(s.box, 2); assert.equal(s.ok, 4); assert.ok(s.due > now);
});
test('la caja tiene un máximo y las formas en caja alta cuentan como dominadas', () => {
  let s; for (let i = 0; i < 20; i++) s = review(s, 'ok', now);
  assert.equal(s.box, MAX_BOX); assert.ok(isMastered(s));
});
test('la sesión pone primero las pendientes y completa con nuevas', () => {
  const deck = { a: { box: 1, due: now - 10, ok: 1, bad: 0 }, b: { box: 3, due: now + DAY, ok: 3, bad: 0 }, c: { box: 0, due: now - 99, ok: 0, bad: 1 } };
  const s = pickSession(['a', 'b', 'c', 'd', 'e'], deck, 3, now, { random: () => 0.5 });
  assert.equal(s.length, 3); assert.ok(s.includes('a') && s.includes('c')); assert.ok(!s.includes('b'));
  assert.deepEqual(pickSession(['a', 'b', 'c', 'd'], deck, 10, now, { dueOnly: true }).sort(), ['a', 'c']);
  assert.deepEqual(stats(['a', 'b', 'c', 'd'], deck, now), { total: 4, seen: 3, mastered: 0, due: 2 });
});
test('los datos guardados corruptos se descartan sin romper nada', () => {
  assert.deepEqual(cleanDeck(null), {}); assert.deepEqual(cleanDeck([1]), {});
  assert.deepEqual(Object.keys(cleanDeck({ ok: { box: 1, due: 5, ok: 1, bad: 0 }, bad1: { box: 99, due: 1, ok: 0, bad: 0 }, bad2: 'x', bad3: { box: 1, due: 'mañana', ok: 0, bad: 0 } })), ['ok']);
});
