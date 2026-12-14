/* The adventure map: a 3D island path of lessons, games and hero checkpoints */
import * as THREE from 'three';
import { app, V, $, setRay, hitList, pn } from './app.js';
import { Game } from './game.js';
import { model, letterBlock, hanziTex, shapePiece, FONT, shadowAll } from './gfx.js';
import { canvasTex } from './world.js';
import { toon, withOutline, starGeo, clamp, rnd } from './util.js';
import { sfx } from './audio.js';

export const AREA = {
  ma: { name: 'Maths', col: '#f2a900' }, en: { name: 'English', col: '#2f7df6' }, zh: { name: 'Chinese', col: '#e2412f' },
  fo: { name: 'Focus', col: '#7c5cfa' }, ha: { name: 'Good habits', col: '#f26b3a' }, hf: { name: 'Habits and focus', col: '#7c5cfa' }, cp: { name: 'Checkpoint', col: '#3b2a8a' }, care: { name: 'Care', col: '#ff5c8a' }, mo: { name: 'Money', col: '#1fa37a' }
};
export const ACT = {
  M1: { area: 'ma', t: 'Count to 5', s: 'count', rounds: 3, icon: 'apple' },
  E1: { area: 'en', t: 'Letter sounds', s: 'letters', rounds: 3, icon: 'letter' },
  C1: { area: 'zh', t: 'Picture characters', s: 'zhpics', rounds: 4, icon: 'hanzi' },
  F1: { area: 'fo', t: 'Balloon breaths', s: 'breathe', rounds: 3, icon: 'balloon' },
  H1: { area: 'ha', t: 'Brush teeth', s: 'teeth', rounds: 0, icon: 'toothbrush' },
  M2: { area: 'ma', t: 'Feed Bolo', s: 'feed', rounds: 3, icon: 'strawberry' },
  E2: { area: 'en', t: 'Sound hunt', s: 'safari', rounds: 4, icon: 'snake' },
  C2: { area: 'zh', t: 'Lantern pop', s: 'lanterns', rounds: 4, icon: 'lantern' },
  CP1: { area: 'cp', t: 'Hero checkpoint', s: 'check', rounds: 5, icon: 'castle', evolveTo: 1 },
  M3: { area: 'ma', t: 'More or fewer', s: 'more', rounds: 3, icon: 'cookie' },
  E3: { area: 'en', t: 'Word rocket', s: 'rocket', rounds: 3, icon: 'rocket' },
  C3: { area: 'zh', t: 'Magic brush', s: 'brush', rounds: 3, icon: 'brush' },
  F2: { area: 'fo', t: 'Star catcher', s: 'stars', rounds: 0, icon: 'star' },
  M4: { area: 'ma', t: 'Shape train', s: 'shapes', rounds: 4, icon: 'shape' },
  CP2: { area: 'cp', t: 'Super checkpoint', s: 'check', rounds: 6, icon: 'castle', evolveTo: 2 },
  H2: { area: 'care', t: 'Bath time', s: 'bath', rounds: 0 },
  D1: { area: 'care', t: 'Dress up', s: 'dress', rounds: 0 },
  P1: { area: 'care', t: 'Pizza party', s: 'pizza', rounds: 0 },
  BK1: { area: 'mo', t: 'Star bank', s: 'bank', rounds: 3, icon: 'star' },
  SH1: { area: 'mo', t: 'Supermarket', s: 'shop', rounds: 3, icon: 'apple' },
  SH2: { area: 'mo', t: 'Toy shop', s: 'shop', rounds: 3, icon: 'balloon', opt: { toys: true } }
};
Object.values(ACT).forEach(a => a.col = AREA[a.area].col);
import { buildActs, TOPIC } from './curriculum.js';
import { unlocked } from './pin.js';
buildActs(ACT);
export const ORDER = ['M1', 'E1', 'C1', 'F1', 'H1', 'M2', 'E2', 'C2', 'CP1', 'M3', 'E3', 'C3', 'F2', 'M4', 'CP2'];

