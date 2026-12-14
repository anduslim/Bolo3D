/* The playground: a sandpit, a slide and two swings. Everything works for one child; on the Olares,
   pets from other devices come here too, share the sandpit and wave at each other. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { app, V, $, onPlaneY } from './app.js';
import { Game } from './game.js';
import { shadowAll, FONT } from './gfx.js';
import { canvasTex } from './world.js';
import { toon, withOutline, rnd, clamp, lerp } from './util.js';
import { sfx, muted } from './audio.js';
import { Pet, SPECIES, BOLO } from './bolo.js';
import { PlayLink } from './playnet.js';
import { isXmas, xmasTree, present, lightString, twinkle, Snow } from './xmas.js';

const PS = 0.68;                                   // pets are a little smaller here
const WALK = [-5.0, 5.0, 0.75, 1.6];              // where pets stand around
const PIT = { x: -3.35, z: -0.3, c: 0.44, gx: 3, gz: 1 };
const KINDS = ['cube', 'tower', 'roof', 'flag'];
const TOPS = { roof: 1, flag: 1 };
const HT = { cube: 0.34, tower: 0.5, roof: 0.36, flag: 0.55 };
const MAXSTACK = 4;
const LADDER = { x: -0.95, z: -0.55 }, PH = 1.75;   // slide: ladder and platform height
const CHUTE = { a: V(-0.45, PH + 0.06, -1.0), b: V(1.75, 0.38, -1.0), lip: V(2.2, 0.34, -1.0) };
const SW = { x: [3.45, 4.65], z: -1.0, bar: 2.9, L: 2.05 };
const SAND = [0xf3d58a, 0xe8c06a, 0xf6e2b0], ROOF = [0xff6b6b, 0x5b9cff, 0xb07cff], FLAG = [0xff4d6d, 0xffd23f, 0x3dbe6a];

const box = (w, h, d, col, r = 0.05, ol = 0x5b5a7a) => { const m = withOutline(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)), toon(col, { rim: 0.2 }), ol, 0.015); shadowAll(m); return m; };
const rod = (a, b, r, col) => { const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 10), toon(col)); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); m.castShadow = true; return m; };
const ease = t => t * t * (3 - 2 * t);

/* one sandcastle piece */
function piece(k, c = 0) {
  const g = new THREE.Group();
  if (k === 'cube') { const b = box(0.4, HT.cube, 0.4, SAND[c % 3], 0.05, 0x9a7a3a); b.position.y = HT.cube / 2; g.add(b); }
  else if (k === 'tower') {
    const t = withOutline(new THREE.CylinderGeometry(0.17, 0.19, HT.tower - 0.08, 18), toon(SAND[c % 3], { rim: 0.2 }), 0x9a7a3a, 0.014); t.position.y = (HT.tower - 0.08) / 2; g.add(t);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4, m = box(0.09, 0.09, 0.09, SAND[c % 3], 0.02, 0x9a7a3a); m.position.set(Math.cos(a) * 0.13, HT.tower - 0.04, Math.sin(a) * 0.13); g.add(m); }
  } else if (k === 'roof') { const r = withOutline(new THREE.ConeGeometry(0.24, HT.roof, 18), toon(ROOF[c % 3], { rim: 0.3 }), 0x5b3a3a, 0.014); r.position.y = HT.roof / 2; g.add(r); }
  else { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, HT.flag, 8), toon(0x7a5a3a)); p.position.y = HT.flag / 2; g.add(p);
    const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.26, -0.08); s.lineTo(0, -0.16); s.closePath();
    const f = new THREE.Mesh(new THREE.ShapeGeometry(s), toon(FLAG[c % 3], { side: THREE.DoubleSide })); f.position.set(0.02, HT.flag - 0.02, 0); g.add(f); }
  shadowAll(g); g.userData.k = k; return g;
}
/* a name tag that floats over a friend's pet */
function nameTag(txt) {
  const t = canvasTex(256, 72, (x, W, H) => {
    x.font = `800 ${H * 0.58}px ${FONT}`; const w = Math.min(W - 8, x.measureText(txt).width + 36);
    x.fillStyle = 'rgba(255,255,255,0.92)'; x.beginPath(); x.roundRect((W - w) / 2, 4, w, H - 8, (H - 8) / 2); x.fill();
    x.lineWidth = 5; x.strokeStyle = '#5b5a7a'; x.stroke();
    x.fillStyle = '#24233d'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, W / 2, H / 2 + 3, W - 30);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true })); s.scale.set(2.0, 0.56, 1); return s;
}
function dispose(o) { o.traverse(c => { if (c.geometry) c.geometry.dispose(); const m = c.material; if (m) (Array.isArray(m) ? m : [m]).forEach(x => { if (x.map) x.map.dispose(); x.dispose(); }); }); }

