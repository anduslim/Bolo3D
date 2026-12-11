/* Maths, English, focus and checkpoint games in 3D, all narrated */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { app, V, PRAISE, NUMW, shuffle, ri, setRay, hitList } from './app.js';
import { Game } from './game.js';
import { model, letterBlock, hanziTex, shapePiece, shapeHole, SHAPES, shadowAll, labelTex, bigStar } from './gfx.js';
import { canvasTex } from './world.js';
import { toon, withOutline, rnd, pick, textSprite, starGeo } from './util.js';
import { sfx, audioInit } from './audio.js';
import { rocketMesh } from './map.js';

/* ---------- shared bits ---------- */
export const SND = Object.fromEntries('abcdefghijklmnopqrstuvwxyz'.split('').map(l => [l, `{${l}}`])); // {s} plays the pure sound of s
export const WORDS = { s: ['sun', 'snake', 'sock'], a: ['apple', 'ant'], t: ['top', 'tomato', 'tent'], p: ['pig', 'pan', 'pin', 'pizza'], i: ['igloo', 'insect'], n: ['nest', 'nut'] };
export const ZHQ = { '日': ['rì', 'sun'], '月': ['yuè', 'moon'], '山': ['shān', 'mountain'], '火': ['huǒ', 'fire'], '水': ['shuǐ', 'water'], '木': ['mù', 'tree'], '人': ['rén', 'person'], '口': ['kǒu', 'mouth'], '大': ['dà', 'big'], '小': ['xiǎo', 'small'], '十': ['shí', 'ten'], '一': ['yī', 'one'], '二': ['èr', 'two'], '三': ['sān', 'three'], '八': ['bā', 'eight'], '鱼': ['yú', 'fish'], '鸟': ['niǎo', 'bird'], '上': ['shàng', 'up'], '下': ['xià', 'down'] };
export const zhCap = (c, extra = '') => `<span class="zh">${c}</span> ${ZHQ[c] ? ZHQ[c][0] + ' · ' + ZHQ[c][1] : ''}${extra}`;
const sndCap = l => `<b>${l}</b> says <b>${SND[l]}</b>`;

export function meadow(g, o = {}) {
  g.lights({ bg: o.bg || 0xbfe3ff });
  g.backdrop(o.top || '#7cc8ff', o.bottom || '#e4f6ff', -9);
  g.ground(o.grass || 0x9be07a, 0, 60);
  [[-7, -7, 3.2, 0x7fd06a], [0, -8, 4.2, 0x8ad874], [7, -7, 3.4, 0x76c862]].forEach(([x, z, r, c]) => { const h = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), toon(c, { rim: 0 })); h.scale.y = 0.45; h.position.set(x, 0, z); g.scene.add(h); });
  if (o.trees !== false) [[-5.2, -3.2], [5.4, -3.6], [-6.2, -1.6], [6.3, -1.2]].forEach(([x, z]) => { const t = model('tree'); t.scale.setScalar(1.6); t.position.set(x, 0.75, z); g.scene.add(t); });
  for (let i = 0; i < 4; i++) { const c = new THREE.Group(); for (let k = 0; k < 3; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.5 + k * 0.1, 14, 10), toon(0xffffff, { rim: 0 })); s.position.x = k * 0.6; c.add(s); } c.position.set(-8 + i * 5, 5.2 + (i % 2) * 0.7, -7.5); g.scene.add(c); g.tickers.push(dt => { c.position.x += dt * 0.25; if (c.position.x > 11) c.position.x = -11; }); }
}
function numSprite(n, col = '#ffd23f') { const s = textSprite(String(n), col, 128); s.scale.setScalar(0.55); return s; }
function numBlock(n) { const b = letterBlock(String(n), 0xf2a900, 0.75); b.userData.s = 1; return b; }
function lettBlock(l, col = 0x2f7df6) { return letterBlock(l, col, 0.72); }
export function plate(n, food = 'cookie') {
  const g = new THREE.Group();
  const p = withOutline(new THREE.CylinderGeometry(0.75, 0.6, 0.08, 36), toon(0xffffff, { rim: 0.3 }), 0x8a8aa0, 0.015); g.add(p);
  const pos = [[0, 0], [-0.3, 0.2], [0.3, 0.2], [-0.3, -0.22], [0.3, -0.22], [0, 0.4], [0, -0.42]];
  const order = n <= 1 ? [0] : n === 2 ? [1, 4] : n === 3 ? [0, 1, 4] : n === 4 ? [1, 2, 3, 4] : n === 5 ? [0, 1, 2, 3, 4] : [0, 1, 2, 3, 4, 5, 6].slice(0, n);
  order.forEach(i => { const c = model(food); c.scale.setScalar(0.8); c.position.set(pos[i][0], 0.14, pos[i][1]); g.add(c); });
  g.rotation.x = 0.55; shadowAll(g); return g;
}
export function hanziBlock(ch) { const b = letterBlock('', 0xe2412f, 0.85, { tex: hanziTex(ch, { size: 256 }) }); return b; }