const blk = (txt, col, s, x = 0, y = 0, rz = 0) => { const b = letterBlock(txt, col, s); b.position.set(x, y, 0); b.rotation.z = rz; return b; };
const grp = (...a) => { const g = new THREE.Group(); a.forEach(o => g.add(o)); return g; };
const mdl = (k, s, x = 0, y = 0) => { const m = model(k); m.scale.multiplyScalar(s); m.position.set(x, y, 0); return m; };
function flower(c) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 6), toon(0x3a9a4a)); st.position.y = 0.15; const g = grp(st); for (let i = 0; i < 5; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), toon(c)); const a = i / 5 * Math.PI * 2; p.position.set(Math.cos(a) * 0.08, 0.32, Math.sin(a) * 0.08); g.add(p); } const ce = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), toon(0xffb62e)); ce.position.y = 0.33; g.add(ce); return g; }
function pine(c) { const g = new THREE.Group(); const tr = withOutline(new THREE.CylinderGeometry(0.1, 0.14, 0.5, 8), toon(0x8a5a2b), 0x4a2a10, 0.015); tr.position.y = 0.25; g.add(tr); [[0.75, 0.75, 0.55], [0.6, 0.65, 1.0], [0.42, 0.55, 1.4]].forEach(([r, h, y]) => { const c1 = withOutline(new THREE.ConeGeometry(r, h, 10), toon(c, { rim: 0.3 }), 0x14502a, 0.02); c1.position.y = y; g.add(c1); }); return g; }
function mushroom(c) { const st = withOutline(new THREE.CylinderGeometry(0.08, 0.1, 0.22, 10), toon(0xfff3df), 0x9a8060, 0.012); st.position.y = 0.11; const cap = withOutline(new THREE.SphereGeometry(0.2, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), toon(c, { rim: 0.4 }), 0x7a1a10, 0.015); cap.position.y = 0.2; const g = grp(st, cap); [[0.08, 0.32, 0.05], [-0.09, 0.3, 0.07], [0, 0.36, -0.08]].forEach(([x, y, z]) => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), toon(0xffffff)); d.position.set(x, y, z); g.add(d); }); return g; }
function cactus() { const m = toon(0x3fa35a, { rim: 0.3 }); const g = new THREE.Group(); const body = withOutline(new THREE.CapsuleGeometry(0.2, 0.9, 6, 12), m, 0x1f6033, 0.02); body.position.y = 0.6; g.add(body); [[-1, 0.55, 0.35], [1, 0.75, 0.28]].forEach(([s, y, h]) => { const arm = withOutline(new THREE.CapsuleGeometry(0.11, 0.22, 4, 10), m, 0x1f6033, 0.015); arm.rotation.z = s * Math.PI / 2; arm.position.set(s * 0.3, y, 0); const up = withOutline(new THREE.CapsuleGeometry(0.11, h, 4, 10), m, 0x1f6033, 0.015); up.position.set(s * 0.44, y + h / 2 + 0.05, 0); g.add(arm, up); }); const fl = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), toon(0xff5c8a)); fl.position.y = 1.18; g.add(fl); return g; }
function rock() { const r = withOutline(new THREE.DodecahedronGeometry(0.3, 0), toon(0xc98a52, { rim: 0.2 }), 0x7a4a20, 0.015); r.scale.y = 0.6; r.position.y = 0.12; r.rotation.y = rnd(0, 3); return grp(r); }

