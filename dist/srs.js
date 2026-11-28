// Repetición espaciada tipo Leitner por elemento (verbo|tiempo|persona).
// Cada elemento guarda {box, due, ok, bad, last}. Acertar sube de caja y aleja el repaso;
// fallar lo devuelve a la caja 0 para verlo otra vez enseguida. «Casi» (solo acentos) no sube de caja.
const DAY = 86400000;
export const INTERVALS = [0, 1, 2, 4, 8, 16, 32].map(d => d * DAY);
export const MAX_BOX = INTERVALS.length - 1;
export const MASTERED_BOX = 4;

export function validState(s) {
  return !!s && typeof s === 'object' && Number.isInteger(s.box) && s.box >= 0 && s.box <= MAX_BOX &&
    Number.isFinite(s.due) && Number.isInteger(s.ok) && s.ok >= 0 && Number.isInteger(s.bad) && s.bad >= 0;
}

// Limpia lo guardado: descarta entradas corruptas en lugar de romper la app.
export function cleanDeck(raw) {
  const deck = {};
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) for (const [k, v] of Object.entries(raw)) if (typeof k === 'string' && validState(v)) deck[k] = v;
  return deck;
}

export function review(state, result, now = Date.now()) {
  const s = validState(state) ? { ...state } : { box: 0, due: now, ok: 0, bad: 0 };
  if (result === 'ok') { s.box = Math.min(MAX_BOX, s.box + 1); s.ok++; s.due = now + INTERVALS[s.box]; }
  else if (result === 'casi') { s.ok++; s.due = now + Math.max(INTERVALS[s.box], DAY / 2); }
  else { s.box = 0; s.bad++; s.due = now; }
  s.last = now;
  return s;
}

export const isDue = (s, now = Date.now()) => validState(s) && s.due <= now;
export const isMastered = s => validState(s) && s.box >= MASTERED_BOX;

// Elige las tarjetas de una sesión: primero las pendientes (más atrasadas antes), después nuevas en orden.
export function pickSession(keys, deck, size, now = Date.now(), { newOnly = false, dueOnly = false, random = Math.random } = {}) {
  const due = [], fresh = [];
  for (const k of keys) {
    const s = deck[k];
    if (!s) fresh.push(k);
    else if (!newOnly && s.due <= now) due.push(k);
  }
  due.sort((a, b) => deck[a].due - deck[b].due);
  const chosen = dueOnly ? due.slice(0, size) : [...due.slice(0, size), ...fresh.slice(0, Math.max(0, size - due.length))];
  // baraja para no repetir el mismo verbo seguido
  for (let i = chosen.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [chosen[i], chosen[j]] = [chosen[j], chosen[i]]; }
  return chosen;
}

export function stats(keys, deck, now = Date.now()) {
  let seen = 0, mastered = 0, due = 0;
  for (const k of keys) { const s = deck[k]; if (!s) continue; seen++; if (s.box >= MASTERED_BOX) mastered++; if (s.due <= now) due++; }
  return { total: keys.length, seen, mastered, due };
}
