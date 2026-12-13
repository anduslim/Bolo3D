/* Maths topic activities: number balloons, shape hunt, number stepping stones, patterns, adding and big-or-small */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { app, V, PRAISE, NUMW, nw, shuffle, ri } from './app.js';
import { Game } from './game.js';
import { model, letterBlock, shapePiece, SHAPES, shadowAll } from './gfx.js';
import { toon, withOutline, rnd, pick, textSprite } from './util.js';
import { sfx } from './audio.js';
import { meadow } from './games_learn.js';

const O = g => g.def.opt || {};
export const numBlock = (n, col = 0xf2a900, s = 0.75) => letterBlock(String(n), col, s);
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const sign = (txt, col = '#ffd23f', s = 0.7) => { const sp = textSprite(txt, col, 128); sp.scale.setScalar(s); return sp; };
const FOODS = { apple: 'apple', banana: 'banana', strawberry: 'strawberry', cookie: 'cookie', carrot: 'carrot' };

function balloon(col) {
  const g = new THREE.Group();
  const b = withOutline(new THREE.SphereGeometry(0.42, 24, 18), toon(col, { rim: 0.7 }), new THREE.Color(col).multiplyScalar(0.5).getHex(), 0.02); b.scale.y = 1.15;
  const k = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.1, 10), toon(col)); k.position.y = -0.5; k.rotation.x = Math.PI;
  const s = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.7, 4), toon(0x5b5a7a)); s.position.y = -0.9;
  g.add(b, k, s); shadowAll(g); return g;
}

/* ================= NUMBER BALLOONS: find the number ================= */
export class Spot extends Game {
  constructor(d) { super(d); meadow(this, { top: '#8fd3ff', bottom: '#f1fbff' }); this.petAt = [-3.3, 0.6]; this.world.bounds = [-3.5, -3.1, 0.4, 0.8]; this.cam = { pos: V(0, 2.9, 8.4), look: V(0.3, 1.7, 0), fov: 36 }; }
  async run() {
    const pet = app.pet; const [a, b] = O(this).range || [1, 5]; let miss = 0; const LT = O(this).letters, UP = O(this).upper;
    const st = O(this).step || 1; const nums = LT || range(0, Math.floor((b - a) / st)).map(i => a + i * st); const targets = shuffle(nums).slice(0, O(this).rounds || 4);
    const lab = v => LT ? (UP ? v.toUpperCase() : v) : String(v);
    const nm = v => LT ? (UP ? `big ${v.toUpperCase()}` : `the letter ${v}`) : `number ${nw(v)}`;
    const cp = v => LT ? (UP ? `big <b>${v.toUpperCase()}</b>, little <b>${v}</b>` : `the letter <b>${v}</b>`) : `number <b>${v}</b>`;
    await this.say(`Balloon time! Pop the balloon with the ${LT ? 'letter' : 'number'} I say.`);
    const cols = [0xff5c8a, 0x35a7ff, 0x3dbe6a, 0xffb62e, 0x9b6bff];
    for (let r = 0; r < targets.length; r++) {
      const t = targets[r]; app.setRounds(r, targets.length);
      const opts = shuffle([t, ...shuffle(nums.filter(n => n !== t)).slice(0, 3)]);
      const items = opts.map((n, i) => {
        const g = new THREE.Group(); const bl = balloon(cols[(i + r) % cols.length]); g.add(bl);
        const nb = numBlock(lab(n), LT ? 0x2f7df6 : 0xf2a900, String(n).length > 3 ? 0.46 : String(n).length > 2 ? 0.52 : 0.62); nb.position.y = -1.45; g.add(nb);
        g.position.set(-0.9 + i * 1.6, -1.5, 0.6); g.userData.ph = rnd(0, 6); g.userData.n = n; this.scene.add(g);
        this.tween(g, { pos: V(-0.9 + i * 1.6, 2.6 + (i % 2) * 0.35, 0.6) }, 1.1 + i * 0.12, 'out');
        return g;
      });
      const bob = (dt, tt) => items.forEach(g => { g.rotation.z = Math.sin(tt * 1.3 + g.userData.ph) * 0.06; }); this.tickers.push(bob);
      await this.wait(900);
      await this.say(`Find ${nm(t)}.${UP ? ` Little ${t}, big ${t.toUpperCase()}.` : ''}`, { keep: true, cap: `Find ${cp(t)}` });
      let done = false, first = true; this.askRight = items[opts.indexOf(t)];
      items.forEach(g => this.tappable(g, () => {
        if (done) return;
        if (g.userData.n === t) {
          done = true; sfx.pop(); this.fx.burst(g.position.clone(), 'star', 14); this.fx.ring(g.position.clone(), 0xffffff);
          g.children[0].visible = false; pet.cheer(); pet.look.copy(g.position);
          this.tween(g, { pos: V(g.position.x, 0.4, 0.9) }, 0.6, 'out');
          this.say(`${pick(PRAISE)} That's ${nm(t)}.`, { cap: cp(t) }).catch(() => { });
        } else { first = false; sfx.wrong(); this.wobble(g); pet.sad(); this.say(`That's ${nm(g.userData.n)}. Find ${nm(t)}.`, { keep: true, cap: `That's <b>${lab(g.userData.n)}</b>. Find <b>${lab(t)}</b>` }).catch(() => { }); }
      }));
      await this.until(() => done); if (!first) miss++;
      await this.wait(1500);
      items.forEach(g => this.untap(g));
      for (const g of items) if (g.userData.n !== t) { this.tween(g, { pos: V(g.position.x, 8, 0.6) }, 1.2, 'inout'); }
      await this.wait(1100); items.forEach(g => this.scene.remove(g)); this.tickers = this.tickers.filter(f => f !== bob);
    }
    app.setRounds(targets.length, targets.length);
    this.winTitle = LT ? 'Letter popper!' : 'Balloon popper!'; return this.stars(miss, 0, 2);
  }
}

