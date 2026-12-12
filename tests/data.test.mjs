// Checks on the learning content: every activity points at a real game, icon and writing data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { SUBJECTS, TOPIC, LEVELS, buildActs, levelOpen } from '../src/curriculum.js';
import { LATIN, LETTER_HINT } from '../src/letters.js';
import { shopPlan, purse } from '../src/money.js';
import * as CH from '../src/chart.js';
import { BOOKS } from '../src/stories.js';
import * as VID from '../src/videos.js';
import { pinHash, pinOk, grownUpSum, unlocked, wrongTry, waitLeft } from '../src/pin.js';

const src = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const ACT = {}; buildActs(ACT);
const ids = Object.keys(ACT);

const gamesSrc = src('games.js');
const GAMES = new Set([...gamesSrc.slice(gamesSrc.indexOf('export const GAMES')).matchAll(/(\w+):\s*[A-Z]\w*/g)].map(m => m[1]));
const gfx = src('gfx.js'); const modelSrc = gfx.slice(gfx.indexOf('export function model'));
const ICONS = new Set([...[...src('map.js').matchAll(/kind === '(\w+)'/g)].map(m => m[1]), ...[...modelSrc.slice(0, modelSrc.indexOf('\n}\n')).matchAll(/case '(\w+)'/g)].map(m => m[1])]);
const zhSrc = src('games_zh.js');
const STROKES = Function(`return ${zhSrc.match(/const STROKES = (\{[\s\S]*?\});/)[1]}`)();
const STROKE_INFO = Function(`return ${zhSrc.match(/const STROKE_INFO = (\{[\s\S]*?\});/)[1]}`)();
const HANZI_CHARS = new Set([...src('hanzi.js').matchAll(/'(.)': c\d+/g)].map(m => m[1]));
const KINDS = new Set([...src('challenge.js').matchAll(/(?:case|kind ===?) '(\w+)'/g)].map(m => m[1]));

test('there are four subjects with topics', () => {
  assert.deepEqual(SUBJECTS.map(s => s.id), ['ma', 'en', 'zh', 'hf']);
  for (const s of SUBJECTS) assert.ok(s.topics.length > 0, s.id);
});

test('every activity uses a game that exists', () => {
  assert.ok(ids.length > 50, `only ${ids.length} activities`);
  for (const id of ids) {
    const a = ACT[id];
    assert.ok(a.t && typeof a.t === 'string', `${id} has no title`);
    assert.ok(GAMES.has(a.s), `${id} uses unknown game "${a.s}"`);
  }
});

test('every activity icon can be drawn', () => {
  for (const id of ids) assert.ok(ICONS.has(ACT[id].icon), `${id} uses unknown icon "${ACT[id].icon}"`);
  for (const k of Object.keys(TOPIC)) if (TOPIC[k].icon) assert.ok(ICONS.has(TOPIC[k].icon), `topic ${k} icon "${TOPIC[k].icon}"`);
});

test('levelled topics have easy, medium and hard, each ending in a challenge', () => {
  for (const s of SUBJECTS) for (const tp of s.topics) if (tp.levels) {
    assert.equal(tp.levels.length, LEVELS.length, tp.id);
    tp.lv.forEach(u => { assert.ok(ACT[`${u.id}.c`], `${u.id} has no challenge`); assert.ok(u.ids.length >= 2, `${u.id} is too short`); });
    assert.equal(levelOpen(tp.lv[0], {}), true);
    assert.equal(levelOpen(tp.lv[1], {}), false);
    assert.equal(levelOpen(tp.lv[1], { [`${tp.lv[0].id}.c`]: 3 }), true);
  }
});

test('challenges only ask kinds of question the challenge game knows', () => {
  if (!KINDS.size) return;
  for (const id of ids) if (ACT[id].s === 'check') for (const k of ACT[id].opt.kinds) assert.ok(KINDS.has(k), `${id} asks unknown kind "${k}"`);
});

