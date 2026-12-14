/* The street outside: a star bank (swap stars for coins) and shops where the child pays by counting coins */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { app, V, $, PRAISE, nw, shuffle } from './app.js';
import { Game } from './game.js';
import { model, labelTex, bigStar, shadowAll, FONT } from './gfx.js';
import { canvasTex, makeTv } from './world.js';
import { openVid } from './videoui.js';
import { toon, withOutline, rnd, pick } from './util.js';
import { sfx } from './audio.js';
import { shopPlan, purse } from './money.js';
import { playCount, playUrl } from './playnet.js';
import { isXmas, lightString, twinkle, wreath, candyStripe, Snow } from './xmas.js';

export const FOODS = ['apple', 'banana', 'strawberry', 'carrot', 'cookie'];
export const TOYS = ['balloon', 'duck', 'top', 'hat', 'cup'];
const TOY_NAME = { balloon: 'balloon', duck: 'rubber duck', top: 'spinning top', hat: 'party hat', cup: 'tea cup' };
export const wallet = () => app.S.coins || 0;

/* ---------- pieces ---------- */
const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
const box = (w, h, d, col, r = 0.06, ol = 0x5b5a7a) => { const m = withOutline(new RoundedBoxGeometry(w, h, d, 2, r), toon(col, { rim: 0.2 }), ol, 0.018); shadowAll(m); return m; };
function plate(txt, o = {}) {
  const w = o.w || 1.6, h = o.h || 0.5;
  const t = canvasTex(512, Math.round(512 * h / w), (x, W, H) => {
    x.fillStyle = o.bg || '#ffffff'; x.beginPath(); x.roundRect(4, 4, W - 8, H - 8, H * 0.25); x.fill();
    x.lineWidth = 8; x.strokeStyle = o.border || '#5b5a7a'; x.stroke();
    x.font = `800 ${H * 0.62}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = o.color || '#24233d'; x.fillText(txt, W / 2, H / 2 + H * 0.06, W * 0.9);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
}
/* a screen whose text can change */
function screen(w, h) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }));
  m.userData.show = (txt, sub = '', col = '#ffffff') => {
    const x = c.getContext('2d'), W = c.width, H = c.height;
    x.fillStyle = '#1f3b6e'; x.fillRect(0, 0, W, H); x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = col; x.font = `800 ${H * (sub ? 0.46 : 0.6)}px ${FONT}`; x.fillText(txt, W / 2, H * (sub ? 0.38 : 0.53), W * 0.92);
    if (sub) { x.fillStyle = '#ffd23f'; x.font = `800 ${H * 0.26}px ${FONT}`; x.fillText(sub, W / 2, H * 0.8, W * 0.92); }
    t.needsUpdate = true;
  };
  m.userData.show('');
  return m;
}
/* a coin worth 1 (gold) or 5 (silver, bigger) */
export function coin(v = 1) {
  const g = new THREE.Group(); const r = v === 5 ? 0.3 : 0.22;
  const body = withOutline(new THREE.CylinderGeometry(r, r, 0.08, 32), toon(v === 5 ? 0xd7dde8 : 0xffc83a, { rim: 0.6 }), v === 5 ? 0x6b7486 : 0x9a6b00, 0.015);
  body.rotation.x = Math.PI / 2; g.add(body);
  const face = new THREE.Mesh(new THREE.CircleGeometry(r * 0.86, 32), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(128, 128, (x, w) => {
    x.fillStyle = v === 5 ? '#eef1f6' : '#ffd760'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill();
    x.lineWidth = 6; x.strokeStyle = v === 5 ? '#8a93a6' : '#c98a00'; x.beginPath(); x.arc(64, 64, 54, 0, 7); x.stroke();
    x.font = `800 78px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = v === 5 ? '#3d4659' : '#8a5a00'; x.fillText(String(v), 64, 70);
  }) }));
  face.position.z = 0.045; g.add(face);
  g.userData.v = v; shadowAll(g); return g;
}
/* a price tag: a coin with the price on it */
function priceTag(p) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ depthWrite: false, map: canvasTex(160, 160, (x) => {
    x.fillStyle = '#ffd760'; x.beginPath(); x.arc(80, 80, 74, 0, 7); x.fill(); x.lineWidth = 9; x.strokeStyle = '#c98a00'; x.stroke();
    x.font = `800 96px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#5a3a00'; x.fillText(String(p), 80, 88);
  }) }));
  s.scale.setScalar(0.5); return s;
}
function building(o) {
  const g = new THREE.Group();
  g.add(at(box(o.w, o.h, 1.4, o.col), 0, o.h / 2, 0));
  const roof = box(o.w + 0.3, 0.26, 1.6, o.roof); roof.position.y = o.h + 0.1; g.add(roof);
  const door = box(0.8, 1.25, 0.08, o.door || 0x7a4b20, 0.04); door.position.set(0, 0.63, 0.72); g.add(door);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), toon(0xffd23f)); knob.position.set(0.26, 0.62, 0.78); g.add(knob);
  for (const sx of [-1, 1]) { const w = box(0.55, 0.55, 0.06, 0xbfe8ff, 0.03); w.position.set(sx * (o.w / 2 - 0.5), 1.25, 0.72); g.add(w); }
  const sign = plate(o.sign, { w: o.w * 0.78, h: 0.46, bg: o.signBg || '#ffffff', color: o.signCol || '#24233d', border: o.signBorder }); sign.position.set(0, o.h - 0.38, 0.72); g.add(sign);
  if (o.awning) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, o.w, 16, 1, false, 0, Math.PI), toon(o.awning)); a.rotation.z = Math.PI / 2; a.position.set(0, 1.62, 0.8); g.add(a); }
  if (o.icon) { const ic = o.icon; ic.position.set(0, o.h + 0.62, 0.1); g.add(ic); g.userData.icon = ic; }
  g.userData.dims = { w: o.w, h: o.h }; return g;
}
function lamp() { const g = new THREE.Group(); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.4, 10), toon(0x5b5a7a)); p.position.y = 1.2; const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), toon(0xfff3b0, { emissive: 0x665a20 })); l.position.y = 2.45; g.add(p, l); shadowAll(g); return g; }
/* the playground gate: an arch with a little slide and swing peeking out behind it */
function gate() {
  const g = new THREE.Group();
  for (const x of [-0.95, 0.95]) g.add(at(box(0.26, 2.3, 0.26, 0xff7a3d, 0.05), x, 1.15, 0.5));
  const top = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.13, 10, 28, Math.PI), toon(0xff7a3d, { rim: 0.3 })); top.position.set(0, 2.3, 0.5); g.add(top);
  const sign = plate('PLAYGROUND', { w: 2.0, h: 0.42, bg: '#ffd23f', color: '#24233d', border: '#c98a00' }); sign.position.set(0, 2.05, 0.66); g.add(sign);
  // behind: a slide and a swing frame
  const rod = (a, b, r, col) => { const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), toon(col)); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return m; };
  const ch = box(1.5, 0.06, 0.45, 0xffc83a, 0.02); ch.position.set(0.3, 0.8, -0.4); ch.rotation.z = -0.62; g.add(ch);
  g.add(rod(V(-0.35, 0, -0.4), V(-0.35, 1.25, -0.4), 0.05, 0x2f7df6));
  for (const x of [-1.25, -0.6]) g.add(rod(V(x, 0, -0.9), V(x, 1.8, -0.9), 0.05, 0x3dbe6a));
  g.add(rod(V(-1.3, 1.8, -0.9), V(-0.55, 1.8, -0.9), 0.05, 0x26944d));
  const seat = box(0.36, 0.06, 0.24, 0x8a5cf6, 0.02); seat.position.set(-0.92, 0.55, -0.9); g.add(seat);
  for (const dx of [-0.14, 0.14]) g.add(rod(V(-0.92 + dx, 1.8, -0.9), V(-0.92 + dx, 0.58, -0.9), 0.012, 0x5b5a7a));
  const sand = box(1.0, 0.12, 0.6, 0xf3dc9a, 0.03); sand.position.set(0.9, 0.06, -0.85); g.add(sand);
  shadowAll(g); return g;
}
/* a round badge with how many pets are at the playground right now */
function petBadge() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true })); s.scale.set(1.3, 0.65, 1);
  s.userData.show = n => {
    const x = c.getContext('2d'), W = c.width, H = c.height; x.clearRect(0, 0, W, H);
    x.fillStyle = n > 0 ? '#ff5c8a' : '#ffffff'; x.beginPath(); x.roundRect(6, 6, W - 12, H - 12, (H - 12) / 2); x.fill();
    x.lineWidth = 8; x.strokeStyle = n > 0 ? '#c83a68' : '#9aa3b5'; x.stroke();
    // a paw
    x.fillStyle = n > 0 ? '#ffffff' : '#9aa3b5';
    x.beginPath(); x.ellipse(70, 74, 20, 17, 0, 0, 7); x.fill();
    [[44, 52], [58, 36], [82, 36], [96, 52]].forEach(([px, py]) => { x.beginPath(); x.arc(px, py, 9, 0, 7); x.fill(); });
    x.font = `800 72px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), 170, 70);
    t.needsUpdate = true;
  };
  s.userData.show(0); return s;
}
function streetSet(g, o = {}) {
  g.lights({ bg: 0xbfe3ff }); g.backdrop('#8fd0ff', '#d8f0ff', -9);
  g.ground(0x9be07a);
  const walk = new THREE.Mesh(new THREE.PlaneGeometry(40, 2.2), toon(0xe6e1d6, { rim: 0 })); walk.rotation.x = -Math.PI / 2; walk.position.set(0, 0.01, 0.6); walk.receiveShadow = true; g.scene.add(walk);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(40, 2.4), toon(0x5d6170, { rim: 0 })); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.012, 2.95); road.receiveShadow = true; g.scene.add(road);
  for (let i = -9; i <= 9; i++) { const d = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.12), new THREE.MeshBasicMaterial({ color: 0xffffff })); d.rotation.x = -Math.PI / 2; d.position.set(i * 2, 0.02, 2.95); g.scene.add(d); }
  for (let i = 0; i < 7; i++) { const t = model('tree'); t.position.set(-11 + i * 3.7 + rnd(-0.5, 0.5), 0.42, -4.2 - rnd(0, 1.5)); t.scale.setScalar(rnd(1.2, 1.8)); shadowAll(t); g.scene.add(t); }
}