/* ================= COUNT (M1) ================= */
export class Count extends Game {
  constructor(d) { super(d); meadow(this); this.petAt = [-3.1, -0.3]; this.world.bounds = [-3.4, -2.8, -0.5, 0]; }
  async run() {
    const pet = app.pet; let miss = 0;
    // a log to put the apples on
    const log = withOutline(new THREE.CylinderGeometry(0.32, 0.32, 5.4, 20), toon(0xa86a3a, { rim: 0.2 }), 0x5a3410, 0.02); log.rotation.z = Math.PI / 2; log.position.set(0.6, 0.32, -0.6); this.scene.add(log);
    const tree = model('tree'); tree.scale.setScalar(3); tree.position.set(3.6, 1.5, -2.6); this.scene.add(tree);
    await this.say("Bolo found an apple tree! Let's count the apples.");
    const O = this.def.opt || {}; const plan = O.plan || [3, 5, 4]; const ZN = ['', '一', '二', '三'];
    for (let r = 0; r < plan.length; r++) {
      const n = plan[r]; app.setRounds(r, plan.length);
      const apples = []; let counted = 0;
      for (let i = 0; i < n; i++) {
        const a = model('apple'); a.scale.setScalar(n > 7 ? 0.85 : n > 5 ? 1.0 : 1.25); const x = 0.6 + (i - (n - 1) / 2) * (n > 7 ? 0.54 : n > 5 ? 0.66 : 1.0);
        a.position.set(3.4 + rnd(-0.6, 0.6), 3.4 + rnd(0, 0.6), -2.2); this.scene.add(a); apples.push(a);
        this.tween(a, { pos: V(x, 0.95, -0.55) }, 0.7, 'out').then(() => { sfx.land(0.5); this.bounce(a, 0.2); });
        await this.wait(180);
      }
      await this.wait(500);
      await this.say('Tap each apple to count it.', { keep: true });
      apples.forEach(a => this.tappable(a, () => {
        if (a.userData.n) { this.wobble(a); return; }
        counted++; a.userData.n = counted; this.untap(a);
        const s = numSprite(counted); s.position.copy(a.position).add(V(0, 0.75, 0.1)); this.scene.add(s); a.userData.num = s; this.pop(s, 0.55);
        sfx.count(counted); this.bounce(a, 0.35); pet.look.copy(a.position); pet.nod();
        if (O.zh) this.say(ZN[counted], { lang: 'zh', cap: zhCap(ZN[counted]) }).catch(() => { }); else this.say(NUMW[counted], { cap: `<b>${counted}</b>` }).catch(() => { });
      }));
      await this.until(() => counted === n);
      await this.wait(900);
      await this.say(`${NUMW[n]} apples! How many apples are there?`, { keep: true, cap: 'How many apples?' });
      const opts = O.zh ? shuffle([1, 2, 3]) : shuffle(n >= 10 ? [n, n - 1, n - 2] : [n, n === 1 ? n + 2 : n - 1, n + 1]); const right = opts.indexOf(n);
      if (O.zh) await this.say(ZN[n], { lang: 'zh', keep: true, cap: zhCap(ZN[n]) });
      const ok = await this.ask(opts.map(v => O.zh ? hanziBlock(ZN[v]) : numBlock(v)), right, { z: 1.4, gap: 1.6, x: 0.6, onWrong: (i) => this.say(`Let's count again. ${apples.map((_, k) => NUMW[k + 1]).join(', ')}.`).catch(() => { }) });
      if (!ok) miss++;
      await this.say(`${pick(PRAISE)} ${NUMW[n]}!`);
      for (const a of apples) { pet.hopTo(pet.pos.x, pet.pos.z, 2); this.tween(a, { pos: pet.mouthWorld(), scale: 0.3 }, 0.5); this.scene.remove(a.userData.num); }
      await this.wait(520); apples.forEach(a => this.scene.remove(a)); pet.eat('apple');
      await this.wait(1600);
    }
    app.setRounds(plan.length, plan.length);
    this.winTitle = 'Counting champ!'; return this.stars(miss, 0, 1);
  }
}

