/* Base for every 3D game: its own scene, lights, Bolo, drag-and-drop, tweens and a script runner */
import * as THREE from 'three';
import { app, V, $, ABORT, setRay, hitList, onPlaneZ, onPlaneY, say, caption } from './app.js';
import { FX, canvasTex } from './world.js';
import { toon, clamp, damp, rnd } from './util.js';
import { sfx, audioInit } from './audio.js';

const ease = { out: t => 1 - (1 - t) ** 3, inout: t => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, back: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, lin: t => t };

export class Game {
  constructor(def = {}) {
    this.def = def;
    this.scene = new THREE.Scene();
    this.fx = new FX(this.scene);
    this.world = { bounds: [-3, 3, -1.2, 1.2], fx: this.fx, ball: null };
    this.cam = { pos: V(0, 2.6, 8), look: V(0, 1.1, 0), fov: 34 };
    this.drags = []; this.taps = []; this.tweens = []; this.tickers = [];
    this.ptr = null; this.t = 0; this.petTouch = true;
    this.petAt = [0, 0.2];
  }
  /* ---------- scene helpers ---------- */
  lights(o = {}) {
    this.scene.background = new THREE.Color(o.bg || 0xbfe3ff);
    const hemi = new THREE.HemisphereLight(0xffffff, o.ground || 0xd8c6a8, o.hemi || 1.25); this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff4e0, o.sun || 1.8); sun.position.set(3, 8, 6); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); const c = sun.shadow.camera; c.left = -7; c.right = 7; c.top = 6; c.bottom = -4; c.near = 1; c.far = 25; sun.shadow.bias = -0.0008; sun.shadow.radius = 4;
    this.scene.add(sun); this.sunL = sun; this.hemiL = hemi;
    return this;
  }
  backdrop(top, bottom, z = -6) {
    const t = canvasTex(4, 256, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, top); g.addColorStop(1, bottom); x.fillStyle = g; x.fillRect(0, 0, w, h); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(60, 24), new THREE.MeshBasicMaterial({ map: t })); m.position.set(0, 6, z); this.scene.add(m); return m;
  }
  ground(color = 0x9be07a, y = 0, size = 40) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), toon(color, { rim: 0 })); m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; this.scene.add(m); return m;
  }
  add(o, x = 0, y = 0, z = 0) { o.position.set(x, y, z); this.scene.add(o); return o; }

  /* ---------- lifecycle ---------- */
  enter() {
    const pet = app.pet; pet.moveTo(this.scene); pet.stay = true; pet.root.scale.setScalar(1);
    pet.placeAt(this.petAt[0], this.petAt[1]); pet.look.set(0, 2, 9);
    this.tok = app.token;
  }
  exit() { this.alive = false; caption(null); }
  update(dt, t) {
    this.t += dt;
    app.pet.update(dt, t, this.world);
    this.fx.update(dt);
    this.tweens = this.tweens.filter(tw => tw.step(dt));
    this.tickers.forEach(f => f(dt, t));
    for (const d of this.drags) if (!d.held && d.back) { d.obj.position.lerp(d.home, 1 - Math.exp(-dt * 12)); if (d.obj.position.distanceTo(d.home) < 0.01) d.back = false; }
    if (this.tick) this.tick(dt, t);
  }

  /* ---------- script helpers (throw ABORT once the game is left) ---------- */
  check() { if (this.tok !== app.token) throw ABORT; }
  wait(ms) { return new Promise((res, rej) => setTimeout(() => this.tok === app.token ? res() : rej(ABORT), ms)); }
  until(fn, every = 80) { return new Promise((res, rej) => { const k = () => { if (this.tok !== app.token) return rej(ABORT); if (fn()) return res(); setTimeout(k, every); }; k(); }); }
  say(text, o) { return say(text, o); }
  tween(obj, to, dur = 0.5, e = 'out') {
    return new Promise(res => {
      const from = { pos: obj.position.clone(), scale: obj.scale.clone(), rot: obj.rotation.clone() };
      let k = 0; const E = ease[e] || ease.out;
      this.tweens.push({ step: dt => {
        k = Math.min(1, k + dt / dur); const q = E(k);
        if (to.pos) obj.position.lerpVectors(from.pos, to.pos, q);
        if (to.y !== undefined) obj.position.y = from.pos.y + (to.y - from.pos.y) * q;
        if (to.scale !== undefined) { const s = typeof to.scale === 'number' ? V(to.scale, to.scale, to.scale) : to.scale; obj.scale.lerpVectors(from.scale, s, q); }
        if (to.rot) { obj.rotation.x = from.rot.x + (to.rot.x - from.rot.x) * q; obj.rotation.y = from.rot.y + (to.rot.y - from.rot.y) * q; obj.rotation.z = from.rot.z + (to.rot.z - from.rot.z) * q; }
        if (to.arc) obj.position.y += Math.sin(q * Math.PI) * to.arc;
        if (k >= 1) { res(); return false; } return true;
      } });
    });
  }
  pop(obj, s = 1) { obj.scale.setScalar(0.01); return this.tween(obj, { scale: s }, 0.45, 'back'); }
  wobble(obj) { const r0 = obj.rotation.z; let k = 0; this.tweens.push({ step: dt => { k += dt; obj.rotation.z = r0 + Math.sin(k * 30) * 0.25 * Math.exp(-k * 5); return k < 0.8 || (obj.rotation.z = r0, false); } }); }
  bounce(obj, h = 0.4) { const y0 = obj.position.y; let k = 0; this.tweens.push({ step: dt => { k += dt / 0.45; obj.position.y = y0 + Math.sin(Math.min(1, k) * Math.PI) * h; return k < 1; } }); }

  /* ---------- input ---------- */
  draggable(obj, o = {}) {
    const d = Object.assign({ obj, home: obj.position.clone(), held: false, back: false, plane: 'z', z: obj.position.z, y: obj.position.y, lift: 0.25 }, o);
    obj.userData.drag = d; this.drags.push(d); return d;
  }
  undrag(obj) { this.drags = this.drags.filter(d => d.obj !== obj); }
  tappable(obj, fn) { obj.userData.tap = fn; this.taps.push(obj); return obj; }
  untap(obj) { this.taps = this.taps.filter(o => o !== obj); delete obj.userData.tap; }
  findOwner(o, key) { while (o) { if (o.userData && o.userData[key]) return o; o = o.parent; } return null; }
  dragPoint(d) { const p = d.plane === 'y' ? onPlaneY(d.y) : onPlaneZ(d.z); return p; }
  down(e) {
    audioInit(); setRay(e);
    const objs = [...this.drags.filter(d => !d.locked).map(d => d.obj), ...this.taps];
    const pet = app.pet;
    const h = hitList(objs.concat(this.petTouch ? [pet.body] : []));
    this.ptr = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: performance.now(), moved: 0, last: [] };
    if (!h) { if (this.onEmpty) this.onEmpty(e); return; }
    if (h.object === pet.body) { this.ptr.pet = h.point.clone(); if (this.onPetDown) this.onPetDown(h.point, e); return; }
    const dOwner = this.findOwner(h.object, 'drag');
    if (dOwner) {
      const d = dOwner.userData.drag; d.held = true; d.back = false; this.ptr.drag = d;
      d.grabOff = d.plane === 'y' ? V(0, 0, 0) : dOwner.position.clone().sub(this.dragPoint(d) || dOwner.position);
      if (d.onDown) d.onDown(d); sfx.pop(); return;
    }
    const tOwner = this.findOwner(h.object, 'tap'); if (tOwner) { this.ptr.tap = tOwner; this.ptr.tapPoint = h.point.clone(); }
  }
  move(e) {
    setRay(e);
    if (this.onHover) this.onHover(e);
    const p = this.ptr; if (!p || p.id !== e.pointerId) return;
    p.moved = Math.max(p.moved, Math.hypot(e.clientX - p.x0, e.clientY - p.y0));
    p.last.push({ t: performance.now(), x: e.clientX, y: e.clientY }); if (p.last.length > 8) p.last.shift();
    if (p.drag && !this.drags.includes(p.drag)) p.drag = null;
    if (p.drag) {
      const d = p.drag; const q = this.dragPoint(d); if (!q) return;
      if (d.plane === 'y') { q.add(d.grabOff); q.y = d.y + d.lift; } else { q.y += 0.15; }
      if (d.clamp) d.clamp(q);
      d.obj.position.lerp(q, 0.7);
      if (d.onMove) d.onMove(d, q, e);
    } else if (p.pet && this.onPetMove) this.onPetMove(e, p);
  }
  up(e) {
    const p = this.ptr; if (!p || p.id !== e.pointerId) return; this.ptr = null;
    if (p.drag && !this.drags.includes(p.drag)) { p.drag.held = false; return; }
    if (p.drag) {
      const d = p.drag; d.held = false;
      const ok = d.onDrop ? d.onDrop(d, d.obj.position.clone()) : false;
      if (!ok && !d.stay) d.back = true;
      return;
    }
    if (p.tap && p.moved < 24) { const fn = p.tap.userData.tap; if (fn) fn(p.tap, p.tapPoint); return; }
    if (p.pet && this.onPetUp) { this.onPetUp(p, e); return; }
    if (p.pet && p.moved < 24) app.pet.poke(p.pet, 0.8);
  }
}
export { ease };

