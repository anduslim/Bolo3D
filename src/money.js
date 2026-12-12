/* Street money rules, kept free of three.js so they can be tested */
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export function shopPlan(coins, toys, n = 3) {
  // prices the child can afford, one per round; toys cost 6 to 10 and are paid with a 5 coin and ones
  const out = []; let left = coins;
  const want = toys ? [6, 7, 8, 9, 10] : [2, 3, 4, 5, 1];
  for (let r = 0; r < n; r++) {
    const ok = shuffle(want).filter(p => p <= left);
    if (!ok.length) break;
    const p = toys ? ok[0] : ok.sort((a, b) => Math.abs(a - [2, 3, 4][r]) - Math.abs(b - [2, 3, 4][r]))[0];
    out.push(p); left -= p;
  }
  return out;
}
/* the coins on the counter for one purchase: always enough to pay exactly, plus a few spare */
export function purse(coins, price, toys) {
  if (toys) return { fives: 1, ones: Math.min(coins - 5, 5) };
  return { fives: 0, ones: Math.min(coins, Math.min(9, price + 2)) };
}