/* ================= FEED (M2) ================= */
export class Feed extends Game {
  constructor(d) {
    super(d); meadow(this); this.petAt = [-0.6, 0]; this.world.bounds = [-0.8, -0.4, -0.1, 0.1];
    const t = withOutline(new RoundedBoxGeometry(2.0, 0.8, 1.2, 2, 0.08), toon(0xd99a5a), 0x6a4020, 0.02); t.position.set(2.6, 0.4, 0.4); this.scene.add(t);
    const bk = withOutline(new THREE.CylinderGeometry(0.62, 0.48, 0.42, 24, 1, true), toon(0xc8894a, { side: THREE.DoubleSide }), 0x6a4020, 0.02); bk.position.set(2.6, 1.0, 0.4); this.scene.add(bk);
    for (let i = 0; i < 9; i++) { const s = model('strawberry'); s.position.set(2.6 + rnd(-0.35, 0.35), 1.15 + rnd(0, 0.12), 0.4 + rnd(-0.3, 0.3)); s.rotation.y = rnd(0, 6); this.scene.add(s); }
  }
  async run() {
    const pet = app.pet; let miss = 0;
    await this.say('Bolo is hungry! Bolo loves strawberries.');
    const plan = (this.def.opt || {}).plan || [2, 4, 3];
    for (let r = 0; r < plan.length; r++) {
      const n = plan[r]; app.setRounds(r, plan.length); let fed = 0;
      const sign = new THREE.Group(); const b = numBlock(n); sign.add(b); sign.position.set(-0.6, 3.0, -0.3); this.scene.add(sign); this.pop(sign);
      const dots = []; for (let i = 0; i < n; i++) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.11, 20), new THREE.MeshBasicMaterial({ color: 0xffffff })); d.position.set((i - (n - 1) / 2) * 0.32, -0.6, 0.2); sign.add(d); dots.push(d); }
      await this.say(`Give Bolo ${NUMW[n]} strawberries. Drag them to Bolo's mouth.`, { keep: true, cap: `Feed Bolo <b>${n}</b> strawberries` });
      const spawn = () => {
        const s = model('strawberry'); s.scale.setScalar(1.3); s.position.set(1.7, 1.0, 1.3); this.scene.add(s);
        const hit = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); s.add(hit);
        this.pop(s, 1.3);
        this.draggable(s, { z: 1.0, onMove: (d, q) => { pet.look.copy(q); pet.foodNear = q.distanceTo(pet.mouthWorld()) < 1.4 ? q.clone() : null; }, onDrop: (d, p) => {
          pet.foodNear = null;
          if (p.distanceTo(pet.mouthWorld()) > 1.2) return false;
          this.undrag(s);
          if (fed >= n) { miss++; sfx.wrong(); pet.sad(); this.say(`Bolo is full! Bolo only wanted ${NUMW[n]}.`).catch(() => { }); this.tween(s, { pos: V(1.7, 1.0, 1.3) }, 0.4).then(() => { this.scene.remove(s); }); return true; }
          this.scene.remove(s); pet.eat('strawberry'); this.fx.burst(pet.mouthWorld(), 'crumb', 6, 'strawberry');
          fed++; dots[fed - 1].material.color.set(0xe8334a); sfx.count(fed); this.say(NUMW[fed], { cap: `<b>${fed}</b>` }).catch(() => { });
          spawn(); return true;
        } });
      };
      spawn();
      await this.until(() => fed >= n);
      await this.wait(1500);
      this.drags.forEach(d => this.scene.remove(d.obj)); this.drags = [];
      pet.cheer(0.8); await this.say(`${pick(PRAISE)} ${NUMW[n]} strawberries. Yum!`);
      this.tween(sign, { scale: 0.01 }, 0.3); await this.wait(350); this.scene.remove(sign);
    }
    app.setRounds(plan.length, plan.length);
    this.winTitle = 'Bolo is full!'; return this.stars(miss, 0, 2);
  }
}

/* ================= MORE OR FEWER (M3) ================= */
export class More extends Game {
  constructor(d) { super(d); meadow(this); this.petAt = [-3.3, -0.6]; this.world.bounds = [-3.5, -3, -0.8, -0.4]; this.cam = { pos: V(0, 3.2, 8), look: V(0, 0.9, 0), fov: 34 }; }
  async run() {
    const pet = app.pet; let miss = 0;
    await this.say("Snack time! Let's look at the cookies.");
    const plan = (this.def.opt || {}).plan || [['more', 2, 5], ['fewer', 4, 1], ['more', 3, 6]];
    for (let r = 0; r < plan.length; r++) {
      const [w, a, b] = plan[r]; app.setRounds(r, plan.length);
      const sides = shuffle([a, b]); const right = w === 'more' ? sides.indexOf(Math.max(a, b)) : sides.indexOf(Math.min(a, b));
      await this.say(`Which plate has ${w} cookies?`, { keep: true, cap: `Which plate has <b>${w}</b>?` });
      const ok = await this.ask(sides.map(n => plate(n)), right, { noPed: true, gap: 3.2, z: 0.8, y: 0.1, x: 0.4, hold: 1600, onRight: it => { pet.hopTo(it.position.x - 1.3, 0.2, 3); this.say(`Yes! ${NUMW[sides[right]]} is ${w} than ${NUMW[sides[1 - right]]}.`).catch(() => { }); } });
      if (!ok) miss++;
      await this.wait(1200); pet.hopTo(-3.3, -0.6, 3); await this.wait(900);
    }
    app.setRounds(plan.length, plan.length);
    this.winTitle = 'Cookie expert!'; return this.stars(miss, 0, 1);
  }
}