/* ================= SHAPE HUNT: tap every shape of one kind ================= */
export class Hunt extends Game {
  constructor(d) { super(d); meadow(this, { trees: true, grass: 0xa6e07a }); this.petAt = [-3.6, 1.6]; this.world.bounds = [-3.8, -3.4, 1.4, 1.8]; this.cam = { pos: V(0, 5.2, 7.6), look: V(0.2, 0.4, 0.2), fov: 40 }; }
  async run() {
    const pet = app.pet; let miss = 0; const plan = O(this).plan || ['triangle', 'circle', 'square'];
    await this.say('Shape hunt! Help Bolo find the shapes hiding in the grass.');
    const paint = [0xff5c8a, 0x35a7ff, 0x3dbe6a, 0xffb62e, 0x9b6bff, 0x2ec4b6];
    for (let r = 0; r < plan.length; r++) {
      const t = plan[r]; app.setRounds(r, plan.length);
      const others = Object.keys(SHAPES).filter(k => k !== t);
      const n = ri(2, 3); const kinds = shuffle([...Array(n).fill(t), ...shuffle([...others, ...others]).slice(0, 7 - n)]);
      const spots = shuffle([[-2.2, -0.9], [-0.8, -1.1], [0.7, -0.9], [2.2, -1.0], [3.3, 0.2], [-1.5, 0.5], [0.0, 0.4], [1.5, 0.6], [-2.6, 0.7]]);
      const pieces = kinds.map((k, i) => {
        const p = shapePiece(k, rnd(0.26, 0.36)); const [x, z] = spots[i];
        p.traverse(o => { if (o.isMesh && o.material && o.material.color && !o.material.isLineBasicMaterial && o.material.type !== 'ShaderMaterial') o.material = o.material.clone(), o.material.color && o.material.color.set(paint[(i * 5 + r) % paint.length]); });
        p.position.set(x, 0.22, z); p.rotation.set(-1.2, 0, rnd(-0.6, 0.6)); p.userData.k = k; this.scene.add(p); this.pop(p);
        return p;
      });
      await this.wait(500);
      await this.say(`Find all the ${SHAPES[t].name}s. ${SHAPES[t].info}`, { keep: true, cap: `Find all the <b>${SHAPES[t].name}s</b>` });
      let found = 0; this.target = t;
      pieces.forEach(p => this.tappable(p, () => {
        if (p.userData.k === t) {
          this.untap(p); found++; sfx.count(found); this.fx.burst(p.position.clone().add(V(0, 0.3, 0)), 'star', 8);
          this.tween(p, { pos: V(-2.6 + found * 0.9, 2.7, -1.2), rot: V(0, 0, 0), scale: 1.25 }, 0.6, 'back'); pet.nod(); pet.look.copy(p.position);
          this.say(NUMW[found], { cap: `<b>${found}</b> ${SHAPES[t].name}${found > 1 ? 's' : ''}` }).catch(() => { });
        } else { miss++; sfx.wrong(); this.wobble(p); pet.sad(); this.say(`That's a ${SHAPES[p.userData.k].name}.`).catch(() => { }); }
      }));
      await this.until(() => found === n);
      this.target = null; await this.wait(900);
      await this.say(`${pick(PRAISE)} ${NUMW[n]} ${SHAPES[t].name}s!`); pet.cheer();
      pieces.forEach(p => { this.untap(p); this.tween(p, { scale: 0.01 }, 0.3); }); await this.wait(350); pieces.forEach(p => this.scene.remove(p));
    }
    app.setRounds(plan.length, plan.length);
    this.winTitle = 'Shape detective!'; return this.stars(miss, 1, 3);
  }
}

