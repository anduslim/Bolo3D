import * as THREE from 'three';
import { toon, outlineMat, withOutline, starGeo, clamp, lerp, rnd, pick, damp } from './util.js';
import { voice, sfx, purr } from './audio.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const RAD = V(1.0, 0.92, 0.9);          // body ellipsoid radii
const H = 1.05;                         // body centre height above floor
export const BOLO = {
  names: ['Bolo', 'Bolorr', 'Bolotron'],
  body: 0x6cc85e, dark: 0x3a8f47, belly: 0xe4f7d2, line: 0x235c2f,
  scale: [0.82, 0.96, 1.1]
};
const GOLD = 0xffcc33, RED = 0xe8473b, BLUE = 0x2f7df6;
/* the pets a child can pick: one body, different ears, tails and faces */
export const SPECIES = {
  bolo: { name: 'Bolo', col: 0x6cc85e, blurb: 'round ears and a star' },
  pip: { name: 'Pip', col: 0xff9cc4, blurb: 'long bouncy ears' },
  moko: { name: 'Moko', col: 0xd9a066, blurb: 'a cuddly cub' },
  zuzu: { name: 'Zuzu', col: 0xff9a4d, blurb: 'pointy ears and a fluffy tail' },
  chirp: { name: 'Chirp', col: 0xffd84d, blurb: 'a little beak and feathers' }
};
export const COLOURS = [0x6cc85e, 0x5bb0f0, 0xff9cc4, 0xff9a4d, 0xa98cff, 0xffd84d, 0xd9a066, 0xf2f2f7];
export function paletteFor(c) {
  const b = new THREE.Color(c); const hsl = {}; b.getHSL(hsl);
  const dark = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 1.05), hsl.l * 0.66);
  const belly = b.clone().lerp(new THREE.Color(0xffffff), 0.72);
  const line = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 0.9), Math.max(0.12, hsl.l * 0.32));
  if (hsl.s < 0.1) { dark.setHex(0xb8bccc); line.setHex(0x4a4a66); }
  return { body: b.getHex(), dark: dark.getHex(), belly: belly.getHex(), line: line.getHex() };
}

export function surf(dir) { // point on rest ellipsoid along a direction, plus its normal
  const d = dir.clone().normalize();
  const k = 1 / Math.sqrt((d.x / RAD.x) ** 2 + (d.y / RAD.y) ** 2 + (d.z / RAD.z) ** 2);
  const p = d.multiplyScalar(k);
  const n = V(p.x / (RAD.x * RAD.x), p.y / (RAD.y * RAD.y), p.z / (RAD.z * RAD.z)).normalize();
  return { p, n };
}
const FWD = V(0, 0, 1), UP = V(0, 1, 0);
function orientTo(obj, n, blendFwd = 0.5) {
  const t = n.clone().lerp(FWD, blendFwd).normalize();
  obj.quaternion.setFromUnitVectors(FWD, t);
}