export class Playground extends Game {
  constructor() {
    super({ s: 'play' });
    this.lights({ bg: 0xbfe3ff }); this.backdrop('#8fd0ff', '#d8f0ff', -9); this.ground(0x9be07a);
    this.world.bounds = [-6.2, 6.2, -1.6, 1.8];
    this.petAt = [4.6, 1.2];
    this.cam = { pos: V(0, 2.6, 8.7), look: V(0, 1.0, -0.4), fov: 38 };
    const path = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.3), toon(0xe6e1d6, { rim: 0 })); path.rotation.x = -Math.PI / 2; path.position.set(0, 0.008, 1.2); path.receiveShadow = true; this.scene.add(path);
    // fence and trees at the back
    for (let x = -7; x <= 7; x += 0.7) { const p = box(0.12, 0.75, 0.08, 0xfff6e6, 0.03); p.position.set(x, 0.38, -2.3); this.scene.add(p); }
    [0.3, 0.6].forEach(y => { const r = box(14.4, 0.08, 0.06, 0xfff6e6, 0.02); r.position.set(0, y, -2.33); this.scene.add(r); });
    this.buildPit(); this.buildSlide(); this.buildSwings();
    if (isXmas()) this.buildXmas();
    this.remotes = new Map(); this.blocks = []; this.meshes = new Map(); this.pend = []; this.lid = 0;
    this.act = { k: 'idle', n: 0 }; this.ride = null;
  }

  /* ---------------- Christmas: a tree behind the sandpit, presents, lights and snow ---------------- */
  buildXmas() {
    const tree = xmasTree(2.7); tree.position.set(PIT.x, 0, -2.05); this.scene.add(tree); this.tree = tree;
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.9, 2.1, 10), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); hit.position.y = 1.62; tree.add(hit);
    this.tappable(tree, () => this.tapTree());
    this.gifts = [];
    [[-5.55, -1.62, 0xff4d6d, 0xffd23f, 0.5, 0.42], [-4.98, -1.78, 0x4da6ff, 0xffffff, 0.38, 0.3], [-1.85, -1.78, 0x3dbe6a, 0xff4d6d, 0.5, 0.46], [-2.42, -1.58, 0xb07cff, 0xffd23f, 0.36, 0.3]].forEach(([x, z, c, r, w, h], i) => {
      const g = present(c, r, w, h); g.position.set(x, 0, z); g.rotation.y = (i % 2 ? -0.35 : 0.3); this.scene.add(g); this.gifts.push(g);
    });
    // one tap area for each pair of presents, big enough for small fingers
    for (const [x, z, pair] of [[-5.3, -1.68, [0, 1]], [-2.1, -1.7, [2, 3]]]) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 0.7), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
      h.position.set(x, 0.45, z); this.scene.add(h); let n = 0;
      this.tappable(h, () => this.openGift(this.gifts[pair[n++ % 2]]));
    }
    const fence = []; for (let x = -7; x <= 7.01; x += 1.4) fence.push(V(x, 0.8, -2.26));
    const top = SW.bar + 0.08, x0 = SW.x[0] - 0.75, x1 = SW.x[1] + 0.75;
    this.xlights = [lightString(fence, 0.3, 0.16, 0.045), lightString([V(x0, top, SW.z + 0.08), V((x0 + x1) / 2, top, SW.z + 0.08), V(x1, top, SW.z + 0.08)], 0.28, 0.07, 0.04)];
    this.xlights.forEach(l => this.scene.add(l));
    this.snow = new Snow(this.scene, { n: 200, x: [-8, 8], y: [0, 5.5], z: [-2.6, 4] });
    this.boost = 0; this.xsaid = false;
  }
  tapTree() {
    sfx.bells(); this.boost = 1; this.wobble(this.tree);
    this.fx.burst(this.tree.userData.star.getWorldPosition(V()), 'sparkle', 12); this.fx.burst(this.tree.userData.star.getWorldPosition(V()), 'star', 6);
    app.pet.cheer();
    if (!this.xsaid) { this.xsaid = true; this.say('Merry Christmas! Look at the twinkly lights!').catch(() => { }); }
  }
  openGift(g) {
    const lid = g.userData.lid; if (g.userData.open) return; g.userData.open = true;
    sfx.tada(); this.tween(lid, { pos: V(0.15, g.userData.h + 0.55, 0.1) }, 0.35, 'out');
    const p = g.getWorldPosition(V()).add(V(0, g.userData.h + 0.3, 0)); this.fx.burst(p, 'star', 8); this.fx.burst(p, 'sparkle', 8);
    app.pet.cheer(); this.say(['A present! Hooray!', 'Surprise! It is full of stars!', 'Ho ho ho! What a lovely present!'][Math.floor(Math.random() * 3)]).catch(() => { });
    setTimeout(() => { if (lid.parent) this.tween(lid, { pos: V(0, g.userData.h, 0) }, 0.4, 'out').then(() => { g.userData.open = false; }).catch(() => { g.userData.open = false; }); }, 2600);
  }

  /* ---------------- the sandpit ---------------- */
  buildPit() {
    const g = new THREE.Group(); g.position.set(PIT.x, 0, PIT.z); this.scene.add(g); this.pitG = g;
    const W = (PIT.gx * 2 + 1) * PIT.c + 0.5, D = (PIT.gz * 2 + 1) * PIT.c + 0.45;
    const sand = box(W, 0.1, D, 0xf3dc9a, 0.04, 0xc9a65a); sand.position.y = 0.05; g.add(sand); this.sandBed = sand;
    [[0, D / 2], [0, -D / 2]].forEach(([x, z]) => { const b = box(W + 0.2, 0.2, 0.12, 0xc98a4a, 0.04, 0x7a4b20); b.position.set(x, 0.1, z); g.add(b); });
    [[W / 2, 0], [-W / 2, 0]].forEach(([x, z]) => { const b = box(0.12, 0.2, D, 0xc98a4a, 0.04, 0x7a4b20); b.position.set(x, 0.1, z); g.add(b); });
    this.tappable(sand, (o, p) => this.goPit(p));
    this.sandG = new THREE.Group(); g.add(this.sandG);
    // tray of pieces at the front: drag one into the sandpit, or tap it and it builds by itself
    this.tray = [];
    KINDS.forEach((k, i) => {
      const slot = new THREE.Group(); const x = -3.85 + i * 0.72, z = 2.05;
      const mat = box(0.64, 0.06, 0.64, 0xfff1d6, 0.03, 0xc9a65a); mat.position.set(x, 0.03, z); this.scene.add(mat);
      const p = piece(k, 0); p.scale.setScalar(1.15);
      const hit = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
      hit.position.y = 0.3; slot.add(p, hit); slot.position.set(x, 0.06, z); this.scene.add(slot);
      const d = this.draggable(slot, { plane: 'y', y: 0.35, lift: 0.2 });
      d.onDrop = (dd, pos) => {
        if (pos.distanceTo(dd.home) < 0.5) this.autoPlace(k); else this.dropAt(k, pos);
        return false;
      };
      this.tray.push(slot);
    });
    // bucket: knock it all down and start again
    const bk = new THREE.Group();
    const pail = withOutline(new THREE.CylinderGeometry(0.26, 0.19, 0.42, 20, 1, true), toon(0xff5c8a, { rim: 0.3, side: THREE.DoubleSide }), 0xa03a5a, 0.015); pail.position.y = 0.21; bk.add(pail);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.02, 6, 20, Math.PI), toon(0x5b5a7a)); handle.position.y = 0.42; bk.add(handle);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); hit.position.y = 0.3; bk.add(hit);
    shadowAll(bk); bk.position.set(-0.85, 0, 2.0); this.scene.add(bk); this.bucket = bk;
    this.tappable(bk, () => this.clearPit());
  }
  cellOf(p) {
    const gx = Math.round((p.x - PIT.x) / PIT.c), gz = Math.round((p.z - PIT.z) / PIT.c);
    if (Math.abs(gx) > PIT.gx + 0.6 || Math.abs(gz) > PIT.gz + 1) return null;
    return [clamp(gx, -PIT.gx, PIT.gx), clamp(gz, -PIT.gz, PIT.gz)];
  }
  all() { return this.blocks.concat(this.pend.filter(p => !p.adopted)); }
  stack(gx, gz) { return this.all().filter(b => b.gx === gx && b.gz === gz && !b.gone); }
  canPut(k, gx, gz) { const s = this.stack(gx, gz); if (s.length >= MAXSTACK) return false; const top = s[s.length - 1]; return !(top && TOPS[top.k]); }
  dropAt(k, pos) {
    const c = this.cellOf(pos);
    if (!c) { sfx.tap(); return; }
    if (!this.canPut(k, c[0], c[1])) { sfx.wrong(); this.say(TOPS[k] ? 'That one is full. Try another spot!' : 'That tower is finished. Try another spot!').catch(() => { }); return; }
    this.put(k, c[0], c[1]);
  }
  autoPlace(k) {
    // build outwards from the middle; roofs and flags go on the tallest open tower
    const cells = []; for (let gz = -PIT.gz; gz <= PIT.gz; gz++) for (let gx = -PIT.gx; gx <= PIT.gx; gx++) cells.push([gx, gz]);
    const open = cells.filter(([x, z]) => this.canPut(k, x, z));
    if (!open.length) { sfx.wrong(); this.say('The sandpit is full! Tap the bucket to start again.').catch(() => { }); return; }
    let best;
    if (TOPS[k]) { const tall = open.filter(([x, z]) => this.stack(x, z).length > 0); best = (tall.length ? tall : open).sort((a, b) => this.stack(b[0], b[1]).length - this.stack(a[0], a[1]).length || Math.abs(a[0]) - Math.abs(b[0]))[0]; }
    else best = open.sort((a, b) => this.stack(a[0], a[1]).length - this.stack(b[0], b[1]).length || (Math.abs(a[0]) + Math.abs(a[1]) * 1.5) - (Math.abs(b[0]) + Math.abs(b[1]) * 1.5))[0];
    this.put(k, best[0], best[1]);
  }
  put(k, gx, gz) {
    const c = Math.floor(Math.random() * 3);
    if (this.link && this.link.on) { const p = { k, gx, gz, c, by: this.link.id, pid: 'p' + (++this.lid) }; this.pend.push(p); this.link.add({ op: 'add', k, gx, gz, c, ref: p }); }
    else this.blocks.push({ id: ++this.lid, k, gx, gz, c, by: 'me' });
    sfx.pop(); this.drawSand(true);
    if (!this.ride && app.pet.grounded && app.pet.mode === 'idle') { const tx = PIT.x + gx * PIT.c * 0.6; if (Math.abs(app.pet.pos.x - tx) > 1.6) this.hopMe(tx, 0.85); }
    const n = this.all().length; if (n === 6 || n === 14 || n === 24) { app.pet.cheer(0.7); sfx.tada(); this.fx.burst(V(PIT.x, 1.2, PIT.z + 0.4), 'star', 12); this.say(n === 6 ? 'A sandcastle!' : 'What a big castle!').catch(() => { }); }
  }
  removeTop(gx, gz) {
    const s = this.stack(gx, gz).filter(b => b.id); const top = s[s.length - 1]; if (!top) return;
    if (this.link && this.link.on) { top.gone = true; this.link.add({ op: 'del', id: top.id }); }
    else this.blocks = this.blocks.filter(b => b !== top);
    sfx.splash(); this.drawSand();
  }
  clearPit() {
    if (!this.all().length) { this.wobble(this.bucket); sfx.tap(); return; }
    this.bounce(this.bucket, 0.4); sfx.splash(); this.fx.burst(V(PIT.x, 0.5, PIT.z + 0.3), 'puff', 10);
    if (this.link && this.link.on) { this.blocks.forEach(b => b.gone = true); this.pend.forEach(p => p.adopted = true); this.link.add({ op: 'clear' }); }
    else this.blocks = [];
    this.drawSand(); this.say('Splash! Let’s build again.').catch(() => { });
  }
  goPit(p) {
    const c = p && this.cellOf(p); if (c && this.stack(c[0], c[1]).some(b => b.id)) { this.removeTop(c[0], c[1]); return; }
    this.hopMe(clamp(p ? p.x : PIT.x, PIT.x - 1.2, PIT.x + 1.2), 0.85);
  }
  /* show the sandpit: server blocks plus ones still on their way */
  drawSand(local = false) {
    const seen = new Set(), h = {};
    for (const b of this.all()) {
      if (b.gone) continue;
      const key = b.id ? 'b' + b.id : b.pid; seen.add(key);
      const cell = b.gx + ',' + b.gz, y = h[cell] || 0; h[cell] = y + HT[b.k];
      let m = this.meshes.get(key);
      if (!m) { m = piece(b.k, b.c); this.sandG.add(m); this.meshes.set(key, m); m.position.set(b.gx * PIT.c, y + 0.6, b.gz * PIT.c); this.pop(m); if (!local) this.fx.burst(V(PIT.x + b.gx * PIT.c, y + 0.4, PIT.z + b.gz * PIT.c), 'sparkle', 3);
        this.tappable(m, () => this.removeTop(b.gx, b.gz)); }
      m.userData.ty = y + 0.1; m.userData.tx = b.gx * PIT.c; m.userData.tz = b.gz * PIT.c;
    }
    for (const [key, m] of this.meshes) if (!seen.has(key)) { this.meshes.delete(key); this.untap(m); this.tween(m, { scale: 0.01 }, 0.25).then(() => { this.sandG.remove(m); dispose(m); }); }
  }
  gotSand(sand) {
    // pieces this device added come back from the helper with ids: keep the same mesh
    const before = new Set(this.blocks.map(b => b.id));
    for (const b of sand.blocks) {
      if (before.has(b.id) || b.by !== this.link.id) continue;
      const p = this.pend.find(q => !q.adopted && q.k === b.k && q.gx === b.gx && q.gz === b.gz);
      if (p) { p.adopted = true; const m = this.meshes.get(p.pid); if (m) { this.meshes.delete(p.pid); this.meshes.set('b' + b.id, m); } }
    }
    this.pend = this.pend.filter(p => !p.adopted && !p.sent);
    const gone = new Set(this.blocks.filter(b => b.gone).map(b => b.id));
    this.blocks = sand.blocks.map(b => Object.assign({}, b, { gone: gone.has(b.id) && this.link.ops.some(o => o.op === 'del' && o.id === b.id) }));
    this.drawSand();
  }

  /* ---------------- the slide ---------------- */
  buildSlide() {
    const g = new THREE.Group(); this.scene.add(g);
    for (const x of [LADDER.x - 0.22, LADDER.x + 0.22]) g.add(rod(V(x, 0, LADDER.z - 0.2), V(x, PH + 0.5, LADDER.z - 0.32), 0.045, 0x2f7df6));
    for (let i = 1; i <= 5; i++) { const y = i * PH / 5.5; g.add(rod(V(LADDER.x - 0.22, y, LADDER.z - 0.2 - y * 0.06), V(LADDER.x + 0.22, y, LADDER.z - 0.2 - y * 0.06), 0.035, 0xffd23f)); }
    const deck = box(0.75, 0.1, 0.8, 0xff5c8a, 0.03); deck.position.set(LADDER.x + 0.1, PH, -1.0); g.add(deck);
    for (const [x, z] of [[-1.2, -1.35], [-0.5, -1.35], [-0.5, -0.65]]) g.add(rod(V(x, 0, z), V(x, PH, z), 0.05, 0x2f7df6));
    const rail = box(0.75, 0.32, 0.05, 0xff5c8a, 0.02); rail.position.set(LADDER.x + 0.1, PH + 0.2, -1.38); g.add(rail);
    const d = CHUTE.b.clone().sub(CHUTE.a), len = Math.hypot(d.x, d.y), ang = Math.atan2(d.y, d.x);
    const chute = new THREE.Group(); chute.position.set((CHUTE.a.x + CHUTE.b.x) / 2, (CHUTE.a.y + CHUTE.b.y) / 2 - 0.06, -1.0); chute.rotation.z = ang;
    const bed = box(len + 0.1, 0.07, 0.66, 0xffc83a, 0.03, 0x9a6b00); chute.add(bed);
    for (const z of [-0.36, 0.36]) { const s = box(len + 0.1, 0.16, 0.05, 0xffa21f, 0.02, 0x9a6b00); s.position.set(0, 0.08, z); chute.add(s); }
    g.add(chute);
    const lip = box(0.55, 0.07, 0.66, 0xffc83a, 0.03, 0x9a6b00); lip.position.set((CHUTE.b.x + CHUTE.lip.x) / 2 + 0.05, CHUTE.lip.y - 0.08, -1.0); g.add(lip);
    g.add(rod(V(1.0, 0, -1.0), V(1.0, 0.95, -1.0), 0.05, 0x2f7df6));
    g.add(rod(V(2.2, 0, -1.0), V(2.2, 0.26, -1.0), 0.05, 0x2f7df6));
    const hit = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.4, 1.2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); hit.position.set(0.55, 1.2, -0.9); g.add(hit);
    this.slideG = g; this.tappable(g, () => this.startSlide());
  }
  /* ---------------- the swings ---------------- */
  buildSwings() {
    const g = new THREE.Group(); this.scene.add(g); const x0 = SW.x[0] - 0.65, x1 = SW.x[1] + 0.65;
    for (const x of [x0, x1]) { g.add(rod(V(x, 0, SW.z - 0.45), V(x, SW.bar, SW.z), 0.06, 0x3dbe6a)); g.add(rod(V(x, 0, SW.z + 0.45), V(x, SW.bar, SW.z), 0.06, 0x3dbe6a)); }
    g.add(rod(V(x0 - 0.1, SW.bar, SW.z), V(x1 + 0.1, SW.bar, SW.z), 0.07, 0x26944d));
    this.swings = SW.x.map((x, i) => {
      const piv = new THREE.Group(); piv.position.set(x, SW.bar, SW.z); g.add(piv);
      for (const dx of [-0.26, 0.26]) piv.add(rod(V(dx, 0, 0), V(dx, -SW.L, 0), 0.015, 0x5b5a7a));
      const seat = box(0.66, 0.08, 0.36, i ? 0x8a5cf6 : 0xff7a3d, 0.03); seat.position.y = -SW.L; piv.add(seat);
      const hit = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.6, 0.9), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); hit.position.y = -SW.L + 0.5; piv.add(hit);
      this.tappable(piv, () => this.startSwing(i));
      return { piv, th: 0, A: 0, ph: rnd(0, 6), rider: null };
    });
  }
  seatPos(i, out = V()) { const s = this.swings[i]; return out.set(SW.x[i], SW.bar - SW.L * Math.cos(s.th) + 0.03, SW.z + SW.L * Math.sin(s.th)); }

  /* ---------------- rides (my pet and friends' pets use the same moves) ---------------- */
  hopPath(pet, x, z) {
    const pts = []; let px = pet.pos.x, pz = pet.pos.z; const d = Math.hypot(x - px, z - pz), n = Math.max(1, Math.ceil(d / 2.1));
    for (let i = 1; i <= n; i++) pts.push([lerp(px, x, i / n), lerp(pz, z, i / n), 3.2]);
    pet.hopQ = pts; pet.setMode('hop');
  }
  hopMe(x, z) {
    if (this.ride) return; const pet = app.pet; if (pet.mode !== 'idle' && pet.mode !== 'hop') return;
    this.hopPath(pet, clamp(x, WALK[0], WALK[1]), clamp(z, WALK[2], WALK[3]));
  }
  beginRide(pet, kind, i, mine) {
    const r = { pet, kind, i, mine, ph: 0, t: 0 };
    if (kind === 'slide') this.hopPath(pet, LADDER.x, LADDER.z + 0.05);
    else this.hopPath(pet, SW.x[i], 0.55);
    return r;
  }
  hold(pet) { pet.setMode('ride'); pet.grounded = true; pet.vel.set(0, 0, 0); pet.hopQ = []; }
  letGo(pet, vx, vy, vz) { pet.setMode('air'); pet.grounded = false; pet.vel.set(vx, vy, vz); }
  stepRide(r, dt) {
    const p = r.pet; r.t += dt;
    const arrived = (x, z) => p.grounded && (p.mode === 'idle' || p.mode === 'hop') && !p.hopQ.length && Math.hypot(p.pos.x - x, p.pos.z - z) < 0.45;
    if (r.kind === 'slide') {
      if (r.ph === 0) { if (arrived(LADDER.x, LADDER.z + 0.05) || r.t > 6) { this.hold(p); p.pos.set(LADDER.x, 0, LADDER.z + 0.05); r.ph = 1; r.t = 0; if (r.mine) { this.act = { k: 'slide', n: this.act.n + 1 }; } } }
      else if (r.ph === 1) { const k = Math.min(1, r.t / 1.3); p.pos.set(LADDER.x, PH * k + Math.abs(Math.sin(r.t * 12)) * 0.04, LADDER.z + 0.05 - k * 0.1); p.look.set(LADDER.x, 4, -3); if (k >= 1) { r.ph = 2; r.t = 0; } }
      else if (r.ph === 2) { const k = ease(Math.min(1, r.t / 0.4)); p.pos.set(lerp(LADDER.x, CHUTE.a.x, k), PH + 0.06 + Math.sin(k * Math.PI) * 0.25, lerp(LADDER.z - 0.05, CHUTE.a.z, k)); p.look.set(3, 1, 6); if (k >= 1) { r.ph = 3; r.t = 0; if (r.mine) { p.say('whee'); sfx.whoosh(); } } }
      else if (r.ph === 3) { const k = Math.min(1, (r.t / 0.95) ** 1.7); p.pos.lerpVectors(CHUTE.a, CHUTE.b, k); p.happyT = 1; if (r.t % 0.12 < dt) this.fx.burst(p.pos.clone().add(V(-0.2, 0.2, 0.3)), 'sparkle', 1); if (k >= 1) { r.ph = 4; r.t = 0; } }
      else if (r.ph === 4) { const k = Math.min(1, r.t / 0.18); p.pos.lerpVectors(CHUTE.b, CHUTE.lip, k); if (k >= 1) { this.letGo(p, 2.4, 2.6, 4.6); r.ph = 5; r.t = 0; } }
      else if (r.ph === 5 && p.grounded && r.t > 0.3) { p.happyT = 0; return true; }
    } else {
      const s = this.swings[r.i];
      if (r.ph === 0) {
        if (s.rider && s.rider !== p) return true;
        if (arrived(SW.x[r.i], 0.55) || r.t > 6) { s.rider = p; this.hold(p); r.from = p.pos.clone(); r.ph = 1; r.t = 0; if (r.mine) this.act = { k: 'swing', i: r.i, n: this.act.n + 1 }; }
      } else if (r.ph === 1) { const k = Math.min(1, r.t / 0.4), to = this.seatPos(r.i); p.pos.lerpVectors(r.from, to, ease(k)); p.pos.y += Math.sin(k * Math.PI) * 0.5; if (k >= 1) { r.ph = 2; r.t = 0; if (r.mine) p.say('whee'); } }
      else if (r.ph === 2) {
        s.A = Math.min(0.62, s.A + dt * 0.18); this.seatPos(r.i, p.pos); p.happyT = 1; p.look.set(SW.x[r.i], 1.5, 9);
        if (r.mine && r.t > 9 || r.stop) { r.ph = 3; r.t = 0; }
      } else if (r.ph === 3) {
        s.A = Math.max(0, s.A - dt * 0.6); this.seatPos(r.i, p.pos);
        if (s.A < 0.08 && Math.abs(s.th) < 0.12) { s.rider = null; this.letGo(p, 0, 4.2, 3.4); p.happyT = 0; r.ph = 4; r.t = 0; }
      } else if (r.ph === 4 && p.grounded && r.t > 0.3) return true;
    }
    return false;
  }
  endRide(r) {
    const s = r.kind === 'swing' && this.swings[r.i]; if (s && s.rider === r.pet) s.rider = null;
    if (r.pet.mode === 'ride') { r.pet.pos.y = 0; r.pet.setMode('idle'); }
  }
  startSlide() {
    if (this.ride) return; sfx.click(); this.bounce(this.slideG, 0.05);
    this.ride = this.beginRide(app.pet, 'slide', 0, true);
  }
  startSwing(i) {
    if (this.ride) { if (this.ride.kind === 'swing' && this.ride.i === i && this.ride.ph === 2) { this.ride.t = Math.min(this.ride.t, 3); sfx.boing(1.6); } return; }
    if (this.swings[i].rider) { const j = 1 - i; if (this.swings[j].rider) { sfx.wrong(); app.pet.sad(); this.say('Both swings are busy. Let’s wait our turn!').catch(() => { }); return; } i = j; }
    sfx.click(); this.ride = this.beginRide(app.pet, 'swing', i, true);
  }

  /* ---------------- friends from other devices ---------------- */
  me() {
    const P = app.S.pet || {}, pet = app.pet;
    return { name: app.petName ? app.petName(pet.stage) : 'Bolo', sp: SPECIES[P.species] ? P.species : 'bolo', col: P.color || 0, st: pet.stage || 0, x: pet.pos.x, z: pet.pos.z, act: this.act };
  }
  onData(j) {
    if (app.cur !== this) return;
    if (j.full) { this.link.stop(); this.say('The playground is very busy. You can play here on your own for now.').catch(() => { }); this.chip(); return; }
    if (j.offline) return;
    if (j.sand) this.gotSand(j.sand);
    const seen = new Set();
    for (const p of (j.players || []).slice(0, 5)) {
      seen.add(p.id); let r = this.remotes.get(p.id);
      if (!r) { r = this.addRemote(p); if (!r) continue; }
      this.updRemote(r, p);
    }
    for (const [id, r] of this.remotes) if (!seen.has(id)) this.dropRemote(id);
    for (const e of (j.ev || [])) if (e.k === 'wave') { const r = this.remotes.get(e.from); const nm = r ? r.name : 'A friend';
      const pet = app.pet; pet.wave = 1.6; pet.say('hello'); if (r) r.pet.wave = 1.4; this.say(`${nm} waves at you!`).catch(() => { }); }
    this.chip();
  }
  addRemote(p) {
    const keep = Object.assign({}, BOLO); let pet;
    try { pet = new Pet(this.scene); pet.stage = p.st; pet.restyle({ species: p.sp, color: p.col || null }); }
    finally { Object.assign(BOLO, keep); }
    pet.root.scale.setScalar(PS); pet.stay = true; pet.placeAt(clamp(p.x, WALK[0], WALK[1]), clamp(p.z, WALK[2], WALK[3]));
    if (pet.cape) pet.cape.reset();
    const tag = nameTag(p.name); tag.position.y = 2.5; pet.root.add(tag);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); hit.position.y = 1.0; pet.root.add(hit);
    const r = { id: p.id, pet, name: p.name, tag, hit, n: -1, act: { k: 'idle' }, tx: p.x, tz: p.z, ride: null };
    this.tappable(pet.root, () => this.waveAt(r));
    this.remotes.set(p.id, r); this.fx.burst(V(pet.pos.x, 0.8, pet.pos.z), 'sparkle', 6);
    pet.wave = 1.4;
    if (this.greeted !== true) { this.greeted = true; this.say(`${p.name} is here too! Tap a friend to wave.`).catch(() => { }); }
    return r;
  }
  updRemote(r, p) {
    r.tx = p.x; r.tz = p.z; const a = p.act || {}; r.name = p.name;
    if (a.k === 'slide' && a.n !== r.n && !r.ride) r.ride = this.beginRide(r.pet, 'slide', 0, false);
    if (a.k === 'swing' && !r.ride) {
      const i = a.i ? 1 : 0;
      // two pets on one seat: the one with the smaller id keeps it
      if (this.ride && this.ride.kind === 'swing' && this.ride.i === i && r.id < this.link.id) this.ride.stop = true;
      if (!this.swings[i].rider || this.swings[i].rider === r.pet || (this.ride && this.ride.stop)) r.ride = this.beginRide(r.pet, 'swing', i, false);
    }
    if (r.ride && r.ride.kind === 'swing' && a.k !== 'swing') r.ride.stop = true;
    if (a.k === 'wave' && a.n !== r.n) r.pet.wave = 1.4;
    r.n = a.n; r.act = a;
  }
  dropRemote(id) {
    const r = this.remotes.get(id); if (!r) return; this.remotes.delete(id);
    if (r.ride) this.endRide(r.ride);
    this.fx.burst(r.pet.pos.clone().add(V(0, 0.6, 0)), 'puff', 6); this.untap(r.pet.root);
    this.scene.remove(r.pet.root); if (r.pet.cape) { this.scene.remove(r.pet.cape.mesh); dispose(r.pet.cape.mesh); } dispose(r.pet.root);
  }
  waveAt(r) {
    const pet = app.pet; sfx.pop(); pet.wave = 1.6; pet.say('hello'); pet.look.copy(r.pet.worldCenter());
    r.pet.wave = 1.2; this.act = { k: 'wave', n: this.act.n + 1 }; clearTimeout(this.waveT);
    this.waveT = setTimeout(() => { if (this.act.k === 'wave') this.act = { k: 'idle', n: this.act.n }; }, 1500);
    if (this.link) this.link.wave(r.id);
    this.fx.burst(r.pet.worldCenter().add(V(0, 0.8, 0)), 'heart', 3);
  }
  chip() {
    const c = $('#sPets'); if (!c) return;
    const on = app.cur === this && this.link && this.link.on;
    c.style.display = on ? 'flex' : 'none'; if (on) c.querySelector('span').textContent = String(this.remotes.size + 1);
  }

  /* ---------------- lifecycle ---------------- */
  enter() {
    super.enter(); const pet = app.pet; pet.root.scale.setScalar(PS); pet.stay = true;
    $('#sTitle').textContent = 'Playground';
    this.ride = null; this.act = { k: 'idle', n: 0 }; this.greeted = false; this.blocks = []; this.pend = [];
    for (const [k, m] of this.meshes) { this.untap(m); this.sandG.remove(m); dispose(m); } this.meshes.clear();
    this.swings.forEach(s => { s.rider = null; s.A = 0; });
    if (this.gifts) { this.boost = 0; this.xsaid = false; this.gifts.forEach(g => { g.userData.open = false; g.userData.lid.position.set(0, g.userData.h, 0); }); }
    this.link = new PlayLink(() => this.me(), j => this.onData(j));
    this.link.start(); this.chip();
    this.hopPath(pet, 2.8, 1.2);
    const S = app.S;
    setTimeout(() => { if (app.cur === this && !this.greeted) { this.say(S.playSeen ? 'Let’s play! Tap the slide, the swings or the sandpit.' : 'Welcome to the playground! Tap the slide or a swing. Drag pieces into the sandpit to build a castle.').catch(() => { }); S.playSeen = 1; app.save(); } }, 700);
  }
  exit() {
    super.exit();
    if (this.link) { this.link.stop(); }
    for (const id of [...this.remotes.keys()]) this.dropRemote(id);
    if (this.ride) this.endRide(this.ride); this.ride = null;
    clearTimeout(this.waveT); app.pet.root.scale.setScalar(1); app.pet.stay = false;
    const c = $('#sPets'); if (c) c.style.display = 'none';
  }
  onEmpty() {
    const p = onPlaneY(0); if (!p) return;
    if (this.ride && this.ride.kind === 'swing' && this.ride.ph === 2) { this.ride.stop = true; return; }
    if (p.z < -0.6 || p.z > 3.2) return;
    this.hopMe(p.x, p.z);
  }
  update(dt, t) {
    dt = Math.min(dt, 0.05);
    // swings move by themselves when someone is on them
    this.swings.forEach((s, i) => { s.ph += dt * 2.5; if (!s.rider) s.A = Math.max(0, s.A - dt * 0.4); s.th = s.A * Math.sin(s.ph); s.piv.rotation.x = -s.th; });
    if (this.ride && this.stepRide(this.ride, dt)) { this.endRide(this.ride); this.ride = null; this.act = { k: 'idle', n: this.act.n }; }
    if (this.ride && this.ride.mine && this.ride.kind === 'swing' && this.ride.stop && this.ride.ph === 2) { this.ride.ph = 3; this.ride.t = 0; }
    const pet = app.pet; if (!this.ride) { pet.idleT = Math.max(pet.idleT, 1); if (pet.mode === 'ride') pet.setMode('idle'); }
    // friends: follow where their device says they are, quietly
    const m0 = muted.v; muted.v = true;
    for (const r of this.remotes.values()) {
      const p = r.pet;
      if (r.ride) { if (r.ride.kind === 'swing' && r.ride.ph === 2 && r.ride.stop) { r.ride.ph = 3; r.ride.t = 0; } if (this.stepRide(r.ride, dt)) { this.endRide(r.ride); r.ride = null; } }
      else if (p.grounded && p.mode === 'idle') {
        const tx = clamp(r.tx, WALK[0], WALK[1]), tz = clamp(r.tz, WALK[2] - 0.2, WALK[3]); const d = Math.hypot(tx - p.pos.x, tz - p.pos.z);
        if (d > 0.4) { const s = Math.min(1.5, d) / d; p.hopTo(p.pos.x + (tx - p.pos.x) * s, p.pos.z + (tz - p.pos.z) * s, 3.0); }
        p.idleT = Math.max(p.idleT, 1);
      }
      p.update(dt, t, this.world);
    }
    muted.v = m0;
    if (this.tree) {
      this.boost = Math.max(0, this.boost - dt * 0.35);
      twinkle(this.tree.userData.lights, t, this.boost); this.xlights.forEach((l, i) => twinkle(l.userData.lights, t + i, this.boost * 0.6));
      this.tree.userData.star.rotation.y = t * (0.6 + this.boost * 6); this.snow.update(dt, t);
    }
    super.update(dt, t);
    for (const m of this.meshes.values()) { if (m.userData.ty !== undefined) { m.position.x += (m.userData.tx - m.position.x) * Math.min(1, dt * 12); m.position.z += (m.userData.tz - m.position.z) * Math.min(1, dt * 12); m.position.y += (m.userData.ty - m.position.y) * Math.min(1, dt * 12); } }
  }
}
