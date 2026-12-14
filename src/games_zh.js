/* Chinese: picture characters, lantern pop and stroke-by-stroke magic brush */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { app, V, PRAISE, shuffle, setRay, nw } from './app.js';
import { Game } from './game.js';
import { model, letterBlock, hanziTex, drawHanzi, shadowAll } from './gfx.js';
import { HANZI } from './hanzi.js';
import { LATIN, LATIN_STROKES, LETTER_HINT } from './letters.js';
Object.assign(HANZI, LATIN);
import { toon, withOutline, rnd, pick } from './util.js';
import { sfx, audioInit } from './audio.js';
import { meadow, ZHQ, zhCap } from './games_learn.js';

const hanziBlock = (ch, s = 0.95) => letterBlock('', 0xe2412f, s, { tex: hanziTex(ch, { size: 256 }) });
const sayZh = (g, c, o = {}) => g.say(c, Object.assign({ lang: 'zh', cap: zhCap(c) }, o));

/* ================= PICTURE CHARACTERS (C1) ================= */
export class Zhpics extends Game {
  constructor(d) { super(d); meadow(this, { top: '#ffb38a', bottom: '#fff1d6' }); this.petAt = [-3.2, -0.4]; this.world.bounds = [-3.4, -3, -0.6, -0.2]; }
  async run() {
    const pet = app.pet; let miss = 0; const chars = (this.def.opt || {}).chars || ['日', '月', '山', '火']; const MOD = { '日': 'sun', '月': 'moon', '山': 'mountain', '火': 'fire', '水': 'water', '木': 'tree', '鱼': 'fish', '鸟': 'bird' };
    await this.say('Chinese characters started as little pictures. Watch!');
    for (let r = 0; r < chars.length; r++) {
      const c = chars[r]; app.setRounds(r, chars.length);
      const o = model(MOD[c]); o.scale.setScalar(1.7); o.position.set(0.2, 1.4, 0.3); this.scene.add(o); this.pop(o, 1.7);
      await this.say(`This is the ${ZHQ[c][1]}.`);
      // morph the picture into its character
      sfx.whoosh(); this.fx.burst(o.position.clone(), 'sparkle', 12);
      await this.tween(o, { scale: 0.01, rot: V(0, 6, 0) }, 0.5, 'inout'); this.scene.remove(o);
      const t = hanziBlock(c, 1.5); t.position.set(0.2, 1.4, 0.3); t.rotation.y = -3; this.scene.add(t); this.pop(t, 1);
      this.tween(t, { rot: V(0, 0, 0) }, 0.5);
      await this.say(`In Chinese, ${ZHQ[c][1]} is`, { cap: zhCap(c) });
      await sayZh(this, c, { keep: true }); pet.nod();
      await sayZh(this, c);
      await this.tween(t, { pos: V(-0.9 + r * 1.2, 2.75, -1.2), scale: 0.55 }, 0.5);
      t.userData.c = c; this.tappable(t, () => sayZh(this, c).catch(() => { }));
    }
    app.setRounds(chars.length, chars.length);
    await this.say('Now you find them!');
    for (const c of shuffle(chars).slice(0, 3)) {
      const opts = shuffle([c, ...shuffle(chars.filter(x => x !== c)).slice(0, 2)]);
      await this.say(`Where is ${ZHQ[c][1]}?`, { keep: true, cap: `Where is <b>${ZHQ[c][1]}</b>?` });
      await sayZh(this, c, { keep: true, cap: `Where is <b>${ZHQ[c][1]}</b>?` });
      const ok = await this.ask(opts.map(x => hanziBlock(x)), opts.indexOf(c), { x: 0.4, z: 1.2, onRight: () => sayZh(this, c).catch(() => { }) });
      if (!ok) miss++;
    }
    this.winTitle = '你好 picture reader!'; return this.stars(miss, 0, 1);
  }
}

