/* Procedural 3D props for the games: toon shaded with ink outlines, no images */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { toon, outlineMat, withOutline, starShape, starGeo, heartGeo } from './util.js';
import { canvasTex, foodMesh } from './world.js';
import { HANZI } from './hanzi.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const INK = 0x24233d;
export const FONT = '"Baloo 2", "Arial Rounded MT Bold", system-ui, sans-serif';

const OL = (geo, color, ocol = INK, th = 0.02, rim = 0.4) => withOutline(geo, toon(color, { rim }), ocol, th);
function shade(c, k) { const x = new THREE.Color(c); x.multiplyScalar(k); return x.getHex(); }
export function shadowAll(g) { g.traverse(o => { if (o.isMesh && !o.material.side) o.castShadow = true; }); return g; }

/* ---------- textures ---------- */
export function labelTex(txt, o = {}) {
  const S = o.size || 256;
  return canvasTex(S, S, (x, w, h) => {
    x.fillStyle = o.bg || '#ffffff'; x.fillRect(0, 0, w, h);
    if (o.border) { x.strokeStyle = o.border; x.lineWidth = S * 0.05; x.strokeRect(S * 0.06, S * 0.06, S * 0.88, S * 0.88); }
    x.font = `800 ${S * (o.scale || 0.72)}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (o.stroke) { x.lineWidth = S * 0.06; x.strokeStyle = o.stroke; x.strokeText(txt, w / 2, h / 2 + S * 0.06, S * 0.86); }
    x.fillStyle = o.color || '#24233d'; x.fillText(txt, w / 2, h / 2 + S * 0.06, S * 0.86);
  });
}
// draw a Chinese character from its stroke outlines (no font needed)
export function drawHanzi(x, ch, X, Y, size, color = '#24233d', upto = 99) {
  const d = HANZI[ch]; if (!d) return;
  x.save(); x.translate(X, Y); x.scale(size / 1024, -size / 1024); x.translate(0, -900);
  x.fillStyle = color;
  // pen-drawn letters and numbers are lines of even width, so draw the centre line; a loop that crosses itself (8) stays solid
  if (d.pen) { x.strokeStyle = color; x.lineWidth = d.pen * 2; x.lineCap = 'round'; x.lineJoin = 'round'; d.medians.forEach((m, i) => { if (i >= upto) return; x.beginPath(); x.moveTo(m[0][0], m[0][1]); m.slice(1).forEach(p => x.lineTo(p[0], p[1])); x.stroke(); }); }
  else d.strokes.forEach((s, i) => { if (i < upto) x.fill(new Path2D(s)); });
  x.restore();
}
export function hanziTex(ch, o = {}) {
  const S = o.size || 512;
  return canvasTex(S, S, (x, w, h) => {
    x.fillStyle = o.bg || '#fff6e6'; x.fillRect(0, 0, w, h);
    if (o.grid !== false) {
      x.strokeStyle = 'rgba(226,65,47,.85)'; x.lineWidth = S * 0.012; x.strokeRect(S * 0.05, S * 0.05, S * 0.9, S * 0.9);
      x.setLineDash([S * 0.02, S * 0.02]); x.lineWidth = S * 0.006; x.strokeStyle = 'rgba(226,65,47,.45)';
      x.beginPath(); x.moveTo(S * 0.05, S / 2); x.lineTo(S * 0.95, S / 2); x.moveTo(S / 2, S * 0.05); x.lineTo(S / 2, S * 0.95); x.stroke(); x.setLineDash([]);
    }
    drawHanzi(x, ch, S * 0.08, S * 0.08, S * 0.84, o.color || '#24233d');
  });
}

/* ---------- blocks and tiles ---------- */
export function letterBlock(txt, color = 0x2f7df6, size = 0.7, o = {}) {
  const geo = new RoundedBoxGeometry(size, size, size * (o.depth || 1), 3, size * 0.14);
  const side = toon(color, { rim: 0.4 });
  const face = new THREE.MeshToonMaterial({ map: o.tex || labelTex(txt, { color: o.ink || '#' + new THREE.Color(color).getHexString(), bg: o.bg || '#ffffff', scale: o.scale }) });
  const mats = [side, side, side, side, face, side];
  const g = new THREE.Group(); const m = new THREE.Mesh(geo, mats); m.castShadow = true;
  const ol = new THREE.Mesh(geo, outlineMat(shade(color, 0.45), 0.022));
  g.add(m, ol); g.userData.mesh = m; g.userData.size = size;
  return g;
}

/* ---------- objects for words and characters ---------- */
export function model(kind) {
  const g = new THREE.Group();
  const add = (...a) => a.forEach(o => g.add(o));
  switch (kind) {
    case 'apple': case 'banana': case 'cookie': case 'carrot': case 'strawberry': return foodMesh(kind);
    case 'sun': {
      const b = OL(new THREE.SphereGeometry(0.34, 28, 20), 0xffd23f, 0xb07a00, 0.02, 0.6); add(b);
      for (let i = 0; i < 10; i++) { const r = OL(new THREE.ConeGeometry(0.07, 0.2, 8), 0xffb62e, 0xb07a00, 0.012); const a = i / 10 * Math.PI * 2; r.position.set(Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0); r.rotation.z = a - Math.PI / 2; add(r); }
      face(g, 0.34, 0.32); g.userData.spin = 'z'; break;
    }
    case 'moon': {
      const m = OL(new THREE.TorusGeometry(0.26, 0.15, 16, 40, Math.PI * 1.25), 0xffe27a, 0xb07a00, 0.02, 0.6); m.rotation.z = Math.PI * 0.375 + Math.PI / 2; add(m); break;
    }
    case 'mountain': {
      [[0, 0.62, 0.42], [-0.34, 0.42, 0.3], [0.34, 0.46, 0.3]].forEach(([x, h, r]) => {
        const c = OL(new THREE.ConeGeometry(r, h, 7), 0x6fbf6e, 0x2e7a3d, 0.02); c.position.set(x, h / 2 - 0.3, x === 0 ? -0.05 : 0.05); add(c);
        const s = new THREE.Mesh(new THREE.ConeGeometry(r * 0.36, h * 0.36, 7), toon(0xffffff)); s.position.set(x, h - 0.3 - h * 0.18 + 0.005, x === 0 ? -0.05 : 0.05); add(s);
      }); break;
    }
    case 'water': {
      const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; const r = Math.sin(t * Math.PI) ** 0.9 * (t < 0.6 ? t / 0.6 : 1) * 0.26; pts.push(new THREE.Vector2(Math.max(0.001, i === 16 ? 0.001 : r), 0.5 - t * 0.7)); }
      const d = OL(new THREE.LatheGeometry(pts.reverse(), 24), 0x4aa8ff, 0x1f5ed0, 0.02, 0.7); add(d);
      const sh = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })); sh.position.set(-0.08, -0.02, 0.2); add(sh); break;
    }
    case 'fire': {
      const f1 = OL(new THREE.ConeGeometry(0.26, 0.7, 12), 0xff6a2d, 0xb3361a, 0.02, 0.6); f1.position.y = 0.05;
      const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.45, 12), toon(0xffd23f)); f2.position.set(0, -0.04, 0.1);
      const b = OL(new THREE.SphereGeometry(0.26, 16, 12), 0xff6a2d, 0xb3361a, 0.02); b.position.y = -0.22; b.scale.y = 0.8;
      const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), toon(0xffd23f)); b2.position.set(0, -0.22, 0.12); b2.scale.y = 0.8;
      add(f1, b, f2, b2); g.userData.flicker = [f1, f2]; break;
    }
    case 'tree': {
      const t = OL(new THREE.CylinderGeometry(0.07, 0.1, 0.5, 10), 0x9a6234, 0x5a3410); t.position.y = -0.2;
      add(t);
      [[0, 0.22, 0.3], [-0.2, 0.08, 0.2], [0.2, 0.08, 0.2], [0, 0.42, 0.18]].forEach(([x, y, r]) => { const s = OL(new THREE.SphereGeometry(r, 18, 14), 0x4cbf6b, 0x23703a); s.position.set(x, y, 0); add(s); }); break;
    }
    case 'fish': {
      const b = OL(new THREE.SphereGeometry(0.28, 24, 16), 0xff8a3d, 0xa04a10, 0.02, 0.5); b.scale.set(1.3, 0.85, 0.6);
      const t = OL(new THREE.ConeGeometry(0.18, 0.3, 4), 0xffb62e, 0xa04a10, 0.015); t.rotation.z = Math.PI / 2; t.position.x = -0.46;
      const e = eye(0.06); e.position.set(0.2, 0.06, 0.16);
      add(b, t, e); g.userData.swim = t; break;
    }
    case 'bird': {
      const b = OL(new THREE.SphereGeometry(0.26, 24, 16), 0x5bc0eb, 0x1f6f9a); b.scale.set(1.15, 1, 0.9);
      const k = OL(new THREE.ConeGeometry(0.06, 0.16, 8), 0xffb62e, 0xa04a10, 0.012); k.rotation.z = -Math.PI / 2; k.position.set(0.33, 0.02, 0);
      const w = OL(new THREE.SphereGeometry(0.15, 14, 10), 0x2f9fd8, 0x1f6f9a, 0.012); w.scale.set(1.2, 0.5, 0.4); w.position.set(-0.04, 0.02, 0.2);
      const e = eye(0.05); e.position.set(0.16, 0.1, 0.18);
      add(b, k, w, e); g.userData.wing = w; break;
    }
    case 'snake': {
      const c = new THREE.CatmullRomCurve3([V(-0.45, -0.2, 0), V(-0.2, -0.05, 0.05), V(0.05, -0.22, 0), V(0.28, -0.05, 0), V(0.4, 0.15, 0.05)]);
      const s = OL(new THREE.TubeGeometry(c, 40, 0.07, 10), 0x4cbf6b, 0x23703a); const h = OL(new THREE.SphereGeometry(0.11, 16, 12), 0x4cbf6b, 0x23703a); h.position.set(0.42, 0.2, 0.05);
      const e = eye(0.035); e.position.set(0.46, 0.25, 0.14); const tg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, 0.02), toon(0xe8334a)); tg.position.set(0.55, 0.17, 0.07);
      add(s, h, e, tg); break;
    }
    case 'sock': {
      const a = OL(new THREE.CylinderGeometry(0.13, 0.13, 0.5, 18), 0xe8473b, 0x8a1f1a); a.position.y = 0.08;
      const f = OL(new THREE.CapsuleGeometry(0.13, 0.22, 6, 14), 0xe8473b, 0x8a1f1a); f.rotation.z = Math.PI / 2; f.position.set(0.12, -0.2, 0);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.08, 18), toon(0xffffff)); st.position.y = 0.26;
      add(a, f, st); break;
    }
    case 'ant': {
      [-0.25, 0, 0.25].forEach((x, i) => { const s = OL(new THREE.SphereGeometry(i === 1 ? 0.11 : 0.15, 16, 12), 0x3a2a24, 0x110a08, 0.015, 0.6); s.position.set(x, 0, 0); add(s); });
      for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 5), toon(0x3a2a24)); l.position.set(-0.08 + (i % 3) * 0.08, -0.12, i < 3 ? 0.08 : -0.08); l.rotation.x = i < 3 ? 0.6 : -0.6; add(l); }
      const e = eye(0.04); e.position.set(0.32, 0.05, 0.1); add(e); break;
    }
    case 'top': {
      const pts = [[0.001, -0.3], [0.08, -0.22], [0.3, 0.02], [0.28, 0.08], [0.06, 0.12], [0.04, 0.3], [0.001, 0.3]].map(([a, b]) => new THREE.Vector2(a, b));
      const t = OL(new THREE.LatheGeometry(pts, 28), 0x7c5cfa, 0x3b2a8a); const band = new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.3, 0.05, 28), toon(0xffd23f)); band.position.y = 0.045;
      add(t, band); g.userData.spin = 'y'; break;
    }
    case 'tomato': {
      const t = OL(new THREE.SphereGeometry(0.3, 24, 18), 0xe8334a, 0x8a1f1a, 0.02, 0.6); t.scale.y = 0.85; add(t);
      for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 4), toon(0x3daa5c)); const a = i * 1.257; l.position.set(Math.cos(a) * 0.08, 0.26, Math.sin(a) * 0.08); l.rotation.set(Math.sin(a) * 1.4, 0, -Math.cos(a) * 1.4); add(l); } break;
    }
    case 'tent': {
      const t = OL(new THREE.ConeGeometry(0.45, 0.6, 4), 0xff8a3d, 0x9a4a10); t.rotation.y = Math.PI / 4; t.position.y = 0;
      const d = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.3), new THREE.MeshBasicMaterial({ color: 0x5a2a10 })); d.position.set(0, -0.15, 0.33); d.rotation.x = -0.6;
      add(t, d); break;
    }
    case 'pig': {
      const h = OL(new THREE.SphereGeometry(0.32, 24, 18), 0xffa3c0, 0xb0506e, 0.02, 0.5);
      const sn = OL(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 20), 0xff85a8, 0xb0506e, 0.015); sn.rotation.x = Math.PI / 2; sn.position.set(0, -0.04, 0.32);
      [-1, 1].forEach(s => { const n = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), toon(0x8a3050)); n.position.set(s * 0.045, -0.04, 0.37); add(n); const e = OL(new THREE.ConeGeometry(0.1, 0.16, 4), 0xffa3c0, 0xb0506e, 0.012); e.position.set(s * 0.2, 0.28, 0); e.rotation.z = -s * 0.4; add(e); const ey = eye(0.04); ey.position.set(s * 0.12, 0.08, 0.28); add(ey); });
      add(h, sn); break;
    }
    case 'pan': {
      const p = OL(new THREE.CylinderGeometry(0.34, 0.28, 0.12, 28), 0x5b5a7a, 0x24233d); const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.02, 28), toon(0x3a3950)); ins.position.y = 0.055;
      const h = OL(new THREE.BoxGeometry(0.45, 0.05, 0.08), 0x9a6234, 0x5a3410); h.position.set(0.55, 0.04, 0);
      const egg = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 20), toon(0xffffff)); egg.position.set(-0.03, 0.075, 0); const yolk = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), toon(0xffc21f)); yolk.position.set(-0.03, 0.09, 0); yolk.scale.y = 0.6;
      add(p, ins, h, egg, yolk); g.rotation.x = 0.5; break;
    }
    case 'pizza': {
      const sh = new THREE.Shape(); sh.moveTo(0, -0.35); sh.lineTo(-0.3, 0.3); sh.quadraticCurveTo(0, 0.42, 0.3, 0.3); sh.lineTo(0, -0.35);
      const s = OL(new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }), 0xffc84a, 0x9a6b00);
      const crust = OL(new THREE.TorusGeometry(0.36, 0.05, 8, 20, 1.0), 0xd9a066, 0x7a4b20, 0.012); crust.rotation.z = Math.PI / 2 - 0.5; crust.position.set(0, -0.03, 0.04);
      [[0, 0.1], [-0.1, 0.2], [0.12, 0.18], [0, -0.1]].forEach(([x, y]) => { const pp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 14), toon(0xd63a2f)); pp.rotation.x = Math.PI / 2; pp.position.set(x, y, 0.09); add(pp); });
      add(s, crust); break;
    }
    case 'igloo': {
      const d = OL(new THREE.SphereGeometry(0.38, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), 0xe8f6ff, 0x5a8ab0, 0.02, 0.3); d.position.y = -0.2;
      const door = OL(new THREE.CylinderGeometry(0.13, 0.13, 0.22, 16, 1, false, 0, Math.PI), 0xe8f6ff, 0x5a8ab0, 0.015); door.rotation.set(Math.PI / 2, 0, Math.PI / 2); door.position.set(0, -0.12, 0.36);
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.09, 16, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x2a3a50 })); hole.position.set(0, -0.2, 0.48);
      add(d, door, hole);
      for (let r = 0; r < 3; r++) { const ln = new THREE.Mesh(new THREE.TorusGeometry(0.38 * Math.cos(r * 0.42 + 0.3), 0.006, 4, 40), new THREE.MeshBasicMaterial({ color: 0x9ac0dd })); ln.rotation.x = Math.PI / 2; ln.position.y = -0.2 + 0.38 * Math.sin(r * 0.42 + 0.3); add(ln); } break;
    }
    case 'insect': {
      const b = OL(new THREE.SphereGeometry(0.22, 20, 14), 0xe8334a, 0x8a1f1a, 0.02, 0.6); b.scale.set(1, 0.75, 1.1);
      const h = OL(new THREE.SphereGeometry(0.11, 14, 10), 0x24233d, 0x000000, 0.012); h.position.set(0, -0.02, 0.24);
      add(b, h); for (let i = 0; i < 5; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), toon(0x24233d)); d.position.set([-0.1, 0.1, -0.08, 0.08, 0][i], 0.15, [0.05, 0.05, -0.12, -0.12, -0.03][i]); d.scale.y = 0.5; add(d); } g.rotation.x = 0.4; break;
    }
    case 'nest': {
      const n = OL(new THREE.TorusGeometry(0.28, 0.1, 10, 24), 0xa8743c, 0x5a3410); n.rotation.x = Math.PI / 2; n.position.y = -0.15;
      const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.18, 0.12, 20), toon(0x8a5a2a)); bot.position.y = -0.22;
      add(n, bot); [-0.1, 0.1, 0].forEach((x, i) => { const e = OL(new THREE.SphereGeometry(0.1, 16, 12), 0xeaf6ff, 0x6a8aa0, 0.012); e.scale.y = 1.25; e.position.set(x, -0.08, i === 2 ? -0.08 : 0.04); add(e); }); break;
    }
    case 'nut': {
      const n = OL(new THREE.SphereGeometry(0.24, 20, 16), 0xc8894a, 0x6a4020, 0.02); n.scale.y = 1.15;
      const c = OL(new THREE.SphereGeometry(0.255, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), 0x8a5a2a, 0x5a3410, 0.015); c.position.y = 0.04;
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.1, 6), toon(0x5a3410)); st.position.y = 0.3;
      add(n, c, st); break;
    }
    case 'cup': {
      const c = OL(new THREE.CylinderGeometry(0.24, 0.19, 0.42, 24), 0x2f7df6, 0x163a8a, 0.02, 0.4);
      const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 24), toon(0x9a6234)); tea.position.y = 0.19;
      const h = OL(new THREE.TorusGeometry(0.11, 0.035, 8, 20), 0x2f7df6, 0x163a8a, 0.012); h.position.set(0.25, 0, 0);
      add(c, tea, h); break;
    }
    case 'hat': {
      const b = OL(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 28), 0x3a3950, 0x111111); b.position.y = -0.2;
      const t = OL(new THREE.CylinderGeometry(0.24, 0.26, 0.42, 24), 0x3a3950, 0x111111); t.position.y = 0.03;
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.265, 0.265, 0.08, 24), toon(0xe8473b)); r.position.y = -0.12;
      add(b, t, r); break;
    }
    case 'pin': {
      const pts = [[0.001, -0.4], [0.13, -0.4], [0.16, -0.22], [0.12, 0.02], [0.06, 0.12], [0.09, 0.26], [0.06, 0.36], [0.001, 0.4]].map(([a, b]) => new THREE.Vector2(a, b));
      const p = OL(new THREE.LatheGeometry(pts, 24), 0xffffff, 0x6a6a8a, 0.02, 0.3); const s1 = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.03, 20), toon(0xe8473b)); s1.position.y = 0.13; const s2 = s1.clone(); s2.position.y = 0.18;
      add(p, s1, s2); break;
    }
    case 'balloon': {
      const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20; const a = t * Math.PI; pts.push(new THREE.Vector2(Math.max(0.001, Math.sin(a) * 0.3 * (1 - 0.25 * t)), -Math.cos(a) * 0.38 + (t > 0.95 ? 0 : 0))); }
      const b = OL(new THREE.LatheGeometry(pts, 28), 0xff5c8a, 0xa02a50, 0.02, 0.6); b.rotation.z = Math.PI;
      const k = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.07, 10), toon(0xff5c8a)); k.position.y = -0.41;
      const sh = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })); sh.position.set(-0.12, 0.12, 0.24); sh.scale.set(0.7, 1.3, 0.5);
      add(b, k, sh); g.userData.body = b; break;
    }
    case 'duck': {
      const b = OL(new THREE.SphereGeometry(0.26, 20, 16), 0xffd23f, 0x9a6b00, 0.02, 0.6); b.scale.set(1.25, 0.8, 1);
      const h = OL(new THREE.SphereGeometry(0.16, 16, 12), 0xffd23f, 0x9a6b00, 0.018, 0.6); h.position.set(0.16, 0.24, 0);
      const bk = OL(new THREE.ConeGeometry(0.06, 0.14, 10), 0xff8a3d, 0x9a4a10, 0.01); bk.rotation.z = -Math.PI / 2; bk.position.set(0.34, 0.22, 0);
      const e = eye(0.035); e.position.set(0.24, 0.3, 0.1); const e2 = eye(0.035); e2.position.set(0.24, 0.3, -0.1);
      add(b, h, bk, e, e2); break;
    }
    case 'castle': {
      const base = OL(new THREE.BoxGeometry(0.7, 0.4, 0.4), 0xeadfff, 0x5a4a9a); base.position.y = -0.1; add(base);
      [-0.32, 0.32].forEach(x => { const t = OL(new THREE.CylinderGeometry(0.11, 0.11, 0.6, 14), 0xd8c8ff, 0x5a4a9a); t.position.set(x, 0, 0); const r = OL(new THREE.ConeGeometry(0.15, 0.25, 14), 0x7c5cfa, 0x3b2a8a); r.position.set(x, 0.42, 0); add(t, r); });
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.1), new THREE.MeshBasicMaterial({ color: 0xffd23f, side: THREE.DoubleSide })); flag.position.set(0.4, 0.62, 0); add(flag);
      const door = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x5a4a9a })); door.position.set(0, -0.3, 0.21); add(door); break;
    }
    case 'toothbrush': {
      const h = OL(new THREE.CapsuleGeometry(0.05, 0.6, 4, 10), 0x35c4b5, 0x1a7a70); h.rotation.z = Math.PI / 2;
      const hd = OL(new THREE.BoxGeometry(0.2, 0.06, 0.1), 0x35c4b5, 0x1a7a70); hd.position.x = 0.38;
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.09, 0.08), toon(0xffffff)); br.position.set(0.38, 0.07, 0);
      const ps = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.1, 4, 8), toon(0x7fd8ff)); ps.rotation.z = Math.PI / 2; ps.position.set(0.38, 0.13, 0);
      add(h, hd, br, ps); break;
    }
    case 'sponge': {
      const s = OL(new RoundedBoxGeometry(0.4, 0.22, 0.28, 2, 0.06), 0xffd23f, 0x9a6b00); add(s);
      for (let i = 0; i < 6; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), toon(0xe0a800)); d.position.set(-0.13 + (i % 3) * 0.13, 0.11, i < 3 ? -0.06 : 0.06); add(d); } break;
    }
    default: { const b = OL(new THREE.IcosahedronGeometry(0.3, 1), 0xcccccc); add(b); }
  }
  shadowAll(g);
  return g;
}
function eye(r) {
  const g = new THREE.Group();
  const w = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const p = new THREE.Mesh(new THREE.SphereGeometry(r * 0.6, 10, 8), new THREE.MeshBasicMaterial({ color: INK })); p.position.z = r * 0.55;
  g.add(w, p); return g;
}
function face(g, r, z) {
  [-1, 1].forEach(s => { const e = new THREE.Mesh(new THREE.SphereGeometry(r * 0.1, 10, 8), new THREE.MeshBasicMaterial({ color: INK })); e.position.set(s * r * 0.3, r * 0.15, z); e.scale.z = 0.5; g.add(e); });
  const c = new THREE.QuadraticBezierCurve3(V(-r * 0.3, -r * 0.12, z), V(0, -r * 0.38, z + 0.01), V(r * 0.3, -r * 0.12, z));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 12, r * 0.05, 6), new THREE.MeshBasicMaterial({ color: INK })));
}

/* ---------- flat shapes for the shape train ---------- */
export const SHAPES = {
  circle: { name: 'circle', col: 0x2f7df6, info: 'A circle is round, with no corners.' },
  square: { name: 'square', col: 0x3dbe6a, info: 'A square has 4 sides, all the same.' },
  triangle: { name: 'triangle', col: 0xe8473b, info: 'A triangle has 3 sides and 3 corners.' },
  star: { name: 'star', col: 0xffc21f, info: 'A star has 5 points.' },
  rect: { name: 'rectangle', col: 0x7c5cfa, info: 'A rectangle has 4 sides, 2 long and 2 short.' }
};
export function shapeOutline(type, s = 0.32) {
  const sh = new THREE.Shape();
  if (type === 'circle') sh.absarc(0, 0, s, 0, Math.PI * 2, false);
  else if (type === 'square') { sh.moveTo(-s * 0.9, -s * 0.9); sh.lineTo(s * 0.9, -s * 0.9); sh.lineTo(s * 0.9, s * 0.9); sh.lineTo(-s * 0.9, s * 0.9); }
  else if (type === 'rect') { sh.moveTo(-s * 1.3, -s * 0.6); sh.lineTo(s * 1.3, -s * 0.6); sh.lineTo(s * 1.3, s * 0.6); sh.lineTo(-s * 1.3, s * 0.6); }
  else if (type === 'triangle') { sh.moveTo(0, s * 1.05); sh.lineTo(s * 1.05, -s * 0.8); sh.lineTo(-s * 1.05, -s * 0.8); }
  else if (type === 'star') return starShape(s * 1.15, s * 0.5);
  return sh;
}
export function shapePiece(type, s = 0.32) {
  const geo = new THREE.ExtrudeGeometry(shapeOutline(type, s), { depth: 0.14, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 3, curveSegments: 24 });
  geo.center();
  const g = OL(geo, SHAPES[type].col, shade(SHAPES[type].col, 0.45), 0.02, 0.5);
  shadowAll(g); return g;
}
export function shapeHole(type, s = 0.32) {
  const geo = new THREE.ShapeGeometry(shapeOutline(type, s * 1.08), 24);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x24233d, transparent: true, opacity: 0.35 }));
  const edge = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(shapeOutline(type, s * 1.08).getPoints(48).map(p => V(p.x, p.y, 0.002))), new THREE.LineBasicMaterial({ color: 0xffffff }));
  const g = new THREE.Group(); g.add(m, edge); return g;
}

/* ---------- accessories for dress-up ---------- */
export const OUTFITS = {
  party: { slot: 'hat', name: 'party hat', free: true }, bow: { slot: 'neck', name: 'bow tie', free: true },
  cape: { slot: 'back', name: 'hero cape' }, mask: { slot: 'eyes', name: 'hero mask' }, ribbon: { slot: 'hat', name: 'ribbon' },
  crown: { slot: 'hat', name: 'crown' }, shades: { slot: 'eyes', name: 'sunglasses' }, medal: { slot: 'neck', name: 'star medal' },
  flower: { slot: 'hat', name: 'flower' }, scarf: { slot: 'neck', name: 'scarf' }, tophat: { slot: 'hat', name: 'top hat' },
  hearts: { slot: 'eyes', name: 'heart glasses' }, wizard: { slot: 'hat', name: 'wizard hat' }, emblem: { slot: 'neck', name: 'hero badge' }
};
/* the order prizes are won in: each easy or medium challenge unlocks the next one */
export const REWARDS = ['cape', 'mask', 'ribbon', 'crown', 'shades', 'medal', 'flower', 'scarf', 'emblem', 'tophat', 'hearts', 'wizard'];
export const SLOT_DIR = { hat: [V(0, 1, 0.1), 0.02], eyes: [V(0, 0.22, 1), 0.06], neck: [V(0, -0.55, 0.85), 0.02], back: [V(0, 0.2, -1), 0.02] };
export function outfit(kind) {
  const g = new THREE.Group(); const add = (...a) => a.forEach(o => g.add(o));
  if (kind === 'party') {
    const c = OL(new THREE.ConeGeometry(0.26, 0.6, 24), 0xff5c8a, 0xa02a50); c.position.y = 0.28;
    for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.2 - i * 0.065, 0.025, 6, 24), toon(0xffd23f)); b.rotation.x = Math.PI / 2; b.position.y = 0.08 + i * 0.15; add(b); }
    const p = OL(new THREE.SphereGeometry(0.07, 12, 10), 0x5bc0eb, 0x1f6f9a, 0.012); p.position.y = 0.6; add(c, p);
  } else if (kind === 'tophat') {
    const b = OL(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 28), 0x3a3950, 0x111111); b.position.y = 0.03;
    const t = OL(new THREE.CylinderGeometry(0.26, 0.28, 0.45, 24), 0x3a3950, 0x111111); t.position.y = 0.27;
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.285, 0.08, 24), toon(0xe8473b)); r.position.y = 0.1; add(b, t, r);
  } else if (kind === 'crown') {
    const pts = []; for (let i = 0; i <= 5; i++) pts.push(new THREE.Vector2(0.28, i * 0.05));
    const band = OL(new THREE.CylinderGeometry(0.3, 0.27, 0.16, 28, 1, true), 0xffcc33, 0x9a6b00); band.position.y = 0.08; band.userData.mesh.material.side = THREE.DoubleSide;
    add(band);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const sp = OL(new THREE.ConeGeometry(0.06, 0.18, 6), 0xffcc33, 0x9a6b00, 0.012); sp.position.set(Math.cos(a) * 0.29, 0.24, Math.sin(a) * 0.29); add(sp); const j = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), toon([0xe8473b, 0x2f7df6, 0x3dbe6a][i % 3])); j.position.set(Math.cos(a) * 0.3, 0.08, Math.sin(a) * 0.3); add(j); }
  } else if (kind === 'flower') {
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const p = OL(new THREE.SphereGeometry(0.1, 12, 8), 0xff8fb8, 0xb0506e, 0.012); p.scale.set(1, 0.4, 0.7); p.position.set(Math.cos(a) * 0.12, 0.08, Math.sin(a) * 0.12); p.rotation.y = -a; add(p); }
    const c = OL(new THREE.SphereGeometry(0.07, 12, 10), 0xffd23f, 0x9a6b00, 0.012); c.position.y = 0.11; add(c); g.position.x = 0.25;
  } else if (kind === 'shades' || kind === 'hearts') {
    const col = kind === 'shades' ? 0x24233d : 0xff5c8a;
    [-1, 1].forEach(s => {
      const lens = kind === 'shades' ? new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 24), new THREE.MeshToonMaterial({ color: 0x24233d })) : new THREE.Mesh(heartGeo(0.17), toon(0xff5c8a, { rim: 0.6 }));
      if (kind === 'shades') lens.rotation.x = Math.PI / 2; lens.position.set(s * 0.29, 0, 0.02); add(lens);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 8, 28), toon(kind === 'shades' ? 0x111111 : 0xd0306a)); rim.position.set(s * 0.29, 0, 0.03); if (kind === 'shades') add(rim);
      const shine = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.12), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 })); shine.position.set(s * 0.29 - 0.06, 0.04, 0.07); shine.rotation.z = -0.5; add(shine);
    });
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.03), toon(col)); br.position.set(0, 0.03, 0.03); add(br);
  } else if (kind === 'bow') {
    [-1, 1].forEach(s => { const w = OL(new THREE.ConeGeometry(0.13, 0.22, 4), 0xe8473b, 0x8a1f1a, 0.015); w.rotation.z = s * Math.PI / 2; w.position.x = s * 0.12; add(w); });
    const k = OL(new THREE.SphereGeometry(0.06, 12, 10), 0xe8473b, 0x8a1f1a, 0.012); add(k);
  } else if (kind === 'scarf') {
    const t = OL(new THREE.TorusGeometry(0.62, 0.09, 10, 40, Math.PI * 1.1), 0x2f7df6, 0x163a8a); t.rotation.set(Math.PI / 2 + 0.25, 0, Math.PI * 0.95); t.position.set(0, 0, -0.55);
    const tail = OL(new THREE.BoxGeometry(0.16, 0.4, 0.06), 0x2f7df6, 0x163a8a, 0.015); tail.position.set(0.22, -0.2, 0.04); tail.rotation.z = 0.15;
    for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.05, 0.065), toon(0xffffff)); s.position.set(0.22 + 0.03 * i * 0.15, -0.08 - i * 0.12, 0.04); s.rotation.z = 0.15; add(s); }
    add(t, tail);
  } else if (kind === 'cape') { // a little folded cape: shown on racks; on Bolo the real cloth cape is used
    const c = OL(new THREE.ConeGeometry(0.42, 0.7, 4, 1, true), 0x7c5cfa, 0x3a2a8a, 0.02); c.rotation.y = Math.PI / 4; c.scale.z = 0.35; c.userData.mesh && (c.userData.mesh.material.side = THREE.DoubleSide);
    const col = OL(new THREE.TorusGeometry(0.16, 0.05, 8, 20), 0xffd23f, 0x9a6b00, 0.012); col.position.y = 0.33; col.rotation.x = Math.PI / 2;
    const st = OL(starGeo(0.12, 0.05), 0xffd23f, 0x9a6b00, 0.01); st.position.set(0, 0, 0.17); add(c, col, st);
  } else if (kind === 'mask') {
    const sh = new THREE.Shape(); sh.moveTo(-0.55, 0.02); sh.bezierCurveTo(-0.5, 0.2, -0.15, 0.2, 0, 0.1); sh.bezierCurveTo(0.15, 0.2, 0.5, 0.2, 0.55, 0.02); sh.bezierCurveTo(0.5, -0.17, 0.15, -0.17, 0, -0.06); sh.bezierCurveTo(-0.15, -0.17, -0.5, -0.17, -0.55, 0.02);
    [-1, 1].forEach(k => { const h = new THREE.Path(); h.absellipse(k * 0.27, 0.02, 0.11, 0.075, 0, Math.PI * 2, true); sh.holes.push(h); });
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }); geo.translate(0, 0, -0.02);
    const m = OL(geo, 0x2f7df6, 0x163a8a, 0.012); m.position.z = 0.03; add(m);
  } else if (kind === 'ribbon') {
    [-1, 1].forEach(k => { const w = OL(new THREE.SphereGeometry(0.16, 16, 10), 0xff5c8a, 0xa02a50, 0.014); w.scale.set(1.2, 0.75, 0.45); w.position.set(k * 0.17, 0.1, 0); w.rotation.z = k * 0.35; add(w); });
    const kn = OL(new THREE.SphereGeometry(0.075, 12, 10), 0xff8fb8, 0xa02a50, 0.012); kn.position.y = 0.1; add(kn);
    [-1, 1].forEach(k => { const t = OL(new THREE.BoxGeometry(0.07, 0.2, 0.03), 0xff5c8a, 0xa02a50, 0.01); t.position.set(k * 0.07, -0.02, 0.02); t.rotation.z = k * 0.4; add(t); });
    g.position.x = -0.22;
  } else if (kind === 'medal') {
    const r = OL(new THREE.BoxGeometry(0.12, 0.3, 0.02), 0x2f7df6, 0x163a8a, 0.01); r.position.y = 0.12; const r2 = r.clone(); r.rotation.z = 0.35; r2.rotation.z = -0.35; r.position.x = -0.05; r2.position.x = 0.05;
    const d = OL(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 28), 0xffcc33, 0x9a6b00, 0.012); d.rotation.x = Math.PI / 2; d.position.set(0, -0.08, 0.03);
    const st = OL(starGeo(0.08, 0.035), 0xfff3c4, 0x9a6b00, 0.008); st.position.set(0, -0.08, 0.07); add(r, r2, d, st);
  } else if (kind === 'wizard') {
    const b = OL(new THREE.CylinderGeometry(0.44, 0.44, 0.04, 28), 0x5a3ed0, 0x2a1a70); b.position.y = 0.02;
    const c = OL(new THREE.ConeGeometry(0.28, 0.75, 24), 0x7c5cfa, 0x2a1a70); c.position.y = 0.4; c.rotation.z = -0.12;
    for (let i = 0; i < 3; i++) { const st = new THREE.Mesh(starGeo(0.06, 0.025), toon(0xffd23f)); st.position.set(-0.06 + i * 0.07, 0.18 + i * 0.17, 0.2 - i * 0.05); add(st); }
    add(b, c);
  } else if (kind === 'emblem') {
    const sh = new THREE.Shape(); sh.moveTo(0, 0.2); sh.lineTo(0.22, 0.08); sh.lineTo(0.16, -0.14); sh.lineTo(0, -0.24); sh.lineTo(-0.16, -0.14); sh.lineTo(-0.22, 0.08); sh.lineTo(0, 0.2);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 });
    const e = OL(geo, 0xe8473b, 0x8a1f1a, 0.012); const st = OL(starGeo(0.09, 0.04), 0xffd23f, 0x9a6b00, 0.008); st.position.set(0, -0.01, 0.08); add(e, st);
  }
  shadowAll(g); return g;
}

/* ---------- little 3D star rating ---------- */
export function bigStar(col = 0xffd23f) { const s = withOutline(starGeo(0.3, 0.12), toon(col, { rim: 0.7 }), 0x9a6b00, 0.02); shadowAll(s); return s; }
export { heartGeo };
