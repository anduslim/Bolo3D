/* Action words: finish the jigsaw and the picture comes alive to act out the verb */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { app, V, PRAISE, shuffle } from './app.js';
import { Game } from './game.js';
import { model, FONT, shadowAll } from './gfx.js';
import { canvasTex } from './world.js';
import { toon, withOutline, rnd, pick, clamp } from './util.js';
import { sfx } from './audio.js';
import { meadow } from './games_learn.js';

const OL = (geo, col, oc, t = 0.02) => withOutline(geo, toon(col, { rim: 0.4 }), oc, t);
function eyes(g, x, y, z, s = 0.05, gap = 0.09) {
  const out = [];
  [-1, 1].forEach(k => { const w = new THREE.Mesh(new THREE.SphereGeometry(s, 12, 10), toon(0xffffff, { rim: 0 })); w.position.set(x + k * gap, y, z); const p = new THREE.Mesh(new THREE.SphereGeometry(s * 0.55, 10, 8), toon(0x24233d, { rim: 0 })); p.position.set(0, 0, s * 0.6); w.add(p); g.add(w); out.push(w); });
  return out;
}
/* original little characters built from simple shapes */
function piglet() {
  const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
  const b = OL(new THREE.SphereGeometry(0.42, 24, 18), 0xffa3c0, 0xb0506e); b.scale.set(1.0, 0.95, 0.9); b.position.y = 0.5; body.add(b);
  const head = model('pig'); head.scale.setScalar(1.05); head.position.set(0, 1.08, 0.08); body.add(head);
  const legs = []; [[-0.2, 0.18], [0.2, 0.18], [-0.2, -0.16], [0.2, -0.16]].forEach(([x, z]) => { const l = OL(new THREE.CylinderGeometry(0.08, 0.09, 0.22, 10), 0xff85a8, 0xb0506e, 0.012); l.position.set(x, 0.11, z); body.add(l); legs.push(l); });
  const tail = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 6, 12, 5), toon(0xff85a8)); tail.position.set(0, 0.55, -0.4); body.add(tail);
  shadowAll(g); g.userData = { body, head, legs }; return g;
}
function frog() {
  const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
  const b = OL(new THREE.SphereGeometry(0.38, 24, 16), 0x5fd068, 0x24803a); b.scale.set(1.15, 0.8, 1); b.position.y = 0.32; body.add(b);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), toon(0xd8f7b0, { rim: 0 })); belly.scale.set(1, 0.7, 0.6); belly.position.set(0, 0.28, 0.2); body.add(belly);
  const ey = eyes(body, 0, 0.62, 0.12, 0.09, 0.17);
  const sm = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.02, 6, 16, Math.PI), toon(0x1f5a2a)); sm.rotation.z = Math.PI; sm.position.set(0, 0.4, 0.36); body.add(sm);
  const legs = []; [-1, 1].forEach(k => { const l = OL(new THREE.SphereGeometry(0.15, 12, 10), 0x4cbf5b, 0x24803a, 0.012); l.scale.set(1.3, 0.6, 1.4); l.position.set(k * 0.36, 0.08, -0.05); body.add(l); legs.push(l); });
  shadowAll(g); g.userData = { body, legs, eyes: ey }; return g;
}
function zzz(txt, col = '#ffffff') {
  const tex = canvasTex(128, 128, x => { x.font = `800 96px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 10; x.strokeStyle = '#3b2a8a'; x.strokeText(txt, 64, 68); x.fillStyle = col; x.fillText(txt, 64, 68); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); s.scale.setScalar(0.45); return s;
}

/* each verb is a tiny 3D stage with its own camera; update(t) plays the action, poster time is t = 0 */
export const VERBS = {
  jump: { say: 'The frog can jump!', bolo: 'hop' },
  eat: { say: 'The piglet likes to eat!', bolo: 'eat' },
  fly: { say: 'The bird can fly!', bolo: 'cheer' },
  swim: { say: 'The fish can swim!', bolo: 'nod' },
  scare: { say: 'Boo! The snake can scare the piglet!', bolo: 'sad' },
  sleep: { say: 'Shh. The piglet is going to sleep.', bolo: 'sleep' }
};
export function verbStage(verb) {
  const sc = new THREE.Scene();
  const night = verb === 'sleep';
  sc.background = new THREE.Color(night ? 0x2b2a6b : 0xbfe8ff);
  sc.add(new THREE.HemisphereLight(0xffffff, 0xc8b89a, night ? 0.75 : 1.3));
  const sun = new THREE.DirectionalLight(night ? 0xb8c4ff : 0xfff4e0, night ? 0.9 : 1.7); sun.position.set(3, 6, 5); sc.add(sun);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(30, 14), new THREE.MeshBasicMaterial({ map: canvasTex(4, 128, (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, night ? '#1d1b55' : '#7cc8ff'); gr.addColorStop(1, night ? '#5a4fa8' : '#eaf8ff'); x.fillStyle = gr; x.fillRect(0, 0, w, h); }) })); sky.position.set(0, 4, -6); sc.add(sky);
  const water = verb === 'swim';
  const gnd = new THREE.Mesh(new THREE.CircleGeometry(9, 40), toon(night ? 0x4c8a5a : 0x8fdc6f, { rim: 0 })); gnd.rotation.x = -Math.PI / 2; sc.add(gnd);
  [[-4, -4, 2.2, 0x7fd06a], [3.5, -4.5, 2.6, 0x76c862]].forEach(([x, z, r, c]) => { const h = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 12), toon(night ? 0x3d7a4c : c, { rim: 0 })); h.scale.y = 0.5; h.position.set(x, 0, z); sc.add(h); });
  const cam = new THREE.PerspectiveCamera(34, 1.5, 0.1, 60); cam.position.set(0, 1.5, 6.2); cam.lookAt(0, 0.8, 0);
  let update = () => { };
  if (verb === 'jump') {
    const f = frog(); f.position.set(-1.4, 0, 0.3); f.rotation.y = 0.9; sc.add(f);
    const log = OL(new THREE.CylinderGeometry(0.3, 0.3, 1.6, 18), 0xa86a3a, 0x5a3410); log.rotation.x = Math.PI / 2; log.position.set(0, 0.3, 0.2); sc.add(log);
    const t = model('tree'); t.scale.setScalar(2); t.position.set(2.4, 1, -1.6); sc.add(t);
    update = (tt) => { const k = (tt * 0.55) % 2; const dir = k < 1 ? 1 : -1; const u = k < 1 ? k : k - 1; const s = clamp(u * 1.5, 0, 1); const x = -1.4 * dir + 2.8 * dir * s; f.position.x = x; f.position.y = Math.sin(s * Math.PI) * 1.4; f.rotation.y = dir * 0.9; f.userData.body.scale.y = s > 0 && s < 1 ? 1.15 : 1 - Math.max(0, Math.sin(u * 20)) * 0.08; f.userData.legs.forEach(l => l.scale.z = s > 0 && s < 1 ? 2.0 : 1.4); };
  }
  if (verb === 'eat') {
    const p = piglet(); p.position.set(-0.5, 0, 0); p.rotation.y = 0.6; sc.add(p);
    const tb = OL(new RoundedBoxGeometry(1.4, 0.5, 1.0, 2, 0.05), 0xd99a5a, 0x6a4020); tb.position.set(0.9, 0.25, 0.3); sc.add(tb);
    const pz = model('pizza'); pz.scale.setScalar(1.6); pz.position.set(0.75, 0.62, 0.35); sc.add(pz);
    update = (tt) => { const k = tt % 4.5; const bites = Math.min(4, Math.floor(k / 0.9)); pz.scale.setScalar(Math.max(0.01, 1.6 * (1 - bites / 4))); const ph = (k % 0.9) / 0.9; p.userData.body.rotation.x = ph < 0.3 ? ph * 1.2 : 0.36 * (1 - (ph - 0.3) / 0.7); p.userData.head.scale.y = 1.05 + Math.sin(tt * 18) * 0.04 * (k < 3.6 ? 1 : 0); if (k > 3.6) p.userData.body.position.y = Math.abs(Math.sin(tt * 8)) * 0.12; else p.userData.body.position.y = 0; };
  }
  if (verb === 'fly') {
    const b = model('bird'); b.scale.setScalar(2.0); sc.add(b);
    [[-2.4, 2.6], [1.2, 3.1], [2.8, 2.3]].forEach(([x, y]) => { const c = new THREE.Group(); for (let k = 0; k < 3; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.32 + k * 0.05, 12, 8), toon(0xffffff, { rim: 0 })); s.position.x = k * 0.4; c.add(s); } c.position.set(x, y, -2); sc.add(c); });
    const t = model('tree'); t.scale.setScalar(2.2); t.position.set(-2.4, 1.1, -1); sc.add(t);
    update = (tt) => { const a = tt * 0.9; b.position.set(Math.sin(a) * 1.8, 1.8 + Math.sin(a * 2) * 0.45, Math.cos(a) * 0.6); b.rotation.y = Math.cos(a) > 0 ? 0 : Math.PI; b.rotation.z = Math.cos(a * 2) * 0.25; if (b.userData.wing) { b.userData.wing.rotation.x = Math.sin(tt * 18) * 0.9; } };
  }
  if (verb === 'swim') {
    const pond = new THREE.Mesh(new THREE.CircleGeometry(1, 40), toon(0x5bc0eb, { rim: 0, emissive: 0x0a3050 })); pond.rotation.x = -Math.PI / 2; pond.scale.set(3.2, 1.8, 1); pond.position.set(0, 0.02, 0.2); sc.add(pond);
    const f = model('fish'); f.scale.setScalar(1.9); sc.add(f);
    const ripples = []; for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.25, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true })); r.rotation.x = -Math.PI / 2; sc.add(r); ripples.push(r); }
    update = (tt) => { const a = tt * 0.8; f.position.set(Math.sin(a) * 2.0, 0.25 + Math.sin(tt * 3) * 0.06, 0.2 + Math.cos(a) * 0.7); f.rotation.y = Math.atan2(Math.cos(a) * 2.0, -Math.sin(a) * 0.7) - Math.PI / 2; f.rotation.z = Math.sin(tt * 10) * 0.12; if (f.userData.swim) f.userData.swim.rotation.y = Math.sin(tt * 14) * 0.6; ripples.forEach((r, i) => { const k = (tt * 0.7 + i / 3) % 1; r.scale.setScalar(0.5 + k * 3); r.material.opacity = (1 - k) * 0.7; r.position.set(Math.sin(a - i * 0.4) * 2, 0.04, 0.2 + Math.cos(a - i * 0.4) * 0.7); }); };
  }
  if (verb === 'scare') {
    const p = piglet(); p.position.set(-0.9, 0, 0.4); p.rotation.y = 0.7; sc.add(p);
    const rock = OL(new THREE.DodecahedronGeometry(0.75, 0), 0xb8b2a6, 0x5f5a50); rock.scale.set(1.1, 0.85, 0.8); rock.position.set(0.9, 0.5, -0.1); sc.add(rock);
    const sn = model('snake'); sn.scale.setScalar(2.0); sn.rotation.y = Math.PI; sn.position.set(1.0, -0.6, -0.4); sc.add(sn);
    const boo = zzz('BOO!', '#ffd23f'); boo.scale.set(1.2, 1.2, 1); boo.position.set(1.2, 2.2, 0); boo.visible = false; sc.add(boo);
    const ex = zzz('!', '#ff5c8a'); ex.position.set(-0.9, 1.9, 0.6); ex.visible = false; sc.add(ex);
    update = (tt) => { const k = tt % 5; const up = clamp((k - 0.8) / 0.25, 0, 1) * (k < 3.8 ? 1 : clamp(1 - (k - 3.8) / 0.4, 0, 1)); sn.position.y = -0.6 + up * 1.4; boo.visible = k > 1.0 && k < 2.6; if (boo.visible) boo.scale.setScalar(1.0 + Math.sin(k * 30) * 0.05);
      const jump = clamp((k - 1.05) / 0.5, 0, 1); p.position.y = Math.sin(jump * Math.PI) * 0.8 * (k < 1.6 ? 1 : 0); p.position.x = -0.9 - Math.min(1, Math.max(0, (k - 1.05) / 0.6)) * 0.5 * (k < 3.8 ? 1 : clamp(1 - (k - 3.8), 0, 1));
      p.rotation.z = k > 1.6 && k < 3.8 ? Math.min(1.3, (k - 1.6) * 4) : (k >= 3.8 ? Math.max(0, 1.3 - (k - 3.8) * 2) : 0); ex.visible = k > 1.05 && k < 2.4; };
  }
  if (verb === 'sleep') {
    const bed = OL(new RoundedBoxGeometry(2.0, 0.3, 1.2, 2, 0.08), 0x9b8cff, 0x3b2a8a); bed.position.set(0, 0.15, 0.2); sc.add(bed);
    const pil = OL(new RoundedBoxGeometry(0.6, 0.18, 0.5, 2, 0.08), 0xffffff, 0x8a8aa0, 0.012); pil.position.set(-0.6, 0.38, 0.2); sc.add(pil);
    const p = piglet(); p.position.set(0.05, 0.3, 0.2); p.rotation.set(0, 0, 1.4); sc.add(p);
    const moon = model('moon'); moon.scale.setScalar(1.6); moon.position.set(2.2, 2.6, -2.5); sc.add(moon);
    for (let i = 0; i < 14; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), new THREE.MeshBasicMaterial({ color: 0xfff6b0 })); s.position.set(rnd(-4, 4), rnd(1.8, 4.2), -4); sc.add(s); }
    const zs = [zzz('z'), zzz('z'), zzz('Z')]; zs.forEach(z => sc.add(z));
    update = (tt) => { p.userData.body.scale.set(1, 1 + Math.sin(tt * 2) * 0.04, 1); zs.forEach((z, i) => { const k = (tt * 0.4 + i / 3) % 1; z.position.set(-0.2 + k * 0.9, 1.3 + k * 1.5, 0.3); z.material.opacity = 1 - k; z.scale.setScalar(0.25 + k * 0.4); }); };
  }
  sc.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  return { sc, cam, update };
}
/* a live picture: renders a verb stage into a texture each frame */
export function livePic(verb, w = 768, h = 512) {
  const st = verbStage(verb); const rt = new THREE.WebGLRenderTarget(w, h, { samples: 4 }); rt.texture.colorSpace = THREE.SRGBColorSpace;
  st.update(0.001); let t = 0; const pic = { rt, st, live: false, verb,
    render(dt) { if (pic.live) { t += dt; st.update(t); } const r = app.renderer; const prev = r.getRenderTarget(); r.setRenderTarget(rt); r.render(st.sc, st.cam); r.setRenderTarget(prev); },
    dispose() { rt.dispose(); } };
  return pic;
}

/* jigsaw piece outline with tabs: s = +1 knob out, -1 knob in, 0 flat */
function edgePts(P0, P1, n, s, L, out) {
  const at = (u, v) => out.push(new THREE.Vector2(P0.x + (P1.x - P0.x) * u + n.x * v * L, P0.y + (P1.y - P0.y) * u + n.y * v * L));
  at(0, 0); if (!s) return;
  at(0.38, 0);
  for (let k = 0; k <= 18; k++) { const th = (200 - k * 220 / 18) * Math.PI / 180; at(0.5 + 0.15 * Math.cos(th), s * (0.14 + 0.15 * Math.sin(th))); }
  at(0.62, 0);
}
function pieceShape(w, h, sb, sr, st, sl) {
  const pts = []; const L = Math.min(w, h);
  const A = new THREE.Vector2(-w / 2, -h / 2), B = new THREE.Vector2(w / 2, -h / 2), C = new THREE.Vector2(w / 2, h / 2), D = new THREE.Vector2(-w / 2, h / 2);
  edgePts(A, B, { x: 0, y: -1 }, sb, L, pts); edgePts(B, C, { x: 1, y: 0 }, sr, L, pts); edgePts(C, D, { x: 0, y: 1 }, st, L, pts); edgePts(D, A, { x: -1, y: 0 }, sl, L, pts);
  return new THREE.Shape(pts);
}

/* ================= VERB PUZZLE ================= */
export class Puzzle extends Game {
  constructor(d) {
    super(d); meadow(this, { top: '#ffb35c', bottom: '#ffe3b8', grass: 0x9bd46a, trees: false });
    this.cam = { pos: V(0.6, 2.35, 9.2), look: V(0.6, 2.35, 0), fov: 38 };
    this.petAt = [-3.9, -0.2]; this.world.bounds = [-4.1, -3.7, -0.4, 0];
    const beam = OL(new RoundedBoxGeometry(9.6, 0.42, 0.4, 2, 0.08), 0x8a4a2a, 0x4a2410); beam.position.set(0.9, 5.15, -0.3); this.scene.add(beam);
    this.W = 3.6; this.H = 2.4; this.C = V(0.9, 1.9, 0);
    const frame = OL(new RoundedBoxGeometry(this.W + 0.36, this.H + 0.36, 0.16, 3, 0.1), 0xc9874a, 0x6a4020); frame.position.copy(this.C).add(V(0, 0, -0.14)); this.scene.add(frame);
    this.pics = [];
  }
  exit() { super.exit(); this.pics.forEach(p => p.dispose()); }
  tick(dt, t) {
    this.pics.forEach(p => p.render(dt));
    (this.pieces || []).forEach(p => { if (!p.userData.placed && !(p.userData.drag && p.userData.drag.held)) p.rotation.z = p.userData.rz + Math.sin(t * 1.6 + p.userData.ph) * 0.06; });
  }
  async run() {
    const pet = app.pet; let miss = 0; const verbs = (this.def.opt && this.def.opt.verbs) || ['jump', 'eat'];
    await this.say("Action words tell us what someone is doing. Finish the puzzle to see the action!");
    for (let r = 0; r < verbs.length; r++) {
      const verb = verbs[r]; app.setRounds(r, verbs.length);
      const pic = livePic(verb); this.pics.push(pic); pic.render(0);
      const ghost = new THREE.Mesh(new THREE.PlaneGeometry(this.W, this.H), new THREE.MeshBasicMaterial({ map: pic.rt.texture, transparent: true, opacity: 0.22 })); ghost.position.copy(this.C).add(V(0, 0, -0.04)); this.scene.add(ghost);
      // cut into a 3 x 2 jigsaw
      const cols = 3, rows = 2, cw = this.W / cols, ch = this.H / rows;
      const hE = Array.from({ length: cols }, () => pick([1, -1])); const vE = Array.from({ length: rows }, () => [pick([1, -1]), pick([1, -1])]);
      const lines = new THREE.Group(); this.scene.add(lines);
      const pieces = []; const homes = shuffle([-3.1, -1.55, 0, 1.55, 3.1, 4.65]);
      for (let rr = 0; rr < rows; rr++) for (let cc = 0; cc < cols; cc++) {
        const sb = rr === 0 ? 0 : -hE[cc], st = rr === rows - 1 ? 0 : hE[cc];
        const sl = cc === 0 ? 0 : -vE[rr][cc - 1], sr = cc === cols - 1 ? 0 : vE[rr][cc];
        const shape = pieceShape(cw, ch, sb, sr, st, sl);
        const cx = -this.W / 2 + cw * (cc + 0.5), cy = -this.H / 2 + ch * (rr + 0.5);
        const face = new THREE.ShapeGeometry(shape, 8); const pos = face.attributes.position; const uv = face.attributes.uv;
        for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + cx + this.W / 2) / this.W, (pos.getY(i) + cy + this.H / 2) / this.H);
        const g = new THREE.Group();
        const fm = new THREE.Mesh(face, new THREE.MeshBasicMaterial({ map: pic.rt.texture })); fm.position.z = 0.051; g.add(fm);
        const back = withOutline(new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false, curveSegments: 8 }), toon(0xf5e6c8, { rim: 0.2 }), 0x5a3a20, 0.018); g.add(back); g.userData.back = back;
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 6), toon(0xe8c690)); g.add(rope); g.userData.rope = rope;
        // faint outline of the slot on the board
        const ln = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(shape.getPoints(6).map(p => new THREE.Vector3(p.x + cx, p.y + cy, 0))), new THREE.LineBasicMaterial({ color: 0x6a4020, transparent: true, opacity: 0.6 })); ln.position.copy(this.C).add(V(0, 0, 0.0)); lines.add(ln);
        const hx = homes[pieces.length], hy = 4.05 + (pieces.length % 2) * 0.12;
        g.position.set(hx, hy, 0.25); g.userData.rz = rnd(-0.25, 0.25); g.userData.ph = rnd(0, 6); g.userData.slot = this.C.clone().add(V(cx, cy, 0.02));
        rope.position.set(0, ch / 2 + 0.5, 0); rope.scale.y = 1.0 + (5.0 - hy - ch / 2 - 0.5) * 0;
        this.scene.add(g); pieces.push(g); this.pop(g);
      }
      this.pieces = pieces; let placed = 0;
      await this.wait(500);
      await this.say(`This puzzle is about ${verb}. Drag the pieces into the frame.`, { keep: true, cap: `Action word: <b>${verb}</b>` });
      pieces.forEach(g => this.draggable(g, { z: 0.35, onDown: () => { g.userData.rope.visible = false; g.rotation.z = 0; }, onDrop: (d, p) => {
        if (Math.hypot(p.x - g.userData.slot.x, p.y - 0.15 - g.userData.slot.y) > 0.6) { miss += 0.25; sfx.wrong(); g.userData.rope.visible = true; return false; }
        this.undrag(g); g.userData.placed = true; this.tween(g, { pos: g.userData.slot, rot: V(0, 0, 0) }, 0.25, 'out'); sfx.right(); placed++;
        this.fx.burst(g.userData.slot.clone().add(V(0, 0, 0.3)), 'sparkle', 6); pet.nod(); pet.look.copy(g.userData.slot);
        return true;
      } }));
      this.target = () => pieces.find(p => !p.userData.placed);
      await this.until(() => placed === pieces.length); this.target = null;
      await this.wait(450);
      // the picture comes alive
      pieces.forEach(g => { g.userData.back.visible = false; }); lines.visible = false; ghost.visible = false;
      const full = new THREE.Mesh(new THREE.PlaneGeometry(this.W, this.H), new THREE.MeshBasicMaterial({ map: pic.rt.texture })); full.position.copy(this.C).add(V(0, 0, 0.08)); this.scene.add(full);
      pieces.forEach(g => this.scene.remove(g));
      sfx.tada(); this.fx.burst(this.C.clone().add(V(0, 0, 0.4)), 'star', 18); pic.live = true;
      const word = this.wordTag(verb); this.scene.add(word); this.pop(word, 1);
      await this.say(verb, { cap: `<b>${verb}</b>` });
      await this.wait(400);
      await this.say(VERBS[verb].say, { cap: `<b>${verb}</b>` });
      await this.boloDoes(verb);
      await this.say(`Can you ${verb} like Bolo? ${verb}!`, { cap: `<b>${verb}</b>` });
      await this.wait(1800);
      this.tween(full, { scale: 0.01 }, 0.35); this.tween(word, { scale: 0.01 }, 0.3); await this.wait(400);
      [full, word, ghost, lines].forEach(o => this.scene.remove(o)); this.pieces = [];
      pic.dispose(); this.pics = this.pics.filter(p => p !== pic);
    }
    app.setRounds(verbs.length, verbs.length);
    this.winTitle = 'Action hero!'; return this.stars(Math.round(miss), 1, 3);
  }
  wordTag(verb) {
    const tex = canvasTex(512, 160, x => { x.fillStyle = 'rgba(255,255,255,.96)'; x.beginPath(); x.roundRect(40, 20, 432, 120, 60); x.fill(); x.font = `800 84px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#2f7df6'; x.fillText(verb, 230, 86); x.fillStyle = '#5b5a7a'; x.beginPath(); x.moveTo(380, 70); x.lineTo(396, 70); x.lineTo(416, 54); x.lineTo(416, 118); x.lineTo(396, 102); x.lineTo(380, 102); x.fill(); });
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); sp.scale.set(2.2, 0.69, 1); sp.position.set(this.C.x, 0.28, 0.5);
    const hit = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.7), new THREE.MeshBasicMaterial({ visible: false })); sp.add(hit); hit.scale.set(1 / 2.2, 1 / 0.69, 1);
    this.tappable(sp, () => this.say(verb, { cap: `<b>${verb}</b>` }).catch(() => { }));
    return sp;
  }
  async boloDoes(verb) {
    const pet = app.pet; const k = VERBS[verb].bolo;
    if (k === 'hop') { pet.hopQ = [[-3.2, -0.2, 4], [-3.9, -0.2, 4]]; pet.setMode('hop'); }
    else if (k === 'eat') pet.eat('apple');
    else if (k === 'sleep') { pet.sleep(); await this.wait(2200); pet.wake(); }
    else if (k === 'sad') { pet.sad(); pet.sqv -= 2.5; }
    else if (k === 'cheer') pet.cheer(1.2);
    else pet.nod();
    await this.wait(1200);
  }
}