test('every writing activity has stroke data for each character', () => {
  for (const id of ids) {
    const a = ACT[id]; if (a.s !== 'brush') continue;
    const chars = (a.opt && a.opt.chars) || [];
    assert.ok(chars.length > 0, `${id} has no characters`);
    for (const ch of chars) {
      if (a.opt.latin) {
        assert.ok(LATIN[ch], `${id}: no handwriting path for "${ch}"`);
        assert.equal(LETTER_HINT[ch].length, LATIN[ch].medians.length, `${id}: hints for "${ch}" don't match its strokes`);
      } else {
        assert.ok(HANZI_CHARS.has(ch), `${id}: no stroke data for ${ch}`);
        assert.ok(STROKES[ch], `${id}: no stroke names for ${ch}`);
        const file = new URL(`../src/chars/${ch}.json`, import.meta.url); assert.ok(existsSync(file));
        const n = JSON.parse(readFileSync(file, 'utf8')).medians.length;
        assert.equal(STROKES[ch].length, n, `${ch} has ${n} strokes but ${STROKES[ch].length} names`);
        for (const s of STROKES[ch]) assert.ok(STROKE_INFO[s], `no description for stroke ${s}`);
      }
    }
  }
});

test('handwriting paths stay on the writing paper', () => {
  for (const [ch, d] of Object.entries(LATIN)) for (const m of d.medians) {
    assert.ok(m.length >= 2, `${ch} has a stroke with one point`);
    for (const [x, y] of m) assert.ok(x > 80 && x < 940 && y > -100 && y < 860, `${ch} point ${x},${y} is off the paper`);
  }
});

test('numbers 0 to 9 can all be written', () => {
  for (let n = 0; n <= 9; n++) assert.ok(LATIN[String(n)], `missing ${n}`);
});

test('counting activities stay inside what the games can show', () => {
  for (const id of ids) {
    const a = ACT[id], o = a.opt || {};
    if (a.s === 'tens') for (const [t, one] of o.plan || []) { assert.ok(t >= 1 && t <= 10 && one >= 0 && one <= 9, `${id} plan ${t},${one}`); }
    if (a.s === 'steps' && o.seqs) for (const q of o.seqs) assert.ok(q.length <= 10, `${id} has a row of ${q.length} stones`);
  }
});

test('the grown-ups PIN is hashed, checked and locks after three wrong tries', () => {
  const S = { pinH: pinHash('2580') };
  assert.notEqual(S.pinH, '2580'); assert.match(S.pinH, /^[0-9a-f]{8}$/);
  assert.ok(pinOk(S, '2580')); assert.ok(!pinOk(S, '2581')); assert.ok(!pinOk({}, '2580'));
  for (let i = 0; i < 50; i++) { const s = grownUpSum(); const [a, b] = s.q.match(/\d+/g).map(Number); assert.equal(a * b, s.a); assert.ok(s.a >= 36 && s.a < 1000); }
  const st = {}; wrongTry(st, 0); wrongTry(st, 0); assert.equal(waitLeft(st, 0), 0);
  wrongTry(st, 0); assert.equal(waitLeft(st, 0), 30); assert.equal(waitLeft(st, 30000), 0);
  assert.ok(!unlocked({}, 'ma1m')); assert.ok(unlocked({ unlock: { lv: { ma1m: true } } }, 'ma1m'));
  assert.ok(!unlocked({ unlock: { lv: { ma1m: true } } }, 'ma1h')); assert.ok(unlocked({ unlock: { all: true } }, 'ma1h'));
});

test('shop prices are always payable with the coins on the counter', () => {
  for (let coins = 0; coins <= 30; coins++) for (const toys of [false, true]) for (let k = 0; k < 20; k++) {
    const plan = shopPlan(coins, toys);
    assert.ok(plan.reduce((a, b) => a + b, 0) <= coins, `${coins} coins can't pay ${plan}`);
    let left = coins;
    for (const p of plan) {
      assert.ok(toys ? p >= 6 && p <= 10 : p >= 1 && p <= 5, `odd price ${p}`);
      const { fives, ones } = purse(left, p, toys);
      assert.ok(fives * 5 + ones >= p, `${left} coins: purse ${fives}x5 + ${ones} can't pay ${p}`);
      assert.ok(fives * 5 + ones <= left, `purse shows more coins than the child has`);
      left -= p;
    }
    if (!toys && coins >= 1) assert.ok(plan.length >= 1); if (toys && coins >= 6) assert.ok(plan.length >= 1);
  }
});

