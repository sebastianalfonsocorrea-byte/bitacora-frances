import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const css = read('dist/styles.css'), fr = read('dist/frances.css'), design = read('DESIGN.md'), html = read('dist/index.html');
const js = ['dist/app.js', 'dist/verbos.js', 'dist/asistente.js', 'dist/corrector.js', 'dist/pomodoro.js'].map(read).join('\n');
test('la paleta heredada sigue trazada en DESIGN.md', () => { for (const [name, value] of Object.entries({ primary: '#103f4f', secondary: '#126e70', background: '#f3f7f7', surface: '#ffffff', success: '#176447', danger: '#a33331' })) { assert.ok(css.includes(`--color-${name}:${value}`)); assert.ok(design.includes(`${name}: "${value}"`)); } });
test('accesibilidad: semántica nativa, movimiento reducido y modo de alto contraste', () => { assert.match(css + fr, /prefers-reduced-motion/); assert.match(fr, /forced-colors/); assert.match(html, /<dialog[^>]+aria-labelledby/); assert.match(html, /<html lang="es"/); assert.doesNotMatch(js, /\b(?:alert|confirm|prompt)\s*\(/); });
test('no quedan restos de la app de ciberseguridad', () => {
  assert.doesNotMatch(js + html, /bitacora-ciber:|UNIR|máster|Windows Server/i);
  for (const f of ['dist/app.js', 'dist/asistente.js', 'dist/corrector.js', 'dist/pomodoro.js']) assert.match(read(f), /bitacora-fr:v1:/);
});