/* ================= SHAPE TRAIN (M4) ================= */
export class Shapes extends Game {
  constructor(d) {
    super(d); meadow(this, { trees: true }); this.petAt = [-3.0, 2.3]; this.world.bounds = [-3.2, -2.8, 2.1, 2.5];
    this.cam = { pos: V(0, 2.7, 8.8), look: V(0, 1.0, 0), fov: 38 };
    // tracks
    for (let i = -14; i < 14; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 1.1), toon(0x8a5a2a)); s.position.set(i * 0.5, 0.03, -0.6); this.scene.add(s); }
    [-0.95, -0.25].forEach(z => { const r = new THREE.Mesh(new THREE.BoxGeometry(28, 0.06, 0.07), toon(0x9aa0b4)); r.position.set(0, 0.08, z); this.scene.add(r); });
    this.train = new THREE.Group(); this.train.position.set(0.4, 0, -0.6); this.scene.add(this.train);
    const eng = new THREE.Group();
    const body = withOutline(new RoundedBoxGeometry(1.5, 0.9, 1.0, 2, 0.1), toon(0xe8473b, { rim: 0.3 }), 0x8a1f1a, 0.02); body.position.set(0, 0.75, 0);
    const cab = withOutline(new RoundedBoxGeometry(0.75, 0.8, 1.0, 2, 0.08), toon(0x2f7df6, { rim: 0.3 }), 0x163a8a, 0.02); cab.position.set(-0.4, 1.5, 0);
    const chim = withOutline(new THREE.CylinderGeometry(0.16, 0.12, 0.5, 16), toon(0x3a3950), 0x111111, 0.015); chim.position.set(0.45, 1.4, 0); this.chim = chim;
    eng.add(body, cab, chim); this.wheels = [];
    const wheel = (x, g) => { const w = withOutline(new THREE.CylinderGeometry(0.26, 0.26, 0.12, 20), toon(0x3a3950), 0x111111, 0.015); w.rotation.x = Math.PI / 2; w.position.set(x, 0.3, 0.52); g.add(w); this.wheels.push(w); };
    [-0.45, 0.45].forEach(x => wheel(x, eng));
    eng.position.x = 3.4; this.train.add(eng);
    this.cars = [];
    const cols = [0xffc21f, 0x3dbe6a, 0x7c5cfa, 0xff8fb8];
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Group(); const b = withOutline(new RoundedBoxGeometry(1.3, 0.95, 1.0, 2, 0.08), toon(cols[i], { rim: 0.3 }), 0x5b5a7a, 0.02); b.position.y = 0.8; c.add(b);
      [-0.38, 0.38].forEach(x => wheel(x, c));
      c.position.x = 2.0 - i * 1.5; this.train.add(c); this.cars.push(c);
    }
  }
  async run() {
    const pet = app.pet; let miss = 0;
    await this.say('All aboard the shape train! Each carriage needs its shape.');
    const types = ['circle', 'triangle', 'square', 'star'];
    for (let r = 0; r < 4; r++) {
      const t = types[r]; app.setRounds(r, 4);
      this.target = t;
      const car = this.cars[r]; const hole = shapeHole(t, 0.3); hole.position.set(0, 0.8, 0.505); car.add(hole);
      const cw = car.localToWorld(V(0, 0.8, 0.52));
      const opts = shuffle([t, ...shuffle(Object.keys(SHAPES).filter(k => k !== t)).slice(0, 2)]);
      const pieces = opts.map((k, i) => { const p = shapePiece(k, 0.3); p.position.set(-0.9 + i * 1.6, 0.6, 1.5); p.rotation.x = -0.25; this.scene.add(p); this.pop(p); p.userData.k = k; return p; });
      await this.say(`Which shape fits this carriage? Drag it in.`, { keep: true });
      let done = false;
      pieces.forEach(p => this.draggable(p, { z: 1.4, onDrop: (d, pos) => {
        if (Math.hypot(pos.x - cw.x, pos.y - cw.y) > 0.75) return false;
        if (p.userData.k !== t) { miss++; sfx.wrong(); pet.sad(); this.say(`That's a ${SHAPES[p.userData.k].name}. It doesn't fit.`).catch(() => { }); return false; }
        this.undrag(p); done = true; this.scene.remove(p); p.position.set(0, 0.8, 0.56); p.rotation.set(0, 0, 0); car.add(p); car.remove(hole);
        sfx.right(); this.fx.burst(cw.clone(), 'star', 10); pet.cheer(0.7); return true;
      } }));
      await this.until(() => done);
      pieces.filter(p => p.parent === this.scene).forEach(p => { this.undrag(p); this.tween(p, { scale: 0.01 }, 0.3).then(() => this.scene.remove(p)); });
      await this.say(`A ${SHAPES[t].name}! ${SHAPES[t].info}`, { cap: `<b>${SHAPES[t].name}</b>: ${SHAPES[t].info}` });
    }
    app.setRounds(4, 4);
    await this.say('The train is ready. Choo choo!');
    sfx.choo(); this.going = true; pet.cheer(1);
    await this.wait(3200);
    this.winTitle = 'Train driver!'; return this.stars(miss, 1, 3);
  }
  tick(dt, t) {
    if (this.going) { this.train.position.x += dt * 4; this.wheels.forEach(w => w.rotation.y += dt * 12); if (Math.random() < 0.3) this.fx.burst(this.chim.getWorldPosition(V()).add(V(0, 0.4, 0)), 'puff', 1); }
    else this.train.position.y = Math.abs(Math.sin(t * 6)) * 0.01;
  }
}