/* ================= NUMBER STEPPING STONES: tap the numbers in order ================= */
export class Steps extends Game {
  constructor(d) {
    super(d); meadow(this, { trees: false, grass: 0x9be07a }); this.petAt = [-4.0, 0.6]; this.world.bounds = [-6, 6, -2, 2];
    // camera close in, so the pond, stones and numbers fill the screen on a phone
    this.cam = { pos: V(0.2, 4.3, 6.1), look: V(0.2, 0.15, 0.1), fov: 40 };
    const pond = new THREE.Mesh(new THREE.CircleGeometry(1, 48), toon(0x5bc0eb, { rim: 0 })); pond.rotation.x = -Math.PI / 2; pond.scale.set(3.9, 2.2, 1); pond.position.set(0, 0.02, -0.1); this.scene.add(pond);
    for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.22, 16), toon(0x4cbf6b, { rim: 0 })); l.rotation.x = -Math.PI / 2; l.position.set(rnd(-3, 3), 0.03, rnd(-1.6, 1.4)); this.scene.add(l); }
    const goal = model('castle'); goal.scale.setScalar(1.6); goal.position.set(4.4, 0.55, -0.6); this.scene.add(goal);
    this.petTouch = false;
  }
  enter() { super.enter(); app.pet.root.scale.setScalar(0.62); }
  async run() {
    const pet = app.pet; let miss = 0; const [a, b] = O(this).range || [1, 5]; const SQ = O(this).seqs; const UP = O(this).upper; const LT = SQ ? SQ[0] : O(this).letters; let seq = LT || range(a, b);
    const nm = v => LT ? (UP ? `big ${String(v).toUpperCase()}` : v) : nw(v); const lab = v => UP ? String(v).toUpperCase() : v;
    await this.say(`Help Bolo cross the pond! Tap the ${LT ? 'letters' : 'numbers'} in order, starting with ${nm(seq[0])}.`, { cap: `Tap in order: <b>${lab(seq[0])}</b> first` });
    const rounds = SQ ? SQ.length : 2;
    for (let r = 0; r < rounds; r++) {
      app.setRounds(r, rounds);
      pet.placeAt(-4.0, 0.6);
      if (SQ) { seq = SQ[r % SQ.length]; if (r > 0) await this.say(`Now ${nm(seq[0])} to ${nm(seq[seq.length - 1])}.`, { cap: `<b>${lab(seq[0])}</b> to <b>${lab(seq[seq.length - 1])}</b>` }); }
      const nums = seq; const big = nums.length > 7;
      const slots = big ? (() => { const n = nums.length, h = Math.ceil(n / 2); const out = []; for (let i = 0; i < n; i++) { const col = Math.floor(i / 2), row = i % 2; out.push([-3.0 + (col + row * 0.5) * (6.0 / h), row ? 0.85 : -0.75]); } return out.sort((p, q) => p[0] - q[0]); })()
        : shuffle([[-2.8, -0.75], [-1.87, 0.75], [-0.93, -0.75], [0, 0.75], [0.93, -0.75], [1.87, 0.75], [2.8, -0.75]]).slice(0, nums.length).sort((p, q) => p[0] - q[0]);
      const order = r === 0 || SQ ? nums.map((_, i) => i) : shuffle(nums.map((_, i) => i)); // first crossing goes left to right, then mixed up
      const stones = nums.map((n, i) => {
        const [x, z] = slots[order[i]];
        const g = new THREE.Group(); const st = withOutline(new THREE.CylinderGeometry(big ? 0.48 : 0.66, big ? 0.55 : 0.75, 0.22, 20), toon(0xc9c3b6, { rim: 0.2 }), 0x6b6558, 0.02); st.position.y = 0.11; g.add(st);
        const nb = numBlock(lab(n), LT ? 0x2f7df6 : 0xf2a900, big ? 0.52 : 0.66); nb.position.set(0, 0.6, 0.15); nb.rotation.x = -0.45; g.add(nb); g.userData.nb = nb;
        g.position.set(x, 0, z); g.userData.n = i; this.scene.add(g); this.pop(g); return g;
      });
      await this.wait(600);
      let next = 0;
      stones.forEach(g => this.tappable(g, () => {
        if (g.userData.n !== next) { miss++; sfx.wrong(); this.wobble(g.userData.nb); pet.sad(); this.say(next > 0 ? `What comes after ${nm(seq[next - 1])}? Find ${nm(seq[next])}.` : `Start with ${nm(seq[0])}.`, { keep: true, cap: `Find <b>${lab(seq[next])}</b>` }).catch(() => { }); return; }
        this.untap(g); sfx.count(next + 1); pet.hopQ = [[g.position.x, g.position.z + 0.05, 3.2]]; pet.setMode('hop');
        this.say(nm(seq[next]), { cap: `<b>${lab(seq[next])}</b>` }).catch(() => { }); this.bounce(g.userData.nb, 0.3);
        g.userData.nb.children[0].material[4] && (g.userData.nb.userData.done = true);
        next++;
      }));
      this.target = () => stones.find(s => s.userData.n === next);
      await this.until(() => next >= seq.length && pet.grounded && pet.mode === 'idle');
      pet.hopQ = [[4.0, 0.4, 3.4]]; pet.setMode('hop'); await this.wait(900);
      pet.cheer(1); this.fx.burst(pet.worldCenter(), 'star', 16);
      await this.say(`${pick(PRAISE)} ${nums.map(v => LT ? v : nw(v)).join(', ')}!`, { cap: nums.map(lab).join(' · ') });
      stones.forEach(g => { this.untap(g); this.tween(g, { scale: 0.01 }, 0.3); }); await this.wait(350); stones.forEach(g => this.scene.remove(g));
      this.target = null;
    }
    app.setRounds(rounds, rounds);
    this.winTitle = (O(this).letters ? 'Alphabet' : 'Number') + ' crosser!'; return this.stars(miss, 1, 3);
  }
}