/* ================= LANTERN POP (C2) ================= */
function lantern(ch) {
  const g = new THREE.Group(); const inner = new THREE.Group(); g.add(inner);
  const b = withOutline(new THREE.SphereGeometry(0.45, 24, 16), toon(0xe8473b, { rim: 0.6, emissive: 0x501008 }), 0x7a1a10, 0.02); b.scale.y = 0.85;
  const t = withOutline(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 18), toon(0xffcc33), 0x9a6b00, 0.012); t.position.y = 0.4;
  const bt = t.clone(); bt.position.y = -0.4;
  const tas = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.35, 8), toon(0xffcc33)); tas.position.y = -0.62;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.29, 32), new THREE.MeshBasicMaterial({ map: hanziTex(ch, { size: 256, bg: '#ffe7a0', grid: false, color: '#8a1f1a' }) })); face.position.z = 0.44;
  const str = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.6, 4), toon(0x5a3410)); str.position.y = 0.72;
  inner.add(b, t, bt, tas, face, str); shadowAll(inner); g.userData.inner = inner; g.userData.ph = rnd(0, 6);
  return g;
}
export class Lanterns extends Game {
  constructor(d) {
    super(d); this.lights({ bg: 0x24233d, hemi: 1.35, sun: 1.3 }); this.backdrop('#14122a', '#5a3a8a', -9); this.ground(0x3a4a5a, 0, 60);
    for (let i = 0; i < 70; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(rnd(0.02, 0.05), 4, 3), new THREE.MeshBasicMaterial({ color: 0xfff4c0 })); s.position.set(rnd(-14, 14), rnd(2.5, 9), -8.5); this.scene.add(s); }
    // a row of small glowing lanterns along the back
    for (let i = 0; i < 9; i++) { const l = lantern('日'); l.scale.setScalar(0.45); l.position.set(-6 + i * 1.5, 3.6 + Math.sin(i) * 0.3, -4); l.userData.inner.children[4].visible = false; this.scene.add(l); }
    this.petAt = [-3.2, 0.2]; this.world.bounds = [-3.4, -3, 0, 0.4];
    this.tickers.push((dt, t) => this.scene.children.forEach(o => { if (o.userData.inner) { o.userData.inner.position.y = Math.sin(t * 1.4 + o.userData.ph) * 0.12; o.userData.inner.rotation.z = Math.sin(t + o.userData.ph) * 0.06; } }));
  }
  async run() {
    const pet = app.pet; let miss = 0; const O = this.def.opt || {}; const pool = O.pool || ['日', '月', '山', '火', '人', '口', '大', '小'];
    const targets = shuffle(O.chars || pool).slice(0, 4);
    await this.say('It is the lantern festival! Find the lantern I say.');
    for (let r = 0; r < targets.length; r++) {
      const c = targets[r]; app.setRounds(r, targets.length);
      const opts = shuffle([c, ...shuffle(pool.filter(x => x !== c)).slice(0, 2)]);
      await this.say(`Find ${ZHQ[c][1]}.`, { keep: true, cap: `Find <b>${ZHQ[c][1]}</b>` });
      await sayZh(this, c, { keep: true, cap: `Find <b>${ZHQ[c][1]}</b> <span class="zh">${c}</span> ${ZHQ[c][0]}` });
      let flyer = null;
      const ok = await this.ask(opts.map(lantern), opts.indexOf(c), { noPed: true, y: 1.3, z: 0.6, gap: 2.0, x: 0.6, keep: true, hold: 200, onRight: it => { flyer = it; sayZh(this, c).catch(() => { }); }, onWrong: (i) => sayZh(this, opts[i], { cap: zhCap(opts[i], ' · not this one') }).catch(() => { }) });
      if (!ok) miss++;
      // the right lantern floats up into the sky, the others drift away
      const all = this.scene.children.filter(o => o.userData.inner && o.scale.x > 0.6);
      all.forEach(o => { if (o === flyer) this.tween(o, { pos: o.position.clone().add(V(rnd(-1, 1), 5, -3)), scale: 0.6 }, 2.2, 'inout'); else this.tween(o, { scale: 0.01 }, 0.5); });
      sfx.sparkle(); pet.cheer(0.7);
      await this.wait(2300); all.forEach(o => this.scene.remove(o));
    }
    app.setRounds(targets.length, targets.length);
    this.winTitle = 'Lantern hero!'; return this.stars(miss, 0, 2);
  }
}