/* ================= THE STREET (a hub you walk around) ================= */
export class Street extends Game {
  constructor() {
    super({ s: 'street' }); streetSet(this);
    this.petAt = [0, 1.05]; this.world.bounds = [-6.2, 6.2, 0.5, 1.2];
    this.cam = { pos: V(0, 3.0, 10.2), look: V(0, 1.2, 0), fov: 38 };
    const bankIcon = bigStar(); bankIcon.scale.setScalar(1.3);
    const shopIcon = model('apple'); shopIcon.scale.setScalar(1.5);
    const toyIcon = model('balloon'); toyIcon.scale.setScalar(0.9);
    const vs = [], vidIcon = makeTv(vs); vidIcon.scale.setScalar(0.55);
    vs[0].userData.draw((x, W, H) => { x.fillStyle = '#7a4fe0'; x.fillRect(0, 0, W, H); x.fillStyle = '#ff3d3d'; x.beginPath(); x.roundRect(W / 2 - 70, H / 2 - 52, 140, 104, 30); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(W / 2 - 18, H / 2 - 30); x.lineTo(W / 2 + 32, H / 2); x.lineTo(W / 2 - 18, H / 2 + 30); x.closePath(); x.fill(); }); vidIcon.position.y = -0.3;
    const vidIconG = new THREE.Group(); vidIconG.add(vidIcon);
    this.spots = {
      bank: { x: -5.4, b: building({ w: 2.35, h: 2.5, col: 0x8fb8ff, roof: 0x2f5fb8, sign: 'BANK', signBg: '#2f5fb8', signCol: '#ffffff', signBorder: '#1f3b6e', icon: bankIcon }) },
      shop: { x: -2.7, b: building({ w: 2.5, h: 2.4, col: 0xfff1d6, roof: 0x3dbe6a, sign: 'SUPERMARKET', signBg: '#3dbe6a', signCol: '#ffffff', signBorder: '#26944d', awning: 0x3dbe6a, icon: shopIcon }) },
      toys: { x: 0, b: building({ w: 2.35, h: 2.5, col: 0xffd6e8, roof: 0xff5c8a, sign: 'TOY SHOP', signBg: '#ff5c8a', signCol: '#ffffff', signBorder: '#c83a68', awning: 0xffc0d6, icon: toyIcon }) },
      videos: { x: 2.7, b: building({ w: 2.35, h: 2.5, col: 0xe3d6ff, roof: 0x8a5cf6, sign: 'VIDEOS', signBg: '#8a5cf6', signCol: '#ffffff', signBorder: '#6a3fd0', awning: 0xc7b6f2, icon: vidIconG }) },
      play: { x: 5.4, b: gate() }
    };
    for (const [k, s] of Object.entries(this.spots)) { s.b.position.set(s.x, 0, -1.4); this.scene.add(s.b); this.tappable(s.b, () => this.visit(k)); }
    for (const x of [-4.05, -1.35, 1.35, 4.05]) this.add(lamp(), x, 0, -0.35);
    if (isXmas()) this.buildXmas();
    this.badge = petBadge(); this.badge.position.set(5.4, 1.35, -0.6); this.badge.visible = false; this.scene.add(this.badge);
    this.toyG = new THREE.Group(); this.scene.add(this.toyG);
  }
  /* Christmas: snow on the roofs, lights under them, candy-cane lamps with wreaths, and falling snow */
  buildXmas() {
    this.xlights = [];
    for (const s of Object.values(this.spots)) {
      const d = s.b.userData.dims; if (!d) continue;
      const cap = new THREE.Mesh(new RoundedBoxGeometry(d.w + 0.36, 0.09, 1.66, 2, 0.04), toon(0xffffff, { rim: 0.3 })); cap.position.set(0, d.h + 0.27, 0); s.b.add(cap);
      const pts = []; for (let k = 0; k <= 4; k++) pts.push(V(-d.w / 2 - 0.1 + (d.w + 0.2) * k / 4, d.h - 0.04, 0.84));
      const l = lightString(pts, 0.2, 0.05, 0.034); s.b.add(l); this.xlights.push(l);
    }
    const gate = this.spots.play.b, w = wreath(0.22); w.position.set(0, 3.25, 0.62); gate.add(w);
    const arch = []; for (let k = 0; k <= 8; k++) { const a = Math.PI * k / 8; arch.push(V(Math.cos(a) * 1.1, 2.3 + Math.sin(a) * 1.1, 0.5)); }
    const al = lightString(arch, 0.22, 0.0, 0.04); gate.add(al); this.xlights.push(al);
    for (const x of [-4.05, -1.35, 1.35, 4.05]) { this.add(candyStripe(2.25), x, 0.05, -0.35); const wr = wreath(0.16); wr.position.set(x, 1.75, -0.27); this.scene.add(wr); }
    this.snow = new Snow(this.scene, { n: 200, x: [-8, 8], y: [0, 5.5], z: [-1.8, 4.5] });
  }
  enter() {
    super.enter(); const S = app.S; app.pet.root.scale.setScalar(0.78);
    this.toyG.clear(); (S.toys || []).slice(-6).forEach((k, i) => { const t = model(k); t.scale.setScalar(0.7); t.position.set(-0.5 + (i % 3) * 0.55 + (i > 2 ? 0.25 : 0), 0.3, 1.25 + (i > 2 ? 0.35 : 0)); t.rotation.y = rnd(-0.5, 0.5); shadowAll(t); this.toyG.add(t); });
    this.hud(); this.moving = false; $('#sTitle').textContent = 'Our street';
    this.badge.visible = false; this.pollPets();
    setTimeout(() => { if (app.cur === this) { app.pet.say('hello'); app.pet.wave = 1.4; this.say(S.streetSeen ? 'Where shall we go?' : 'This is our street! Swap your stars for coins at the bank, then go shopping.').catch(() => { }); S.streetSeen = 1; app.save(); } }, 600);
  }
  exit() { super.exit(); app.pet.root.scale.setScalar(1); clearTimeout(this.pollT); }
  async pollPets() {
    clearTimeout(this.pollT); if (!playUrl() || app.cur !== this) return;
    const n = await playCount(); if (app.cur !== this) return;
    if (n === null) this.badge.visible = false; else { if (!this.badge.visible || n !== this.petsN) { this.badge.userData.show(n); if (this.badge.visible && n > (this.petsN || 0)) this.bounce(this.badge, 0.25); } this.badge.visible = true; this.petsN = n; }
    this.pollT = setTimeout(() => this.pollPets(), 4000);
  }
  hud() { $('#sCoins span').textContent = wallet(); $('#sStars span').textContent = app.S.stars; }
  tick(dt, t) { for (const s of Object.values(this.spots)) { const ic = s.b.userData.icon; if (ic) { ic.rotation.y = t * 1.2; ic.position.y = s.b.userData.iy || (s.b.userData.iy = ic.position.y); ic.position.y += Math.sin(t * 2 + s.x) * 0.06; } }
    if (this.snow) { this.snow.update(dt, t); this.xlights.forEach((l, i) => twinkle(l.userData.lights, t + i * 0.7)); } }
  async visit(k) {
    if (this.moving) return; const S = app.S, pet = app.pet, s = this.spots[k];
    const no = msg => { sfx.wrong(); pet.sad(); this.wobble(s.b); this.say(msg).catch(() => { }); };
    if (k === 'bank' && S.gift && S.stars < 1) return no('You have no stars to swap yet. Play a learning game to earn stars!');
    if (k === 'shop' && wallet() < 1) return no('We need coins to go shopping. Let’s swap stars at the bank first!');
    if (k === 'toys' && wallet() < 6) return no(`Toys cost 6 to 10 coins. You have ${nw(wallet())}. Swap more stars at the bank!`);
    sfx.click(); this.moving = true; this.bounce(s.b.userData.icon || s.b, 0.3);
    const mx = (pet.pos.x + s.x) / 2; pet.hopQ = Math.abs(s.x - pet.pos.x) > 2.5 ? [[mx, 0.7, 3.4], [s.x, 0.55, 3.4]] : [[s.x, 0.55, 3.4]]; pet.setMode('hop');
    try { await this.until(() => pet.grounded && pet.mode === 'idle' && Math.abs(pet.pos.x - s.x) < 0.4); } catch (e) { return; }
    pet.say('whee'); await this.wait(350).catch(() => { });
    if (app.cur !== this) return;
    if (k === 'play') { this.moving = false; app.go('playground'); return; }
    if (k === 'videos') { this.moving = false; openVid('shop', () => { this.hud(); pet.cheer && pet.cheer(0.5); }); return; }
    app.go({ bank: 'BK1', shop: 'SH1', toys: 'SH2' }[k], 'street');
  }
}