/* ================= LETTER SOUNDS (E1) ================= */
export class Letters extends Game {
  constructor(d) { super(d); meadow(this); this.petAt = [-3.3, -0.4]; this.world.bounds = [-3.5, -3, -0.6, -0.2]; }
  async run() {
    const pet = app.pet; let miss = 0; const ls = (this.def.opt || {}).letters || ['s', 'a', 't'];
    await this.say("Let's learn letter sounds!");
    for (let r = 0; r < ls.length; r++) {
      const l = ls[r]; app.setRounds(r, ls.length);
      const big = letterBlock(l, 0x2f7df6, 1.3); big.position.set(0.3, 6, -0.8); this.scene.add(big);
      await this.tween(big, { pos: V(0.3, 1.2, -0.8) }, 0.6, 'out'); sfx.land(); this.bounce(big, 0.3); pet.look.set(0, 1.2, 0);
      await this.say(`This is the letter ${l}.`, { cap: `This is <b>${l}</b>` });
      await this.say(`${l} says ${SND[l]}. ${SND[l]}!`, { cap: sndCap(l) });
      const ws = WORDS[l].slice(0, 3); const objs = [];
      for (let i = 0; i < ws.length; i++) {
        const o = model(ws[i]); o.position.set(-1.8 + i * 1.8, 0.6, 1.1); o.scale.setScalar(1.3); this.scene.add(o); this.pop(o, 1.3); objs.push(o);
        await this.say(`${SND[l]}, ${ws[i]}`, { cap: `<b>${l}</b> is for ${ws[i]}` });
      }
      for (const o of objs) { this.tween(o, { scale: 0.01 }, 0.3); }
      this.tween(big, { pos: V(0.3, 2.9, -1.5), scale: 0.6 }, 0.5);
      await this.wait(350); objs.forEach(o => this.scene.remove(o));
      // find every target letter in a pile
      const others = ls.concat(['p', 'n', 'm', 'o']).filter(x => x !== l);
      const pile = shuffle([l, l, l, pick(others), pick(others), pick(others)]);
      const blocks = pile.map((k, i) => { const b = lettBlock(k, pick([0x2f7df6, 0xe8473b, 0x3dbe6a, 0x7c5cfa])); b.position.set(-1.6 + i * 1.05, 0.45, 0.7 + (i % 2) * 0.6); b.rotation.y = rnd(-0.4, 0.4); this.scene.add(b); this.pop(b); b.userData.k = k; return b; });
      this.target = l;
      await this.say(`Tap every ${l}!`, { keep: true, cap: `Tap every <b>${l}</b>` });
      let found = 0;
      blocks.forEach(b => this.tappable(b, () => {
        if (b.userData.k === l) { this.untap(b); found++; sfx.right(); this.fx.burst(b.position.clone().add(V(0, 0.4, 0)), 'star', 6); this.tween(b, { pos: pet.worldCenter().add(V(0, 1.4, 0)), scale: 0.01, arc: 1 }, 0.6); pet.nod(); this.say(SND[l], { cap: sndCap(l) }).catch(() => { }); }
        else { miss++; sfx.wrong(); this.wobble(b); this.say(`That one says ${SND[b.userData.k]}.`).catch(() => { }); }
      }));
      await this.until(() => found === 3);
      await this.wait(500); pet.cheer(0.8);
      blocks.forEach(b => { this.untap(b); this.tween(b, { scale: 0.01 }, 0.3); }); this.tween(big, { scale: 0.01 }, 0.3);
      await this.say(`${pick(PRAISE)}`);
      blocks.forEach(b => this.scene.remove(b)); this.scene.remove(big);
    }
    app.setRounds(ls.length, ls.length);
    this.winTitle = 'Sound star!'; return this.stars(miss, 1, 3);
  }
}

/* ================= SOUND HUNT (E2) ================= */
export class Safari extends Game {
  constructor(d) { super(d); meadow(this, { grass: 0xa8d860 }); this.petAt = [-3.3, -0.5]; this.world.bounds = [-3.5, -3, -0.7, -0.3]; }
  async run() {
    const pet = app.pet; let miss = 0; const ls = shuffle((this.def.opt || {}).letters || ['s', 'a', 't', 'p']);
    await this.say("Let's go on a sound hunt!");
    for (let r = 0; r < ls.length; r++) {
      const l = ls[r]; app.setRounds(r, ls.length);
      const w = pick(WORDS[l]); const wrong = shuffle(Object.keys(WORDS).filter(k => k !== l)).slice(0, 2).map(k => pick(WORDS[k]));
      const words = shuffle([w, ...wrong]); const right = words.indexOf(w);
      await this.say(`Which one starts with ${SND[l]}?`, { keep: true, cap: `Which starts with <b>${SND[l]}</b>?` });
      const ok = await this.ask(words.map(x => { const o = model(x); o.userData.s = 1.3; return o; }), right, { gap: 2.0, x: 0.5, z: 0.9, hold: 400, onRight: () => this.say(`${w}! ${SND[l]}, ${w}.`, { cap: `<b>${l}</b> is for ${w}` }).catch(() => { }), onWrong: i => this.say(`That's ${words[i]}. ${words[i]} starts with ${SND[words[i] === 'igloo' ? 'i' : words[i][0]]}.`).catch(() => { }) });
      if (!ok) miss++;
      await this.wait(1600);
    }
    app.setRounds(ls.length, ls.length);
    this.winTitle = 'Sound hunter!'; return this.stars(miss, 1, 2);
  }
}

