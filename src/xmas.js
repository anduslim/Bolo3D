/* Christmas touches for the street and the playground. They show from 1 December to 6 January;
   ?xmas=1 or ?xmas=0 in the address turns them on or off for testing. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { V } from './app.js';
import { shadowAll } from './gfx.js';
import { toon, withOutline, starGeo, rnd } from './util.js';

export function isXmas(d = new Date()) {
  try { const q = new URLSearchParams(location.search).get('xmas'); if (q === '1') return true; if (q === '0') return false; } catch (e) { }
  const m = d.getMonth(), day = d.getDate();
  return m === 11 || (m === 0 && day <= 6);
}

const BULB = [0xff4d4d, 0xffd23f, 0x3dd16a, 0x4da6ff, 0xff8ad8];
const bulbGeo = new THREE.SphereGeometry(1, 10, 8);
function bulb(col, r) { const m = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: col })); m.scale.setScalar(r); m.userData.col = new THREE.Color(col); return m; }
const box = (w, h, d, col, r = 0.04, ol = 0x5b5a7a) => { const m = withOutline(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)), toon(col, { rim: 0.25 }), ol, 0.014); shadowAll(m); return m; };

/* lights blink in a slow chase; boost makes them run fast and bright for a moment */
export function twinkle(lights, t, boost = 0) {
  const sp = 1.6 + boost * 7;
  lights.forEach((b, i) => { const k = 0.55 + 0.45 * Math.sin(t * sp + i * 1.3); b.material.color.copy(b.userData.col).multiplyScalar(0.35 + 0.65 * Math.max(k, boost * 0.8)); });
}

/* a decorated tree: three tiers, baubles, lights and a star on top */
export function xmasTree(h = 2.4) {
  const g = new THREE.Group(), lights = [], s = h / 2.4;
  const trunk = withOutline(new THREE.CylinderGeometry(0.13 * s, 0.16 * s, 0.42 * s, 12), toon(0x8a5a2b), 0x4a2e12, 0.014); trunk.position.y = 0.21 * s; g.add(trunk);
  const pot = box(0.5 * s, 0.3 * s, 0.5 * s, 0xd9373b, 0.05, 0x7a1a1d); pot.position.y = 0.15 * s; g.add(pot);
  const tiers = [[1.0, 1.1, 0.32], [0.78, 0.95, 0.95], [0.52, 0.8, 1.5]];
  const greens = [0x2f9e57, 0x34ad5f, 0x3dbe6a];
  tiers.forEach(([r, th, yb], i) => {
    const c = withOutline(new THREE.ConeGeometry(r * s, th * s, 20), toon(greens[i], { rim: 0.25 }), 0x1d5e35, 0.016); c.position.y = (yb + th / 2) * s; g.add(c);
    const on = (frac, a, rad) => { const y = yb + th * frac, rr = r * (1 - frac) * 0.97; return V(Math.sin(a) * rr * s, y * s, Math.cos(a) * rr * s); };
    // baubles on the front half, lights in a ring
    const nb = 4 - i;
    for (let j = 0; j < nb; j++) { const a = -1.1 + 2.2 * (j + 0.5) / nb + (i % 2) * 0.25, m = new THREE.Mesh(new THREE.SphereGeometry(0.08 * s, 12, 10), toon([0xff4d4d, 0xffd23f, 0x4da6ff, 0xff8ad8][(j + i) % 4], { rim: 0.7 })); m.position.copy(on(0.12, a)); m.position.y -= 0.03 * s; g.add(m); }
    const nl = 9 - i * 2;
    for (let j = 0; j < nl; j++) { const a = (j / nl) * Math.PI * 2 + i, b = bulb(BULB[(j + i) % BULB.length], 0.045 * s); b.position.copy(on(0.45, a)); g.add(b); lights.push(b); }
  });
  const star = withOutline(starGeo(0.24 * s, 0.09 * s), toon(0xffd23f, { rim: 0.8, emissive: 0x8a6a00 }), 0x9a6b00, 0.02); star.position.y = 2.42 * s; g.add(star);
  shadowAll(g); g.userData.lights = lights; g.userData.star = star; return g;
}