/* ================= STAR BANK (BK1): put stars in the machine, coins come out ================= */
export class Bank extends Game {
  constructor(d) {
    super(d); this.lights({ bg: 0xdfeeff }); this.backdrop('#cfe4ff', '#f4f9ff', -3);
    this.ground(0xe9e4f2);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 10), toon(0xdbe8ff, { rim: 0 })); wall.position.set(0, 5, -2.2); this.scene.add(wall);
    const sign = plate('STAR BANK', { w: 2.8, h: 0.6, bg: '#2f5fb8', color: '#ffffff', border: '#1f3b6e' }); sign.position.set(-0.6, 3.25, -2.15); this.scene.add(sign);
    // the machine
    const atm = new THREE.Group(); atm.position.set(1.55, 0, -0.2); this.scene.add(atm); this.atm = atm;
    atm.add(at(box(1.7, 2.7, 1.0, 0x2f7df6), 0, 1.35, 0));
    this.scr = screen(1.3, 0.62); this.scr.position.set(0, 2.15, 0.51); atm.add(this.scr);
    const slot = box(0.8, 0.16, 0.12, 0x1f2a44, 0.04); slot.position.set(0, 1.55, 0.52); atm.add(slot);
    const st = bigStar(); st.scale.setScalar(0.45); st.position.set(-0.6, 1.55, 0.56); atm.add(st);
    const tray = box(1.1, 0.12, 0.6, 0x1f5ed0, 0.04); tray.position.set(0, 0.62, 0.7); atm.add(tray);
    const lip = box(1.1, 0.24, 0.06, 0x1f5ed0, 0.03); lip.position.set(0, 0.74, 0.98); atm.add(lip);
    this.slotW = V(1.55, 1.55, 0.35); this.trayW = V(1.55, 0.76, 0.5);
    // a little table for the stars
    const tb = box(2.9, 0.12, 1.0, 0xd99a5a); tb.position.set(-0.95, 0.86, 0.9); this.scene.add(tb);
    for (const x of [-2.25, 0.35]) this.add(box(0.12, 0.84, 0.12, 0xb87a3e, 0.03), x, 0.42, 0.9);
    this.petAt = [-3.15, 0.3]; this.world.bounds = [-3.4, -2.9, 0.1, 0.5];
    this.cam = { pos: V(-0.5, 2.3, 6.1), look: V(-0.5, 1.25, 0), fov: 40 };
  }
  async run() {
    const S = app.S, pet = app.pet; let miss = 0;
    this.scr.userData.show('Hello!', 'Stars in, coins out');
    if (!S.gift) { S.gift = 1; S.stars += 5; app.save(); await this.say('Welcome to the star bank! Here are five stars to start you off.'); }
    await this.say('Put stars in the machine, and it gives you coins. One star makes one coin.');
    const plan = (this.def.opt || {}).plan || [2, 3, 4]; let rounds = 0;
    for (let r = 0; r < plan.length; r++) {
      const n = Math.min(plan[r], S.stars); if (n < 1) { await this.say('You have no more stars. Play a learning game to earn more!'); break; }
      app.setRounds(r, plan.length); rounds++;
      this.scr.userData.show(`Swap ${n}`, '★ stars ★');
      await this.say(`Put ${nw(n)} ${n > 1 ? 'stars' : 'star'} in the star slot.`, { keep: true, cap: `Put <b>${n}</b> ${n > 1 ? 'stars' : 'star'} in the slot` });
      const show = Math.min(S.stars, n + 2); let put = 0; const coins = [];
      for (let i = 0; i < show; i++) {
        const s = bigStar(); s.scale.setScalar(0.9); const x = -2.05 + (i % 5) * 0.56, y = 1.12 + Math.floor(i / 5) * 0.4; s.position.set(x, y, 1.0 + Math.floor(i / 5) * -0.25); this.scene.add(s); this.pop(s, 0.9);
        const hit = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); s.add(hit);
        this.draggable(s, { z: 1.0, onDrop: (d, p) => {
          if (p.distanceTo(this.slotW) > 1.05) return false;
          if (put >= n) { miss++; sfx.wrong(); pet.sad(); this.say(`That's enough! We only need ${nw(n)}.`, { cap: `Only <b>${n}</b>` }).catch(() => { }); return false; }
          this.undrag(s); put++; S.stars--; app.save();
          this.tween(s, { pos: this.slotW.clone().add(V(0, 0, 0.1)), scale: 0.2 }, 0.3).then(() => this.scene.remove(s));
          sfx.count(put); this.scr.userData.show(String(put), `of ${n}`);
          const c = coin(1); c.position.copy(this.slotW).add(V(0, -0.3, 0.2)); this.scene.add(c); coins.push(c);
          this.tween(c, { pos: this.trayW.clone().add(V((put - 1 - (n - 1) / 2) * 0.24, 0.05 + (put - 1) * 0.005, 0)), arc: 0.2 }, 0.45);
          this.say(nw(put), { cap: `<b>${put}</b>` }).catch(() => { });
          return true;
        } });
      }
      await this.until(() => put >= n);
      this.drags.forEach(d => this.tween(d.obj, { scale: 0.01 }, 0.3)); await this.wait(350); this.drags.forEach(d => this.scene.remove(d.obj)); this.drags = [];
      S.coins = wallet() + n; app.save(); sfx.right();
      this.scr.userData.show(`${n} coins!`, 'Thank you');
      pet.cheer(0.8); await this.say(`${pick(PRAISE)} ${nw(n)} ${n > 1 ? 'stars make' : 'star makes'} ${nw(n)} ${n > 1 ? 'coins' : 'coin'}. Now you have ${nw(wallet())} coins.`);
      for (const c of coins) this.tween(c, { pos: pet.worldCenter(), scale: 0.2, arc: 0.6 }, 0.5).then(() => this.scene.remove(c));
      await this.wait(600);
    }
    app.setRounds(plan.length, plan.length);
    this.winTitle = 'Bank boss!'; return rounds ? this.stars(miss, 0, 1) : 1;
  }
}