/* ================= PATTERN TRAIN: what comes next? ================= */
export const PATTERNS = { AB: [0, 1, 0, 1, 0, 1], AAB: [0, 0, 1, 0, 0, 1], ABB: [0, 1, 1, 0, 1, 1], ABC: [0, 1, 2, 0, 1, 2] };
export class Pattern extends Game {
  constructor(d) { super(d); meadow(this, { top: '#ffd36b', bottom: '#fff8dc', grass: 0xb4e07a }); this.petAt = [-4.0, 1.2]; this.world.bounds = [-4.2, -3.8, 1.0, 1.4]; this.cam = { pos: V(0, 3.0, 8.6), look: V(0.2, 1.1, 0), fov: 38 }; }
  async run() {
    const pet = app.pet; let miss = 0; const plan = O(this).plan || ['AB', 'AB', 'AAB'];
    const shelf = withOutline(new RoundedBoxGeometry(7.4, 0.24, 1.0, 2, 0.06), toon(0xd99a5a), 0x6a4020, 0.02); shelf.position.set(0.3, 1.25, -0.6); this.scene.add(shelf);
    [-3.2, 3.8].forEach(x => { const l = withOutline(new THREE.BoxGeometry(0.2, 1.25, 0.2), toon(0xa86a3a), 0x5a3410, 0.015); l.position.set(x, 0.62, -0.6); this.scene.add(l); });
    await this.say("Patterns repeat again and again. Let's find what comes next!");
    for (let r = 0; r < plan.length; r++) {
      const pat = PATTERNS[plan[r]]; app.setRounds(r, plan.length);
      const kinds = shuffle(Object.keys(FOODS)).slice(0, Math.max(...pat) + 1);
      const len = pat.length; const shown = pat.slice(0, len - 1); const ans = kinds[pat[len - 1]];
      const row = shown.map((k, i) => { const m = model(kinds[k]); m.scale.setScalar(1.15); m.position.set(-2.7 + i * 1.1, 1.72, -0.55); this.scene.add(m); return m; });
      for (const m of row) { this.pop(m, 1.15); sfx.pop(); await this.wait(220); }
      const q = sign('?', '#ffffff', 0.9); q.position.set(-2.7 + (len - 1) * 1.1, 1.9, -0.4); this.scene.add(q); this.pop(q, 0.9);
      // say the pattern out loud, bouncing each item
      for (let i = 0; i < row.length; i++) { this.bounce(row[i], 0.25); this.say(kinds[shown[i]], { quiet: true, cap: shown.slice(0, i + 1).map(k => kinds[k]).join(', ') + '…' }).catch(() => { }); await this.wait(650); }
      await this.say('What comes next?', { keep: true });
      const opts = shuffle(kinds.length >= 3 ? kinds.slice(0, 3) : [...kinds, shuffle(Object.keys(FOODS).filter(k => !kinds.includes(k)))[0]]);
      let flyer = null;
      const ok = await this.ask(opts.map(k => { const m = model(k); m.userData.s = 1.3; m.userData.k = k; return m; }), opts.indexOf(ans), { x: 0.4, z: 1.5, hold: 300, keep: true, onRight: it => { flyer = it; }, onWrong: i => this.say(`Not ${opts[i]}. Look at the pattern again.`).catch(() => { }) });
      if (!ok) miss++;
      this.scene.remove(q);
      await this.tween(flyer, { pos: q.position.clone().add(V(0, -0.18, -0.15)), scale: 1.15 }, 0.5, 'out');
      for (let i = 0; i < len; i++) { const m = i < row.length ? row[i] : flyer; this.bounce(m, 0.3); sfx.count(i + 1); await this.wait(260); }
      await this.say(`${pick(PRAISE)} ${pat.map(k => kinds[k]).join(', ')}.`);
      this.scene.children.filter(o => o.userData && o.userData.k && o !== flyer && o.parent === this.scene && !row.includes(o)).forEach(o => this.scene.remove(o));
      [...row, flyer].forEach(m => this.tween(m, { scale: 0.01 }, 0.3)); await this.wait(350); [...row, flyer].forEach(m => this.scene.remove(m));
      this.drags = []; await this.wait(300);
    }
    app.setRounds(plan.length, plan.length);
    this.winTitle = 'Pattern pro!'; return this.stars(miss, 0, 1);
  }
}