export function icon(kind) {
  if (kind === 'num110') return grp(blk('10', 0xf2a900, 0.42, -0.3, 0.06, 0.12), blk('100', 0xff7a3d, 0.46, 0.28, -0.02, -0.12));
  if (kind === 'tens') { const g = new THREE.Group(); const base = withOutline(new THREE.BoxGeometry(1.0, 0.16, 0.46), toon(0xc98a52), 0x6a4020, 0.015); g.add(base); for (let i = 0; i < 10; i++) { const a = model('apple'); a.scale.setScalar(0.4); a.position.set(-0.38 + (i % 5) * 0.19, 0.17, i < 5 ? -0.09 : 0.09); g.add(a); } g.add(blk('10', 0xf2a900, 0.34, 0, 0.55)); g.rotation.x = 0.35; return g; }
  if (kind === 'sub') return grp(mdl('apple', 0.8, -0.42, 0), blk('−', 0x2f7df6, 0.28, 0, 0.05), mdl('apple', 0.8, 0.42, 0));
  if (kind === 'num15') return grp(blk('1', 0xf2a900, 0.42, -0.24, 0.06, 0.12), blk('5', 0xff7a3d, 0.42, 0.24, -0.02, -0.12));
  if (kind === 'num610') return grp(blk('6', 0xf2a900, 0.42, -0.26, 0.06, 0.12), blk('10', 0xff7a3d, 0.42, 0.26, -0.02, -0.12));
  if (kind === 'num') return grp(blk('1', 0xf2a900, 0.36, -0.34, 0), blk('2', 0xff7a3d, 0.36, 0, 0.14), blk('3', 0xe8473b, 0.36, 0.34, 0));
  if (kind === 'abc') return grp(blk('a', 0x2f7df6, 0.36, -0.34, 0), blk('b', 0xe8473b, 0.36, 0, 0.14), blk('c', 0x3dbe6a, 0.36, 0.34, 0));
  if (kind === 'upper') return grp(blk('A', 0x2f7df6, 0.5, -0.2, 0.06, 0.1), blk('a', 0x35a7ff, 0.32, 0.3, -0.08, -0.12));
  if (kind === 'zhnum') return letterBlock('', 0xe2412f, 0.62, { tex: hanziTex('三', { size: 256 }), depth: 0.4 });
  if (kind === 'size') return grp(mdl('apple', 1.6, -0.18, -0.1), mdl('apple', 0.75, 0.4, -0.22));
  if (kind === 'pattern') return grp(mdl('apple', 0.8, -0.42, 0), mdl('banana', 0.8, 0, 0), mdl('apple', 0.8, 0.42, 0));
  if (kind === 'add') return grp(mdl('apple', 0.8, -0.42, 0), blk('+', 0xff5c8a, 0.28, 0, 0.05), mdl('apple', 0.8, 0.42, 0));
  if (kind === 'stones') { const g = new THREE.Group(); [[-0.38, -0.1], [0, 0.05], [0.38, -0.1]].forEach(([x, y], i) => { const st = withOutline(new THREE.CylinderGeometry(0.17, 0.2, 0.1, 18), toon([0xd8d2c4, 0xc9c2b2, 0xd8d2c4][i]), 0x6a6458, 0.012); st.position.set(x, y, 0); st.rotation.x = 0.9; g.add(st); }); g.add(blk('1', 0xf2a900, 0.22, -0.38, 0.12), blk('2', 0xf2a900, 0.22, 0, 0.27), blk('3', 0xf2a900, 0.22, 0.38, 0.12)); return g; }
  if (kind === 'hunt') { const st = shapePiece('star', 0.18); st.position.set(-0.12, 0.08, 0); const ring = withOutline(new THREE.TorusGeometry(0.22, 0.05, 10, 28), toon(0x5b5a7a), 0x24233d, 0.012); ring.position.set(0.12, -0.02, 0.1); const gl = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), new THREE.MeshBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.45 })); gl.position.copy(ring.position); const h = withOutline(new THREE.CylinderGeometry(0.045, 0.05, 0.36, 10), toon(0x9a6234), 0x5a3410, 0.012); h.position.set(0.36, -0.28, 0.1); h.rotation.z = 0.75; return grp(st, ring, gl, h); }
  if (kind === 'pen') { const g = new THREE.Group(); const b = withOutline(new THREE.CylinderGeometry(0.07, 0.07, 0.62, 6), toon(0xffc21f), 0x9a6b00, 0.014); const tip = withOutline(new THREE.ConeGeometry(0.07, 0.16, 6), toon(0xf4d3a0), 0x9a6b00, 0.012); tip.rotation.z = Math.PI; tip.position.y = -0.39; const lead = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.06, 6), toon(0x24233d)); lead.rotation.z = Math.PI; lead.position.y = -0.45; const er = withOutline(new THREE.CylinderGeometry(0.07, 0.07, 0.1, 12), toon(0xff8fb8), 0xb0506e, 0.012); er.position.y = 0.36; g.add(b, tip, lead, er); g.rotation.z = -0.7; g.position.x = 0.12; return grp(g, blk('a', 0x2f7df6, 0.3, -0.3, -0.12)); }
  if (kind === 'pennum') { const g = new THREE.Group(); const b = withOutline(new THREE.CylinderGeometry(0.07, 0.07, 0.62, 6), toon(0xffc21f), 0x9a6b00, 0.014); const tip = withOutline(new THREE.ConeGeometry(0.07, 0.16, 6), toon(0xf4d3a0), 0x9a6b00, 0.012); tip.rotation.z = Math.PI; tip.position.y = -0.39; const lead = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.06, 6), toon(0x24233d)); lead.rotation.z = Math.PI; lead.position.y = -0.45; const er = withOutline(new THREE.CylinderGeometry(0.07, 0.07, 0.1, 12), toon(0xff8fb8), 0xb0506e, 0.012); er.position.y = 0.36; g.add(b, tip, lead, er); g.rotation.z = -0.7; g.position.x = 0.12; return grp(g, blk('1', 0xf2a900, 0.3, -0.3, -0.12)); }
  if (kind === 'puzzle') { const sh = new THREE.Shape(); const r = 0.26; sh.moveTo(-r, -r); sh.lineTo(-0.07, -r); sh.absarc(0, -r, 0.07, Math.PI, 0, true); sh.lineTo(r, -r); sh.lineTo(r, -0.07); sh.absarc(r, 0, 0.08, -Math.PI / 2, Math.PI / 2, false); sh.lineTo(r, r); sh.lineTo(0.08, r); sh.absarc(0, r, 0.08, 0, Math.PI, false); sh.lineTo(-r, r); sh.lineTo(-r, -r);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }); geo.center(); const a = withOutline(geo, toon(0x3dbe6a, { rim: 0.4 }), 0x1f6f3a, 0.015); a.rotation.z = 0.2; a.position.x = -0.12; const b = withOutline(geo.clone(), toon(0xffb62e, { rim: 0.4 }), 0x9a6b00, 0.015); b.position.set(0.26, 0.12, -0.05); b.rotation.z = -0.4; return grp(a, b); }
  if (kind === 'letter') { const g = new THREE.Group(); const a = letterBlock('a', 0x2f7df6, 0.42); a.position.x = -0.22; const b = letterBlock('b', 0xe8473b, 0.42); b.position.set(0.22, 0.05, 0); b.rotation.z = -0.15; g.add(a, b); return g; }
  if (kind === 'hanzi') return letterBlock('', 0xe2412f, 0.62, { tex: hanziTex('山', { size: 256 }), depth: 0.4 });
  if (kind === 'lantern') { const g = new THREE.Group(); const b = withOutline(new THREE.SphereGeometry(0.3, 20, 14), toon(0xe8473b, { rim: 0.6, emissive: 0x501008 }), 0x7a1a10, 0.02); b.scale.y = 0.85; const t = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 16), toon(0xffcc33)); t.position.y = 0.27; const t2 = t.clone(); t2.position.y = -0.27; g.add(b, t, t2); return g; }
  if (kind === 'rocket') return rocketMesh(0.6);
  if (kind === 'brush') { const g = new THREE.Group(); const h = withOutline(new THREE.CylinderGeometry(0.04, 0.05, 0.7, 10), toon(0x9a6234), 0x5a3410, 0.015); const tip = withOutline(new THREE.ConeGeometry(0.08, 0.24, 12), toon(0x24233d), 0x000000, 0.012); tip.rotation.z = Math.PI; tip.position.y = -0.46; g.add(h, tip); g.rotation.z = 0.6; return g; }
  if (kind === 'star') { const s = withOutline(starGeo(0.3, 0.12), toon(0xffd23f, { rim: 0.7 }), 0x9a6b00, 0.02); return s; }
  if (kind === 'shape') { const g = new THREE.Group(); const a = shapePiece('triangle', 0.2); a.position.x = -0.2; const b = shapePiece('circle', 0.2); b.position.x = 0.22; g.add(a, b); return g; }
  return model(kind);
}
export function rocketMesh(s = 1) {
  const g = new THREE.Group();
  const pts = [[0.001, -0.5], [0.22, -0.45], [0.26, -0.1], [0.22, 0.25], [0.1, 0.48], [0.001, 0.56]].map(([a, b]) => new THREE.Vector2(a * s, b * s));
  const b = withOutline(new THREE.LatheGeometry(pts, 24), toon(0xf4f4ff, { rim: 0.4 }), 0x5a5a7a, 0.02);
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.105 * s, 0.17 * s, 0.14 * s, 20), toon(0xe8473b)); nose.position.y = 0.33 * s;
  const win = withOutline(new THREE.CylinderGeometry(0.08 * s, 0.08 * s, 0.03 * s, 20), toon(0x5bc0eb, { rim: 0.8 }), 0x2f5a8a, 0.012); win.rotation.x = Math.PI / 2; win.position.set(0, 0.08 * s, 0.24 * s);
  g.add(b, nose, win);
  for (let i = 0; i < 3; i++) { const f = withOutline(new THREE.BoxGeometry(0.04 * s, 0.24 * s, 0.18 * s), toon(0xe8473b), 0x8a1f1a, 0.012); const a = i / 3 * Math.PI * 2; f.position.set(Math.sin(a) * 0.26 * s, -0.38 * s, Math.cos(a) * 0.26 * s); f.rotation.y = a; g.add(f); }
  shadowAll(g); return g;
}
function padlock() {
  const g = new THREE.Group();
  const b = withOutline(new THREE.BoxGeometry(0.34, 0.28, 0.16), toon(0xb8bccc), 0x5b5a7a, 0.015);
  const s = withOutline(new THREE.TorusGeometry(0.11, 0.035, 8, 20, Math.PI), toon(0x9aa0b4), 0x5b5a7a, 0.012); s.position.y = 0.14;
  g.add(b, s); return g;
}
function label(txt, stars, col) {
  const W = 512, H = 160;
  const tex = canvasTex(W, H, (x) => {
    x.font = `800 54px ${FONT}`; const tw = Math.min(W - 20, x.measureText(txt).width + 60);
    x.fillStyle = 'rgba(255,255,255,.96)'; const X = (W - tw) / 2; x.beginPath(); x.roundRect(X, 8, tw, 76, 38); x.fill();
    x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, W / 2, 52, W - 60);
    if (stars !== null) for (let i = 0; i < 3; i++) {
      const cx = W / 2 + (i - 1) * 56, cy = 120; x.beginPath();
      for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 11 : 25; x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      x.closePath(); x.fillStyle = i < stars ? '#ffd23f' : 'rgba(255,255,255,.75)'; x.fill(); x.lineWidth = 4; x.strokeStyle = i < stars ? '#c98a00' : '#b8bccc'; x.stroke();
    }
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(2.4, 0.75, 1); return sp;
}

export class MapScene extends Game {
  constructor() {
    super({});
    this.cam = { pos: V(0, 4.6, 8.4), look: V(0, 0.5, 0.6), fov: 38 };
    this.lights({ bg: 0x9fdcff, hemi: 1.3, sun: 1.7, ground: 0x7cc46a });
    this.sunL.shadow.camera.left = -30; this.sunL.shadow.camera.right = 30; this.sunL.shadow.camera.top = 12; this.sunL.shadow.camera.bottom = -12; this.sunL.shadow.mapSize.set(2048, 1024);
    this.sky = this.backdrop('#7fcfff', '#dff5ff', -14); this.sky.scale.set(3, 1.4, 1);
    this.world.bounds = [-10, 50, -6, 6];
    this.petTouch = false;
    // island
    this.islMat = toon(0x8fdc6f, { rim: 0 }); this.sandMat = toon(0xffe2a0, { rim: 0 }); this.seaMat = toon(0x5bc0eb, { rim: 0 });
    const isl = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64), this.islMat); isl.scale.set(28, 0.6, 7.5); isl.position.set(16, -0.3, 0); isl.receiveShadow = true; this.scene.add(isl);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(200, 60), this.seaMat); sea.rotation.x = -Math.PI / 2; sea.position.y = -0.35; this.scene.add(sea);
    const sand = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64), this.sandMat); sand.scale.set(28.8, 0.56, 8.2); sand.position.set(16, -0.34, 0); this.scene.add(sand);
    this.stoneMat = toon(0xf4ead2, { rim: 0 }); this.nodes = [];
    this.clouds = [];
    for (let i = 0; i < 9; i++) { const c = new THREE.Group(); [[0, 0, 0.7], [0.7, -0.1, 0.55], [-0.7, -0.1, 0.5], [0.3, 0.3, 0.5]].forEach(([x, y, r]) => { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), toon(0xffffff, { rim: 0.2 })); s.position.set(x, y, 0); c.add(s); }); c.position.set(rnd(-6, 40), rnd(4, 6.5), rnd(-10, -6)); this.scene.add(c); this.clouds.push(c); }
    this.sceneryG = null; this.setScene('meadow');
    this.padG = new THREE.Group(); this.scene.add(this.padG);
    this.camX = 0; this.drag0 = null;
  }
  setScene(kind) {
    if (this.sceneKind === kind) return; this.sceneKind = kind;
    if (this.sceneryG) this.scene.remove(this.sceneryG);
    const g = new THREE.Group(); this.sceneryG = g; this.scene.add(g);
    const P = {
      meadow: { sky: ['#7fcfff', '#dff5ff'], bg: 0x9fdcff, grass: 0x8fdc6f, sand: 0xffe2a0, sea: 0x5bc0eb, stone: 0xf4ead2 },
      forest: { sky: ['#5fb8e8', '#cdeccf'], bg: 0x8fd0c8, grass: 0x4fa85a, sand: 0xc9a46a, sea: 0x3f9fc8, stone: 0xe6dcc4 },
      desert: { sky: ['#ffb86b', '#ffe9c2'], bg: 0xffd9a0, grass: 0xf2c66d, sand: 0xe8a85a, sea: 0x4fb8c8, stone: 0xfff1d6 }
    }[kind] || {};
    const t = canvasTex(4, 256, (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, P.sky[0]); gr.addColorStop(1, P.sky[1]); x.fillStyle = gr; x.fillRect(0, 0, w, h); });
    this.sky.material.map = t; this.sky.material.needsUpdate = true; this.scene.background = new THREE.Color(P.bg);
    this.islMat.color.setHex(P.grass); this.sandMat.color.setHex(P.sand); this.seaMat.color.setHex(P.sea); this.stoneMat.color.setHex(P.stone);
    const near = () => rnd(5.2, 6.6), far = () => -rnd(3.1, 5.5);
    const put = (o, x, y, z, sc) => { o.position.set(x, y, z); o.scale.setScalar(sc); g.add(o); shadowAll(o); return o; };
    if (kind === 'meadow') {
      for (let i = 0; i < 26; i++) { const side = i % 3 ? -1 : 1; put(model('tree'), rnd(-4, 40), 0.42, side > 0 ? near() : far(), side > 0 ? rnd(0.9, 1.3) : rnd(1.2, 2.1)); }
      for (let i = 0; i < 18; i++) { const f = flower([0xff5c8a, 0xffd23f, 0xffffff, 0x9b7bff][i % 4]); put(f, rnd(-4, 40), 0.32, i % 2 ? rnd(2.4, 3.2) : -rnd(2.4, 3.2), 1); }
      for (let i = 0; i < 6; i++) put(model('mountain'), -4 + i * 8 + rnd(-2, 2), 0.6, -9, rnd(4, 6));
    } else if (kind === 'forest') {
      for (let i = 0; i < 38; i++) { const side = i % 3 ? -1 : 1; put(pine(rnd(0, 1) > 0.5 ? 0x2f8f4e : 0x237a42), rnd(-5, 41), 0.3, side > 0 ? near() : far(), side > 0 ? rnd(0.8, 1.1) : rnd(1.1, 1.9)); }
      for (let i = 0; i < 12; i++) put(mushroom(i % 3 ? 0xe8473b : 0xff9a4d), rnd(-4, 40), 0.3, i % 2 ? rnd(2.4, 3.3) : -rnd(2.4, 3.3), rnd(0.8, 1.2));
      for (let i = 0; i < 6; i++) { const m = put(model('mountain'), -4 + i * 8 + rnd(-2, 2), 0.6, -9.5, rnd(4.5, 6.5)); m.traverse(o => { if (o.isMesh && o.material.color) { o.material = o.material.clone(); o.material.color.multiplyScalar(0.75); } }); }
    } else {
      for (let i = 0; i < 16; i++) { const side = i % 3 ? -1 : 1; put(cactus(), rnd(-4, 40), 0.3, side > 0 ? near() : far(), side > 0 ? rnd(0.8, 1.1) : rnd(1.1, 1.7)); }
      for (let i = 0; i < 10; i++) put(rock(), rnd(-4, 40), 0.3, i % 2 ? rnd(2.4, 3.3) : -rnd(2.6, 3.6), rnd(0.6, 1.1));
      for (let i = 0; i < 8; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), toon(i % 2 ? 0xf0b060 : 0xe49a48, { rim: 0 })); d.scale.set(rnd(4, 7), rnd(1.2, 2.2), 2.5); d.position.set(-6 + i * 6.5 + rnd(-1, 1), 0, -10); g.add(d); }
      const sun = new THREE.Mesh(new THREE.CircleGeometry(1.4, 32), new THREE.MeshBasicMaterial({ color: 0xfff3b0 })); sun.position.set(30, 7, -13.5); g.add(sun);
    }
  }
  // phones in landscape are short: come closer so the stepping stones and labels are bigger
  placeCam() { const sh = innerHeight < 500; this.cam.pos.set(this.camX, sh ? 4.6 : 5.6, sh ? 8.6 : 10.4); this.cam.look.set(this.camX, 0.35, 0.6); }
  get ids() { return (TOPIC[this.topic] || { ids: ORDER }).ids; }
  get midX() { return (this.nodes[0].x + this.nodes[this.nodes.length - 1].x) / 2; }
  // let the child slide along long paths; short paths stay centred
  get maxX() { return Math.max(this.midX + 1.2, this.nodes[this.nodes.length - 1].x - 3.6); }
  get minX() { return Math.min(this.midX - 1.2, this.nodes[0].x + 3.6); }
  build() {
    this.scene.remove(this.padG); this.padG = new THREE.Group(); this.scene.add(this.padG);
    const S = app.S; const ids = this.ids; const nextId = ids.find(k => S.done[k] === undefined);
    const sp = ids.length > 7 ? Math.max(2.3, 2.6 * 6 / (ids.length - 1)) : 2.6;
    this.nodes = ids.map((id, i) => ({ id, i, x: -1.5 + i * sp, z: Math.sin(i * 1.1 + 0.4) * 1.2 }));
    for (let i = 0; i < this.nodes.length - 1; i++) {
      const a = this.nodes[i], b = this.nodes[i + 1];
      for (let k = 1; k < 4; k++) { const t = k / 4; const st = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.06, 12), this.stoneMat); st.position.set(a.x + (b.x - a.x) * t, 0.03, a.z + (b.z - a.z) * t); st.receiveShadow = true; this.padG.add(st); }
    }
    this.ring = null; this.arrow = null;
    this.taps = []; this.icons = [];
    this.nodes.forEach(n => {
      const a = ACT[n.id]; const done = S.done[n.id] !== undefined; const open = done || n.id === nextId || unlocked(S, this.topic);
      n.open = open; n.done = done;
      const g = new THREE.Group(); g.position.set(n.x, 0, n.z);
      const col = open ? new THREE.Color(a.col) : new THREE.Color(0xb8bccc);
      const pad = withOutline(new THREE.CylinderGeometry(0.62, 0.68, 0.14, 32), toon(col.getHex(), { rim: 0.3 }), col.clone().multiplyScalar(0.5).getHex(), 0.02); pad.position.y = 0.07;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.02, 32), toon(0xffffff, { rim: 0 })); top.position.y = 0.15;
      g.add(pad, top);
      const ic = open ? icon(a.icon) : padlock(); ic.position.y = 0.95; ic.scale.setScalar(open ? (a.challenge ? 0.55 : 1) : 0.9); if (open && a.challenge) ic.position.y = 0.55; g.add(ic); this.icons.push(ic);
      const lb = label(a.challenge ? 'Challenge' : pn(a.t), done ? S.done[n.id] : (open ? 0 : null), open ? a.col : '#8a8fa8'); lb.position.set(0, 0.05, 0.9); lb.center.set(0.5, 1); lb.material.depthTest = false; lb.renderOrder = 10; g.add(lb);
      if (n.id === nextId) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.05, 8, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.17; g.add(ring); this.ring = ring;
        const arrow = withOutline(new THREE.ConeGeometry(0.2, 0.36, 4), toon(0xffd23f, { rim: 0.6 }), 0x9a6b00, 0.02); arrow.rotation.x = Math.PI; arrow.position.y = 1.85; g.add(arrow); this.arrow = arrow;
      }
      const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 1.8, 12), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 0.8; g.add(hit);
      this.tappable(hit, () => this.choose(n));
      this.padG.add(g);
    });
    $('#mStars span').textContent = S.stars;
    const tp = TOPIC[this.topic]; $('#mTitle').textContent = tp ? (tp.lvName ? `${tp.name} · ${tp.lvName}` : tp.name) : 'Adventure'; $('#mTitle').style.textShadow = `0 4px 0 ${tp ? tp.col : '#2f7df6'},0 8px 16px rgba(0,0,0,.2)`;
  }
  enter(topic) {
    if (topic) this.topic = topic; this.topic = this.topic || app.topic; app.topic = this.topic;
    this.setScene((TOPIC[this.topic] || {}).scene || 'meadow');
    this.build();
    const pet = app.pet; pet.moveTo(this.scene); pet.stay = true; pet.root.scale.setScalar(0.62);
    const S = app.S; const ids = this.ids; const nextId = ids.find(k => S.done[k] === undefined) || ids[ids.length - 1];
    // Bolo waits at the stage it last played; once that stage is finished it hops on to the next one.
    // On a fresh visit (or after playing elsewhere) it starts at the next stage to play.
    const nx = this.nodes.find(n => n.id === nextId) || this.nodes[0];
    const last = this.nodes.find(n => n.id === S.lastNode);
    const at = last || nx;
    pet.placeAt(at.x, at.z + 0.05); this.petNode = at;
    this.camX = clamp(nx.x, this.minX, this.maxX);
    this.placeCam();
    this.tok = app.token; this.moving = false;
    const hopOn = at.i < nx.i && S.done[at.id] !== undefined;
    if (hopOn) this.walkOn(nx);
    else setTimeout(() => { if (app.cur === this) { pet.say('hello'); pet.wave = 1.4; } }, 500);
  }
  // hop from the finished stage to the next one, without starting it
  async walkOn(n) {
    const pet = app.pet; const tok = this.tok; this.moving = true;
    try {
      await this.wait(600); if (app.cur !== this || this.tok !== tok) return;
      const q = []; for (let i = this.petNode.i + 1; i <= n.i; i++) q.push([this.nodes[i].x, this.nodes[i].z + 0.05, 3.6]);
      pet.hopQ = q; pet.setMode('hop');
      await this.until(() => pet.grounded && pet.mode === 'idle' && Math.hypot(pet.pos.x - n.x, pet.pos.z - n.z) < 0.3);
      this.petNode = n; app.S.lastNode = n.id; app.save();
      pet.say('hello'); pet.wave = 1.4; this.fx.ring(pet.worldCenter(), 0xffffff);
    } catch (e) { return; } finally { if (app.cur === this) this.moving = false; }
  }
  async choose(n) {
    if (this.moving) return;
    const pet = app.pet;
    if (!n.open) { sfx.wrong(); pet.say('no'); this.wobble(this.icons[n.i]); return; }
    sfx.click(); this.moving = true; this.camX = clamp(n.x, this.minX, this.maxX);
    const from = this.petNode.i, to = n.i; const step = to > from ? 1 : -1; const q = [];
    for (let i = from + step; step > 0 ? i <= to : i >= to; i += step) q.push([this.nodes[i].x, this.nodes[i].z + 0.05, 3.6]);
    if (q.length) { pet.hopQ = q; pet.setMode('hop'); }
    else pet.cheer();
    try { await this.until(() => pet.grounded && pet.mode === 'idle' && Math.hypot(pet.pos.x - n.x, pet.pos.z - n.z) < 0.3); } catch (e) { return; }
    this.petNode = n; app.S.lastNode = n.id; app.save();
    pet.say('whee'); this.fx.ring(pet.worldCenter(), 0xffffff);
    setTimeout(() => { if (app.cur === this) { this.moving = false; app.go(n.id, 'map'); } }, 500);
  }
  onEmpty(e) { this.drag0 = { x: e.clientX, cam: this.camX }; }
  move(e) {
    super.move(e);
    if (this.drag0 && this.ptr) { const dx = e.clientX - this.drag0.x; this.camX = clamp(this.drag0.cam - dx * 0.02, this.minX, this.maxX); if (Math.abs(dx) > 30) this.ptr.moved = 99; }
  }
  up(e) { super.up(e); this.drag0 = null; }
  tick(dt, t) {
    this.placeCam();
    this.icons.forEach((ic, i) => { ic.rotation.y = Math.sin(t * 0.8 + i) * 0.5; ic.position.y = 0.95 + Math.sin(t * 2 + i) * 0.06; });
    if (this.ring) { const k = (t % 1.4) / 1.4; this.ring.scale.setScalar(0.9 + k * 0.5); this.ring.material.opacity = 1 - k; }
    if (this.arrow) this.arrow.position.y = 1.85 + Math.abs(Math.sin(t * 3)) * 0.25;
    this.clouds.forEach((c, i) => { c.position.x += dt * (0.2 + i * 0.03); if (c.position.x > 44) c.position.x = -8; });
    const pet = app.pet; if (!this.moving && pet.mode === 'idle') pet.look.set(pet.pos.x + 2, 1.5, 6);
  }
}