/* ================= WORD ROCKET (E3) ================= */
export class Rocket extends Game {
  constructor(d) {
    super(d); meadow(this, { top: '#3b2a8a', bottom: '#7cc8ff' }); this.petAt = [-3.4, -0.3]; this.world.bounds = [-3.6, -3.2, -0.5, -0.1];
    this.cam = { pos: V(0, 2.4, 8.6), look: V(-0.2, 1.55, 0), fov: 36 };
    const pad = withOutline(new THREE.CylinderGeometry(1.0, 1.15, 0.3, 32), toon(0x9aa0b4, { rim: 0.3 }), 0x5b5a7a, 0.02); pad.position.set(2.6, 0.15, -0.8); this.scene.add(pad);
    this.board = withOutline(new RoundedBoxGeometry(3.6, 1.2, 0.2, 2, 0.08), toon(0x3a3950), 0x111111, 0.02); this.board.position.set(-0.4, 2.35, -1.0); this.scene.add(this.board);
  }
  async run() {
    const pet = app.pet; let miss = 0; const words = (this.def.opt || {}).words || ['sun', 'pig', 'cup'];
    await this.say("Let's build words and blast off!");
    for (let r = 0; r < words.length; r++) {
      const w = words[r]; app.setRounds(r, words.length);
      const pic = model(w); pic.scale.setScalar(1.15); pic.position.set(-2.95, 2.45, -1.0); this.scene.add(pic); this.pop(pic, 1.15);
      const rk = rocketMesh(2.2); rk.position.set(2.6, 1.55, -0.8); this.scene.add(rk); this.pop(rk);
      await this.say(`This is a ${w}. Let's spell ${w}.`);
      const slots = w.split('').map((ch, i) => {
        const s = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.85), new THREE.MeshBasicMaterial({ map: labelTex(ch, { color: '#c8cce0', bg: '#ffffff', border: '#9aa0b4' }) }));
        s.position.set(-1.4 + i * 1.0, 2.35, -0.88); this.scene.add(s); s.userData.ch = ch; s.userData.filled = false; return s;
      });
      const extra = pick('atnmop'.split('').filter(c => !w.includes(c)));
      const tiles = shuffle([...w.split(''), extra]).map((ch, i) => { const b = lettBlock(ch, 0x2f7df6); b.position.set(-1.9 + i * 1.25, 0.95, 0.7); this.scene.add(b); this.pop(b); b.userData.ch = ch; return b; });
      await this.say('Drag the letters onto the board.', { keep: true });
      let filled = 0;
      tiles.forEach(b => this.draggable(b, { z: 0.6, onDrop: (d, p) => {
        const s = slots.find(s => !s.userData.filled && Math.hypot(p.x - s.position.x, p.y - s.position.y) < 0.6);
        if (!s) return false;
        if (s.userData.ch !== b.userData.ch) { miss++; sfx.wrong(); this.say(`That says ${SND[b.userData.ch]}. We need ${SND[s.userData.ch]}.`).catch(() => { }); return false; }
        this.undrag(b); s.userData.filled = true; filled++; b.position.set(s.position.x, s.position.y, -0.62); b.rotation.set(0, 0, 0);
        sfx.right(); this.fx.burst(b.position.clone(), 'sparkle', 5); this.say(SND[b.userData.ch]).catch(() => { }); return true;
      } }));
      await this.until(() => filled === w.length);
      await this.wait(600);
      // blend it
      for (let i = 0; i < w.length; i++) { const b = tiles.find(t => t.userData.ch === w[i] && t.position.z < -0.5); if (b) this.bounce(b, 0.3); await this.say(SND[w[i]], { cap: `<b>${w.slice(0, i + 1)}</b>` }); }
      await this.say(`${w}!`, { cap: `<b>${w}</b>!` }); pet.cheer(1);
      sfx.rocket(); this.launch = rk;
      await this.wait(1800); this.launch = null;
      [pic, rk, ...slots, ...tiles].forEach(o => this.scene.remove(o)); this.drags = [];
    }
    app.setRounds(words.length, words.length);
    this.winTitle = 'Word blaster!'; return this.stars(miss, 1, 3);
  }
  tick(dt, t) { if (this.launch) { const r = this.launch; r.userData.v = (r.userData.v || 0) + dt * 6; r.position.y += r.userData.v * dt; r.rotation.y += dt * 3; this.fx.burst(r.position.clone().add(V(0, -1.2, 0)), 'puff', 2); } }
}