/* ================= APPLE ADDING: some, then some more ================= */
export class Add extends Game {
  constructor(d) {
    super(d); meadow(this); this.petAt = [-3.7, 0.9]; this.world.bounds = [-3.9, -3.5, 0.7, 1.1]; this.cam = { pos: V(0, 3.4, 8.4), look: V(0.3, 1.0, 0), fov: 38 };
    const tree = model('tree'); tree.scale.setScalar(2.6); tree.position.set(3.9, 1.3, -2.8); this.scene.add(tree);
    const board = withOutline(new RoundedBoxGeometry(6.2, 0.16, 1.1, 2, 0.05), toon(0xd99a5a), 0x6a4020, 0.02); board.position.set(0.4, 0.08, -0.5); this.scene.add(board);
  }
  async run() {
    const pet = app.pet; let miss = 0; const plan = O(this).plan || [[1, 1], [2, 1], [1, 2]];
    await this.say("Bolo is picking apples. Let's add them up!");
    for (let r = 0; r < plan.length; r++) {
      const [x, y] = plan[r]; const n = x + y; app.setRounds(r, plan.length);
      const all = [];
      const drop = async (i, X) => { const a = model('apple'); a.scale.setScalar(asc); a.position.set(3.6 + rnd(-0.5, 0.5), 3.2, -2.3); this.scene.add(a); all.push(a); this.tween(a, { pos: V(X, 0.5, -0.45) }, 0.6, 'out').then(() => { sfx.land(0.5); this.bounce(a, 0.2); }); await this.wait(260); };
      const sp = n > 6 ? 0.52 : 0.8, x0 = n > 6 ? -2.6 : -2.0; const xs = i => x0 + i * sp; const asc = n > 6 ? 0.9 : 1.15;
      for (let i = 0; i < x; i++) await drop(i, xs(i));
      await this.wait(500); await this.say(`${NUMW[x]} apple${x > 1 ? 's' : ''}.`, { cap: `<b>${x}</b>` });
      const plus = sign('+', '#ffffff', 0.7); plus.position.set(xs(x) + 0.1, 0.65, -0.3); this.scene.add(plus); this.pop(plus, 0.7);
      for (let i = 0; i < y; i++) await drop(i, xs(x + 1 + i) - 0.2 + 0.2);
      await this.wait(500); await this.say(`Then ${NUMW[y]} more.`, { cap: `<b>${x}</b> + <b>${y}</b>` });
      await this.say("Let's count them all. Tap each apple.", { keep: true, cap: `<b>${x}</b> + <b>${y}</b> = ?` });
      let c = 0; const nums = [];
      all.forEach(a => this.tappable(a, () => { this.untap(a); c++; a.userData.n = c; const s = sign(String(c)); s.scale.setScalar(0.45); s.position.copy(a.position).add(V(0, 0.6, 0.1)); this.scene.add(s); nums.push(s); sfx.count(c); this.bounce(a, 0.3); this.say(NUMW[c], { cap: `<b>${x}</b> + <b>${y}</b> = ${c}…` }).catch(() => { }); }));
      this.target = 'count';
      await this.until(() => c === n); this.target = null; await this.wait(700);
      await this.say(`${NUMW[x]} plus ${NUMW[y]} makes?`, { keep: true, cap: `<b>${x}</b> + <b>${y}</b> = ?` });
      const opts = shuffle(n >= 10 ? [n, n - 1, n - 2] : [n, n + 1, n === 1 ? 3 : n - 1]);
      const ok = await this.ask(opts.map(v => numBlock(v)), opts.indexOf(n), { x: 0.4, z: 1.3, onWrong: i => this.say(`Not ${NUMW[opts[i]]}. Count the apples again.`).catch(() => { }) });
      if (!ok) miss++;
      this.scene.remove(plus); nums.forEach(s => this.scene.remove(s));
      await this.say(`${pick(PRAISE)} ${NUMW[x]} plus ${NUMW[y]} makes ${NUMW[n]}.`, { cap: `<b>${x}</b> + <b>${y}</b> = <b>${n}</b>` });
      pet.hopTo(pet.pos.x, pet.pos.z, 2); for (const a of all) this.tween(a, { pos: pet.mouthWorld(), scale: 0.3 }, 0.5);
      await this.wait(520); all.forEach(a => this.scene.remove(a)); pet.eat('apple'); await this.wait(1200);
    }
    app.setRounds(plan.length, plan.length);
    this.winTitle = 'Adding star!'; return this.stars(miss, 0, 1);
  }
}


/* ================= TAKING AWAY: Bolo eats some apples, how many are left? ================= */
export class Sub extends Game {
  constructor(d) {
    super(d); meadow(this); this.petAt = [-3.7, 0.9]; this.world.bounds = [-3.9, -3.5, 0.7, 1.1]; this.cam = { pos: V(0, 3.4, 8.4), look: V(0.3, 1.0, 0), fov: 38 };
    const tree = model('tree'); tree.scale.setScalar(2.6); tree.position.set(3.9, 1.3, -2.8); this.scene.add(tree);
    const board = withOutline(new RoundedBoxGeometry(6.2, 0.16, 1.1, 2, 0.05), toon(0xd99a5a), 0x6a4020, 0.02); board.position.set(0.4, 0.08, -0.5); this.scene.add(board);
  }
  async run() {
    const pet = app.pet; let miss = 0; const plan = O(this).plan || [[3, 1], [4, 2], [5, 1]];
    await this.say("Bolo is hungry! Let's see how many apples are left.");
    for (let r = 0; r < plan.length; r++) {
      const [n, k] = plan[r]; const left = n - k; app.setRounds(r, plan.length);
      const sp = n > 6 ? 0.6 : 0.85, x0 = 0.4 - (n - 1) / 2 * sp; const all = [];
      for (let i = 0; i < n; i++) { const a = model('apple'); a.scale.setScalar(n > 6 ? 0.95 : 1.15); a.position.set(3.6 + rnd(-0.5, 0.5), 3.2, -2.3); this.scene.add(a); all.push(a); this.tween(a, { pos: V(x0 + i * sp, 0.5, -0.45) }, 0.6, 'out').then(() => { sfx.land(0.5); this.bounce(a, 0.2); }); await this.wait(200); }
      await this.wait(600); await this.say(`${NUMW[n]} apples.`, { cap: `<b>${n}</b>` });
      await this.say(`Bolo eats ${NUMW[k]}. Yum!`, { cap: `<b>${n}</b> take away <b>${k}</b>` });
      const eaten = all.slice(n - k), rest = all.slice(0, n - k);
      for (const a of eaten) {
        pet.hopTo(clampX(a.position.x - 0.9), 0.4, 2.6); await this.wait(650);
        this.tween(a, { pos: pet.mouthWorld(), scale: 0.3 }, 0.35); await this.wait(360); this.scene.remove(a); pet.eat('apple'); sfx.count(eaten.indexOf(a) + 1); await this.wait(700);
      }
      pet.hopTo(-3.7, 0.9, 3); await this.wait(900);
      await this.say(`${NUMW[n]} take away ${NUMW[k]}. Tap the apples that are left to count them.`, { keep: true, cap: `<b>${n}</b> − <b>${k}</b> = ?` });
      let c = 0; const nums = [];
      rest.forEach(a => this.tappable(a, () => { this.untap(a); c++; const s = sign(String(c)); s.scale.setScalar(0.45); s.position.copy(a.position).add(V(0, 0.6, 0.1)); this.scene.add(s); nums.push(s); sfx.count(c); this.bounce(a, 0.3); this.say(NUMW[c], { cap: `<b>${n}</b> − <b>${k}</b> = ${c}…` }).catch(() => { }); }));
      this.target = 'count';
      if (left > 0) await this.until(() => c === left); this.target = null; await this.wait(600);
      await this.say(`How many are left?`, { keep: true, cap: `<b>${n}</b> − <b>${k}</b> = ?` });
      const opts = shuffle(left === 0 ? [0, 1, 2] : left === 1 ? [1, 2, 0] : [left, left + 1, left - 1]);
      const ok = await this.ask(opts.map(v => numBlock(v)), opts.indexOf(left), { x: 0.4, z: 1.3, onWrong: i => this.say(`Not ${NUMW[opts[i]] || opts[i]}. Count the apples that are left.`).catch(() => { }) });
      if (!ok) miss++;
      nums.forEach(s => this.scene.remove(s));
      await this.say(`${pick(PRAISE)} ${NUMW[n]} take away ${NUMW[k]} leaves ${NUMW[left]}.`, { cap: `<b>${n}</b> − <b>${k}</b> = <b>${left}</b>` });
      rest.forEach(a => this.tween(a, { scale: 0.01 }, 0.3)); await this.wait(400); rest.forEach(a => this.scene.remove(a)); await this.wait(500);
    }
    app.setRounds(plan.length, plan.length);
    this.winTitle = 'Taking away star!'; return this.stars(miss, 0, 1);
  }
}
const clampX = x => Math.max(-3.4, Math.min(3.4, x));

