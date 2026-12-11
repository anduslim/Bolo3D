/* A topic's challenge: mixed questions about that topic only. Clearing a challenge earns a badge; badges make Bolo evolve. */
import * as THREE from 'three';
import { app, V, NUMW, nw, shuffle, ri } from './app.js';
import { Game } from './game.js';
import { model, shapePiece, SHAPES, REWARDS } from './gfx.js';
import { pick } from './util.js';
import { meadow, plate, hanziBlock, SND, WORDS, ZHQ, zhCap } from './games_learn.js';
import { numBlock, PATTERNS } from './games_math.js';
import { livePic } from './games_verb.js';

const FOODS = ['apple', 'banana', 'strawberry', 'cookie', 'carrot'];
const ZN = ['', '一', '二', '三'];

export class Check extends Game {
  constructor(d) {
    super(d); meadow(this, { top: '#7c5cfa', bottom: '#ffe9f2' }); this.petAt = [-3.3, -0.5]; this.world.bounds = [-3.5, -3, -0.7, -0.3];
    const c = model('castle'); c.scale.setScalar(3.4); c.position.set(0.4, 1.1, -3.4); this.scene.add(c);
    this.pics = [];
  }
  tick(dt) { this.pics.forEach(p => p.render(dt)); }
  exit() { super.exit(); this.pics.forEach(p => p.dispose()); this.pics = []; }
  async run() {
    const O = this.def.opt || {}; const kinds = O.kinds || ['count', 'more', 'shape'];
    const n = this.def.rounds || 5;
    const list = []; while (list.length < n) list.push(...shuffle(kinds)); list.length = n;
    await this.say(`Challenge time! Show Bolo what you learned about ${this.def.topicName || 'this topic'}.`);
    let firsts = 0;
    for (let r = 0; r < list.length; r++) { app.setRounds(r, list.length); if (await this.q(list[r], O)) firsts++; await this.wait(500); }
    app.setRounds(list.length, list.length);
    const S = app.S; const had = S.done[this.id] !== undefined; const lv = this.def.level;
    const nextPrize = () => REWARDS.find(k => !(S.won || []).includes(k));
    if (had) this.winTitle = 'Challenge done again!';
    else if (lv === 'h') {
      const hards = Object.keys(S.done).filter(k => /h\.c$/.test(k)).length + 1;
      const target = hards >= 3 ? 2 : 1;
      if ((S.stage || 0) < target) { this.evolveTo = target; this.winTitle = 'Hard path cleared!'; }
      else { this.reward = nextPrize(); this.badge = !this.reward; this.winTitle = 'Hard path cleared!'; }
    } else { this.reward = nextPrize(); this.badge = !this.reward; this.winTitle = lv === 'm' ? 'Medium path cleared!' : 'Easy path cleared!'; }
    await this.say(`You got ${NUMW[firsts]} right first time!`);
    return this.stars(list.length - firsts, 0, 2);
  }
  show(o, y = 2.7) { o.position.set(0.5, y, -0.8); this.scene.add(o); this.pop(o, o.userData.s || 1); return o; }
  async q(kind, O) {
    const [a, b] = O.range || [1, 5];
    if (kind === 'count') {
      const n = ri(a, b); const g = new THREE.Group(); const sp = n > 5 ? 0.55 : 0.7;
      for (let i = 0; i < n; i++) { const m = model('apple'); m.scale.setScalar(n > 5 ? 0.85 : 1); m.position.set((i - (n - 1) / 2) * sp, 0, 0); g.add(m); } this.show(g);
      await this.say('How many apples?', { keep: true });
      const opts = shuffle(n >= 10 ? [n, n - 1, n - 2] : [n, n === a ? n + 2 : n - 1, n + 1]); const ok = await this.ask(opts.map(v => numBlock(v)), opts.indexOf(n), { x: 0.5 });
      this.scene.remove(g); return ok;
    }
    if (kind === 'spot') {
      const st = O.step || 1; const pool = O.letters || Array.from({ length: Math.floor((b - a) / st) + 1 }, (_, i) => a + i * st); const t = pick(pool);
      const opts = shuffle([t, ...shuffle(pool.filter(v => v !== t)).slice(0, 2)]);
      const lab = v => O.upper ? String(v).toUpperCase() : String(v);
      await this.say(O.letters ? (O.upper ? `Find big ${lab(t)}.` : `Find the letter ${t}.`) : `Find number ${nw(t)}.`, { keep: true, cap: `Find <b>${lab(t)}</b>` });
      return this.ask(opts.map(v => numBlock(lab(v), O.letters ? 0x2f7df6 : 0xf2a900)), opts.indexOf(t), { x: 0.5 });
    }
    if (kind === 'next') {
      const st2 = O.step || 1; const seq = O.letters || Array.from({ length: Math.floor((b - a) / st2) + 1 }, (_, i) => a + i * st2); const i = ri(0, seq.length - 2); const t = seq[i + 1];
      const g = new THREE.Group(); [seq[i], '?'].forEach((v, k) => { const bl = numBlock(String(v), k ? 0xb8bccc : (O.letters ? 0x2f7df6 : 0xf2a900), 0.8); bl.position.x = (k - 0.5) * 1.1; g.add(bl); }); this.show(g);
      await this.say(`What comes after ${O.letters ? seq[i] : nw(seq[i])}?`, { keep: true, cap: `What comes after <b>${seq[i]}</b>?` });
      const opts = shuffle([t, ...shuffle(seq.filter(v => v !== t && v !== seq[i])).slice(0, 2)]);
      const ok = await this.ask(opts.map(v => numBlock(String(v), O.letters ? 0x2f7df6 : 0xf2a900)), opts.indexOf(t), { x: 0.5 });
      this.scene.remove(g); return ok;
    }
    if (kind === 'more') {
      const x = ri(1, 3), y = x + ri(2, 3); const w = pick(['more', 'fewer']); const sides = shuffle([x, y]);
      await this.say(`Which plate has ${w} cookies?`, { keep: true, cap: `Which plate has <b>${w}</b>?` });
      return this.ask(sides.map(n => plate(n)), w === 'more' ? sides.indexOf(y) : sides.indexOf(x), { noPed: true, gap: 3.2, z: 0.8, y: 0.1, x: 0.5 });
    }
    if (kind === 'size') {
      const w = pick(['biggest', 'smallest']); const k = pick(['apple', 'fish', 'duck', 'strawberry']); const sizes = shuffle([0.7, 1.15, 1.8]);
      await this.say(`Which ${k} is the ${w}?`, { keep: true, cap: `Which is the <b>${w}</b>?` });
      return this.ask(sizes.map(s => { const m = model(k); m.userData.s = s; return m; }), sizes.indexOf(w === 'biggest' ? 1.8 : 0.7), { x: 0.5, gap: 2.0 });
    }
    if (kind === 'shape') {
      const t = pick(Object.keys(SHAPES)); const opts = shuffle([t, ...shuffle(Object.keys(SHAPES).filter(k => k !== t)).slice(0, 2)]);
      await this.say(`Which one is a ${SHAPES[t].name}?`, { keep: true, cap: `Find the <b>${SHAPES[t].name}</b>` });
      return this.ask(opts.map(k => shapePiece(k, 0.32)), opts.indexOf(t), { x: 0.5 });
    }
    if (kind === 'pattern') {
      const pat = PATTERNS[pick(O.patterns || ['AB', 'AAB', 'ABB'])]; const ks = shuffle(FOODS).slice(0, 3);
      const g = new THREE.Group(); pat.slice(0, 5).forEach((k, i) => { const m = model(ks[k]); m.position.x = (i - 2.5) * 0.85; g.add(m); });
      const q = numBlock('?', 0xb8bccc, 0.55); q.position.x = 2.5 * 0.85; g.add(q); this.show(g);
      await this.say('What comes next?', { keep: true });
      const ans = ks[pat[5]]; const opts = shuffle(ks);
      const ok = await this.ask(opts.map(k => { const m = model(k); m.userData.s = 1.2; return m; }), opts.indexOf(ans), { x: 0.5 });
      this.scene.remove(g); return ok;
    }
    if (kind === 'add') {
      const x = ri(1, (O.max || 5) - 1), y = ri(1, (O.max || 5) - x); const n = x + y;
      const sp = n > 6 ? 0.48 : 0.7, sc = n > 6 ? 0.8 : 1; const g = new THREE.Group(); let px = -(n) / 2 * sp;
      for (let i = 0; i < x; i++) { const m = model('apple'); m.scale.setScalar(sc); m.position.x = px; px += sp; g.add(m); }
      const plus = numBlock('+', 0xff5c8a, 0.4); plus.position.x = px; px += sp; g.add(plus);
      for (let i = 0; i < y; i++) { const m = model('apple'); m.scale.setScalar(sc); m.position.x = px; px += sp; g.add(m); }
      this.show(g);
      await this.say(`${NUMW[x]} plus ${NUMW[y]} makes?`, { keep: true, cap: `<b>${x}</b> + <b>${y}</b> = ?` });
      const opts = shuffle(n >= 10 ? [n, n - 1, n - 2] : [n, n + 1, n === 1 ? 3 : n - 1]); const ok = await this.ask(opts.map(v => numBlock(v)), opts.indexOf(n), { x: 0.5 });
      this.scene.remove(g); return ok;
    }
    if (kind === 'sub') {
      const mx = O.max || 5; const n = ri(Math.min(3, mx), mx), k = ri(1, n - 1), left = n - k; const sp = n > 6 ? 0.5 : 0.7, sc = n > 6 ? 0.8 : 1;
      const g = new THREE.Group(); const all = []; for (let i = 0; i < n; i++) { const m = model('apple'); m.scale.setScalar(sc); m.position.x = (i - (n - 1) / 2) * sp; g.add(m); all.push(m); } this.show(g);
      await this.say(`${NUMW[n]} apples. Bolo eats ${NUMW[k]}.`, { cap: `<b>${n}</b> − <b>${k}</b>` });
      for (const m of all.slice(left)) { this.tween(m, { scale: 0.01 }, 0.3); app.pet.eat('apple'); await this.wait(450); }
      await this.say('How many are left?', { keep: true, cap: `<b>${n}</b> − <b>${k}</b> = ?` });
      const opts = shuffle(left === 1 ? [1, 2, 3] : [left, left + 1, left - 1]); const ok = await this.ask(opts.map(v => numBlock(v)), opts.indexOf(left), { x: 0.5 });
      this.scene.remove(g); return ok;
    }
    if (kind === 'letter') {
      const ls = (O.letters || ['s', 'a', 't']).filter(l => WORDS[l]); const l = pick(ls); const w = pick(WORDS[l]);
      const wrong = shuffle(Object.keys(WORDS).filter(k => k !== l)).slice(0, 2).map(k => pick(WORDS[k])); const ws = shuffle([w, ...wrong]);
      await this.say(`Which one starts with ${SND[l]}?`, { keep: true, cap: `Which starts with <b>${SND[l]}</b>?` });
      return this.ask(ws.map(x => { const o = model(x); o.userData.s = 1.2; return o; }), ws.indexOf(w), { x: 0.5 });
    }
    if (kind === 'word') {
      const pool = O.words || ['sun', 'pig', 'cup', 'hat', 'top', 'nut']; const w = pick(pool); const opts = shuffle([w, ...shuffle(pool.filter(x => x !== w)).slice(0, 2)]);
      await this.say(`Find the ${w}. ${w.split('').join(', ')}. ${w}.`, { keep: true, cap: `Find <b>${w}</b>` });
      return this.ask(opts.map(x => { const o = model(x); o.userData.s = 1.2; return o; }), opts.indexOf(w), { x: 0.5 });
    }
    if (kind === 'verb') {
      const pool = O.verbs || ['jump', 'eat', 'sleep']; const v = pick(pool); const opts = shuffle([v, ...shuffle(pool.filter(x => x !== v)).slice(0, 2)]);
      const items = opts.map(k => { const pic = livePic(k, 384, 256); pic.live = true; this.pics.push(pic); const g = new THREE.Group(); const fr = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 1.12), new THREE.MeshBasicMaterial({ color: 0xc9874a })); const ph = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.0), new THREE.MeshBasicMaterial({ map: pic.rt.texture })); ph.position.z = 0.01; g.add(fr, ph); g.userData.pic = pic; return g; });
      await this.say(`Which picture shows ${v}?`, { keep: true, cap: `Which picture shows <b>${v}</b>?` });
      const ok = await this.ask(items, opts.indexOf(v), { noPed: true, y: 1.1, z: 0.6, gap: 2.0, x: 0.6 });
      items.forEach(g => { g.userData.pic.dispose(); this.pics = this.pics.filter(p => p !== g.userData.pic); });
      return ok;
    }
    if (kind === 'zh') {
      const pool = O.chars || ['日', '月', '山', '火']; const c = pick(pool); const opts = shuffle([c, ...shuffle(pool.filter(x => x !== c)).slice(0, 2)]);
      await this.say(`Which one is ${ZHQ[c][1]}?`, { keep: true, cap: `Which one is <b>${ZHQ[c][1]}</b>?` });
      await this.say(c, { lang: 'zh', keep: true, cap: `Which one is <b>${ZHQ[c][1]}</b>?` });
      return this.ask(opts.map(x => hanziBlock(x)), opts.indexOf(c), { x: 0.5, onRight: () => this.say(c, { lang: 'zh', cap: zhCap(c) }).catch(() => { }) });
    }
    if (kind === 'zhnum') {
      const n = ri(1, 3); const g = new THREE.Group(); for (let i = 0; i < n; i++) { const m = model('apple'); m.position.x = (i - (n - 1) / 2) * 0.8; g.add(m); } this.show(g);
      await this.say('How many apples? Answer in Chinese.', { keep: true, cap: 'How many? <span class="zh">一 二 三</span>' });
      const opts = shuffle([1, 2, 3]); const ok = await this.ask(opts.map(v => hanziBlock(ZN[v])), opts.indexOf(n), { x: 0.5, onRight: () => this.say(ZN[n], { lang: 'zh', cap: zhCap(ZN[n]) }).catch(() => { }) });
      this.scene.remove(g); return ok;
    }
    return true;
  }
}