/* a wrapped present; its lid can pop off */
export function present(col = 0xff4d6d, rib = 0xffd23f, w = 0.42, h = 0.34) {
  const g = new THREE.Group();
  const b = box(w, h, w, col, 0.03); b.position.y = h / 2; g.add(b);
  for (const rx of [0, Math.PI / 2]) { const r = box(0.07, h + 0.01, w + 0.01, rib, 0.02, 0x9a6b00); r.position.y = h / 2; r.rotation.y = rx; g.add(r); }
  const lid = new THREE.Group(); lid.position.y = h;
  const l = box(w + 0.05, 0.08, w + 0.05, col, 0.03); l.position.y = 0.04; lid.add(l);
  for (const a of [-0.6, 0.6]) { const loop = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.022, 8, 16), toon(rib)); loop.position.set(a * 0.12, 0.13, 0); loop.rotation.z = a; lid.add(loop); }
  g.add(lid); shadowAll(g); g.userData.lid = lid; g.userData.h = h; return g;
}

/* a string of lights that hangs in little loops between points */
export function lightString(pts, every = 0.32, sag = 0.12, r = 0.04) {
  const g = new THREE.Group(), lights = [], wire = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], n = Math.max(2, Math.round(a.distanceTo(b) / every));
    for (let j = 0; j <= n; j++) { const k = j / n, p = a.clone().lerp(b, k); p.y -= Math.sin(k * Math.PI) * sag; wire.push(p); if (j > 0 && j < n || (i === 0 && j === 0)) { const m = bulb(BULB[lights.length % BULB.length], r); m.position.copy(p); m.position.y -= r * 0.9; g.add(m); lights.push(m); } }
  }
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(wire), new THREE.LineBasicMaterial({ color: 0x24533a })); g.add(line);
  g.userData.lights = lights; return g;
}

/* a wreath with a red bow */
export function wreath(r = 0.26) {
  const g = new THREE.Group();
  const w = withOutline(new THREE.TorusGeometry(r, r * 0.32, 10, 24), toon(0x2f9e57, { rim: 0.3 }), 0x1d5e35, 0.012); g.add(w);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3, m = new THREE.Mesh(new THREE.SphereGeometry(r * 0.13, 8, 6), toon(0xff4d4d)); m.position.set(Math.cos(a) * r, Math.sin(a) * r, r * 0.25); g.add(m); }
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.ConeGeometry(r * 0.28, r * 0.55, 10), toon(0xe02a3a)); m.rotation.z = s * Math.PI / 2; m.position.set(s * r * 0.26, -r, r * 0.3); g.add(m); }
  shadowAll(g); return g;
}

/* a red and white striped band wound round a post */
export function candyStripe(h = 2.3, r = 0.065, turns = 7) {
  const pts = []; for (let i = 0; i <= 160; i++) { const k = i / 160, a = k * turns * Math.PI * 2; pts.push(V(Math.cos(a) * r, k * h, Math.sin(a) * r)); }
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 240, 0.022, 6), toon(0xe02a3a)); return m;
}

/* gently falling snow over a box of the scene */
export class Snow {
  constructor(scene, { n = 220, x = [-8, 8], y = [0, 6], z = [-3, 4] } = {}) {
    this.r = { x, y, z };
    const c = document.createElement('canvas'); c.width = c.height = 32; const ctx = c.getContext('2d');
    const gr = ctx.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, 32, 32);
    this.p = new Float32Array(n * 3); this.v = [];
    for (let i = 0; i < n; i++) { this.p[i * 3] = rnd(x[0], x[1]); this.p[i * 3 + 1] = rnd(y[0], y[1]); this.p[i * 3 + 2] = rnd(z[0], z[1]); this.v.push([rnd(0.35, 0.75), rnd(0, 6.3), rnd(0.6, 1.4)]); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    this.pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 0.11, transparent: true, depthWrite: false, opacity: 0.95 }));
    this.pts.frustumCulled = false; this.pts.raycast = () => { }; scene.add(this.pts);
  }
  update(dt, t) {
    const { x, y } = this.r, p = this.p;
    this.v.forEach(([sp, ph, f], i) => {
      p[i * 3 + 1] -= sp * dt; p[i * 3] += Math.sin(t * f + ph) * dt * 0.25;
      if (p[i * 3 + 1] < y[0]) { p[i * 3 + 1] = y[1]; p[i * 3] = rnd(x[0], x[1]); }
    });
    this.pts.geometry.attributes.position.needsUpdate = true;
  }
}