/* ================= TENS AND ONES: boxes of ten apples, counted in tens, then ones ================= */
export class Tens extends Game {
  constructor(d) {
    super(d); meadow(this, { trees: false }); this.petAt = [-3.75, -0.5]; this.world.bounds = [-3.95, -3.55, -0.7, -0.3]; this.cam = { pos: V(0.1, 3.3, 5.9), look: V(0.2, 0.2, -0.5), fov: 40 };
    const tree = model('tree'); tree.scale.setScalar(2.4); tree.position.set(-5.2, 1.2, -3.6); this.scene.add(tree);
  }
  enter() { super.enter(); app.pet.root.scale.setScalar(0.7); }
  crate() {
    const g = new THREE.Group();
    const base = withOutline(new RoundedBoxGeometry(1.08, 0.16, 0.5, 2, 0.04), toon(0xc98a52), 0x6a4020, 0.015); base.position.y = 0.08; g.add(base);
    [[-0.54, 0], [0.54, 0]].forEach(([x]) => { const w = withOutline(new RoundedBoxGeometry(0.06, 0.24, 0.5, 2, 0.02), toon(0xb07438), 0x6a4020, 0.012); w.position.set(x, 0.18, 0); g.add(w); });
    for (let i = 0; i < 10; i++) { const a = model('apple'); a.scale.setScalar(0.42); a.position.set(-0.4 + (i % 5) * 0.2, 0.26, i < 5 ? -0.1 : 0.1); g.add(a); }
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.6, 0.6), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 0.25; g.add(hit);
    return g;
  }
  async run() {
    const pet = app.pet; let miss = 0; const plan = O(this).plan || [[2, 3], [3, 5], [4, 0]];
    await this.say('Each box holds ten apples. Count the boxes in tens, then count on with the loose apples.', { cap: '1 box = <b>10</b> apples' });
    for (let r = 0; r < plan.length; r++) {
      const [t, o] = plan[r]; const total = t * 10 + o; app.setRounds(r, plan.length);
      const objs = []; const per = t > 5 ? 5 : t; const cs = t > 3 ? 1.56 : 1.8; const cx0 = 0.55 - (per - 1) / 2 * cs;
      const crates = []; for (let i = 0; i < t; i++) { const c = this.crate(); c.scale.setScalar(t > 3 ? 1.2 : 1.35); const x = cx0 + (i % per) * cs, z = t > 5 ? (i < per ? -1.7 : -0.5) : -0.8; c.position.set(x, 3, z); this.scene.add(c); crates.push(c); objs.push(c); this.tween(c, { pos: V(x, 0, z) }, 0.5, 'out').then(() => sfx.land(0.5)); await this.wait(160); }
      const os = 0.78, ox0 = 0.3 - (o - 1) / 2 * os; const ones = [];
      for (let i = 0; i < o; i++) { const a = model('apple'); a.scale.setScalar(1.05); a.position.set(ox0 + i * os, 3, 0.9); this.scene.add(a); ones.push(a); objs.push(a); this.tween(a, { pos: V(ox0 + i * os, 0.4, 0.9) }, 0.5, 'out').then(() => sfx.land(0.4)); await this.wait(140); }
      await this.wait(500);
      await this.say(t === 1 ? 'Tap the box to count it.' : 'Tap the boxes to count in tens.', { keep: true, cap: 'Count in tens: <b>10, 20, 30…</b>' });
      let c = 0; const signs = [];
      const mark = (o3, txt, y) => { const sg = sign(txt); sg.scale.setScalar(0.5); sg.position.copy(o3.position).add(V(0, y, 0.2)); this.scene.add(sg); signs.push(sg); };
      crates.forEach(cr => this.tappable(cr, () => { this.untap(cr); c++; mark(cr, String(c * 10), 0.9); sfx.count(c); this.bounce(cr, 0.2); this.say(nw(c * 10), { cap: `<b>${c * 10}</b>` }).catch(() => { }); }));
      this.target = 'count';
      await this.until(() => c === t); await this.wait(700);
      let d = 0;
      if (o > 0) {
        await this.say(`${nw(t * 10)}. Now count on with the loose apples.`, { keep: true, cap: `<b>${t * 10}</b>, then count on…` });
        ones.forEach(a => this.tappable(a, () => { this.untap(a); d++; const v = t * 10 + d; mark(a, String(v), 0.7); sfx.count(d); this.bounce(a, 0.3); this.say(nw(v), { cap: `<b>${v}</b>` }).catch(() => { }); }));
        await this.until(() => d === o); await this.wait(600);
      }
      this.target = null;
      await this.say('How many apples altogether?', { keep: true, cap: `<b>${t}</b> tens and <b>${o}</b> ones = ?` });
      const wrong = [total + 10, total - 10 > 0 ? total - 10 : total + 1, total + 1].filter((v, i, A) => v !== total && A.indexOf(v) === i).slice(0, 2);
      const opts = shuffle([total, ...wrong]);
      const ok = await this.ask(opts.map(v => numBlock(v, 0xf2a900, 0.7)), opts.indexOf(total), { x: 0.4, z: 2.0, onWrong: i => this.say(`Not ${opts[i]}. Count the tens, then the ones.`).catch(() => { }) });
      if (!ok) miss++;
      pet.cheer(0.8);
      await this.say(`${pick(PRAISE)} ${nw(t)} ten${t > 1 ? 's' : ''} and ${nw(o)} make ${total}.`, { cap: `<b>${t}</b> tens + <b>${o}</b> = <b>${total}</b>` });
      signs.forEach(sg => this.scene.remove(sg)); objs.forEach(x => this.tween(x, { scale: 0.01 }, 0.3)); await this.wait(400); objs.forEach(x => this.scene.remove(x)); await this.wait(300);
    }
    app.setRounds(plan.length, plan.length);
    this.winTitle = 'Tens counter!'; return this.stars(miss, 0, 1);
  }
}