export class Pet {
  constructor(scene) {
    this.scene = scene;
    this.stage = 0;
    this.root = new THREE.Group();            // floor position + yaw
    this.squashG = new THREE.Group();         // squash anchored at the floor
    this.bodyG = new THREE.Group();           // body centre
    this.bodyG.position.y = H;
    this.root.add(this.squashG); this.squashG.add(this.bodyG);
    scene.add(this.root);

    // physics + animation state
    this.pos = V(0, 0, 0.2); this.vel = V(); this.prevVel = V();
    this.yaw = 0; this.yawT = 0; this.roll = 0; this.rollT = 0; this.pitch = 0;
    this.grounded = true; this.mode = 'idle'; this.modeT = 0;
    this.sq = 0; this.sqv = 0;               // squash spring
    this.lag = V(); this.lagv = V();          // jelly spring
    this.pokes = [];
    this.pull = V(); this.pullDir = V(0, 0, 1); this.pullAmt = 0;
    this.stretch = V(); // axis * amount
    this.breathT = 0; this.belly = 0; this.cheek = 0;
    // face state
    this.look = V(0, 1.2, 6); this.lookCur = V(0, 1.2, 6);
    this.lid = 0; this.lidT = 0; this.happy = 0; this.happyT = 0; this.blinkT = 2;
    this.mouth = 0; this.mouthT = 0; this.mouthW = 1; this.mouthWT = 1;
    this.chewT = 0; this.dizzy = 0; this.surprise = 0;
    this.armL = 0; this.armR = 0; this.armLT = 0; this.armRT = 0; this.wave = 0;
    this.needs = { food: 0.55, fun: 0.5, sleep: 0.8 };
    this.sleeping = false; this.zzzT = 0;
    this.idleT = 2.5; this.hopTarget = null; this.hopQ = [];
    this.glow = 0; this.size = BOLO.scale[0]; this.sizeT = this.size;
    this.listeners = {};
    this.build();
  }
  on(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); }
  emit(ev, a) { (this.listeners[ev] || []).forEach(f => f(a)); }

  /* ---------------- build ---------------- */
  build() {
    const geo = new THREE.SphereGeometry(1, 72, 54);
    const pos = geo.attributes.position, n = pos.count;
    this.P0 = new Float32Array(n * 3); this.N0 = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const cBody = new THREE.Color(BOLO.body), cBelly = new THREE.Color(BOLO.belly), cDark = new THREE.Color(BOLO.dark), tmp = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      this.P0[i * 3] = x * RAD.x; this.P0[i * 3 + 1] = y * RAD.y; this.P0[i * 3 + 2] = z * RAD.z;
      const nn = V(x / RAD.x, y / RAD.y, z / RAD.z).normalize();
      this.N0[i * 3] = nn.x; this.N0[i * 3 + 1] = nn.y; this.N0[i * 3 + 2] = nn.z;
      // belly patch: front + lower
      const bd = V(x, y, z).dot(V(0, -0.42, 0.9).normalize());
      const b = THREE.MathUtils.smoothstep(bd, 0.62, 0.7);
      tmp.copy(cBody).lerp(cBelly, b);
      // darker underside for depth
      const u = THREE.MathUtils.smoothstep(-y, 0.55, 1.0) * 0.45;
      tmp.lerp(cDark, u * (1 - b));
      col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.geo = geo;
    this.bodyMat = toon(0xffffff, { vertexColors: true, rim: 0.4 });
    this.body = new THREE.Mesh(geo, this.bodyMat); this.body.castShadow = true; this.body.receiveShadow = true;
    this.body.name = 'petBody';
    this.bodyOutline = new THREE.Mesh(geo, outlineMat(BOLO.line, 0.03));
    this.bodyG.add(this.body, this.bodyOutline);
    this.parts = [];
    this.mats = [this.bodyMat];

    // eyes
    this.eyes = [-1, 1].map(s => this.makeEye(s));
    // mouth
    this.makeMouth();
    // cheeks
    this.cheeks = [-1, 1].map(s => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 12), new THREE.MeshBasicMaterial({ color: 0xff7aa8, transparent: true, opacity: 0.5, depthWrite: false }));
      m.scale.set(1.25, 0.8, 0.25);
      const { p, n } = surf(V(s * 0.62, -0.1, 0.78));
      this.addPart(m, p, n, 0.01, { blend: 0.2, cheek: s });
      return m;
    });
    // arms
    this.arms = [-1, 1].map(s => {
      const piv = new THREE.Group();
      const arm = withOutline(new THREE.SphereGeometry(0.2, 24, 16), toon(BOLO.body, { rim: 0.3 }), BOLO.line, 0.025);
      this.mats.push(arm.userData.mesh.material);
      arm.scale.set(0.85, 1.3, 0.85); arm.position.set(s * 0.06, -0.2, 0); arm.rotation.z = s * 0.35;
      piv.add(arm);
      const { p, n } = surf(V(s * 0.97, -0.12, 0.2));
      this.addPart(piv, p, n, -0.06, { noOrient: true });
      piv.userData.side = s;
      return piv;
    });
    // feet
    this.feet = [-1, 1].map(s => {
      const f = withOutline(new THREE.SphereGeometry(0.22, 24, 14), toon(BOLO.dark, { rim: 0.2 }), BOLO.line, 0.022);
      f.scale.set(1.05, 0.5, 1.35);
      const { p, n } = surf(V(s * 0.42, -0.95, 0.3));
      this.addPart(f, p, n, -0.05, { noOrient: true });
      return f;
    });
    // stage features container
    this.feat = [];
    this.cape = null;
    this.setStage(0, true);
  }
  addPart(obj, p, n, off, o = {}) {
    obj.userData.p0 = p.clone(); obj.userData.n0 = n.clone(); obj.userData.off = off; obj.userData.o = o;
    if (!o.noOrient) orientTo(obj, n, o.blend === undefined ? 0.5 : o.blend);
    this.bodyG.add(obj); this.parts.push(obj);
    return obj;
  }
  makeEye(s) {
    const { p, n } = surf(V(s * 0.36, 0.2, 0.92));
    const g = new THREE.Group();
    const sc = new THREE.Group(); sc.scale.set(1, 1.18, 0.6); g.add(sc);
    const white = toon(0xffffff, { rim: 0 });
    const scl = new THREE.Mesh(new THREE.SphereGeometry(0.21, 32, 20), white);
    const ol = new THREE.Mesh(scl.geometry, outlineMat(BOLO.line, 0.018));
    sc.add(scl, ol);
    const pupG = new THREE.Group(); sc.add(pupG);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.135, 28, 18), new THREE.MeshBasicMaterial({ color: 0x1d1b33 }));
    iris.scale.set(1, 1, 0.5); iris.position.z = 0.15;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 8, 32), new THREE.MeshBasicMaterial({ color: 0x3a6fd8 }));
    ring.position.z = 0.204;
    const hl1 = new THREE.Mesh(new THREE.SphereGeometry(0.04, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    hl1.position.set(0.045, 0.055, 0.2);
    const hl2 = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    hl2.position.set(-0.04, -0.045, 0.205);
    pupG.add(iris, ring, hl1, hl2);
    const lidMat = toon(BOLO.body, { rim: 0.2 }); this.mats.push(lidMat);
    const up = new THREE.Mesh(new THREE.SphereGeometry(0.258, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), lidMat);
    const lo = new THREE.Mesh(new THREE.SphereGeometry(0.256, 28, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lidMat);
    up.rotation.x = -1.5; lo.rotation.x = 1.5;
    sc.add(up, lo);
    // closed-eye lash line, shown when the lids are shut
    const lc = new THREE.QuadraticBezierCurve3(V(-0.17, 0.02, 0.262), V(0, -0.1, 0.27), V(0.17, 0.02, 0.262));
    const lash = new THREE.Mesh(new THREE.TubeGeometry(lc, 16, 0.02, 6), new THREE.MeshBasicMaterial({ color: BOLO.line }));
    lash.visible = false; sc.add(lash);
    // dizzy swirl
    const sw = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.016, 6, 24, Math.PI * 1.6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    sw.position.z = 0.215; sw.visible = false; sc.add(sw);
    this.addPart(g, p, n, -0.04, { blend: 0.55 });
    g.userData.eye = { pupG, up, lo, sw, s, lash };
    return g;
  }
  makeMouth() {
    const { p, n } = surf(V(0, -0.14, 1));
    const g = new THREE.Group();
    const curve = new THREE.QuadraticBezierCurve3(V(-0.13, 0.035, 0), V(0, -0.09, 0), V(0.13, 0.035, 0));
    const smile = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.022, 8), new THREE.MeshBasicMaterial({ color: BOLO.line }));
    const open = new THREE.Group();
    const cav = new THREE.Mesh(new THREE.SphereGeometry(0.13, 28, 16), new THREE.MeshToonMaterial({ color: 0x5a1830 }));
    cav.scale.set(1.15, 1, 0.35);
    const ol = new THREE.Mesh(cav.geometry, outlineMat(BOLO.line, 0.018)); ol.scale.copy(cav.scale);
    const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.075, 18, 12), new THREE.MeshToonMaterial({ color: 0xff7f9e }));
    tongue.scale.set(1.2, 0.6, 0.5); tongue.position.set(0, -0.06, 0.035);
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.02), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    tooth.position.set(-0.05, 0.1, 0.04);
    open.add(cav, ol, tongue, tooth);
    g.add(smile, open);
    this.addPart(g, p, n, -0.02, { blend: 0.6 });
    this.mouthG = { g, smile, open, tooth };
  }

  setCape(c) { this.capeCol = c || null; if (this.cape) { this.scene.remove(this.cape.mesh); this.cape = null; } if (this.stage >= 1 || this.capeCol) { this.cape = new Cape(this, this.stage, this.capeCol); } }
  /* ---------------- species and colour ---------------- */
  restyle(spec = {}) {
    this.species = SPECIES[spec.species] ? spec.species : 'bolo';
    const P = paletteFor(spec.color || SPECIES[this.species].col); Object.assign(BOLO, P);
    // body vertex colours
    const pos = this.geo.attributes.position, col = this.geo.attributes.color, n = pos.count;
    const cBody = new THREE.Color(BOLO.body), cBelly = new THREE.Color(BOLO.belly), cDark = new THREE.Color(BOLO.dark), tmp = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const bd = V(x, y, z).dot(V(0, -0.42, 0.9).normalize()); const b = THREE.MathUtils.smoothstep(bd, 0.62, 0.7);
      tmp.copy(cBody).lerp(cBelly, b); const u = THREE.MathUtils.smoothstep(-y, 0.55, 1.0) * 0.45; tmp.lerp(cDark, u * (1 - b));
      col.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    col.needsUpdate = true;
    this.bodyOutline.material.color.setHex(BOLO.line);
    this.mats.slice(1).forEach(m => m && m.color && m.color.setHex(BOLO.body));
    this.feet.forEach(f => { f.userData.mesh.material.color.setHex(BOLO.dark); if (f.userData.outline) f.userData.outline.material.color.setHex(BOLO.line); });
    this.setStage(this.stage, true);
  }
  speciesFeatures(add, s) {
    const sp = this.species || 'bolo'; const D = BOLO.dark, L = BOLO.line, Bd = BOLO.body, Be = BOLO.belly;
    if (sp === 'pip') {
      [-1, 1].forEach(k => { const g = new THREE.Group(); const e = withOutline(new THREE.SphereGeometry(0.17, 24, 16), toon(Bd, { rim: 0.3 }), L, 0.02); e.scale.set(0.75, 2.4, 0.5); e.position.y = 0.32; const inn = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 10), toon(0xffc1d8)); inn.scale.set(0.7, 2.6, 0.3); inn.position.set(0, 0.32, 0.06); g.add(e, inn); g.rotation.x = -0.15; add(g, V(k * 0.32, 0.92, 0.0), -0.08, { noOrient: true, ear: k }); });
      const t = withOutline(new THREE.SphereGeometry(0.2, 20, 14), toon(Be, { rim: 0.3 }), L, 0.02); add(t, V(0, -0.45, -1), -0.08, { blend: 0 });
    } else if (sp === 'moko') {
      [-1, 1].forEach(k => { const g = new THREE.Group(); const e = withOutline(new THREE.SphereGeometry(0.23, 24, 16), toon(D, { rim: 0.3 }), L, 0.022); e.scale.set(1, 1, 0.6); const inn = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 10), toon(Be)); inn.scale.set(1, 1, 0.3); inn.position.z = 0.1; g.add(e, inn); add(g, V(k * 0.62, 0.78, 0.0), -0.05, { noOrient: true, ear: k }); });
      const t = withOutline(new THREE.SphereGeometry(0.13, 16, 12), toon(D, { rim: 0.3 }), L, 0.02); add(t, V(0, -0.5, -1), -0.05, { blend: 0 });
    } else if (sp === 'zuzu') {
      [-1, 1].forEach(k => { const g = new THREE.Group(); const e = withOutline(new THREE.ConeGeometry(0.2, 0.46, 4), toon(Bd, { rim: 0.3 }), L, 0.02); e.position.y = 0.2; e.scale.z = 0.55; const tip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.16, 4), toon(0x3a2a2a)); tip.position.y = 0.37; tip.scale.z = 0.6; g.add(e, tip); g.rotation.z = -k * 0.25; add(g, V(k * 0.48, 0.86, 0.05), -0.07, { noOrient: true, ear: k }); });
      const tg = new THREE.Group(); const tl = withOutline(new THREE.SphereGeometry(0.3, 24, 16), toon(Bd, { rim: 0.3 }), L, 0.022); tl.scale.set(0.75, 0.75, 1.7); tl.position.set(0, 0.25, -0.35); const tt = withOutline(new THREE.SphereGeometry(0.17, 18, 12), toon(0xfff6ea, { rim: 0.2 }), L, 0.018); tt.position.set(0, 0.42, -0.78); tg.add(tl, tt); tg.rotation.x = 0.55; add(tg, V(0.2, -0.55, -1), -0.12, { noOrient: true, tail: 1 });
    } else if (sp === 'chirp') {
      for (let i = -1; i <= 1; i++) { const f = withOutline(new THREE.SphereGeometry(0.09, 14, 10), toon(D, { rim: 0.3 }), L, 0.015); f.scale.set(0.6, 2.2, 0.5); f.rotation.z = -i * 0.45; add(f, V(i * 0.13, 1, -0.12), 0.1, { noOrient: true }); }
      const bk = withOutline(new THREE.ConeGeometry(0.085, 0.2, 14), toon(0xff9a2e, { rim: 0.3 }), 0x8a4a10, 0.015); bk.rotation.x = Math.PI / 2; add(bk, V(0, 0.02, 1), 0.02, { noOrient: true });
      [-1, 1].forEach(k => { const w = withOutline(new THREE.SphereGeometry(0.2, 18, 12), toon(D, { rim: 0.3 }), L, 0.02); w.scale.set(0.35, 0.9, 1.1); add(w, V(k * 0.98, 0.05, -0.35), -0.06, { noOrient: true }); });
    }
  }

  /* ---------------- stage features ---------------- */
  setStage(s, instant = false) {
    this.stage = s;
    this.feat.forEach(o => { this.bodyG.remove(o); this.parts.splice(this.parts.indexOf(o), 1); });
    this.feat = [];
    const add = (obj, dir, off, o) => { const { p, n } = surf(dir); this.addPart(obj, p, n, off, o); this.feat.push(obj); return obj; };
    // ears or horns
    if (this.species && this.species !== 'bolo') this.speciesFeatures(add, s);
    else if (s === 0) {
      [-1, 1].forEach(k => {
        const e = withOutline(new THREE.SphereGeometry(0.19, 24, 16), toon(BOLO.dark, { rim: 0.3 }), BOLO.line, 0.022);
        e.scale.set(1, 0.9, 0.7);
        add(e, V(k * 0.55, 0.8, 0.05), -0.06, { blend: 0, ear: k });
      });
    } else {
      [-1, 1].forEach(k => {
        const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector2(0.15 * (1 - t) ** 0.8 + 0.008, t * (s === 2 ? 0.62 : 0.46))); }
        const hg = new THREE.LatheGeometry(pts, 20);
        const horn = withOutline(hg, toon(s === 2 ? GOLD : BOLO.dark, { rim: 0.4 }), BOLO.line, 0.02);
        horn.rotation.z = -k * 0.35; horn.rotation.x = -0.1;
        const hg2 = new THREE.Group(); hg2.add(horn);
        add(hg2, V(k * 0.45, 0.85, 0.08), -0.05, { noOrient: true, horn: k });
      });
    }
    // star(s) on head
    const starMat = toon(GOLD, { rim: 0.5 });
    const stars = s === 2 ? [[-0.24, 0.93, 0.28, 0.13], [0, 1, 0.24, 0.19], [0.24, 0.93, 0.28, 0.13]] : [[0, 1, 0.2, s === 1 ? 0.17 : 0.15]];
    stars.forEach(([x, y, z, r]) => {
      const st = withOutline(starGeo(r, r * 0.45), starMat, 0x9a6b00, 0.015);
      add(st, V(x, y, z), r * 0.6, { blend: 0.85, star: true, base: r });
    });
    if (s >= 1) {
      const b = withOutline(starGeo(0.14, 0.06), starMat, 0x9a6b00, 0.012);
      add(b, V(0, -0.38, 0.94), 0.0, { blend: 0.4 });
    }
    if (s === 2) { // hero mask band
      const band = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.24, 48, 1, true, -1.25, 2.5), toon(BLUE, { rim: 0.3, side: THREE.DoubleSide }));
      band.scale.set(1.03, 1, 0.93);
      const ol = new THREE.Mesh(band.geometry, outlineMat(0x163a8a, 0.012)); ol.scale.copy(band.scale);
      const bg = new THREE.Group(); bg.add(band, ol);
      // anchor at front, offset back so the band hugs the body
      const { p, n } = surf(V(0, 0.2, 1));
      bg.userData.bandFix = true;
      this.addPart(bg, p, n, 0, { noOrient: true, band: true }); this.feat.push(bg);
    }
    // cape
    if (this.cape) { this.scene.remove(this.cape.mesh); this.cape = null; }
    if (s >= 1 || this.capeCol) this.cape = new Cape(this, s, this.capeCol);
    this.sizeT = BOLO.scale[s];
    if (instant) this.size = this.sizeT;
    this.mats = this.mats.filter(m => m);
  }

  /* ---------------- deformation ---------------- */
  deform(px, py, pz, nx, ny, nz, out) {
    let x = px, y = py, z = pz;
    // jelly lag: top moves more than bottom
    const w = clamp((py + 0.95) / 1.9, 0, 1); const ww = w * w;
    x += this.lag.x * ww; y += this.lag.y * ww * 0.6; z += this.lag.z * ww;
    // pokes (damped dents)
    for (const k of this.pokes) {
      const d = nx * k.dir.x + ny * k.dir.y + nz * k.dir.z;
      if (d > 0.3) {
        const f = Math.exp(-(1 - d) / 0.06) * k.a;
        x -= nx * f; y -= ny * f; z -= nz * f;
        // ripple ring
        const r = Math.exp(-(((1 - d) - 0.25) ** 2) / 0.01) * k.r;
        x += nx * r; y += ny * r; z += nz * r;
      }
    }
    // pull (grab and stretch like dough)
    if (this.pullAmt > 0.001) {
      const d = nx * this.pullDir.x + ny * this.pullDir.y + nz * this.pullDir.z;
      const f = Math.exp(-(1 - d) / 0.35);
      x += this.pull.x * f; y += this.pull.y * f; z += this.pull.z * f;
    }
    // full tummy
    if (this.belly > 0.001) {
      const d = nx * 0 + ny * -0.42 + nz * 0.9;
      const f = Math.max(0, d) ** 3 * this.belly;
      x += nx * f; y += ny * f; z += nz * f;
    }
    // chewing cheeks
    if (this.cheek > 0.001) {
      for (const s of [-1, 1]) {
        const d = nx * s * 0.62 + ny * -0.12 + nz * 0.77;
        const f = Math.exp(-(1 - d) / 0.05) * this.cheek;
        x += nx * f; y += ny * f; z += nz * f;
      }
    }
    // directional stretch (volume preserving-ish)
    const sl = this.stretch.length();
    if (sl > 0.001) {
      const ax = this.stretch.x / sl, ay = this.stretch.y / sl, az = this.stretch.z / sl;
      const dp = x * ax + y * ay + z * az;
      x += ax * dp * sl - (x - ax * dp) * sl * 0.35;
      y += ay * dp * sl - (y - ay * dp) * sl * 0.35;
      z += az * dp * sl - (z - az * dp) * sl * 0.35;
    }
    out.set(x, y, z); return out;
  }
  updateMesh() {
    const pos = this.geo.attributes.position, P = this.P0, N = this.N0, o = new THREE.Vector3();
    for (let i = 0, n = pos.count; i < n; i++) {
      const j = i * 3;
      this.deform(P[j], P[j + 1], P[j + 2], N[j], N[j + 1], N[j + 2], o);
      pos.array[j] = o.x; pos.array[j + 1] = o.y; pos.array[j + 2] = o.z;
    }
    pos.needsUpdate = true; this.geo.computeVertexNormals();
    this.geo.boundingSphere = null;
    const t = new THREE.Vector3();
    for (const obj of this.parts) {
      const { p0, n0, off } = obj.userData;
      this.deform(p0.x, p0.y, p0.z, n0.x, n0.y, n0.z, t);
      obj.position.copy(t).addScaledVector(n0, off);
      if (obj.userData.bandFix) obj.position.z -= 0.9;
    }
  }

  /* ---------------- helpers ---------------- */
  worldCenter(v = new THREE.Vector3()) { return this.bodyG.getWorldPosition(v); }
  mouthWorld(v = new THREE.Vector3()) { return this.mouthG.g.getWorldPosition(v); }
  radius() { return this.size * 1.0; }
  localDir(worldPoint) { const p = this.bodyG.worldToLocal(worldPoint.clone()); return p.normalize(); }
  setLook(p) { this.look.copy(p); }
  say(kind) { voice(kind, 1.25 + (2 - this.stage) * 0.08); this.talkT = 0.5; }
  setMode(m) { this.mode = m; this.modeT = 0; }

  moveTo(scene) { this.scene = scene; scene.add(this.root); if (this.cape) scene.add(this.cape.mesh); this.pokes = []; purr(false); this.mouthHold = 0; this.lean = 0; this.foodNear = null; }

  /* ---------------- accessories, foam, moods ---------------- */
  attach(slot, obj, dir, off = 0, o = { noOrient: true }) {
    this.detach(slot);
    if (!obj) return;
    const { p, n } = surf(dir); this.addPart(obj, p, n, off, o);
    (this.slots = this.slots || {})[slot] = obj;
  }
  detach(slot) {
    const o = this.slots && this.slots[slot]; if (!o) return;
    this.bodyG.remove(o); const i = this.parts.indexOf(o); if (i >= 0) this.parts.splice(i, 1); delete this.slots[slot];
  }
  // a blob stuck to the skin at a world point (foam, mud, germs)
  stick(worldPoint, obj, off = 0.02) {
    const d = this.bodyG.worldToLocal(worldPoint.clone()).normalize();
    const { p, n } = surf(d); this.addPart(obj, p, n, off, { blend: 0 });
    return obj;
  }
  unstick(obj) { this.bodyG.remove(obj); const i = this.parts.indexOf(obj); if (i >= 0) this.parts.splice(i, 1); }
  cheer(big = 1) {
    if (!this.grounded) return;
    this.hopQ = [[this.pos.x, this.pos.z, 3.2 * big], [this.pos.x, this.pos.z, 4.2 * big]]; this.setMode('hop');
    this.happyT = 1; this.wave = 1.2; later(this, 1.6, () => { this.happyT = 0; }); this.say('happy');
  }
  sad() { this.say('sad'); this.sqv -= 1.5; this.lidT = 0.35; later(this, 1.2, () => { this.lidT = 0; }); }
  nod() { this.sqv -= 2.2; this.happyT = 0.7; later(this, 0.8, () => { this.happyT = 0; }); }
  placeAt(x, z) { this.gazeYaw = null; if (this.sleeping) { this.sleeping = false; } this.pos.set(x, 0, z); this.vel.set(0, 0, 0); this.grounded = true; this.hopQ = []; this.setMode('idle'); this.yaw = this.yawT = 0; this.lag.set(0, 0, 0); this.lagv.set(0, 0, 0); if (this.cape) this.cape.reset(); }

  /* ---------------- interactions ---------------- */
  poke(worldPoint, strength = 1) {
    if (this.mode === 'evolve') return;
    if (this.sleeping) { this.wake(); return; }
    const dir = this.localDir(worldPoint);
    this.pokes.push({ dir, t: 0, a: 0.2 * strength, r: 0, A: 0.2 * strength });
    if (this.pokes.length > 4) this.pokes.shift();
    this.lagv.addScaledVector(dir, -1.8 * strength);
    this.sqv -= 1.2 * strength;
    this.surprise = 1; this.lidT = 0; this.blinkT = 0.25;
    sfx.boing(1 + rnd(-0.1, 0.15));
    const recent = (this.pokeTimes = (this.pokeTimes || []).filter(t => performance.now() - t < 1800));
    recent.push(performance.now());
    if (recent.length >= 4) { this.startTickle(); this.pokeTimes = []; }
    else { this.say(pick(['oof', 'curious', 'happy', 'wow'])); this.happyT = 0.6; later(this, 0.5, () => { this.happyT = 0; }); }
    this.needs.fun = Math.min(1, this.needs.fun + 0.03);
    this.emit('poke');
  }
  startTickle() {
    if (this.mode === 'tickle') { this.modeT = 0; return; }
    this.setMode('tickle'); this.say('giggle'); this.emit('tickle');
  }
  pet(on, worldPoint) {
    if (on && this.mode !== 'petted' && this.mode !== 'held' && this.grounded) { this.setMode('petted'); purr(true); this.emit('pet'); }
    if (!on && this.mode === 'petted') { this.setMode('idle'); purr(false); this.say('happy'); }
    if (on && worldPoint) this.petPoint = worldPoint.clone();
  }
  grab(worldPoint) {
    if (this.mode === 'evolve') return false;
    if (this.sleeping) this.wake();
    purr(false);
    this.setMode('held'); this.grounded = false;
    this.grabLocal = this.bodyG.worldToLocal(worldPoint.clone());
    this.pullDir.copy(this.grabLocal).normalize();
    this.holdTarget = worldPoint.clone();
    this.say('wow'); sfx.whoosh();
    this.emit('grab');
    return true;
  }
  drag(worldPoint) { if (this.mode === 'held') this.holdTarget.copy(worldPoint); }
  release(v) {
    if (this.mode !== 'held') return;
    this.vel.copy(v).clampLength(0, 14);
    this.setMode('air'); this.pullAmt = 0; this.pull.set(0, 0, 0);
    if (v.length() > 4) { this.say('whee'); this.emit('throw'); }
  }
  wantFood(p) { // a food item is near: open mouth, reach
    this.foodNear = p ? p.clone() : null;
  }
  eat(kind) {
    this.setMode('eat'); this.chewT = 0; this.eatKind = kind;
    this.mouthT = 0; sfx.chomp();
    this.needs.food = Math.min(1, this.needs.food + 0.22);
    this.emit('eat', kind);
  }
  sleep() {
    if (this.sleeping) return;
    this.sleeping = true; this.setMode('sleep'); this.say('yawn'); purr(false);
  }
  wake() {
    if (!this.sleeping) return;
    this.sleeping = false; this.setMode('idle'); this.say('yawn');
    this.sqv += 2; this.surprise = 0.6;
    this.emit('wake');
  }
  hopTo(x, z, height = 4.2) {
    if (!this.grounded || this.mode === 'held') return;
    this.hopQ = [[x, z, height]];
    this.setMode('hop');
  }
  doHop(x, z, h) {
    const g = 18, vy = h, T = 2 * vy / g;
    this.vel.set((x - this.pos.x) / T, vy, (z - this.pos.z) / T);
    this.grounded = false; this.sqv += 3.2;
    this.yawT = Math.atan2(x - this.pos.x, z - this.pos.z) * 0.6;
    sfx.boing(1.3);
  }

  /* ---------------- update ---------------- */
  update(dt, t, world) {
    this.modeT += dt;
    const g = 18;
    this.prevVel.copy(this.vel);
    // needs drift
    this.needs.food = Math.max(0, this.needs.food - dt * 0.004);
    this.needs.fun = Math.max(0, this.needs.fun - dt * 0.006);
    this.needs.sleep = this.sleeping ? Math.min(1, this.needs.sleep + dt * 0.05) : Math.max(0, this.needs.sleep - dt * 0.003);

    // ---- behaviour ----
    this.happyT = this.happyT || 0; this.armLT = 0; this.armRT = 0; this.rollT = 0; this.stretch.set(0, 0, 0);
    let mouthT = 0, mouthWT = 1;
    const m = this.mode;
    if (m === 'idle' || m === 'hop' || m === 'chase') {
      if (this.grounded) {
        this.idleT -= dt;
        if (m === 'hop' && this.hopQ.length && this.modeT > 0.12) { const [x, z, h] = this.hopQ.shift(); this.doHop(x, z, h); }
        else if (m === 'hop' && !this.hopQ.length && this.modeT > 0.3) this.setMode('idle');
        if (m === 'hop' && this.modeT < 0.12) this.sq = lerp(this.sq, -0.18, 0.4); // anticipation
        if (this.idleT < 0 && m === 'idle') this.idleAct(world);
      }
      if (world.ball && world.ball.moving && m !== 'held' && this.grounded && this.modeT > 0.5 && Math.random() < dt * 3) {
        const b = world.ball.pos; const dx = b.x - this.pos.x, dz = b.z - this.pos.z; const d = Math.hypot(dx, dz);
        if (d > 0.9) { const s = Math.min(1.6, d - 0.6) / d; this.hopQ = [[this.pos.x + dx * s, this.pos.z + dz * s, 3.6]]; this.setMode('hop'); this.look.copy(b); }
      }
      if (this.wave > 0) { this.wave -= dt; this.armRT = -2.2 + Math.sin(t * 14) * 0.5; }
      if (this.foodNear) {
        const mw = this.mouthWorld(); const d = mw.distanceTo(this.foodNear);
        mouthT = clamp(1.6 - d, 0, 1) * 0.9; this.armLT = this.armRT = -clamp(2.2 - d, 0, 1.4);
        this.look.copy(this.foodNear); this.happyT = 0;
        if (d < 2.2) this.lean = clamp((2.2 - d) / 2, 0, 0.2);
      } else this.lean = 0;
    } else if (m === 'tickle') {
      this.rollT = Math.sin(t * 22) * 0.22; this.happyT = 1; mouthT = 0.75 + Math.sin(t * 18) * 0.2;
      this.armLT = -1.2 + Math.sin(t * 20) * 0.6; this.armRT = -1.2 - Math.sin(t * 20) * 0.6;
      this.sqv += Math.sin(t * 25) * dt * 12;
      if (this.modeT % 0.7 < dt) this.say('giggle');
      if (this.modeT % 0.25 < dt) world.fx.burst(this.worldCenter().add(V(rnd(-0.6, 0.6), 0.9, 0.5)), 'star', 1);
      this.needs.fun = Math.min(1, this.needs.fun + dt * 0.12);
      if (this.modeT > 1.8) { this.setMode('idle'); this.happyT = 0; this.idleT = 1.2; }
    } else if (m === 'petted') {
      this.happyT = 1; this.lidT = 0.55;
      if (this.petPoint) { const lp = this.bodyG.worldToLocal(this.petPoint.clone()); this.rollT = clamp(-lp.x * 0.25, -0.2, 0.2); }
      this.sqv += Math.sin(t * 3) * dt * 1.2;
      if (this.modeT % 0.55 < dt) world.fx.burst(this.worldCenter().add(V(rnd(-0.5, 0.5), 1.0, 0.3)), 'heart', 1);
      this.needs.fun = Math.min(1, this.needs.fun + dt * 0.05);
    } else if (m === 'held') {
      // body follows the finger from the grab point, stretching like dough
      const gw = this.bodyG.localToWorld(this.grabLocal.clone());
      const diff = this.holdTarget.clone().sub(gw);
      this.vel.addScaledVector(diff, dt * 60).multiplyScalar(Math.exp(-dt * 9));
      this.pull.copy(diff).multiplyScalar(0.35).clampLength(0, 0.5); this.pullAmt = 1;
      const sp = this.vel.length();
      this.stretch.copy(this.vel).multiplyScalar(0.012).clampLength(0, 0.18);
      this.stretch.y += 0.08;
      mouthT = sp > 4 ? 0.8 : 0.45; mouthWT = 0.7; this.lidT = 0; this.happyT = 0;
      this.armLT = -2.4 + Math.sin(t * 9) * 0.4; this.armRT = -2.4 - Math.sin(t * 9) * 0.4;
      this.rollT = clamp(-this.vel.x * 0.04, -0.5, 0.5);
      this.look.copy(this.holdTarget).add(V(0, -0.5, 3));
      if (this.modeT % 1.6 < dt && this.modeT > 0.5) this.say(pick(['whee', 'wow', 'giggle']));
    } else if (m === 'air') {
      mouthT = 0.6; mouthWT = 0.7; this.armLT = this.armRT = -2.0;
      this.rollT = clamp(-this.vel.x * 0.06, -0.6, 0.6);
    } else if (m === 'eat') {
      this.chewT += dt;
      const c = this.chewT; const phase = Math.floor(c / 0.28);
      if (c < 0.2) mouthT = 0.95; else if (phase < 6) { mouthT = (c % 0.28) < 0.14 ? 0.0 : 0.25; this.cheek = 0.12; if ((c % 0.28) < dt) { sfx.chomp(); world.fx.burst(this.mouthWorld().add(V(0, -0.1, 0.2)), 'crumb', 3, this.eatKind); } }
      else { this.cheek = 0; this.happyT = 1; mouthT = 0.3; }
      this.lidT = 0.4; this.belly = Math.min(0.12, this.belly + dt * 0.03);
      if (c > 1.8 && !this.yummed) { this.yummed = true; this.say('yum'); this.wave = 0.8; world.fx.burst(this.worldCenter().add(V(0, 1.1, 0.3)), 'heart', 3); }
      if (c > 2.6) { this.yummed = false; this.setMode('idle'); this.happyT = 0; this.idleT = 1.5; this.emit('ate'); }
    } else if (m === 'sleep') {
      this.lidT = 1; this.happyT = 0; mouthT = 0.08 + Math.sin(t * 1.6) * 0.06;
      this.sq = lerp(this.sq, -0.08 + Math.sin(t * 1.6) * 0.04, 0.1);
      this.zzzT -= dt; if (this.zzzT < 0) { this.zzzT = 1.3; world.fx.zzz(this.worldCenter().add(V(0.5, 0.9, 0.2))); sfx.snore(); }
    } else if (m === 'dizzy') {
      this.dizzy = 1; this.rollT = Math.sin(t * 6) * 0.2; mouthT = 0.3; mouthWT = 0.6;
      if (this.modeT > 1.8) { this.dizzy = 0; this.setMode('idle'); this.say('happy'); this.idleT = 1.5; }
    } else if (m === 'evolve') {
      // driven externally
    }

    // ---- physics ----
    if (m === 'held') {
      this.pos.addScaledVector(this.vel, dt);
      this.pos.y = Math.max(0, this.pos.y);
    } else if (!this.grounded) {
      this.vel.y -= g * dt;
      this.pos.addScaledVector(this.vel, dt);
      if (this.pos.y <= 0) {
        this.pos.y = 0;
        const imp = -this.vel.y;
        if (imp > 7 && m === 'air') { this.vel.y = imp * 0.42; this.vel.x *= 0.7; this.vel.z *= 0.7; this.sqv -= imp * 0.6; sfx.land(1); sfx.bounce(); world.fx.burst(this.pos.clone().add(V(0, 0.1, 0)), 'puff', 6); if (imp > 13) this.bigFall = true; }
        else {
          this.vel.set(0, 0, 0); this.grounded = true; this.sqv -= Math.min(4.5, imp * 0.35); sfx.land(Math.min(1, imp / 8));
          world.fx.burst(this.pos.clone().add(V(0, 0.1, 0)), 'puff', imp > 5 ? 6 : 3);
          if (m === 'air') { if (this.bigFall) { this.setMode('dizzy'); this.say('oof'); } else { this.setMode('idle'); this.say('happy'); this.idleT = 1; } this.bigFall = false; }
        }
      }
    }
    // walls
    const B = world.bounds;
    if (this.pos.x < B[0]) { this.pos.x = B[0]; this.vel.x = Math.abs(this.vel.x) * 0.5; if (m === 'air') this.lagv.x += 2; }
    if (this.pos.x > B[1]) { this.pos.x = B[1]; this.vel.x = -Math.abs(this.vel.x) * 0.5; if (m === 'air') this.lagv.x -= 2; }
    if (this.pos.z < B[2]) { this.pos.z = B[2]; this.vel.z = Math.abs(this.vel.z) * 0.5; }
    if (this.pos.z > B[3]) { this.pos.z = B[3]; this.vel.z = -Math.abs(this.vel.z) * 0.5; }
    if (m === 'held' && this.pos.y > 4.2) { this.pos.y = 4.2; this.vel.y = Math.min(0, this.vel.y); }

    // ---- springs ----
    const acc = this.vel.clone().sub(this.prevVel).divideScalar(Math.max(dt, 1e-3));
    if (m === 'held' || !this.grounded) acc.y = 0;
    acc.clampLength(0, 60);
    this.lagv.addScaledVector(this.lag, -170 * dt).multiplyScalar(Math.exp(-dt * 6)).addScaledVector(acc, -0.012 * dt * 60 * 0.12);
    this.lag.addScaledVector(this.lagv, dt).clampLength(0, 0.4);
    this.sqv += (-260 * this.sq) * dt; this.sqv *= Math.exp(-dt * 7);
    this.sq = clamp(this.sq + this.sqv * dt, -0.42, 0.5);
    if (!this.grounded && m !== 'held') this.stretch.set(0, clamp(Math.abs(this.vel.y) * 0.012, 0, 0.14), 0);
    for (const k of this.pokes) { k.t += dt; k.a = k.A * Math.exp(-k.t * 7) * Math.cos(k.t * 26); k.r = k.A * 0.4 * Math.sin(k.t * 20) * Math.exp(-k.t * 5); }
    this.pokes = this.pokes.filter(k => k.t < 1.2);
    if (m !== 'eat') this.cheek = damp(this.cheek, 0, 8, dt);
    this.belly = Math.max(0, this.belly - dt * 0.004);
    if (m !== 'held') { this.pullAmt = damp(this.pullAmt, 0, 10, dt); this.pull.multiplyScalar(Math.exp(-dt * 10)); }

    // ---- face ----
    this.blinkT -= dt;
    let lid = this.lidT;
    if (this.blinkT < 0) { if (this.blinkT > -0.12) lid = 1; else this.blinkT = rnd(1.8, 4.5) * (Math.random() < 0.2 ? 0.15 : 1); }
    if (this.surprise > 0) { this.surprise -= dt * 1.6; lid = Math.min(lid, 0); mouthT = Math.max(mouthT, 0.6 * this.surprise); mouthWT = 0.6; }
    if (this.mouthHold) { mouthT = Math.max(mouthT, this.mouthHold); mouthWT = this.mouthHoldW || 1.2; }
    if (this.talkT > 0) { this.talkT -= dt; mouthT = Math.max(mouthT, 0.35 + Math.sin(t * 30) * 0.25); }
    this.lid = damp(this.lid, lid, 22, dt);
    this.happy = damp(this.happy, this.happyT, 10, dt);
    this.mouth = damp(this.mouth, mouthT, 16, dt); this.mouthW = damp(this.mouthW, mouthWT, 10, dt);
    this.lookCur.lerp(this.look, 1 - Math.exp(-dt * 10));
    this.updateFace(t, dt);

    // arms
    this.armL = damp(this.armL, this.armLT || Math.sin(t * 2.1) * 0.08, 12, dt);
    this.armR = damp(this.armR, this.armRT || -Math.sin(t * 2.1) * 0.08, 12, dt);
    this.arms[0].rotation.z = -this.armL * -1; this.arms[0].rotation.z = this.armL * -1 * -1;
    this.arms[0].rotation.z = -this.armL; this.arms[1].rotation.z = this.armR;
    this.arms[0].rotation.x = this.armL < -1 ? 0.3 : 0; this.arms[1].rotation.x = this.armR < -1 ? 0.3 : 0;
    // ears / horns wiggle with jelly
    for (const o of this.feat) { const u = o.userData.o; if (u.ear) o.rotation.z = -u.ear * (0.1 + this.lag.x * u.ear * -1.5) + Math.sin(t * 3 + u.ear) * 0.04; if (u.star) { o.rotation.z = Math.sin(t * 1.5) * 0.15; } }
    // feet dangle when off the ground
    const air = !this.grounded || m === 'held';
    this.feet.forEach((f, i) => { f.rotation.x = air ? Math.sin(t * 10 + i * 3) * 0.5 : 0; });

    // ---- transforms ----
    this.size = damp(this.size, this.sizeT, 4, dt);
    this.breathT += dt * (this.sleeping ? 1.6 : 3);
    const br = Math.sin(this.breathT) * (this.sleeping ? 0.035 : 0.018);
    const sy = 1 + this.sq + br, sxz = 1 - this.sq * 0.5 - br * 0.3;
    this.squashG.scale.set(sxz * this.size, sy * this.size, sxz * this.size);
    this.root.position.copy(this.pos);
    if (this.gazeYaw != null && m === 'idle' && this.grounded) this.yawT = damp(this.yawT, this.gazeYaw, 3, dt);
    else if (m !== 'held' && m !== 'air' && this.grounded && !this.hopTurning) this.yawT = damp(this.yawT, clamp((this.look.x - this.pos.x) * 0.08, -0.35, 0.35), 2, dt);
    this.yaw = damp(this.yaw, this.yawT, 6, dt);
    this.roll = damp(this.roll, this.rollT, 10, dt);
    this.pitch = damp(this.pitch, this.lean || 0, 6, dt);
    this.root.rotation.set(0, this.yaw, 0);
    this.squashG.rotation.set(this.pitch, 0, this.roll);
    this.bodyMat.userData.glow.value = this.glow;
    this.mats.forEach(mm => { if (mm.userData.glow) mm.userData.glow.value = this.glow; });
    this.feat.forEach(o => o.traverse(c => { if (c.material && c.material.userData && c.material.userData.glow) c.material.userData.glow.value = this.glow; }));
    this.updateMesh();
    this.root.updateMatrixWorld(true);
    if (this.cape) this.cape.update(dt, world);
    // timers
    if (this._later) { this._later = this._later.filter(l => { l.t -= dt; if (l.t <= 0) { l.fn(); return false; } return true; }); }
  }

  idleAct(world) {
    this.idleT = rnd(2.5, 5.5);
    if (this.gazeYaw != null) { this.idleT = 1; return; }
    if (this.needs.sleep < 0.15) { this.say('yawn'); this.idleT = 3; return; }
    const r = Math.random();
    const B = world.bounds;
    if (r < 0.38 && !this.stay) {
      const x = clamp(this.pos.x + rnd(-2.5, 2.5), B[0] + 0.5, B[1] - 0.5), z = clamp(this.pos.z + rnd(-1, 1), B[2] + 0.3, B[3] - 0.3);
      this.hopQ = [[lerp(this.pos.x, x, 0.5), lerp(this.pos.z, z, 0.5), 3.2], [x, z, 3.2]]; this.setMode('hop'); this.look.set(x * 1.4, 1, z + 4);
    } else if (r < 0.55) { this.wave = 1.2; this.say('hello'); this.look.set(0, 2.5, 9); }
    else if (r < 0.7) { this.look.set(rnd(-5, 5), rnd(0.5, 3), rnd(-2, 4)); this.say('curious'); }
    else if (r < 0.85 && !this.stay) { // happy bounce
      this.hopQ = [[this.pos.x, this.pos.z, 3], [this.pos.x, this.pos.z, 4.5]]; this.setMode('hop'); this.happyT = 1; later(this, 1.4, () => this.happyT = 0); this.say('happy');
    } else { this.look.set(0, 2.2, 9); this.happyT = 1; later(this, 1.2, () => this.happyT = 0); }
  }

  updateFace(t, dt) {
    const lookL = new THREE.Vector3();
    for (const e of this.eyes) {
      const E = e.userData.eye;
      e.updateMatrixWorld(true);
      lookL.copy(this.lookCur); e.worldToLocal(lookL); lookL.normalize();
      const px = clamp(lookL.x, -0.6, 0.6) * 0.085, py = clamp(lookL.y, -0.6, 0.6) * 0.075;
      if (this.dizzy > 0.5) { E.pupG.position.set(Math.cos(t * 8 * E.s) * 0.05, Math.sin(t * 8) * 0.05, 0); E.sw.visible = true; E.sw.rotation.z = t * 10 * E.s; }
      else { E.pupG.position.set(px, py, 0); E.sw.visible = false; }
      const sc = this.surprise > 0 ? 1 + this.surprise * 0.18 : 1;
      E.pupG.scale.setScalar(sc * (this.mode === 'held' ? 0.85 : 1));
      // lids: open -1.5 .. closed +1.55; happy squint lifts the lower lid
      const up = lerp(-1.5, 1.55, clamp(this.lid, 0, 1)) + this.happy * 0.55 * (1 - this.lid);
      E.up.rotation.x = Math.min(up, 1.55);
      E.lo.rotation.x = lerp(1.5, -0.55, this.happy * (1 - this.lid));
      E.lash.visible = this.lid > 0.82;
    }
    const M = this.mouthG;
    const o = clamp(this.mouth, 0, 1);
    M.open.visible = o > 0.08; M.smile.visible = o < 0.2;
    M.open.scale.set(lerp(0.6, 1.05, o) * this.mouthW, Math.max(0.05, o * 1.1), 1);
    M.smile.scale.set(1 + this.happy * 0.25, 1 + this.happy * 0.6, 1);
    this.cheeks.forEach(c => { c.material.opacity = 0.4 + this.happy * 0.35; });
  }
}

