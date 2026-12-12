/* Good behaviour chart: pure helpers, kept free of the 3D code so tests can load them.
   Adapted from the Star Kids reward app: good jobs earn stars, wishes cost stars,
   streaks and badges keep it going. Stars are whole stars and are the same stars
   the games give, so the bank and the shops can spend them too. */

const mk = (p, rows) => rows.map(([t, ic, n], i) => ({ id: p + i, t, ic, n }));
export const SEED_JOBS = () => mk('b', [
  ['Brush teeth', '🪥', 1], ['Get dressed', '👕', 1], ['Go potty', '🚽', 1], ['Eat by myself', '🍽️', 2],
  ['Tidy toys', '🧸', 1], ['Come-home wash', '🧼', 1], ['Sleep early', '😴', 2]
]);
export const SEED_WISHES = () => mk('w', [
  ['Extra story', '📚', 5], ['Ice cream', '🍦', 10], ['Pick the movie', '🎬', 15], ['Park trip', '🛝', 20]
]);
// icons a grown-up can pick for a new good job or wish
export const ICONS = ['🪥', '👕', '🚽', '🍽️', '🧸', '🧼', '😴', '🧺', '📖', '🥦', '🙏', '🤝', '🎒', '👟', '🦷', '🛁', '📚', '🍦', '🎬', '🛝', '🎈', '🧁', '🚲', '🎨'];

export function ensure(S) {
  if (!S.chart) S.chart = {};
  const C = S.chart;
  if (!Array.isArray(C.jobs)) C.jobs = SEED_JOBS();
  if (!Array.isArray(C.wishes)) C.wishes = SEED_WISHES();
  if (!C.marks || typeof C.marks !== 'object') C.marks = {};
  if (!Array.isArray(C.got)) C.got = [];
  if (!Array.isArray(C.badges)) C.badges = [];
  if (typeof C.next !== 'number') C.next = 100;
  return C;
}

export const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// the seven days of the week that holds d, Monday first
export function weekDays(d = new Date()) {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate()); m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => { const x = new Date(m); x.setDate(m.getDate() + i); return { key: dayKey(x), d: x, wd: 'MTWTFSS'[i] }; });
}

const whole = n => Math.max(1, Math.min(5, Math.round(+n || 1)));

/* a grown-up gives a star for a good job on a day; returns the stars added (0 if it was already given) */
export function give(S, jobId, day) {
  const C = ensure(S), j = C.jobs.find(x => x.id === jobId); if (!j) return 0;
  const m = C.marks[day] = C.marks[day] || {};
  if (m[jobId]) return 0;
  m[jobId] = whole(j.n); S.stars = (S.stars || 0) + m[jobId];
  return m[jobId];
}
/* a grown-up takes a mistaken star back; the balance never goes below zero */
export function takeBack(S, jobId, day) {
  const C = ensure(S), m = C.marks[day]; if (!m || !m[jobId]) return 0;
  const n = m[jobId]; delete m[jobId]; if (!Object.keys(m).length) delete C.marks[day];
  S.stars = Math.max(0, (S.stars || 0) - n);
  return n;
}

/* spend stars on a wish; it waits in the "on its way" list until a grown-up hands it over */
export function redeem(S, wishId, now = Date.now()) {
  const C = ensure(S), w = C.wishes.find(x => x.id === wishId);
  if (!w || (S.stars || 0) < w.n) return null;
  S.stars -= w.n;
  const g = { id: 'g' + (C.next++), wish: w.id, t: w.t, ic: w.ic, n: w.n, at: now, done: false };
  C.got.unshift(g); C.got = C.got.slice(0, 30);
  return g;
}
export function handOver(S, gotId) { const g = ensure(S).got.find(x => x.id === gotId); if (g) g.done = true; return !!g; }

export function addItem(S, kind, t, ic, n) {
  const C = ensure(S), list = kind === 'wish' ? C.wishes : C.jobs;
  t = String(t || '').trim().slice(0, 24); if (!t) return null;
  const it = { id: (kind === 'wish' ? 'w' : 'b') + (C.next++), t, ic: ic || (kind === 'wish' ? '🎁' : '⭐'), n: kind === 'wish' ? Math.max(1, Math.min(99, Math.round(+n || 5))) : whole(n) };
  list.push(it); return it;
}
export function removeItem(S, kind, id) {
  const C = ensure(S), k = kind === 'wish' ? 'wishes' : 'jobs', n = C[k].length;
  C[k] = C[k].filter(x => x.id !== id); return C[k].length < n;
}
export function setValue(S, kind, id, n) {
  const C = ensure(S), it = (kind === 'wish' ? C.wishes : C.jobs).find(x => x.id === id); if (!it) return;
  it.n = kind === 'wish' ? Math.max(1, Math.min(99, Math.round(n))) : whole(n);
}

/* days in a row with at least one good job, counting back from today (or yesterday) */
const idx = k => { const [y, m, d] = k.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
export function streak(C, today = new Date()) {
  const set = new Set(Object.keys(C.marks || {}).filter(k => Object.keys(C.marks[k]).length).map(idx));
  let t = idx(dayKey(today)); if (!set.has(t)) t--;
  let n = 0; while (set.has(t)) { n++; t--; }
  let best = 0, run = 0, prev = null;
  [...set].sort((a, b) => a - b).forEach(x => { run = prev !== null && x - prev === 1 ? run + 1 : 1; best = Math.max(best, run); prev = x; });
  return { now: n, best };
}
export function earned(C) { let s = 0; for (const k in C.marks || {}) for (const j in C.marks[k]) s += C.marks[k][j]; return s; }

export const BADGES = [
  { id: 'first', t: 'First star', ic: '⭐', goal: 1, of: c => c.earned },
  { id: 'ten', t: 'Star collector', ic: '🌟', goal: 10, of: c => c.earned },
  { id: 'q25', t: 'Star champion', ic: '🏆', goal: 25, of: c => c.earned },
  { id: 'q50', t: 'Star legend', ic: '👑', goal: 50, of: c => c.earned },
  { id: 'roll', t: 'On a roll', ic: '🔥', goal: 3, of: c => c.best },
  { id: 'week', t: 'Week warrior', ic: '📅', goal: 7, of: c => c.best },
  { id: 'all', t: 'All-rounder', ic: '🌈', goal: 1, of: c => c.allRound },
  { id: 'full', t: 'Full day', ic: '☀️', goal: 1, of: c => c.fullDay },
  { id: 'wish', t: 'Wish come true', ic: '🎁', goal: 1, of: c => c.wishes }
];
export function badgeCtx(C) {
  const ids = C.jobs.map(j => j.id), seen = new Set(); let fullDay = 0;
  for (const k in C.marks) { const m = C.marks[k]; Object.keys(m).forEach(j => seen.add(j)); if (ids.length && ids.every(j => m[j])) fullDay = 1; }
  return { earned: earned(C), best: streak(C).best, allRound: ids.length && ids.every(j => seen.has(j)) ? 1 : 0, fullDay, wishes: C.got.length };
}
/* badges won so far; returns the ones that are new since last time */
export function checkBadges(S) {
  const C = ensure(S), cx = badgeCtx(C), fresh = [];
  BADGES.forEach(b => { if (b.of(cx) >= b.goal && !C.badges.includes(b.id)) { C.badges.push(b.id); fresh.push(b); } });
  return fresh;
}