/* ================= BALLOON BREATHS (F1) ================= */
export class Breathe extends Game {
  constructor(d) {
    super(d); meadow(this, { top: '#b8a8ff', bottom: '#ffe9f2' }); this.petAt = [-1.8, 0]; this.world.bounds = [-2, -1.6, -0.1, 0.1];
    this.balloon = model('balloon'); this.balloon.position.set(1.4, 1.6, 0.4); this.scene.add(this.balloon);
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.2, 4), toon(0xffffff)); str.position.set(1.4, 0.6, 0.4); this.scene.add(str); this.str = str;
    this.k = 1.1; this.holding = false; this.petTouch = false;
  }
  down(e) { audioInit(); this.holding = true; }
  up(e) { this.holding = false; }
  move() { }
  async run() {
    const pet = app.pet; const base = pet.sizeT; let done = 0, tries = 0;
    await this.say("Let's take big balloon breaths with Bolo.");
    await this.say('Press and hold to breathe in. Let go to breathe out.', { keep: true });
    while (done < 3) {
      app.setRounds(done, 3);
      await this.until(() => this.holding);
      let t0 = performance.now(); let n = 0;
      this.say('Breathe in...', { quiet: true, keep: true }).catch(() => { });
      while (this.holding && n < 4) { await this.wait(100); const s = (performance.now() - t0) / 1000; if (Math.floor(s) > n) { n = Math.floor(s); if (n < 4) this.say(`${n + 1}`, { quiet: true, keep: true, cap: `Breathe in... <b>${n + 1}</b>` }).catch(() => { }); } this.k = Math.min(2.5, 1.1 + s * 0.35); pet.sizeT = base * (1 + s * 0.05); if (Math.random() < 0.3) sfx.inflate(this.k / 2.5); }
      if (n < 3) { tries++; this.k = 1.1; pet.sizeT = base; await this.say('Hold it a little longer. Try again!', { keep: true }); continue; }
      sfx.ding(); await this.say('Now breathe out slowly...', { quiet: true, keep: true });
      await this.until(() => !this.holding);
      sfx.deflate();
      t0 = performance.now();
      for (let i = 0; i < 4; i++) { this.say(`${i + 1}`, { quiet: true, keep: true, cap: `Breathe out... <b>${i + 1}</b>` }).catch(() => { }); await this.wait(1000); }
      pet.sizeT = base; done++; pet.happyT = 1; this.fx.burst(pet.worldCenter().add(V(0, 0.8, 0)), 'heart', 3);
      await this.say(done < 3 ? pick(['Lovely and calm.', 'Well done.', 'Nice and slow.']) : 'You and Bolo feel calm and ready.', { keep: done < 3 });
    }
    app.setRounds(3, 3); pet.happyT = 0;
    this.winTitle = 'Calm and ready!'; return tries > 2 ? 2 : 3;
  }
  tick(dt, t) {
    const target = this.holding ? this.k : Math.max(0.5, this.k - 0); if (!this.holding && this.k > 1.1) this.k = Math.max(1.1, this.k - dt * 0.35);
    const s = this.balloon.scale.x + (this.k - this.balloon.scale.x) * (1 - Math.exp(-dt * 8)); this.balloon.scale.setScalar(s);
    this.balloon.position.y = 1.2 + s * 0.45 + Math.sin(t * 1.5) * 0.05; this.balloon.rotation.z = Math.sin(t * 1.1) * 0.06;
    const by = this.balloon.position.y - s * 0.4; this.str.position.y = by / 2; this.str.scale.y = by / 1.2;
    if (this.holding) app.pet.lidT = 0.6; else app.pet.lidT = 0;
  }
}

/* ================= STAR CATCHER (F2) ================= */
export class Stars extends Game {
  constructor(d) {
    super(d); this.lights({ bg: 0x24233d, hemi: 1.35, sun: 1.4 }); this.backdrop('#14122a', '#3b2a8a', -9); this.ground(0x3a5a6a, 0, 60);
    for (let i = 0; i < 80; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(rnd(0.02, 0.05), 4, 3), new THREE.MeshBasicMaterial({ color: 0xffffff })); s.position.set(rnd(-14, 14), rnd(2, 9), -8.5); this.scene.add(s); }
    const moon = model('moon'); moon.scale.setScalar(2.4); moon.position.set(-4.6, 4.6, -5); this.scene.add(moon);
    this.petAt = [-2.8, 0.3]; this.world.bounds = [-3, -2.6, 0.1, 0.5];
    this.jar = new THREE.Group(); const j = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.9, 24, 1, true), new THREE.MeshToonMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.45, side: THREE.DoubleSide })); j.position.y = 0.45;
    const lid = withOutline(new THREE.CylinderGeometry(0.48, 0.48, 0.12, 24), toon(0xffd23f), 0x9a6b00, 0.015); lid.position.y = 0.96; this.jar.add(j, lid); this.jar.position.set(-1.6, 0, 0.9); this.scene.add(this.jar);
    this.falling = []; this.caught = 0; this.miss = 0; this.on = false; this.spawnT = 0;
  }
  spawn() {
    const yellow = Math.random() < 0.45; const col = yellow ? 0xffd23f : pick([0x5bc0eb, 0xff5c8a, 0x7ad84a]);
    const s = withOutline(starGeo(0.32, 0.12), toon(col, { rim: 0.7, emissive: yellow ? 0x6a4a00 : 0x111111 }), 0x24233d, 0.02); s.position.set(rnd(-0.8, 3.6), 4.0, rnd(-0.6, 0.8)); s.userData.y = yellow; s.userData.v = rnd(0.7, 1.1);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); s.add(hit);
    this.scene.add(s); this.falling.push(s);
    this.tappable(s, () => {
      this.untap(s); this.falling = this.falling.filter(x => x !== s);
      if (s.userData.y) { this.caught++; app.setRounds(this.caught, 8); sfx.count(Math.min(8, this.caught)); this.fx.burst(s.position.clone(), 'sparkle', 6); this.tween(s, { pos: this.jar.position.clone().add(V(rnd(-0.2, 0.2), 0.3 + this.caught * 0.06, 0)), scale: 0.35, arc: 1 }, 0.6); app.pet.nod(); }
      else { this.miss++; sfx.wrong(); this.wobble(s); app.pet.sad(); this.say('Only yellow stars!').catch(() => { }); this.tween(s, { scale: 0.01 }, 0.4).then(() => this.scene.remove(s)); }
    });
  }
  async run() {
    const pet = app.pet; pet.look.set(1, 4, 2);
    await this.say('Stars are falling! Catch only the yellow stars. Tap them!', { keep: true, cap: 'Catch only the <b>yellow</b> stars' });
    app.setRounds(0, 8); this.on = true;
    await this.until(() => this.caught >= 8);
    this.on = false; this.falling.forEach(s => { this.untap(s); this.tween(s, { scale: 0.01 }, 0.3); });
    pet.cheer(1); sfx.tada();
    await this.say('Your jar is full of yellow stars! Great focus.');
    this.winTitle = 'Super focus!'; return this.stars(this.miss, 1, 3);
  }
  tick(dt, t) {
    if (this.on) { this.spawnT -= dt; if (this.spawnT <= 0) { this.spawn(); this.spawnT = rnd(0.7, 1.1); } }
    this.falling = this.falling.filter(s => { s.position.y -= s.userData.v * dt; s.rotation.z += dt * 1.5; s.position.x += Math.sin(t * 2 + s.id) * dt * 0.2; if (s.position.y < 0.2) { this.untap(s); this.scene.remove(s); return false; } return true; });
  }
}