function later(pet, t, fn) { (pet._later = pet._later || []).push({ t, fn }); }

/* ---------------- verlet cape ---------------- */
class Cape {
  constructor(pet, stage, capeCol) {
    this.pet = pet; this.W = 9; this.H = 10;
    const geo = new THREE.PlaneGeometry(1, 1, this.W - 1, this.H - 1);
    const n = geo.attributes.position.count;
    const col = new Float32Array(n * 3); const red = new THREE.Color(capeCol || RED), gold = new THREE.Color(GOLD), dred = red.clone().multiplyScalar(0.78);
    for (let j = 0; j < this.H; j++) for (let i = 0; i < this.W; i++) {
      const k = j * this.W + i; const c = (stage === 2 && j >= this.H - 2) ? gold : (j < 1 ? dred : red);
      col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.mesh = new THREE.Mesh(geo, toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide, rim: 0.2 }));
    this.mesh.castShadow = true; this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    pet.scene.add(this.mesh);
    this.p = []; this.o = [];
    this.anchorsL = [];
    for (let i = 0; i < this.W; i++) {
      const a = (i / (this.W - 1) - 0.5) * 2.0; // angle around the back
      this.anchorsL.push(V(Math.sin(a) * 0.72, 0.42, -Math.cos(a) * 0.62 - 0.02));
    }
    this.rest = 1.25 / (this.H - 1); this.restW = 0;
    pet.root.updateMatrixWorld(true);
    for (let j = 0; j < this.H; j++) for (let i = 0; i < this.W; i++) {
      const a = pet.bodyG.localToWorld(this.anchorsL[i].clone()).add(V(0, -j * this.rest, -j * 0.02));
      this.p.push(a.clone()); this.o.push(a.clone());
    }
    this.restW = this.p[1].distanceTo(this.p[0]);
    this.inv = new THREE.Matrix4();
  }
  reset() {
    const pet = this.pet; pet.root.position.copy(pet.pos); pet.root.updateMatrixWorld(true);
    for (let j = 0; j < this.H; j++) for (let i = 0; i < this.W; i++) {
      const a = pet.bodyG.localToWorld(this.anchorsL[i].clone()).add(V(0, -j * this.rest, -j * 0.02));
      this.p[j * this.W + i].copy(a); this.o[j * this.W + i].copy(a);
    }
  }
  update(dt, world) {
    const { W, H, p, o, pet } = this;
    dt = Math.min(dt, 1 / 30);
    const grav = V(0, -9 * dt * dt, 0);
    const wind = pet.vel.clone().multiplyScalar(-0.02 * dt);
    for (let k = W; k < p.length; k++) {
      const v = p[k].clone().sub(o[k]).multiplyScalar(0.97);
      o[k].copy(p[k]); p[k].add(v).add(grav).add(wind);
      if (p[k].y < 0.02) p[k].y = 0.02;
    }
    for (let i = 0; i < W; i++) { const a = pet.bodyG.localToWorld(this.anchorsL[i].clone()); p[i].copy(a); o[i].copy(a); }
    this.inv.copy(pet.bodyG.matrixWorld).invert();
    const s = pet.size, q = new THREE.Vector3();
    for (let it = 0; it < 4; it++) {
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const k = j * W + i;
        if (i < W - 1) this.sat(k, k + 1, this.restW, j === 0);
        if (j < H - 1) this.sat(k, k + W, this.rest, j === 0);
      }
      // keep the cape outside the body
      for (let k = W; k < p.length; k++) {
        q.copy(p[k]).applyMatrix4(this.inv);
        const ex = q.x / (RAD.x * 1.08), ey = q.y / (RAD.y * 1.08), ez = q.z / (RAD.z * 1.1);
        const L = Math.sqrt(ex * ex + ey * ey + ez * ez);
        if (L < 1) { q.multiplyScalar(1 / L); p[k].copy(q.applyMatrix4(pet.bodyG.matrixWorld)); }
      }
    }
    const pos = this.mesh.geometry.attributes.position;
    for (let k = 0; k < p.length; k++) pos.setXYZ(k, p[k].x, p[k].y, p[k].z);
    pos.needsUpdate = true; this.mesh.geometry.computeVertexNormals();
  }
  sat(a, b, rest, pinA) {
    const pa = this.p[a], pb = this.p[b];
    const d = pb.clone().sub(pa); const L = d.length() || 1e-6; const diff = (L - rest) / L;
    if (a < this.W && b < this.W) return;
    if (a < this.W) pb.addScaledVector(d, -diff);
    else { pa.addScaledVector(d, diff * 0.5); pb.addScaledVector(d, -diff * 0.5); }
  }
}