/* ================= SHOPS (SH1 supermarket, SH2 toy shop): pay by counting coins ================= */
export class Shop extends Game {
  constructor(d) {
    super(d); const toys = this.toys = !!(d.opt || {}).toys;
    this.lights({ bg: 0xfff4e6 }); this.backdrop(toys ? '#ffe0ee' : '#e4f8e4', '#fffaf2', -3); this.ground(toys ? 0xf6e3ee : 0xeee6d8);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 10), toon(toys ? 0xffe3ef : 0xe7f6e2, { rim: 0 })); wall.position.set(0, 5, -2.2); this.scene.add(wall);
    const sign = plate(toys ? 'TOY SHOP' : 'SUPERMARKET', { w: 2.8, h: 0.55, bg: toys ? '#ff5c8a' : '#3dbe6a', color: '#ffffff', border: toys ? '#c83a68' : '#26944d' }); sign.position.set(-0.4, 3.35, -2.15); this.scene.add(sign);
    // shelf
    const sh = box(4.6, 0.14, 0.9, 0xc8894a); sh.position.set(-0.4, 1.55, -1.2); this.scene.add(sh);
    const back = box(4.6, 1.8, 0.12, 0xe0a86a); back.position.set(-0.4, 1.4, -1.65); this.scene.add(back);
    for (const x of [-2.6, 1.8]) this.add(box(0.14, 1.55, 0.9, 0xb87a3e, 0.03), x, 0.78, -1.2);
    // counter and till
    const ct = box(2.6, 1.0, 1.0, toys ? 0xff8fb8 : 0x6cc98a); ct.position.set(1.7, 0.5, 0.9); this.scene.add(ct);
    const till = box(0.9, 0.6, 0.6, 0x5b5a7a); till.position.set(2.45, 1.3, 0.75); this.scene.add(till);
    this.scr = screen(0.8, 0.4); this.scr.position.set(2.45, 1.45, 1.06); this.scene.add(this.scr);
    const dish = withOutline(new THREE.CylinderGeometry(0.5, 0.42, 0.08, 32), toon(0xffffff), 0x8a8fa8, 0.015); dish.position.set(1.5, 1.04, 1.05); this.scene.add(dish);
    this.dishW = V(1.5, 1.12, 1.05);
    this.petAt = [-3.2, 0.5]; this.world.bounds = [-3.5, -2.9, 0.3, 0.7];
    this.cam = { pos: V(-0.4, 2.4, 6.3), look: V(-0.4, 1.35, 0), fov: 40 };
  }
  async run() {
    const S = app.S, pet = app.pet, toys = this.toys; let miss = 0;
    const plan = shopPlan(wallet(), toys, (this.def.opt || {}).n || 3);
    if (!plan.length) { await this.say(toys ? 'We need at least six coins for a toy. Let’s visit the bank!' : 'We need coins to go shopping. Let’s visit the bank!'); this.winTitle = 'Window shopping'; return 0; }
    await this.say(toys ? 'Welcome to the toy shop! Toys cost more, so use the big five coin and count on.' : 'Welcome to the supermarket! Pay by putting coins on the dish.');
    const kinds = shuffle((toys ? TOYS : FOODS).slice());
    for (let r = 0; r < plan.length; r++) {
      const p = plan[r]; app.setRounds(r, plan.length);
      // three things on the shelf, each with a price
      const want = kinds[r % kinds.length]; const others = shuffle((toys ? TOYS : FOODS).filter(k => k !== want)).slice(0, 2);
      const lo = toys ? 6 : 1, hi = toys ? 10 : 5; const used = new Set([p]);
      const row = shuffle([[want, p], ...others.map(k => { let q; do q = lo + Math.floor(Math.random() * (hi - lo + 1)); while (used.has(q) && used.size < hi - lo + 1); used.add(q); return [k, q]; })]);
      const items = row.map(([k, q], i) => { const m = model(k); m.scale.setScalar(toys ? 1.1 : 1.4); m.position.set(-1.9 + i * 1.5, 1.95, -1.1); this.scene.add(m); this.pop(m, m.scale.x); const tg = priceTag(q); tg.position.set(-1.9 + i * 1.5, 2.75, -0.9); this.scene.add(tg); return { k, q, m, tg }; });
      const it = items.find(o => o.k === want);
      this.fx.ring(it.m.position.clone().add(V(0, -0.2, 0)), 0xffd23f); this.bounce(it.m, 0.4); pet.look.copy(it.m.position);
      const name = toys ? TOY_NAME[want] : want;
      this.scr.userData.show(`${p}`, 'to pay');
      await this.say(`Bolo wants the ${name}. It costs ${nw(p)} coins.`, { keep: true, cap: `The ${name} costs <b>${p}</b> coins` });
      // the purse
      const pu = purse(wallet(), p, toys); let paid = 0; const onDish = [];
      const spawnCoin = (v, i) => {
        const c = coin(v); c.scale.setScalar(1.25); const x = v === 5 ? -1.9 : -1.2 + (i % 5) * 0.48, y = v === 5 ? 1.0 : 0.85 + Math.floor(i / 5) * 0.5; c.position.set(x, y, 1.5); this.scene.add(c); this.pop(c, 1.25);
        this.draggable(c, { z: 1.5, onDrop: (d, q) => {
          if (q.distanceTo(this.dishW) > 0.95) return false;
          if (paid + v > p) { miss++; sfx.wrong(); pet.sad(); this.say(v === 5 ? `The five coin is too much now. Use small coins.` : `That's too many! It costs ${nw(p)}, and you've put ${nw(paid)}.`, { cap: `It costs <b>${p}</b>` }).catch(() => { }); return false; }
          this.undrag(c); paid += v; onDish.push(c);
          this.tween(c, { pos: this.dishW.clone().add(V(rnd(-0.22, 0.22), 0.04 + onDish.length * 0.03, rnd(-0.1, 0.1))), rot: V(-Math.PI / 2 + 0.1, 0, rnd(0, 6)), scale: 1 }, 0.3);
          sfx.count(Math.min(paid, 12)); this.scr.userData.show(`${paid}`, `of ${p}`);
          this.say(nw(paid), { cap: `<b>${paid}</b>` }).catch(() => { });
          return true;
        } });
      };
      for (let i = 0; i < pu.fives; i++) spawnCoin(5, i);
      for (let i = 0; i < pu.ones; i++) spawnCoin(1, i);
      await this.until(() => paid >= p);
      sfx.right(); this.scr.userData.show('Paid!', 'Thank you');
      S.coins = wallet() - p; if (toys) { S.toys = (S.toys || []).concat(want).slice(-12); } app.save();
      this.drags.forEach(d => this.tween(d.obj, { scale: 0.01 }, 0.3)); onDish.forEach(c => this.tween(c, { pos: V(2.45, 1.3, 0.75), scale: 0.2 }, 0.4));
      await this.wait(450); this.drags.forEach(d => this.scene.remove(d.obj)); this.drags = []; onDish.forEach(c => this.scene.remove(c));
      // the item goes to Bolo
      items.filter(o => o !== it).forEach(o => { this.tween(o.m, { scale: 0.01 }, 0.3); this.tween(o.tg, { scale: 0.01 }, 0.3); });
      this.tween(it.tg, { scale: 0.01 }, 0.3);
      await this.tween(it.m, { pos: toys ? pet.worldCenter().add(V(0.9, -0.3, 0.6)) : pet.mouthWorld(), arc: 1.2 }, 0.7);
      if (!toys) { this.scene.remove(it.m); pet.eat(want); this.fx.burst(pet.mouthWorld(), 'crumb', 6, want); }
      else { pet.cheer(1); this.fx.burst(it.m.position.clone(), 'heart', 4); }
      await this.say(`${pick(PRAISE)} You paid ${nw(p)} coins${toys ? `. The ${name} is yours!` : '. Yum!'}`);
      items.forEach(o => { this.scene.remove(o.m); this.scene.remove(o.tg); });
    }
    app.setRounds(plan.length, plan.length);
    await this.say(`You have ${nw(wallet())} ${wallet() === 1 ? 'coin' : 'coins'} left.`);
    this.winTitle = toys ? 'Toy shopper!' : 'Super shopper!'; return this.stars(miss, 0, 2);
  }
}