/* ================= BIG OR SMALL ================= */
export class Size extends Game {
  constructor(d) { super(d); meadow(this, { top: '#a8e6cf', bottom: '#f4fff9' }); this.petAt = [-3.6, 0.4]; this.world.bounds = [-3.8, -3.4, 0.2, 0.6]; this.cam = { pos: V(0, 3.0, 8.4), look: V(0.3, 1.0, 0), fov: 36 }; }
  async run() {
    const pet = app.pet; let miss = 0; const plan = O(this).plan || [['biggest', 'apple'], ['smallest', 'strawberry'], ['biggest', 'fish'], ['smallest', 'cookie']];
    await this.say('Some things are big and some are small. Let\'s look!');
    for (let r = 0; r < plan.length; r++) {
      const [w, k] = plan[r]; app.setRounds(r, plan.length);
      const sizes = shuffle([0.7, 1.15, 1.8]); const right = w === 'biggest' ? sizes.indexOf(1.8) : sizes.indexOf(0.7);
      await this.say(`Which ${k} is the ${w}?`, { keep: true, cap: `Which is the <b>${w}</b>?` });
      const ok = await this.ask(sizes.map(s => { const m = model(k); m.userData.s = s; return m; }), right, { x: 0.5, gap: 2.0, z: 1.0, onRight: () => this.say(`Yes! That one is the ${w}.`).catch(() => { }), onWrong: () => this.say(w === 'biggest' ? 'Look for the one that takes up the most room.' : 'Look for the tiniest one.').catch(() => { }) });
      if (!ok) miss++;
      await this.wait(900);
    }
    app.setRounds(plan.length, plan.length);
    this.winTitle = 'Size spotter!'; return this.stars(miss, 0, 1);
  }
}

