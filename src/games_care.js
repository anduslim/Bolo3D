/* Care games: bath, dress-up, pizza and brushing teeth, all in 3D with Bolo */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { app, V, PRAISE, NUMW, ri } from './app.js';
import { Game } from './game.js';
import { model, outfit, OUTFITS, SLOT_DIR, letterBlock, shadowAll, FONT } from './gfx.js';
import { canvasTex } from './world.js';
import { toon, withOutline, rnd, pick, clamp, damp } from './util.js';
import { sfx, voice } from './audio.js';

const tiles = (c1, c2, n = 8) => canvasTex(512, 512, (x, w, h) => { x.fillStyle = c2; x.fillRect(0, 0, w, h); const s = w / n; x.fillStyle = c1; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { x.beginPath(); x.roundRect(i * s + 3, j * s + 3, s - 6, s - 6, 8); x.fill(); } });
function room(g, wallTex, floorCol, floorY = 0) {
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 14), new THREE.MeshToonMaterial({ map: wallTex })); wall.position.set(0, 5, -3); g.scene.add(wall);
  wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping; wallTex.repeat.set(6, 3);
  const fl = g.ground(floorCol, floorY);
  return { wall, fl };
}

/* ================= BATH ================= */
export class Bath extends Game {
  constructor(d) {
    super(d);
    this.lights({ bg: 0xd6f1ff, hemi: 1.3, sun: 1.6 });
    room(this, tiles('#e8f7ff', '#bfe3f5'), 0xa8d8ea, -0.75);
    this.cam = { pos: V(0, 2.9, 6.6), look: V(0, 0.9, 0), fov: 36 };
    this.petAt = [0, 0];
    this.world.bounds = [-0.2, 0.2, -0.1, 0.1];
    // tub
    const white = toon(0xffffff, { rim: 0.3, side: THREE.DoubleSide });
    const tub = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.9, 1.2, 48, 1, true), white); tub.scale.set(1.9, 1, 1.05); tub.position.y = 0.05;
    const tubOl = new THREE.Mesh(tub.geometry, new THREE.MeshBasicMaterial({ color: 0x6a8aa8, side: THREE.BackSide })); tubOl.scale.set(1.92, 1.01, 1.07); tubOl.position.y = 0.05;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.09, 12, 64), toon(0xffffff, { rim: 0.4 })); rim.rotation.x = Math.PI / 2; rim.scale.set(1.9, 1.05, 1); rim.position.y = 0.66;
    const bot = new THREE.Mesh(new THREE.CircleGeometry(0.9, 48), white); bot.rotation.x = -Math.PI / 2; bot.scale.set(1.9, 1.05, 1); bot.position.y = -0.54;
    this.scene.add(tub, tubOl, rim, bot);
    [-1.3, 1.3].forEach(x => [-0.5, 0.5].forEach(z => { const f = withOutline(new THREE.SphereGeometry(0.14, 12, 10), toon(0xffcc33), 0x9a6b00, 0.015); f.position.set(x, -0.62, z); this.scene.add(f); }));
    const water = new THREE.Mesh(new THREE.CircleGeometry(0.98, 48), new THREE.MeshToonMaterial({ color: 0x7fd3ff, transparent: true, opacity: 0.82 })); water.rotation.x = -Math.PI / 2; water.scale.set(1.88, 1.03, 1); water.position.y = 0.42; this.scene.add(water); this.water = water;
    // floating bubbles + duck
    this.bub = []; for (let i = 0; i < 16; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(rnd(0.08, 0.16), 12, 10), toon(0xffffff, { rim: 0.5, transparent: true, opacity: 0.92 })); const a = rnd(0, Math.PI * 2), r = rnd(0.9, 1.6); b.position.set(Math.cos(a) * r, 0.44, Math.sin(a) * r * 0.5); this.scene.add(b); this.bub.push(b); }
    const duck = model('duck'); duck.position.set(-1.2, 0.5, 0.4); duck.scale.setScalar(0.9); this.scene.add(duck); this.duck = duck;
    this.tappable(duck, () => { voice('giggle', 2); this.bounce(duck, 0.4); this.fx.burst(duck.position.clone().add(V(0, 0.3, 0)), 'puff', 4); });
    // tools on a shelf
    const shelf = withOutline(new RoundedBoxGeometry(1.6, 0.12, 0.6, 2, 0.04), toon(0xffffff), 0x6a8aa8, 0.02); shelf.position.set(2.45, 0.9, 0.4); this.scene.add(shelf);
    this.sponge = this.add(model('sponge'), 2.0, 1.1, 0.5);
    this.shower = this.add(this.showerHead(), 2.5, 1.2, 0.5);
    this.towel = this.add(this.towelMesh(), 2.95, 1.12, 0.5);
    this.foam = []; this.mud = []; this.stream = null; this.wet = 0;
  }
  showerHead() {
    const g = new THREE.Group();
    const h = withOutline(new THREE.CylinderGeometry(0.22, 0.12, 0.14, 24), toon(0xc8d4e0, { rim: 0.6 }), 0x5b6a7a, 0.015); h.rotation.x = Math.PI;
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), toon(0x9aa8b8)); face.rotation.x = Math.PI / 2; face.position.y = -0.071;
    for (let i = 0; i < 7; i++) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.02, 8), new THREE.MeshBasicMaterial({ color: 0x3a4a5a })); const a = i / 6 * Math.PI * 2; d.position.set(i ? Math.cos(a) * 0.1 : 0, -0.073, i ? Math.sin(a) * 0.1 : 0); d.rotation.x = Math.PI / 2; g.add(d); }
    const hd = withOutline(new THREE.CylinderGeometry(0.05, 0.05, 0.45, 10), toon(0xc8d4e0), 0x5b6a7a, 0.012); hd.position.set(0, 0.25, 0); hd.rotation.z = 0.3;
    g.add(h, face, hd); shadowAll(g); return g;
  }
  towelMesh() { const t = withOutline(new RoundedBoxGeometry(0.5, 0.18, 0.4, 2, 0.06), toon(0xff8fb8), 0xb0506e, 0.02); for (let i = 0; i < 2; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.04, 0.41), toon(0xffffff)); s.position.y = -0.04 + i * 0.08; t.add(s); } shadowAll(t); return t; }
  bodyHit() { return app.ray.intersectObject(app.pet.body, false)[0] || null; }
  addMud() {
    const pet = app.pet; pet.root.updateMatrixWorld(true);
    const dirs = [[0.5, 0.5, 0.75], [-0.6, 0.35, 0.75], [0.25, -0.05, 1], [-0.3, 0.65, 0.7], [0.7, 0.05, 0.7], [-0.7, 0.0, 0.7], [0.05, 0.8, 0.6]];
    for (const d of dirs) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(rnd(0.11, 0.17), 14, 10), toon(0x8a5a2a, { rim: 0.1 })); m.scale.z = 0.3;
      const w = pet.bodyG.localToWorld(V(...d).normalize().multiplyScalar(2));
      pet.stick(w, m, -0.005); m.userData.hp = 1; this.mud.push(m);
    }
  }
  scrubAt(hit) {
    const pet = app.pet; const local = pet.bodyG.worldToLocal(hit.point.clone());
    if (this.foam.length < 60 && Math.random() < 0.55) { const f = new THREE.Mesh(new THREE.SphereGeometry(rnd(0.07, 0.13), 10, 8), toon(0xffffff, { rim: 0.5 })); pet.stick(hit.point.clone().add(V(rnd(-0.1, 0.1), rnd(-0.1, 0.1), 0)), f, 0.02); this.foam.push(f); f.scale.setScalar(0.01); this.tween(f, { scale: 1 }, 0.25, 'back'); }
    for (const m of this.mud) { if (m.userData.hp <= 0) continue; if (m.position.distanceTo(local) < 0.6) { m.userData.hp -= 0.14; m.scale.set(Math.max(0.05, m.userData.hp), Math.max(0.05, m.userData.hp), 0.3); if (m.userData.hp <= 0) { pet.unstick(m); sfx.bubble(); this.fx.burst(hit.point.clone(), 'puff', 3); } } }
    pet.lagv.add(V(rnd(-0.4, 0.4), rnd(-0.2, 0.2), 0)); pet.happyT = 1; pet.look.copy(hit.point).add(V(0, 0, 3));
    if (Math.random() < 0.25) sfx.scrub(); if (Math.random() < 0.05) pet.say('giggle');
  }
  async run() {
    const pet = app.pet; this.addMud();
    pet.look.set(0, 2, 8);
    await this.say('Oh no, Bolo rolled in the mud! Can you give Bolo a bath?');
    // 1. scrub
    this.draggable(this.sponge, { z: 1.25, onMove: () => { const h = this.bodyHit(); if (h) this.scrubAt(h); } });
    await this.say('Drag the yellow sponge and scrub Bolo all over.', { keep: true });
    await this.until(() => this.mud.every(m => m.userData.hp <= 0));
    this.undrag(this.sponge); this.sponge.userData.drag = null; this.tween(this.sponge, { pos: V(2.0, 1.1, 0.5) }, 0.5);
    pet.cheer(0.8); await this.say(`${pick(PRAISE)} No more mud! Now rinse off the bubbles.`);
    // 2. rinse
    const d = this.draggable(this.shower, { z: 1.0, onDown: () => this.startStream(), onDrop: () => { this.stopStream(); return false; } });
    await this.say('Hold the shower over Bolo.', { keep: true });
    await this.until(() => this.foam.length === 0);
    this.stopStream(); this.undrag(this.shower); this.shower.userData.drag = null; this.tween(this.shower, { pos: V(2.5, 1.2, 0.5) }, 0.5);
    pet.lidT = 0; await this.say('Squeaky clean! Bolo is all wet. Rub Bolo dry with the towel.', { keep: true });
    // 3. dry
    this.wet = 1;
    this.draggable(this.towel, { z: 1.25, onMove: () => { const h = this.bodyHit(); if (h) { this.wet -= 0.012; pet.rollT = Math.sin(this.t * 25) * 0.15; pet.happyT = 1; if (Math.random() < 0.2) sfx.scrub(); if (Math.random() < 0.04) pet.say('giggle'); } } });
    await this.until(() => this.wet <= 0);
    this.undrag(this.towel); this.towel.userData.drag = null; this.tween(this.towel, { pos: V(2.95, 1.12, 0.5) }, 0.5);
    // shake!
    sfx.whoosh(); pet.say('whee');
    for (let i = 0; i < 14; i++) { setTimeout(() => { pet.yawT = (i % 2 ? 0.5 : -0.5); pet.lagv.x += i % 2 ? 2 : -2; this.fx.burst(pet.worldCenter().add(V(rnd(-1, 1), rnd(-0.4, 0.6), 0.4)), 'sparkle', 2); }, i * 70); }
    await this.wait(1100); pet.yawT = 0;
    pet.cheer(1.2); pet.needs.fun = Math.min(1, pet.needs.fun + 0.2);
    await this.say('Bolo is clean and happy! We take a bath to wash away germs.');
    this.winTitle = 'Squeaky clean!';
    return 3;
  }
  startStream() {
    if (this.stream) return;
    const g = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.45, 2.2, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xaee6ff, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide })); cone.position.y = -1.15;
    g.add(cone); this.scene.add(g); this.stream = g; this.drops = [];
  }
  exit() { super.exit(); this.stopStream(); const pet = app.pet; [...this.mud, ...this.foam].forEach(o => pet.unstick(o)); this.mud = []; this.foam = []; pet.lidT = 0; }
  stopStream() { app.pet.lidT = 0; if (this.stream) { this.scene.remove(this.stream); this.stream = null; (this.drops || []).forEach(d => this.scene.remove(d)); this.drops = []; } }
  tick(dt, t) {
    this.bub.forEach((b, i) => { b.position.y = 0.44 + Math.sin(t * 2 + i) * 0.02; });
    this.duck.position.y = 0.5 + Math.sin(t * 1.7) * 0.03; this.duck.rotation.z = Math.sin(t * 1.3) * 0.08; this.duck.position.x = -1.2 + Math.sin(t * 0.4) * 0.15;
    if (this.stream) {
      const sp = this.shower.position; this.stream.position.copy(sp).add(V(0, -0.08, 0));
      if (Math.random() < 0.4) sfx.spray();
      for (let i = 0; i < 3; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), new THREE.MeshBasicMaterial({ color: 0x5bc0eb })); d.position.copy(sp).add(V(rnd(-0.12, 0.12), -0.1, rnd(-0.12, 0.12))); d.userData.v = V(rnd(-0.4, 0.4), -4, rnd(-0.3, 0.3)); this.scene.add(d); this.drops.push(d); }
      this.drops = this.drops.filter(d => { d.userData.v.y -= 9 * dt; d.position.addScaledVector(d.userData.v, dt); if (d.position.y < 0.42) { this.scene.remove(d); return false; } return true; });
      // rinse the foam that sits below the shower head
      const pet = app.pet; const c = pet.worldCenter(); let near = false; const tmp = V(0, 0, 0);
      if (Math.abs(sp.x - c.x) < 1.3 && sp.y > c.y) {
        near = true; pet.lidT = 0.7; pet.happyT = 1;
        this.foam = this.foam.filter(f => { f.getWorldPosition(tmp); if (Math.abs(tmp.x - sp.x) < 0.6 && tmp.y < sp.y) { pet.unstick(f); if (Math.random() < 0.3) sfx.bubble(); return false; } return true; });
        if (Math.random() < 0.3) this.fx.burst(V(sp.x + rnd(-0.3, 0.3), c.y + 0.6, c.z + 0.5), 'puff', 1);
      }
      if (!near) pet.lidT = 0;
    }
  }
}