/* ================= MAGIC BRUSH (C3) ================= */
const STK = ch => STROKES[ch] || LATIN_STROKES[ch];
const STROKES = { '十': ['横', '竖'], '人': ['撇', '捺'], '大': ['横', '撇', '捺'], '一': ['横'], '二': ['横', '横'], '三': ['横', '横', '横'],
  '口': ['竖', '横折', '横'], '日': ['竖', '横折', '横', '横'], '山': ['竖', '竖折', '竖'], '木': ['横', '竖', '撇', '捺'], '上': ['竖', '横', '横'], '下': ['横', '竖', '点'] };
const STROKE_INFO = { '横': ['héng', 'across, like a road'], '竖': ['shù', 'straight down, like rain'], '撇': ['piě', 'slide down to the left'], '捺': ['nà', 'slide down to the right'],
  '横折': ['héngzhé', 'across, then turn down'], '竖折': ['shùzhé', 'down, then turn across'], '点': ['diǎn', 'a little dot'] };
const S = 512, X0 = S * 0.08, SZ = S * 0.84;
export class Brush extends Game {
  constructor(d) {
    super(d); meadow(this, { top: '#ffd1e3', bottom: '#fff6e6', trees: false });
    this.cam = { pos: V(0.75, 1.72, 5.0), look: V(0.75, 1.5, 0), fov: 39 };
    this.petAt = [-1.75, -1.2]; this.world.bounds = [-1.9, -1.6, -1.3, -1.1];
    // easel
    const wood = toon(0xc8894a, { rim: 0.2 });
    [[-0.5, 0.15], [1.9, 0.15]].forEach(([x, r]) => { const l = withOutline(new THREE.CylinderGeometry(0.05, 0.06, 3.2, 10), wood, 0x6a4020, 0.015); l.position.set(x, 1.5, -0.2); l.rotation.z = x < 0.7 ? -r : r; this.scene.add(l); });
    const back = withOutline(new RoundedBoxGeometry(2.7, 2.7, 0.1, 2, 0.04), wood, 0x6a4020, 0.02); back.position.set(0.7, 1.6, -0.12); this.scene.add(back);
    this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = S; this.cx = this.cv.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.paper = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5), new THREE.MeshBasicMaterial({ map: this.tex })); this.paper.position.set(0.7, 1.6, -0.06); this.scene.add(this.paper);
    // brush prop that follows the finger
    const br = new THREE.Group(); const h = withOutline(new THREE.CylinderGeometry(0.04, 0.05, 0.8, 10), toon(0x9a6234), 0x5a3410, 0.015); h.position.y = 0.55; const tip = withOutline(new THREE.ConeGeometry(0.075, 0.26, 12), toon(0x24233d), 0x000000, 0.012); tip.rotation.z = Math.PI; tip.position.y = 0.05; br.add(h, tip); br.rotation.z = -0.5; br.position.set(2.4, 0.8, 0.4); this.scene.add(br); this.brushProp = br;
    this.trace = null; this.ink = [];
  }
  toChar(e) {
    setRay(e); const h = app.ray.intersectObject(this.paper, false)[0]; if (!h) return null;
    const cx = h.uv.x * S, cy = (1 - h.uv.y) * S;
    return { x: (cx - X0) * 1024 / SZ, y: 900 - (cy - X0) * 1024 / SZ, p: h.point };
  }
  toCanvas(px, py) { return [X0 + px * SZ / 1024, X0 + (900 - py) * SZ / 1024]; }
  redraw(ch, doneN, guide = true, prog = null) {
    const x = this.cx; x.fillStyle = '#fff8ec'; x.fillRect(0, 0, S, S);
    x.strokeStyle = 'rgba(226,65,47,.8)'; x.lineWidth = 6; x.strokeRect(S * 0.04, S * 0.04, S * 0.92, S * 0.92);
    if (this.latin) { [[780, '#7cb8ff', 0], [480, '#ff8a8a', 1], [150, '#2f7df6', 0]].forEach(([py, c, dash]) => { const y = this.toCanvas(0, py)[1]; x.setLineDash(dash ? [12, 10] : []); x.lineWidth = 4; x.strokeStyle = c; x.beginPath(); x.moveTo(S * 0.06, y); x.lineTo(S * 0.94, y); x.stroke(); }); x.setLineDash([]); }
    else { x.setLineDash([10, 10]); x.lineWidth = 3; x.strokeStyle = 'rgba(226,65,47,.35)'; x.beginPath(); x.moveTo(S * 0.04, S / 2); x.lineTo(S * 0.96, S / 2); x.moveTo(S / 2, S * 0.04); x.lineTo(S / 2, S * 0.96); x.moveTo(S * 0.04, S * 0.04); x.lineTo(S * 0.96, S * 0.96); x.moveTo(S * 0.96, S * 0.04); x.lineTo(S * 0.04, S * 0.96); x.stroke(); x.setLineDash([]); }
    if (guide) drawHanzi(x, ch, X0, X0, SZ, '#e6e0d6');
    drawHanzi(x, ch, X0, X0, SZ, '#24233d', doneN);
    if (prog) this.inkPart(ch, prog.k, prog.upto);
    this.tex.needsUpdate = true;
  }
  // ink the k-th stroke along its median, up to point index `upto` (can be fractional)
  inkPart(ch, k, upto) {
    const d = HANZI[ch]; const m = d.medians[k]; const x = this.cx;
    x.save(); x.translate(X0, X0); x.scale(SZ / 1024, -SZ / 1024); x.translate(0, -900);
    if (!d.pen) x.clip(new Path2D(d.strokes[k]));
    x.strokeStyle = '#e2412f'; x.lineWidth = d.pen ? d.pen * 2 : 150; x.lineCap = 'round'; x.lineJoin = 'round';
    x.beginPath(); x.moveTo(m[0][0], m[0][1]);
    const n = Math.floor(upto); for (let i = 1; i <= Math.min(n, m.length - 1); i++) x.lineTo(m[i][0], m[i][1]);
    if (n < m.length - 1) { const f = upto - n, a = m[n], b = m[n + 1]; x.lineTo(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f); }
    x.stroke(); x.restore();
  }
  startDot(ch, k) {
    const m = HANZI[ch].medians[k]; const [a, b] = this.toCanvas(m[0][0], m[0][1]); const [c, dd] = this.toCanvas(m[1][0], m[1][1]);
    const x = this.cx; x.fillStyle = '#3dbe6a'; x.beginPath(); x.arc(a, b, 16, 0, Math.PI * 2); x.fill();
    const ang = Math.atan2(dd - b, c - a); x.strokeStyle = '#3dbe6a'; x.lineWidth = 6; x.beginPath(); x.moveTo(a + Math.cos(ang) * 24, b + Math.sin(ang) * 24); x.lineTo(a + Math.cos(ang) * 64, b + Math.sin(ang) * 64); x.stroke();
    x.beginPath(); x.moveTo(a + Math.cos(ang) * 64, b + Math.sin(ang) * 64); x.lineTo(a + Math.cos(ang + 2.6) * 18 + Math.cos(ang) * 64, b + Math.sin(ang + 2.6) * 18 + Math.sin(ang) * 64); x.moveTo(a + Math.cos(ang) * 64, b + Math.sin(ang) * 64); x.lineTo(a + Math.cos(ang - 2.6) * 18 + Math.cos(ang) * 64, b + Math.sin(ang - 2.6) * 18 + Math.sin(ang) * 64); x.stroke();
    this.tex.needsUpdate = true;
  }
  brushTo(px, py) { const [a, b] = this.toCanvas(px, py); const p = this.paper.localToWorld(V((a / S - 0.5) * 2.5, (0.5 - b / S) * 2.5, 0.1)); this.brushProp.position.lerp(p, 0.8); }
  async demo(ch) {
    const n = STK(ch).length;
    for (let k = 0; k < n; k++) {
      const m = HANZI[ch].medians[k]; const s = STK(ch)[k];
      if (this.latin) this.say(LETTER_HINT[ch][k], { cap: `<b>${ch}</b> · ${LETTER_HINT[ch][k]}` }).catch(() => { }); else this.say(s, { lang: 'zh', cap: `<span class="zh">${s}</span> ${STROKE_INFO[s][0]} · ${STROKE_INFO[s][1]}` }).catch(() => { });
      // draw at an even pace along the stroke: about 3 s for a full 8, never under 1 s
      const cum = [0]; for (let i = 1; i < m.length; i++) cum.push(cum[i - 1] + Math.hypot(m[i][0] - m[i - 1][0], m[i][1] - m[i - 1][1]));
      const len = cum[cum.length - 1] || 1, dur = Math.max(1000, Math.min(4000, len * 1.6)), t0 = performance.now();
      for (; ;) {
        const t = Math.min(1, (performance.now() - t0) / dur), want = t * len; let i = 0; while (i < m.length - 2 && cum[i + 1] < want) i++;
        const q = Math.min(1, (want - cum[i]) / ((cum[i + 1] - cum[i]) || 1)), u = i + q;
        this.redraw(ch, k, true, { k, upto: u }); this.brushTo(m[i][0] + (m[i + 1][0] - m[i][0]) * q, m[i][1] + (m[i + 1][1] - m[i][1]) * q);
        if (t >= 1) break; await this.wait(30);
      }
      this.redraw(ch, k + 1); sfx.ink(); await this.wait(500);
    }
  }
  down(e) {
    audioInit();
    if (this.trace && !this.trace.done) { const q = this.toChar(e); if (q) { const m = HANZI[this.trace.ch].medians[this.trace.k]; if (Math.hypot(q.x - m[0][0], q.y - m[0][1]) < 170) { this.trace.on = true; this.trace.upto = 0; this.trace.id = e.pointerId; return; } else { this.trace.nudge = true; } return; } }
    super.down(e);
  }
  move(e) {
    const tr = this.trace;
    if (tr && tr.on && e.pointerId === tr.id) {
      const q = this.toChar(e); if (!q) return; const m = HANZI[tr.ch].medians[tr.k];
      this.brushTo(q.x, q.y);
      // advance along the median while the finger stays close to it
      let best = tr.upto;
      if (!m.cum) { m.cum = [0]; for (let i = 1; i < m.length; i++) m.cum.push(m.cum[i - 1] + Math.hypot(m[i][0] - m[i - 1][0], m[i][1] - m[i - 1][1])); }
      const at = u => { const i = Math.min(Math.floor(u), m.length - 2); return m.cum[i] + (m.cum[i + 1] - m.cum[i]) * (u - i); };
      const tol = this.latin ? 120 : 190, reach = this.latin ? 170 : 1e9;
      for (let i = Math.floor(tr.upto); i < m.length - 1; i++) {
        const a = m[i], b = m[i + 1]; const dx = b[0] - a[0], dy = b[1] - a[1]; const L = dx * dx + dy * dy || 1;
        let f = ((q.x - a[0]) * dx + (q.y - a[1]) * dy) / L; f = Math.max(0, Math.min(1, f));
        const d = Math.hypot(a[0] + dx * f - q.x, a[1] + dy * f - q.y);
        if (d < tol && i + f > best && i + f - tr.upto < 1.6 && at(i + f) - at(tr.upto) < reach) best = i + f;
      }
      if (best > tr.upto) { tr.upto = best; this.redraw(tr.ch, tr.k, true, { k: tr.k, upto: best }); if (Math.random() < 0.25) sfx.scrub(); }
      if (tr.upto >= m.length - 1.25) { tr.on = false; tr.done = true; }
      return;
    }
    super.move(e);
  }
  up(e) {
    const tr = this.trace;
    if (tr && tr.on && e.pointerId === tr.id) { tr.on = false; tr.lift = true; return; }
    super.up(e);
  }
  async run() {
    const pet = app.pet; let miss = 0; const O = this.def.opt || {}; const chars = O.chars || ['十', '人', '大']; const L = this.latin = !!O.latin;
    const SND = Object.fromEntries('abcdefghijklmnopqrstuvwxyz'.split('').map(l => [l, `{${l}}`]));
    const NUM = L && chars.every(c => /\d/.test(c)); const pet0 = app.petName ? app.petName(0) : 'Bolo';
    await this.say(NUM ? "Let's write numbers with the magic pencil!" : L ? "Let's write letters with the magic pencil!" : "Let's write Chinese with the magic brush!");
    for (let r = 0; r < chars.length; r++) {
      const ch = chars[r]; app.setRounds(r, chars.length);
      this.redraw(ch, 0);
      if (L && /\d/.test(ch)) await this.say(`This is the number ${nw(+ch)}.`, { keep: true, cap: `<b>${ch}</b> · ${nw(+ch)}` });
      else if (L) await this.say(`This is the letter ${ch}. ${ch} says ${SND[ch]}.`, { keep: true, cap: `<b>${ch}</b> says <b>${SND[ch]}</b>` }); else { await this.say(`This is`, { cap: zhCap(ch) }); await sayZh(this, ch, { keep: true }); }
      await this.say(L ? `Watch ${pet0} first.` : `Watch ${pet0}'s brush first.`, { keep: true, cap: L ? `<b>${ch}</b>` : zhCap(ch) });
      await this.demo(ch);
      await this.wait(500); this.redraw(ch, 0);
      await this.say('Your turn! Start at the green dot and follow the arrow.', { keep: true });
      for (let k = 0; k < STK(ch).length; k++) {
        const s = STK(ch)[k];
        this.redraw(ch, k); this.startDot(ch, k);
        this.trace = { ch, k, upto: 0, on: false, done: false };
        if (k > 0 && L) this.say(LETTER_HINT[ch][k], { keep: true, cap: `<b>${ch}</b> · ${LETTER_HINT[ch][k]}` }).catch(() => { });
        else if (k > 0) this.say(s, { lang: 'zh', keep: true, cap: `<span class="zh">${s}</span> ${STROKE_INFO[s][0]} · ${STROKE_INFO[s][1]}` }).catch(() => { });
        while (!this.trace.done) {
          await this.until(() => this.trace.done || this.trace.lift || this.trace.nudge);
          if (this.trace.lift && !this.trace.done) { this.trace.lift = false; if (this.trace.upto > 0.3) { miss++; this.say('Keep your finger down to the end. Try again!').catch(() => { }); } this.redraw(ch, k); this.startDot(ch, k); }
          if (this.trace.nudge) { this.trace.nudge = false; this.say('Start at the green dot.').catch(() => { }); }
        }
        this.redraw(ch, k + 1); sfx.ink(); this.fx.burst(this.brushProp.position.clone(), 'sparkle', 6); pet.nod();
        if (!L) await this.say(s, { lang: 'zh', cap: `<span class="zh">${s}</span> ${STROKE_INFO[s][0]}` });
      }
      this.trace = null;
      this.redraw(ch, 99, false); sfx.tada(); this.fx.burst(this.paper.position.clone().add(V(0, 0, 0.3)), 'star', 16); pet.cheer(0.9);
      if (L && /\d/.test(ch)) await this.say(`${pick(PRAISE)} You wrote ${nw(+ch)}!`, { cap: `<b>${ch}</b>` });
      else if (L) await this.say(`${pick(PRAISE)} You wrote ${ch}! ${SND[ch]}.`, { cap: `<b>${ch}</b>` }); else { await sayZh(this, ch); await this.say(`${pick(PRAISE)} You wrote ${ZHQ[ch] ? ZHQ[ch][1] : ''}!`, { cap: zhCap(ch) }); }
      await this.wait(400);
    }
    app.setRounds(chars.length, chars.length);
    this.winTitle = this.latin ? 'Writing star!' : 'Brush master!'; return this.stars(miss, 1, 3);
  }
}