/* ================= NUMBER TRAIN: one carriage lost its number. Which number goes there? ================= */
export class Train extends Game {
  constructor(d) {
    super(d); meadow(this, { top: '#ffd9a8', bottom: '#fff8ec' }); this.petAt = [-4.1, -0.4]; this.world.bounds = [-4.3, -3.9, -0.6, -0.2];
    this.cam = { pos: V(0.2, 3.1, 7.6), look: V(0.2, 1.3, -0.3), fov: 40 };
    // track
    const rail = toon(0x8a6a4a); [-0.28, 0.28].forEach(dz => { const r = new THREE.Mesh(new THREE.BoxGeometry(12, 0.05, 0.07), rail); r.position.set(0.4, 0.03, -0.8 + dz); this.scene.add(r); });
    for (let i = 0; i < 16; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.9), toon(0xb08a5e)); t.position.set(-5.6 + i * 0.75, 0.02, -0.8); this.scene.add(t); }
  }
  enter() { super.enter(); app.pet.root.scale.setScalar(0.62); }
  carriage(col, engine = false) {
    const g = new THREE.Group();
    const body = withOutline(new RoundedBoxGeometry(1.15, engine ? 0.9 : 0.62, 0.8, 2, 0.08), toon(col, { rim: 0.2 }), 0x3a3550, 0.02); body.position.y = engine ? 0.68 : 0.52; g.add(body);
    if (engine) { const ch = withOutline(new THREE.CylinderGeometry(0.12, 0.16, 0.42, 12), toon(0x3a3550), 0x000000, 0.012); ch.position.set(0.32, 1.32, 0); g.add(ch); }
    [-0.36, 0.36].forEach(x => [-0.4, 0.4].forEach(z => { const w = withOutline(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 16), toon(0x3a3550), 0x000000, 0.01); w.rotation.x = Math.PI / 2; w.position.set(x, 0.2, z); g.add(w); }));
    shadowAll(g); return g;
  }
  async run() {
    const pet = app.pet; let miss = 0;
    // plan: [first number, step, which carriage is blank]
    const plan = O(this).plan || [[11, 1, 2], [14, 1, 3], [16, 1, 1]];
    await this.say('All aboard the number train! One carriage lost its number. Which number goes there?', { cap: 'Find the missing number' });
    const cols = [0xff5c8a, 0x35a7ff, 0x3dbe6a, 0xffb62e, 0x9b6bff];
    for (let r = 0; r < plan.length; r++) {
      const [a, st, gap] = plan[r]; const nums = [0, 1, 2, 3, 4].map(i => a + i * st); const t = nums[gap]; app.setRounds(r, plan.length);
      const train = new THREE.Group(); const eng = this.carriage(0xe2412f, true); eng.position.x = 3.1; train.add(eng);
      const blocks = nums.map((n, i) => {
        const c = this.carriage(cols[i % cols.length]); c.position.x = -3.4 + i * 1.3; train.add(c);
        const nb = numBlock(i === gap ? '?' : String(n), i === gap ? 0xb8bccc : 0xf2a900, String(n).length > 3 ? 0.42 : 0.5); nb.position.set(0, 1.25, 0.1); c.add(nb); return nb;
      });
      train.position.set(-9, 0, -0.8); this.scene.add(train);
      await this.tween(train, { pos: V(0.2, 0, -0.8) }, 1.4, 'out');
      await this.say(st === 1 ? 'Count along the train.' : `Count in ${nw(st)}s.`, { keep: true, cap: nums.map((n, i) => i === gap ? '<b>?</b>' : n).join(', ') });
      const wrong = shuffle([t + st, t - st, t + 1, t - 1, t + 10].filter((v, i, A) => v > 0 && v !== t && !nums.includes(v) && A.indexOf(v) === i)).slice(0, 2);
      if (wrong.length < 2) wrong.push(t + 2 * st + 1);
      const opts = shuffle([t, ...wrong]);
      const ok = await this.ask(opts.map(v => numBlock(String(v), 0xf2a900, String(v).length > 3 ? 0.55 : 0.68)), opts.indexOf(t), { x: 0.2, z: 1.7, gap: 2.0, onWrong: i => this.say(`Not ${opts[i]}. What comes after ${nums[gap - 1] !== undefined ? nums[gap - 1] : '…'}?`).catch(() => { }) });
      if (!ok) miss++;
      const blank = blocks[gap]; const real = numBlock(String(t), 0x3dbe6a, String(t).length > 3 ? 0.42 : 0.5); real.position.copy(blank.position); blank.parent.add(real); blank.parent.remove(blank); this.bounce(real, 0.4);
      pet.cheer(0.8); this.fx.burst(real.getWorldPosition(V(0, 0, 0)), 'star', 12);
      await this.say(`${pick(PRAISE)} ${nums.join(', ')}.`, { cap: nums.map(n => n === t ? `<b>${n}</b>` : n).join(', ') });
      await this.tween(train, { pos: V(10, 0, -0.8) }, 1.2, 'in'); this.scene.remove(train);
    }
    app.setRounds(plan.length, plan.length);
    this.winTitle = 'Train driver!'; return this.stars(miss, 0, 1);
  }
}

/* ================= BIGGER NUMBER: Bolo wants the bag with more stars ================= */
export class Bigger extends Game {
  constructor(d) { super(d); meadow(this, { top: '#b9e4ff', bottom: '#f6fff0' }); this.petAt = [-3.6, -0.4]; this.world.bounds = [-3.8, -3.4, -0.6, -0.2]; }
  async run() {
    const pet = app.pet; let miss = 0;
    // plan: pairs (or threes) of numbers; ask: 'bigger' or 'smaller'
    const plan = O(this).plan || [[23, 32], [45, 41], [67, 76]];
    await this.say('Which number is bigger? Look at the tens first, then the ones.', { cap: 'Which is <b>bigger</b>?' });
    for (let r = 0; r < plan.length; r++) {
      const set = plan[r]; const w = (O(this).ask || 'bigger') === 'mixed' ? (r % 2 ? 'smaller' : 'bigger') : (O(this).ask || 'bigger'); app.setRounds(r, plan.length);
      const opts = shuffle(set.slice()); const t = w === 'bigger' ? Math.max(...set) : Math.min(...set);
      const wd = set.length > 2 ? (w === 'bigger' ? 'biggest' : 'smallest') : w;
      await this.say(`Which number is ${wd}?`, { keep: true, cap: `Which is <b>${wd}</b>? ${opts.join(' or ')}` });
      const ok = await this.ask(opts.map(v => numBlock(String(v), 0xf2a900, String(v).length > 3 ? 0.62 : 0.8)), opts.indexOf(t), { x: 0.4, gap: opts.length > 2 ? 2.1 : 2.6, z: 1.0,
        onWrong: i => this.say(`${opts[i]} is ${w === 'bigger' ? 'smaller' : 'bigger'} than ${t}. Try again.`).catch(() => { }) });
      if (!ok) miss++;
      pet.cheer(0.7);
      await this.say(`${pick(PRAISE)} ${t} is ${wd}.`, { cap: `<b>${t}</b> is ${wd}` });
    }
    app.setRounds(plan.length, plan.length);
    this.winTitle = 'Number judge!'; return this.stars(miss, 0, 1);
  }
}