/* ================= DRESS UP ================= */
export class Dress extends Game {
  constructor(d) {
    super(d);
    const wp = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#ffe9f2'; x.fillRect(0, 0, w, h); x.fillStyle = '#ffd1e3'; for (let i = 0; i < 4; i++) x.fillRect(i * 64, 0, 28, h); });
    this.lights({ bg: 0xffe9f2, hemi: 1.25, sun: 1.7 });
    room(this, wp, 0xf6d9b8);
    this.cam = { pos: V(0, 2.5, 7.4), look: V(0, 1.15, 0), fov: 36 };
    this.petAt = [0, 0.3];
    // stage + spotlight disc
    const st = withOutline(new THREE.CylinderGeometry(1.3, 1.4, 0.2, 40), toon(0xff8fb8, { rim: 0.3 }), 0xb0506e, 0.02); st.position.y = -0.1; st.receiveShadow = true; this.scene.add(st);
    this.world.bounds = [-0.3, 0.3, 0, 0.6];
    // racks of outfits
    this.items = [];
    const keys = Object.keys(OUTFITS); const half = Math.ceil(keys.length / 2);
    keys.forEach((k, i) => {
      const left = i < half, j = left ? i : i - half, col = j % 2, row = Math.floor(j / 2);
      const x = left ? -3.05 + col * 0.95 : 2.1 + col * 0.95, y = 2.55 - row * 0.68;
      const shelf = withOutline(new RoundedBoxGeometry(0.85, 0.06, 0.55, 2, 0.02), toon(0xffffff), 0xb0506e, 0.012); shelf.position.set(x, y - 0.3, 0.1); this.scene.add(shelf);
      const has = app.owned ? app.owned(k) : true;
      const it = outfit(k); it.position.set(x, y - 0.12, 0.2); it.scale.setScalar(0.62); this.scene.add(it);
      if (!has) { // a shadow of the prize still to win
        it.traverse(o => { if (o.isMesh) { o.material = new THREE.MeshBasicMaterial({ color: 0x8a7fa8, transparent: true, opacity: 0.55 }); o.castShadow = false; } });
        const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: lockTex(), depthTest: false })); q.scale.setScalar(0.26); q.position.set(x + 0.28, y - 0.02, 0.5); q.renderOrder = 5; this.scene.add(q);
      }
      const hit = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); it.add(hit); hit.scale.setScalar(1 / 0.62);
      const home = it.position.clone();
      if (has) this.draggable(it, { z: 1.2, onDrop: (dd, p) => this.tryWear(k, it, home) });
      else this.tappable(it, () => { sfx.wrong(); this.wobble(it); this.say(`Finish a challenge to win the ${OUTFITS[k].name}!`).catch(() => { }); });
      this.items.push(it);
    });
    // camera prop to take a photo
    const cam = new THREE.Group(); const b = withOutline(new RoundedBoxGeometry(0.6, 0.4, 0.3, 2, 0.06), toon(0x3a3950), 0x111111, 0.02); const l = withOutline(new THREE.CylinderGeometry(0.13, 0.13, 0.15, 20), toon(0x5bc0eb, { rim: 0.8 }), 0x111111, 0.015); l.rotation.x = Math.PI / 2; l.position.z = 0.2; const fl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.05), toon(0xffd23f)); fl.position.set(0.18, 0.24, 0); cam.add(b, l, fl); shadowAll(cam);
    cam.position.set(1.7, 0.4, 1.6); cam.rotation.y = -0.4; this.scene.add(cam); this.camProp = cam;
    this.worn = Object.assign({}, app.S.outfit); this.changes = 0;
  }
  tryWear(k, it, home) {
    const pet = app.pet; const c = pet.worldCenter();
    if (it.position.distanceTo(c) > 1.6) return false;
    const slot = OUTFITS[k].slot; const [dir, off] = SLOT_DIR[slot];
    if (this.worn[slot] === k) { if (slot === 'back') pet.setCape(null); else pet.detach(slot); delete this.worn[slot]; }
    else { if (slot === 'back') pet.setCape(0x7c5cfa); else pet.attach(slot, outfit(k), dir, off); this.worn[slot] = k; }
    it.position.copy(home); it.userData.drag.back = false;
    sfx.sparkle(); this.fx.burst(c.clone().add(V(0, 0.9, 0.4)), 'sparkle', 10); pet.say(pick(['wow', 'happy', 'giggle'])); pet.cheer(0.7); pet.yawT = 0.0;
    this.changes++;
    const line = this.worn[slot] === k ? pick([`A ${OUTFITS[k].name}! So cool!`, `Bolo loves the ${OUTFITS[k].name}!`, `Looking great!`]) : 'Off it comes!';
    this.say(line).catch(() => { });
    return true;
  }
  async run() {
    const pet = app.pet; pet.look.set(0, 2, 8);
    const n = Object.keys(OUTFITS).filter(k => app.owned(k)).length;
    await this.say(n > 2 ? 'Wardrobe time! Drag clothes onto Bolo. Drag again to take them off.' : 'Wardrobe time! Drag clothes onto Bolo. Win challenges to fill the wardrobe with more.', { keep: true });
    await this.until(() => this.changes >= 2);
    this.wait(1600).then(() => this.say('When Bolo looks ready, tap the camera for a photo.', { keep: true })).catch(() => { });
    let snapped = false; this.tappable(this.camProp, () => { snapped = true; });
    await this.until(() => snapped);
    await this.say('Say cheese!'); pet.happyT = 1; pet.wave = 1.5; pet.look.set(1.7, 0.6, 1.6);
    await this.wait(400);
    const f = document.getElementById('flash'); f.style.opacity = 1; sfx.click(); setTimeout(() => f.style.opacity = 0, 180);
    app.S.outfit = Object.assign({}, this.worn); app.save();
    await this.wait(500); pet.cheer(1.1);
    await this.say('Beautiful! Bolo will wear this at home.');
    this.winTitle = 'Looking great!'; return 3;
  }
  exit() { super.exit(); app.wearOutfit && app.wearOutfit(); }
}