test('the star chart gives, takes back and spends the same stars as the rest of the app', () => {
  const S = { stars: 3 }; const C = CH.ensure(S);
  assert.ok(C.jobs.length >= 5 && C.wishes.length >= 3);
  const mon = new Date(2026, 11, 7), days = CH.weekDays(new Date(2026, 11, 10));
  assert.equal(days.length, 7); assert.equal(days[0].key, CH.dayKey(mon)); assert.equal(days[0].wd, 'M');
  const j = C.jobs[0];
  assert.equal(CH.give(S, j.id, days[0].key), j.n); assert.equal(S.stars, 3 + j.n);
  assert.equal(CH.give(S, j.id, days[0].key), 0, 'one star per job per day');
  assert.equal(CH.takeBack(S, j.id, days[0].key), j.n); assert.equal(S.stars, 3);
  S.stars = 0; CH.give(S, j.id, days[0].key); S.stars = 0;
  CH.takeBack(S, j.id, days[0].key); assert.equal(S.stars, 0, 'never below zero');
  const w = C.wishes[0]; S.stars = w.n - 1;
  assert.equal(CH.redeem(S, w.id), null, 'not enough stars');
  S.stars = w.n; const g = CH.redeem(S, w.id); assert.ok(g && !g.done); assert.equal(S.stars, 0);
  assert.ok(CH.handOver(S, g.id)); assert.ok(C.got[0].done);
  const it = CH.addItem(S, 'job', '  Feed the fish  ', '🐟', 9); assert.equal(it.t, 'Feed the fish'); assert.ok(it.n >= 1 && it.n <= 5 && Number.isInteger(it.n));
  assert.equal(CH.addItem(S, 'wish', '   '), null);
  CH.setValue(S, 'wish', w.id, 500); assert.equal(C.wishes[0].n, 99);
  assert.ok(CH.removeItem(S, 'job', it.id));
});

test('star chart streaks and badges', () => {
  const S = { stars: 0 }; const C = CH.ensure(S); const today = new Date(2026, 11, 12);
  for (let i = 0; i < 3; i++) { const d = new Date(2026, 11, 12 - i); CH.give(S, C.jobs[0].id, CH.dayKey(d)); }
  assert.deepEqual(CH.streak(C, today), { now: 3, best: 3 });
  const got = CH.checkBadges(S).map(b => b.id);
  assert.ok(got.includes('first') && got.includes('roll'));
  assert.deepEqual(CH.checkBadges(S), [], 'a badge is only won once');
});

test('every shelf book has a title and short pages to read', () => {
  assert.equal(BOOKS.length, 4);
  for (const b of BOOKS) { assert.ok(b.t); assert.ok(b.pages.length >= 3); for (const [pic, txt] of b.pages) { assert.ok(pic && txt); assert.ok(txt.length <= 70, `long page: ${txt}`); } }
});

test('videos cost 5 stars, wait on the TV, and only ever open YouTube', () => {
  const S = { stars: 9 }; const V = VID.ensureVids(S);
  assert.equal(VID.PRICE, 5); assert.ok(V.list.length >= 4);
  for (const v of V.list) assert.ok(VID.youTubeUrl(v.url), `${v.t} is not a YouTube link`);
  const o = VID.buy(S, V.list[0].id); assert.ok(o); assert.equal(S.stars, 4); assert.equal(V.own.length, 1);
  assert.equal(VID.buy(S, V.list[1].id), null, 'not enough stars'); assert.equal(S.stars, 4);
  assert.ok(VID.watch(S, o.k).startsWith('https://www.youtube.com/')); assert.equal(V.own.length, 0, 'one watch per video');
  assert.equal(VID.watch(S, o.k), null);
  for (const bad of ['http://www.youtube.com/watch?v=x', 'https://youtube.com.evil.example/watch', 'https://evil.example/?u=https://youtube.com', 'javascript:alert(1)', 'https://user@www.youtube.com/', ''])
    assert.equal(VID.youTubeUrl(bad), null, bad);
  assert.ok(VID.youTubeUrl('https://youtu.be/abc123')); assert.ok(VID.youTubeUrl('https://www.youtubekids.com/watch?v=abc'));
  assert.equal(VID.addVid(S, 'Bad', '🎬', 'https://example.com/v'), null);
  const v = VID.addVid(S, ' Bus song ', '🚌', 'https://www.youtube.com/watch?v=abc'); assert.equal(v.t, 'Bus song');
  assert.ok(VID.removeVid(S, v.id));
});
