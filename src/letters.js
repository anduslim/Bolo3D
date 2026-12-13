/* Handwriting paths for lowercase letters, in the same 1024 box as the Chinese stroke data so the magic brush can trace them.
   Each stroke is a centre line (median); its outline is built by widening the line. */
const W = 50; // half the pen width
const arc = (cx, cy, r, a0, a1, n = 26) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r)]; });
const line = (a, b, n = 6) => Array.from({ length: n + 1 }, (_, i) => [Math.round(a[0] + (b[0] - a[0]) * i / n), Math.round(a[1] + (b[1] - a[1]) * i / n)]);
const ell = (cx, cy, rx, ry, a0, a1, n = 30) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry)]; });
const join = (...parts) => parts.reduce((all, p) => all.length ? all.concat(p.slice(1)) : p.slice(), []);
function outline(m) {
  const L = [], R = [];
  for (let i = 0; i < m.length; i++) {
    const a = m[Math.max(0, i - 1)], b = m[Math.min(m.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    L.push([m[i][0] - dy * W, m[i][1] + dx * W]); R.push([m[i][0] + dy * W, m[i][1] - dx * W]);
  }
  const cap = (p, q, c) => { const out = []; const a0 = Math.atan2(p[1] - c[1], p[0] - c[0]); for (let k = 1; k < 8; k++) { const a = a0 - Math.PI * k / 8; out.push([c[0] + Math.cos(a) * W, c[1] + Math.sin(a) * W]); } return out; };
  const pts = [...L, ...cap(L[L.length - 1], R[R.length - 1], m[m.length - 1]), ...R.reverse(), ...cap(R[R.length - 1], L[0], m[0])];
  return 'M ' + pts.map(p => p[0].toFixed(0) + ' ' + p[1].toFixed(0)).join(' L ') + ' Z';
}
// baseline 150, middle line 480, top line 780
const DEF = {
  l: [line([512, 780], [512, 150], 8)],
  i: [line([512, 480], [512, 150], 6), line([512, 650], [512, 610], 2)],
  t: [[...line([480, 760], [480, 240], 6), [490, 195], [520, 162], [565, 150], [615, 160]], line([350, 480], [630, 480], 6)],
  o: [arc(512, 315, 165, 90, 450, 30)],
  c: [arc(530, 315, 165, 45, 315, 26)],
  a: [arc(470, 315, 160, 20, 380, 30), line([640, 480], [640, 150], 6)],
  d: [arc(470, 315, 160, 20, 380, 30), line([640, 780], [640, 150], 8)],
  b: [line([380, 780], [380, 150], 8), ell(530, 315, 150, 165, 180, -180, 30)],
  p: [line([380, 480], [380, -80], 8), ell(530, 315, 150, 165, 180, -180, 30)],
  h: [line([380, 780], [380, 150], 8), join(ell(510, 350, 130, 130, 180, 0, 14), line([640, 350], [640, 150], 4))],
  n: [line([380, 480], [380, 150], 6), join(ell(510, 350, 130, 130, 180, 0, 14), line([640, 350], [640, 150], 4))],
  m: [line([330, 480], [330, 150], 6), join(ell(420, 380, 90, 100, 180, 0, 12), line([510, 380], [510, 150], 4)), join(ell(600, 380, 90, 100, 180, 0, 12), line([690, 380], [690, 150], 4))],
  e: [join(line([360, 320], [670, 320], 5), ell(515, 315, 155, 165, 0, 320, 28))],
  s: [join(ell(515, 397, 135, 83, 30, 270, 14), ell(515, 232, 135, 82, 90, -150, 14))],
  // numbers use the full height from the top line to the baseline
  '0': [ell(512, 465, 170, 315, 90, 450, 34)],
  '1': [join(line([420, 660], [530, 780], 3), line([530, 780], [530, 150], 8))],
  '2': [join(ell(505, 610, 160, 170, 160, -40, 18), line([627, 501], [350, 150], 6), line([350, 150], [690, 150], 5))],
  '3': [join(ell(500, 620, 150, 160, 150, -90, 16), ell(500, 310, 175, 160, 90, -150, 18))],
  '4': [join(line([560, 780], [340, 320], 6), line([340, 320], [700, 320], 5)), line([610, 620], [610, 150], 6)],
  '5': (() => { const bump = ell(505, 320, 170, 175, 140, -150, 20); return [join(line([400, 780], bump[0], 5), bump), line([400, 780], [680, 780], 5)]; })(),
  '6': [join(ell(620, 300, 268, 480, 95, 180, 12), ell(512, 300, 160, 150, 180, 540, 26))],
  '7': [join(line([340, 780], [690, 780], 5), line([690, 780], [450, 150], 8))],
  // one continuous figure of eight: left round the top, cross the middle, round the bottom, back up to the start
  '8': [Array.from({ length: 49 }, (_, i) => { const t = -0.35 + 2 * Math.PI * i / 48, c = Math.cos(t), top = c > 0; const w = Math.sin(2 * t); return [Math.round(512 - (top ? 150 : 175) * Math.sign(w) * Math.abs(w) ** 0.85), Math.round(480 + (top ? 300 : 330) * c)]; })],
  '9': [join(ell(500, 620, 160, 155, 20, 380, 28), line([650, 673], [650, 150], 7))],
  // ten: a one on the left and a zero on the right, written in turn
  '10': [join(line([250, 660], [340, 780], 3), line([340, 780], [340, 150], 8)), ell(640, 465, 150, 315, 90, 450, 34)]
};
export const LATIN = {}; export const LATIN_STROKES = {};
Object.entries(DEF).forEach(([k, ms]) => { LATIN[k] = { medians: ms, strokes: ms.map(outline), pen: W }; LATIN_STROKES[k] = ms.map((m, i) => i); });
export const LETTER_HINT = { l: ['Start at the top and go straight down.'], i: ['Go down.', 'Now add a dot on top.'], t: ['Go down and curve.', 'Now cross it.'], o: ['Start at the top and go round to the left.'], c: ['Start at the top and curve round.'], a: ['Go round to the left.', 'Now go down.'],
  d: ['Go round to the left.', 'Now a tall line down.'], b: ['A tall line down.', 'Now go round to make a tummy.'], p: ['Go down, below the line.', 'Now go round.'],
  h: ['A tall line down.', 'Go up and over, then down.'], n: ['Go down.', 'Go up and over, then down.'], m: ['Go down.', 'Up and over.', 'Up and over again.'],
  e: ['Go across, then round to the left.'], s: ['Curve left, then curve right, like a snake.'],
  '0': ['Start at the top and go round to the left.'], '1': ['Go up to the top, then straight down.'], '2': ['Curve over, slide down, then go across.'],
  '3': ['Go round once, then round again.'], '4': ['Go down and across.', 'Now a line down.'], '5': ['Go down and round the tummy.', 'Now the hat on top.'],
  '6': ['Curve down and make a loop.'], '7': ['Go across, then slide down.'], '8': ['Go round to the left, cross over, go round the bottom and back up to the top.'], '9': ['Make a circle, then go down.'],
  '10': ['First a one: up, then straight down.', 'Now a zero next to it: go round to the left.'] };