let LOCK = null;
function lockTex() { if (LOCK) return LOCK; LOCK = canvasTex(64, 64, (x) => { x.fillStyle = '#ffd23f'; x.strokeStyle = '#9a6b00'; x.lineWidth = 5; x.beginPath(); x.arc(32, 26, 12, Math.PI, 0); x.stroke(); x.fillRect(14, 26, 36, 28); x.strokeRect(14, 26, 36, 28); x.fillStyle = '#9a6b00'; x.beginPath(); x.arc(32, 38, 5, 0, 7); x.fill(); }); return LOCK; }

/* ================= PIZZA ================= */
export class Pizza extends Game {
  constructor(d) {
    super(d);
    this.lights({ bg: 0xfff1d6, hemi: 1.25, sun: 1.7 });
    room(this, tiles('#fff8e8', '#ffe2b0', 6), 0xd9b48a);
    this.cam = { pos: V(0, 3.9, 5.8), look: V(0, 0.75, 0.1), fov: 38 };
    this.petAt = [-0.2, -1.4]; this.world.bounds = [-0.4, 0.2, -1.5, -1.3];
    // counter
    const c = withOutline(new RoundedBoxGeometry(6.4, 0.58, 1.9, 2, 0.08), toon(0xf4f4f4, { rim: 0.2 }), 0x8a8aa0, 0.02); c.position.set(0, 0.29, 0.6); c.receiveShadow = true; this.scene.add(c);
    const top = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.08, 2.0), toon(0xc8894a, { rim: 0 })); top.position.set(0, 0.62, 0.6); top.receiveShadow = true; this.scene.add(top);
    // pizza base with paintable sauce
    this.pc = document.createElement('canvas'); this.pc.width = this.pc.height = 256; this.px = this.pc.getContext('2d');
    this.px.fillStyle = '#f6d9a0'; this.px.fillRect(0, 0, 256, 256);
    this.ptex = new THREE.CanvasTexture(this.pc); this.ptex.colorSpace = THREE.SRGBColorSpace;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.08, 48), [toon(0xe8b870), new THREE.MeshToonMaterial({ map: this.ptex }), toon(0xe8b870)]);
    const crust = withOutline(new THREE.TorusGeometry(0.85, 0.08, 10, 48), toon(0xe8b870, { rim: 0.3 }), 0x9a6234, 0.015); crust.rotation.x = Math.PI / 2; crust.position.y = 0.03;
    this.pizza = new THREE.Group(); this.pizza.add(base, crust); this.pizza.position.set(0, 0.7, 0.75); this.scene.add(this.pizza); this.base = base; this.crust = crust;
    this.cells = new Set(); this.toppings = [];
    // tools
    this.bottle = this.add(this.bottleMesh(), -2.4, 0.98, 0.9);
    this.cheese = this.add(this.bowl(0xffe27a, 'cheese'), -1.6, 0.68, 1.3);
    this.bowlA = this.add(this.bowl(0xffffff, 'pep'), 1.7, 0.68, 1.3);
    this.bowlB = this.add(this.bowl(0xffffff, 'mush'), 2.5, 0.68, 1.0);
    this.oven = this.add(this.ovenMesh(), 2.7, 0.66, -0.6);
  }
  bottleMesh() { const g = new THREE.Group(); const b = withOutline(new THREE.CylinderGeometry(0.15, 0.17, 0.5, 18), toon(0xe8334a, { rim: 0.5 }), 0x8a1f1a, 0.02); const c = withOutline(new THREE.ConeGeometry(0.15, 0.2, 18), toon(0xffffff), 0x8a8aa0, 0.015); c.position.y = 0.35; g.add(b, c); g.rotation.z = 0; shadowAll(g); return g; }
  bowl(col, kind) {
    const g = new THREE.Group();
    const b = withOutline(new THREE.SphereGeometry(0.34, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), toon(0x5bc0eb, { rim: 0.3, side: THREE.DoubleSide }), 0x1f6f9a, 0.015); b.rotation.x = 0; b.position.y = 0.3;
    g.add(b);
    for (let i = 0; i < 6; i++) { const t = this.topping(kind); t.position.set(rnd(-0.15, 0.15), 0.18 + i * 0.015, rnd(-0.12, 0.12)); t.rotation.y = rnd(0, 6); g.add(t); }
    shadowAll(g); g.userData.kind = kind; return g;
  }
  topping(kind) {
    if (kind === 'cheese') { const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.03), toon(0xffe27a)); return m; }
    if (kind === 'pep') { const m = withOutline(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 18), toon(0xd63a2f, { rim: 0.3 }), 0x7a1a10, 0.01); return m; }
    const g = new THREE.Group(); const cap = withOutline(new THREE.SphereGeometry(0.1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), toon(0xe8d8c0), 0x7a6040, 0.01); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.08, 10), toon(0xf4ead8)); st.position.y = -0.03; g.add(cap, st); return g;
  }
  ovenMesh() {
    const g = new THREE.Group(); const b = withOutline(new RoundedBoxGeometry(1.5, 1.1, 1.0, 2, 0.08), toon(0x5b5a7a, { rim: 0.3 }), 0x24233d, 0.02); b.position.y = 0.55;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.55), new THREE.MeshBasicMaterial({ color: 0x24233d })); win.position.set(0, 0.55, 0.51); this.ovenWin = win;
    const h = withOutline(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 8), toon(0xc8d4e0), 0x24233d, 0.01); h.rotation.z = Math.PI / 2; h.position.set(0, 0.95, 0.56);
    [-0.4, 0, 0.4].forEach(x => { const k = withOutline(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 12), toon(0xffd23f), 0x24233d, 0.01); k.rotation.x = Math.PI / 2; k.position.set(x, 1.0, 0.52); g.add(k); });
    g.add(b, win, h); shadowAll(g); return g;
  }
  pizzaUV() { const h = app.ray.intersectObject(this.base, false)[0]; if (!h || !h.uv) return null; const l = this.pizza.worldToLocal(h.point.clone()); if (l.y < 0.03) return null; return { x: l.x / 0.85, z: l.z / 0.85, u: h.uv.x, v: h.uv.y, p: h.point }; }
  paint(u) {
    const r = Math.hypot(u.x, u.z); if (r > 0.92) return;
    const X = u.u * 256, Y = (1 - u.v) * 256;
    const x = this.px; x.fillStyle = '#d63a2f'; x.beginPath(); x.arc(X, Y, 22, 0, Math.PI * 2); x.fill();
    x.fillStyle = 'rgba(160,30,20,.35)'; x.beginPath(); x.arc(X + rnd(-8, 8), Y + rnd(-8, 8), 8, 0, Math.PI * 2); x.fill();
    this.ptex.needsUpdate = true;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const cx = Math.floor((u.x + i * 0.06) * 8), cz = Math.floor((u.z + j * 0.06) * 8); if (Math.hypot(cx + 0.5, cz + 0.5) < 6.8) this.cells.add(cx + ',' + cz); }
    if (Math.random() < 0.3) sfx.scrub();
  }
  async run() {
    const pet = app.pet; pet.look.set(0, 1, 2);
    await this.say("Let's make a pizza for Bolo!");
    // sauce
    this.draggable(this.bottle, { plane: 'y', y: 0.98, lift: 0, onDown: () => this.tween(this.bottle, { rot: V(0, 0, 2.6) }, 0.25), onMove: () => { const u = this.pizzaUV(); if (u) this.paint(u); }, onDrop: () => { this.tween(this.bottle, { rot: V(0, 0, 0) }, 0.25); return false; } });
    await this.say('First the tomato sauce. Drag the red bottle all over the pizza.', { keep: true });
    await this.until(() => this.cells.size >= 95);
    this.undrag(this.bottle); this.bottle.userData.drag = null; this.tween(this.bottle, { pos: V(-2.4, 0.98, 0.9), rot: V(0, 0, 0) }, 0.4);
    pet.cheer(0.6); await this.say('Yummy red sauce! Now sprinkle the cheese.', { keep: true });
    // cheese
    let shreds = 0;
    this.draggable(this.cheese, { plane: 'y', y: 0.68, lift: 0.5, onMove: () => {
      const l = this.pizza.worldToLocal(this.cheese.position.clone()); if (Math.hypot(l.x, l.z) > 0.8 || Math.random() > 0.5) return;
      const s = this.topping('cheese'); s.position.set(l.x + rnd(-0.15, 0.15), 0.5, l.z + rnd(-0.15, 0.15)); s.rotation.y = rnd(0, 6); this.pizza.add(s); shreds++;
      this.tween(s, { y: 0.07 }, 0.35, 'lin'); this.toppings.push(s);
    } });
    await this.until(() => shreds >= 45);
    this.undrag(this.cheese); this.cheese.userData.drag = null; this.tween(this.cheese, { pos: V(-1.6, 0.68, 1.3) }, 0.4);
    // toppings with counting
    const plan = [['pep', this.bowlA, 'pepperoni', ri(2, 4)], ['mush', this.bowlB, 'mushrooms', ri(3, 5)]];
    let miss = 0;
    for (const [kind, bowl, name, n] of plan) {
      let count = 0;
      const sign = letterBlock(String(n), 0xf2a900, 0.6); sign.position.set(-1.9, 1.75, -0.7); this.scene.add(sign); this.pop(sign);
      await this.say(`Bolo wants ${NUMW[n]} ${name}. Drag ${NUMW[n]} ${name} onto the pizza.`, { keep: true, cap: `Put <b>${n}</b> ${name} on the pizza` });
      const spawn = () => {
        const t = this.topping(kind); const home = bowl.position.clone().add(V(0, 0.45, 0)); t.position.copy(home); t.scale.setScalar(1.4); this.scene.add(t);
        const hit = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); t.add(hit);
        this.draggable(t, { plane: 'y', y: 0.73, lift: 0.3, onDrop: (d, p) => {
          const l = this.pizza.worldToLocal(p.clone()); if (Math.hypot(l.x, l.z) > 0.8) { this.scene.remove(t); this.undrag(t); spawn(); return true; }
          if (count >= n) { sfx.wrong(); pet.say('no'); miss++; this.say(`That's ${NUMW[n]} already!`).catch(() => { }); this.scene.remove(t); this.undrag(t); spawn(); return true; }
          this.undrag(t); this.scene.remove(t); t.position.set(l.x, 0.35, l.z); t.scale.setScalar(1.1); this.pizza.add(t); this.tween(t, { y: 0.08 }, 0.25, 'lin'); this.toppings.push(t);
          count++; sfx.count(count); this.say(NUMW[count], { cap: `<b>${count}</b>` }).catch(() => { }); pet.nod();
          spawn(); return true;
        } });
      };
      spawn();
      await this.until(() => count >= n);
      await this.wait(700);
      this.drags.filter(d => d.obj.parent === this.scene && d.obj !== this.bottle).forEach(d => { this.scene.remove(d.obj); }); this.drags = [];
      this.tween(sign, { scale: 0.01 }, 0.3); setTimeout(() => this.scene.remove(sign), 350);
      pet.cheer(0.7); await this.say(`${pick(PRAISE)} ${NUMW[n]} ${name}!`);
    }
    // bake
    await this.say('Into the oven! Tap the oven to bake it.', { keep: true });
    let baked = false; this.tappable(this.oven, () => { baked = true; }); await this.until(() => baked); this.untap(this.oven);
    await this.tween(this.pizza, { pos: V(2.7, 1.23, -0.6), scale: 0.5 }, 0.8, 'inout');
    this.pizza.visible = false; sfx.sizzle();
    this.ovenWin.material.color.set(0xff8a3d); for (let i = 0; i < 6; i++) setTimeout(() => this.fx.burst(V(2.7, 1.9, -0.4), 'puff', 2), i * 300);
    await this.say('Sizzle sizzle... it is getting hot!');
    await this.wait(800);
    this.ovenWin.material.color.set(0x24233d); this.crust.userData.mesh.material.color.set(0xc8803a); this.toppings.forEach(t => { if (t.isMesh) t.scale.y = 0.4; });
    this.px.fillStyle = 'rgba(255,220,120,.55)'; this.px.fillRect(0, 0, 256, 256); this.ptex.needsUpdate = true;
    this.pizza.visible = true; sfx.ding();
    await this.tween(this.pizza, { pos: V(0, 0.7, 0.75), scale: 1 }, 0.8, 'inout');
    // eat
    await this.say('Ding! Pizza is ready!');
    await this.tween(this.pizza, { pos: pet.mouthWorld().add(V(0, -0.2, 0.7)), scale: 0.45 }, 0.7, 'inout');
    this.pizza.visible = false; pet.eat('cookie'); this.fx.burst(pet.mouthWorld(), 'crumb', 8, 'cookie');
    await this.wait(2600);
    await this.say('Bolo loves your pizza!');
    this.winTitle = 'Master chef!'; return this.stars(miss);
  }
}