/* ---------- shared pieces for many games ---------- */
import { model, letterBlock } from './gfx.js';
import { withOutline as WO } from './util.js';
export function pedestal(col = 0xffffff) {
  const g = new THREE.Group();
  const p = WO(new THREE.CylinderGeometry(0.42, 0.48, 0.3, 28), toon(col, { rim: 0.3 }), 0x5b5a7a, 0.02); p.position.y = 0.15;
  g.add(p); g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g;
}
/* show items on pedestals in a row and wait for the right tap; returns true if right first time */
Game.prototype.ask = async function (items, right, o = {}) {
  const n = items.length, gap = o.gap || 1.7, z = o.z === undefined ? 1.3 : o.z, y = o.y || 0;
  const peds = []; let first = true, solved = false; this.askRight = items[right];
  items.forEach((it, i) => {
    const x = (i - (n - 1) / 2) * gap + (o.x || 0);
    const ped = o.noPed ? null : this.add(pedestal(o.pedCol || 0xffffff), x, y, z);
    if (ped) { peds.push(ped); this.pop(ped); }
    it.position.set(x, y + (o.noPed ? 0.5 : 0.75), z); this.scene.add(it); this.pop(it, it.userData.s || 1);
    this.tappable(it, async () => {
      if (solved) return;
      if (i === right) {
        solved = true; sfx.right(); this.fx.burst(it.position.clone().add(V(0, 0.4, 0.3)), 'star', 10); this.bounce(it, 0.6); app.pet.cheer();
        if (o.onRight) o.onRight(it);
      } else {
        first = false; sfx.wrong(); this.wobble(it); app.pet.sad();
        if (o.onWrong) o.onWrong(i, it);
      }
    });
  });
  await this.until(() => solved);
  await this.wait(o.hold || 900);
  items.forEach(it => this.untap(it));
  if (!o.keep) { for (const it of items) this.tween(it, { scale: 0.01 }, 0.3); peds.forEach(p => this.tween(p, { scale: 0.01 }, 0.3)); await this.wait(320); items.forEach(it => this.scene.remove(it)); peds.forEach(p => this.scene.remove(p)); }
  return first;
};
Game.prototype.stars = function (miss, ok = 1, good = 3) { return miss <= ok ? 3 : miss <= good ? 2 : 1; };
