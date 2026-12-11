/* Grown-ups gate: pure helpers, kept free of the 3D code so tests can load them */

// the PIN is never stored as typed, only as this short hash
export function pinHash(pin) {
  let h = 0x811c9dc5;
  for (const c of 'bolo3d:' + pin) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
export const pinOk = (S, pin) => !!S.pinH && S.pinH === pinHash(pin);

// a sum a four-year-old can't do yet, for setting up or resetting the PIN
export function grownUpSum(rnd = Math.random) {
  const a = 12 + Math.floor(rnd() * 8), b = 3 + Math.floor(rnd() * 7);
  return { q: `${a} × ${b}`, a: a * b };
}

// is this level or path opened by a grown-up?
export const unlocked = (S, id) => !!(S.unlock && (S.unlock.all || (S.unlock.lv && S.unlock.lv[id])));

// three wrong PINs lock the keypad for half a minute
export const LOCK_TRIES = 3, LOCK_MS = 30000;
export function wrongTry(st, now) {
  st.bad = (st.bad || 0) + 1;
  if (st.bad >= LOCK_TRIES) { st.bad = 0; st.until = now + LOCK_MS; }
  return st;
}
export const waitLeft = (st, now) => Math.max(0, Math.ceil(((st.until || 0) - now) / 1000));