/* ================= BRUSH TEETH ================= */
export class Teeth extends Game {
  constructor(d) {
    super(d);
    this.lights({ bg: 0xd6f1ff, hemi: 1.3, sun: 1.6 });
    room(this, tiles('#e8f7ff', '#bfe3f5'), 0xa8d8ea);
    this.petAt = [0, 0]; this.world.bounds = [-0.1, 0.1, -0.1, 0.1];
    this.cam = { pos: V(0, 1.25, 3.0), look: V(0, 0.95, 0), fov: 36 };
    const mirror = withOutline(new THREE.CircleGeometry(1.4, 40), new THREE.MeshToonMaterial({ color: 0xcfefff }), 0x6a8aa8, 0.04); mirror.position.set(0, 1.6, -2.9); this.scene.add(mirror);
    this.brush = this.add(model('toothbrush'), 0.85, 0.62, 1.0); this.brush.rotation.z = 0.3;
    this.cup = this.add(model('cup'), -0.95, 0.5, 0.8); this.cup.scale.setScalar(0.8);
    this.germs = []; this.foam = [];
  }
  addGerms() {
    const pet = app.pet; const open0 = pet.mouthG.open; this.added = [];
    const open = { add: (...o) => { o.forEach(c => { open0.add(c); this.added.push(c); }); } };
    // teeth
    for (let i = 0; i < 6; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.05, 0.03), toon(0xffffff, { rim: 0.4 })); t.position.set(-0.11 + i * 0.044, 0.085, 0.03); open.add(t); }
    for (let i = 0; i < 5; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.04, 0.03), toon(0xffffff, { rim: 0.4 })); t.position.set(-0.09 + i * 0.045, -0.085, 0.03); open.add(t); }
    const spots = [[-0.1, 0.07], [-0.03, 0.08], [0.05, 0.075], [0.11, 0.06], [-0.07, -0.08], [0.02, -0.085], [0.09, -0.075]];
    spots.forEach(([x, y]) => {
      const g = new THREE.Group();
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.026, 1), toon(0x7ad84a, { rim: 0.5 }));
      for (let k = 0; k < 6; k++) { const s = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.02, 4), toon(0x5aa83a)); const a = k / 6 * Math.PI * 2; s.position.set(Math.cos(a) * 0.026, Math.sin(a) * 0.026, 0); s.rotation.z = a - Math.PI / 2; g.add(s); }
      [-1, 1].forEach(s => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 4), new THREE.MeshBasicMaterial({ color: 0x24233d })); e.position.set(s * 0.01, 0.006, 0.024); g.add(e); });
      g.add(b); g.position.set(x, y, 0.05); g.userData.hp = 1; open.add(g); this.germs.push(g);
    });
  }
  cleanup() { const open = app.pet.mouthG.open; (this.added || []).forEach(c => open.remove(c)); this.added = []; this.foam.forEach(f => f.parent && f.parent.remove(f)); this.foam = []; }
  async run() {
    const pet = app.pet; this.addGerms(); pet.look.set(0, 1.2, 4);
    await this.say('Time to brush teeth! Bolo, open wide!');
    pet.mouthHold = 1; pet.mouthHoldW = 1.5; voice('wow', 1.3);
    await this.wait(500);
    await this.say('Oh! Germs! Drag the toothbrush to scrub them away. Brush up and down.', { keep: true });
    let strokes = 0, lastY = 0;
    this.draggable(this.brush, { z: 0.95, onDown: () => this.tween(this.brush, { rot: V(0, 0, -0.2) }, 0.2), onMove: (d, q, e) => {
      if (Math.abs(e.clientY - lastY) > 6) { strokes++; lastY = e.clientY; }
      const head = this.brush.localToWorld(V(0.38, 0.1, 0));
      for (const g of this.germs) {
        if (g.userData.hp <= 0) continue; const w = g.getWorldPosition(V());
        if (Math.hypot(w.x - head.x, w.y - head.y) < 0.16) {
          g.userData.hp -= 0.1; g.scale.setScalar(0.4 + g.userData.hp * 0.6); g.rotation.z += 0.4;
          if (Math.random() < 0.4) { const f = new THREE.Mesh(new THREE.SphereGeometry(rnd(0.012, 0.025), 8, 6), toon(0xffffff, { rim: 0.5 })); f.position.set(g.position.x + rnd(-0.03, 0.03), g.position.y + rnd(-0.02, 0.02), 0.06); pet.mouthG.open.add(f); this.foam.push(f); }
          if (Math.random() < 0.3) sfx.scrub();
          if (g.userData.hp <= 0) { g.visible = false; sfx.pop(); this.fx.burst(w, 'sparkle', 3); }
        }
      }
      pet.happyT = 0.5; pet.lagv.x += rnd(-0.2, 0.2);
    }, onDrop: () => { this.tween(this.brush, { rot: V(0, 0, 0.3) }, 0.2); return false; } });
    await this.until(() => this.germs.every(g => g.userData.hp <= 0));
    this.undrag(this.brush); this.brush.userData.drag = null; this.tween(this.brush, { pos: V(0.85, 0.62, 1.0), rot: V(0, 0, 0.3) }, 0.4);
    await this.say('All the germs are gone! Now rinse with water. Tap the cup.', { keep: true });
    let rinsed = false; this.tappable(this.cup, () => { rinsed = true; }); await this.until(() => rinsed); this.untap(this.cup);
    await this.tween(this.cup, { pos: pet.mouthWorld().add(V(0.15, -0.05, 0.35)), rot: V(0, 0, 0.9) }, 0.5);
    this.foam.forEach(f => f.parent && f.parent.remove(f)); this.foam = [];
    sfx.splash(); for (let i = 0; i < 8; i++) setTimeout(() => sfx.bubble(), i * 90);
    await this.wait(900); this.tween(this.cup, { pos: V(-0.95, 0.5, 0.8), rot: V(0, 0, 0) }, 0.4);
    pet.mouthHold = 0; await this.wait(300);
    pet.happyT = 1; sfx.sparkle(); this.fx.burst(pet.mouthWorld().add(V(0.1, 0.05, 0.2)), 'sparkle', 8);
    pet.cheer(0.8);
    await this.say('Sparkly teeth! Brush your teeth every morning and every night.');
    this.cleanup();
    this.winTitle = 'Sparkly teeth!'; return 3;
  }
  exit() { super.exit(); app.pet.mouthHold = 0; this.cleanup(); }
}