/* ================= CHECKPOINT (CP1, CP2) ================= */
export class Check extends Game {
  constructor(d) {
    super(d); meadow(this, { top: '#7c5cfa', bottom: '#ffe9f2' }); this.petAt = [-3.3, -0.5]; this.world.bounds = [-3.5, -3, -0.7, -0.3];
    const c = model('castle'); c.scale.setScalar(3.4); c.position.set(0.4, 1.1, -3.4); this.scene.add(c);
  }
  async run() {
    const pet = app.pet; const n = this.def.rounds || 5; const hard = this.def.evolveTo === 2;
    await this.say(hard ? 'Super checkpoint! Show Bolo everything you know.' : 'Hero checkpoint! Answer the questions to help Bolo grow.');
    const kinds = shuffle(hard ? ['count', 'letter', 'zh', 'more', 'shape', 'zh2'] : ['count', 'letter', 'zh', 'more', 'shape']).slice(0, n);
    let firsts = 0;
    for (let r = 0; r < kinds.length; r++) {
      app.setRounds(r, kinds.length);
      const ok = await this.q(kinds[r], hard);
      if (ok) firsts++;
      await this.wait(500);
    }
    app.setRounds(kinds.length, kinds.length);
    const miss = kinds.length - firsts;
    if (app.S.stage < this.def.evolveTo) { this.evolveTo = this.def.evolveTo; this.winTitle = 'Bolo is ready to evolve!'; }
    else this.winTitle = 'Checkpoint clear!';
    await this.say(`You got ${NUMW[firsts]} right first time!`);
    return this.stars(miss, 0, 2);
  }
  async q(kind, hard) {
    if (kind === 'count') {
      const n = hard ? ri(5, 8) : ri(3, 5);
      const g = new THREE.Group(); for (let i = 0; i < n; i++) { const a = model('apple'); a.position.set((i - (n - 1) / 2) * 0.7, 0, 0); g.add(a); } g.position.set(0.5, 2.6, -0.8); this.scene.add(g); this.pop(g);
      await this.say('How many apples?', { keep: true });
      const opts = shuffle([n, n - 1, n + 1]); const ok = await this.ask(opts.map(numBlock), opts.indexOf(n), { x: 0.5 });
      this.scene.remove(g); return ok;
    }
    if (kind === 'letter') {
      const l = pick(['s', 'a', 't', 'p']); const w = pick(WORDS[l]); const wrong = shuffle(Object.keys(WORDS).filter(k => k !== l)).slice(0, 2).map(k => pick(WORDS[k]));
      const ws = shuffle([w, ...wrong]);
      await this.say(`Which one starts with ${SND[l]}?`, { keep: true, cap: `Which starts with <b>${SND[l]}</b>?` });
      return this.ask(ws.map(x => { const o = model(x); o.userData.s = 1.2; return o; }), ws.indexOf(w), { x: 0.5 });
    }
    if (kind === 'zh' || kind === 'zh2') {
      const pool = kind === 'zh' ? ['日', '月', '山', '火'] : ['人', '口', '大', '小', '水', '木'];
      const c = pick(pool); const opts = shuffle([c, ...shuffle(pool.filter(x => x !== c)).slice(0, 2)]);
      await this.say(`Which one is ${ZHQ[c][1]}?`, { keep: true, cap: `Which one is <b>${ZHQ[c][1]}</b>?` });
      await this.say(c, { lang: 'zh', keep: true, cap: `Which one is <b>${ZHQ[c][1]}</b>?` });
      return this.ask(opts.map(hanziBlock), opts.indexOf(c), { x: 0.5, onRight: () => this.say(c, { lang: 'zh', cap: zhCap(c) }).catch(() => { }) });
    }
    if (kind === 'more') {
      const a = ri(1, 3), b = a + ri(2, 3); const w = pick(['more', 'fewer']); const sides = shuffle([a, b]);
      await this.say(`Which plate has ${w} cookies?`, { keep: true, cap: `Which plate has <b>${w}</b>?` });
      return this.ask(sides.map(n => plate(n)), w === 'more' ? sides.indexOf(b) : sides.indexOf(a), { noPed: true, gap: 3.2, z: 0.8, y: 0.1, x: 0.5 });
    }
    if (kind === 'shape') {
      const t = pick(Object.keys(SHAPES)); const opts = shuffle([t, ...shuffle(Object.keys(SHAPES).filter(k => k !== t)).slice(0, 2)]);
      await this.say(`Which one is a ${SHAPES[t].name}?`, { keep: true, cap: `Find the <b>${SHAPES[t].name}</b>` });
      return this.ask(opts.map(k => shapePiece(k, 0.32)), opts.indexOf(t), { x: 0.5 });
    }
  }
}
