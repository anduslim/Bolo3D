import * as THREE from 'three';
import { Pet, BOLO, SPECIES, COLOURS } from './bolo.js';
import { World } from './world.js';
import { audioInit, sfx, voice, muted, purr } from './audio.js';
import { clamp, rnd } from './util.js';
import { app, pn, say, ABORT, setRay as appRay, stopTalk, sayAgain, caption } from './app.js';
import { outfit, OUTFITS, SLOT_DIR, REWARDS } from './gfx.js';
import { openParents, KEY } from './parents.js';
import { openChart } from './chartui.js';
import { openBook, closeBook, bookOpen } from './bookui.js';
import { openVid } from './videoui.js';
import { ensureVids } from './videos.js';
import { ensure as ensureChart } from './chart.js';
import { MapScene, ACT, ORDER } from './map.js';
import { GAMES } from './games.js';
import { Street } from './games_street.js';
import { Playground } from './games_play.js';
import { Hub, LEARN } from './learn.js';
import { TOPIC } from './curriculum.js';
import { storeMode, profileName, checkOnLoad, useProfile, leaveProfile, queueSave, onState, clean } from './profile.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const $ = s => document.querySelector(s);

/* ---------------- saved progress ---------------- */
const DEF = { stars: 0, done: {}, stage: 0, outfit: {}, seen: {}, won: [], log: {} };
let S = JSON.parse(JSON.stringify(DEF));
try { const j = localStorage.getItem('bolo3d.v1'); if (j) S = Object.assign(S, JSON.parse(j)); } catch (e) { }
function save() { try { localStorage.setItem('bolo3d.v1', JSON.stringify(S)); } catch (e) { } queueSave(S); }
app.S = S; app.save = save;

/* ---------------- renderer ---------------- */
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xbfe3ff);
const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 100);
const camBase = V(0, 2.75, 8.6), camLook = V(0, 1.3, 0);
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
  // keep the room's width in view on narrow screens
  const F = (app.cur && app.cur.cam && app.cur.cam.fov) || 34; const need = 16 / 9; camera.fov = w / h < need ? 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(F / 2)) * need / (w / h)) * 180 / Math.PI : F * Math.min(1.14, 1 + 0.16 * (w / h - need)); // very wide phones: a little more height so the scene clears the buttons
  camera.updateProjectionMatrix();
  // scale the buttons and cards to the screen so nothing covers the play area on a phone
  // phones in landscape are short, so scale up there to keep buttons big enough for small fingers
  const u = h < 500 ? clamp(Math.min(h / 455, w / 960), 0.5, 0.92) : clamp(Math.min(h / 720, w / 1280), 0.42, 1);
  document.documentElement.style.setProperty('--u', u.toFixed(3) + 'px');
  document.body.classList.toggle('short', h < 430);
}
addEventListener('resize', resize); resize();
/* stop double tap and pinch from zooming the page */
let lastTouch = 0;
document.addEventListener('touchend', e => { const n = Date.now(); if (n - lastTouch < 350 && e.cancelable) e.preventDefault(); lastTouch = n; }, { passive: false });
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
['gesturestart', 'gesturechange'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));
document.addEventListener('touchmove', e => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false });

const world = new World(scene);
const pet = new Pet(scene);
pet.stage = S.stage || 0; pet.restyle(S.pet || {});
Object.assign(app, { renderer, camera, canvas, pet });
import { HANZI as __H } from './hanzi.js'; window.__med = (c, k) => __H[c].medians[k];
window.__app = { pet, world, camera, scene, renderer, app, go: (...a) => go(...a), say: (t, o) => say(t, o).catch(() => { }), stopTalk };
export const owned = k => OUTFITS[k] && (OUTFITS[k].free || (S.won || []).includes(k) || !!(S.unlock && S.unlock.all));
export function wearOutfit() {
  ['hat', 'eyes', 'neck'].forEach(slot => { const k = S.outfit[slot]; if (k && owned(k)) { const [d, off] = SLOT_DIR[slot]; pet.attach(slot, outfit(k), d, off); } else pet.detach(slot); });
  pet.setCape(S.outfit.back === 'cape' && owned('cape') ? 0x7c5cfa : null);
}
app.owned = owned;
app.wearOutfit = wearOutfit; wearOutfit(); world.drawCalendar(S.log || {});
ensureChart(S); app.redrawChart = () => { world.drawChart(S.chart); world.drawCalendar(S.log || {}); }; app.redrawChart(); ensureVids(S); app.redrawTv = () => world.drawTv(S.vids.own.length); app.redrawTv();

/* ---------------- input ---------------- */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let ptr = null; // active gesture
const ptrWorld = V(0, 1, 3);
function setNdc(e) { const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); }
function onPlane(z) { const pl = new THREE.Plane(V(0, 0, 1), -z); const p = V(); return ray.ray.intersectPlane(pl, p) ? p : null; }
function hitPet() { const h = ray.intersectObject(pet.body, false)[0]; return h || null; }
function hitPick() { return ray.intersectObjects(world.pickables, false)[0] || null; }

function roomDown(e) {
  setNdc(e);
  const now = performance.now();
  const hp = hitPet(), hk = hitPick();
  const petFirst = hp && (!hk || hp.distance <= hk.distance);
  ptr = { id: e.pointerId, t0: now, x0: e.clientX, y0: e.clientY, last: [], moved: 0, strokes: 0, lastDir: 0, path: 0 };
  if (petFirst) {
    ptr.kind = 'pet'; ptr.hit = hp.point.clone(); ptr.onTop = pet.bodyG.worldToLocal(hp.point.clone()).y > 0.35;
    pet.setLook(hp.point.clone().add(V(0, 0, 2)));
  } else if (hk) {
    const n = hk.object.name;
    if (n === 'food' || n === 'basket') {
      let f = hk.object.userData.food;
      if (!f) { let best = 1e9; world.foods.forEach(x => { if (x.state === 'home') { const d = x.home.distanceTo(hk.point); if (d < best) { best = d; f = x; } } }); }
      if (f && f.grab()) { ptr.kind = 'food'; ptr.obj = f; ptr.z = 1.2; const p = onPlane(ptr.z); f.pos.copy(f.mesh.position); f.drag(p || f.pos); hint.did('feed0'); }
    } else if (n === 'ball') { world.ball.grab(); ptr.kind = 'ball'; ptr.z = world.ball.pos.z; world.ball.drag(onPlane(ptr.z) || world.ball.pos); }
    else if (n === 'lamp') { toggleNight(); ptr.kind = 'none'; }
    else if (n === 'wardrobe') { audioInit(); hint.did('wardrobe'); sfx.click(); world.openWardrobe(); setTimeout(() => go('D1', 'room'), 450); ptr.kind = 'none'; }
    else if (n === 'window') { audioInit(); sfx.click(); lookOutWindow(); ptr.kind = 'none'; }
    else if (n === 'door') { audioInit(); sfx.click(); goOutside(); ptr.kind = 'none'; }
    else if (n === 'chart') { audioInit(); sfx.click(); goChart(); ptr.kind = 'none'; }
    else if (n === 'tv') { audioInit(); sfx.click(); goTv(); ptr.kind = 'none'; }
    else if (n === 'book') { audioInit(); sfx.click(); readBook(hk.object.userData.i); ptr.kind = 'none'; }
    else if (n === 'calendar') { audioInit(); sfx.click(); openCal(); ptr.kind = 'none'; }
    else if (n === 'bed') { audioInit(); if (world.nightT < 0.5) toggleNight(); else goToBed(); ptr.kind = 'none'; }
  } else { ptr.kind = 'look'; }
}
function roomMove(e) {
  setNdc(e);
  const p = onPlane(pet.pos.z + 1.4); if (p) ptrWorld.copy(p);
  if (!ptr || ptr.id !== e.pointerId) { if (pet.mode === 'idle' && Math.random() < 0.3 && p) pet.setLook(p.clone().add(V(0, 0, 2))); return; }
  const now = performance.now(), dx = e.clientX - ptr.x0, dy = e.clientY - ptr.y0;
  ptr.moved = Math.max(ptr.moved, Math.hypot(dx, dy));
  ptr.last.push({ t: now, x: e.clientX, y: e.clientY }); while (ptr.last.length > 8) ptr.last.shift();
  if (ptr.kind === 'pet') {
    const hp = hitPet();
    const L = ptr.last; if (L.length > 1) {
      const a = L[L.length - 1], b = L[L.length - 2]; const sx = Math.sign(a.x - b.x);
      ptr.path += Math.hypot(a.x - b.x, a.y - b.y);
      if (sx && sx !== ptr.lastDir && Math.abs(a.x - b.x) > 2) { ptr.strokes++; ptr.lastDir = sx; }
    }
    const dt = (now - ptr.t0) / 1000;
    if (!hp) {
      // finger slid off the body: pick Bolo up
      const g = onPlane(pet.pos.z + 0.4) || ptr.hit; if (pet.grab(ptr.hit)) { ptr.kind = 'held'; pet.drag(g); hint.did('throw0'); }
    } else {
      pet.setLook(hp.point.clone().add(V(0, 0, 2)));
      const speed = ptr.path / Math.max(dt, 0.05);
      if (!ptr.onTop && ptr.strokes >= 3) { if (pet.mode === 'petted') pet.pet(false); pet.startTickle(); hint.did('tickle'); ptr.strokes = 1; ptr.didSomething = true; }
      else if (ptr.onTop && ptr.path > 60 && pet.mode !== 'tickle') { pet.pet(true, hp.point); hint.did('pet'); ptr.didSomething = true; }
      else if (!ptr.onTop && ptr.path > 260 && ptr.strokes <= 1 && pet.mode !== 'tickle') { pet.pet(true, hp.point); hint.did('pet'); ptr.didSomething = true; }
    }
  } else if (ptr.kind === 'held') { const g = onPlane(pet.pos.z + 0.0); if (g) { g.y = Math.max(g.y, 0.4); pet.drag(g); } }
  else if (ptr.kind === 'food') { const g = onPlane(ptr.z); if (g) { g.y = Math.max(g.y, 0.25); ptr.obj.drag(g); } }
  else if (ptr.kind === 'ball') { const g = onPlane(ptr.z); if (g) { g.y = Math.max(g.y, world.ball.r); world.ball.drag(g); } }
}
function flingVel(z) {
  const L = ptr.last; if (L.length < 2) return V();
  const a = L[L.length - 1]; let b = L[0]; for (const q of L) if (a.t - q.t < 110) { b = q; break; }
  const dt = Math.max(0.016, (a.t - b.t) / 1000);
  // convert screen velocity to world velocity at depth z
  const r = canvas.getBoundingClientRect(); const d = camera.position.z - z;
  const hw = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * d; const k = 2 * hw / r.height;
  return V((a.x - b.x) / dt * k, -(a.y - b.y) / dt * k, 0);
}
function roomUp(e) {
  if (!ptr || ptr.id !== e.pointerId) return;
  const dt = performance.now() - ptr.t0;
  if (ptr.kind === 'pet') {
    if (pet.mode === 'petted') pet.pet(false);
    else if (!ptr.didSomething && ptr.moved < 18 && dt < 500) { pet.poke(ptr.hit, 1); hint.did('poke'); }
  } else if (ptr.kind === 'held') { const v = flingVel(pet.pos.z); v.z = rnd(-0.5, 0.5); pet.release(v.multiplyScalar(0.9)); }
  else if (ptr.kind === 'food') { const v = flingVel(ptr.z); if (ptr.obj.state === 'held') ptr.obj.release(v.multiplyScalar(0.6)); pet.wantFood(null); }
  else if (ptr.kind === 'ball') { const v = flingVel(ptr.z); v.z = -Math.abs(v.y) * 0.15; world.ball.release(v); if (v.length() > 3) { hint.did('ball'); pet.say('curious'); } }
  ptr = null;
}
canvas.addEventListener('pointerdown', e => { audioInit(); try { canvas.setPointerCapture(e.pointerId); } catch (_) { } if (busy) return; if (app.cur === ROOM) roomDown(e); else app.cur.down(e); });
canvas.addEventListener('pointermove', e => { if (app.cur === ROOM) roomMove(e); else app.cur.move(e); });
const endAny = e => { if (app.cur === ROOM) roomUp(e); else app.cur.up(e); };
canvas.addEventListener('pointerup', endAny); canvas.addEventListener('pointercancel', endAny);
document.addEventListener('contextmenu', e => e.preventDefault());

/* ---------------- night / evolve ---------------- */
function toggleNight() {
  sfx.click();
  const on = world.nightT < 0.5; world.setNight(on);
  $('#bNight').innerHTML = on ? ICON.sun : ICON.moon;
  if (on) goToBed(); else pet.wake();
  hint.did('sleep');
}
let bedRun = 0;
async function goToBed() {
  const run = ++bedRun, b = world.bedPos;
  if (pet.sleeping) pet.wake();
  if (pet.mode === 'held') return;
  await new Promise(r => setTimeout(r, 400));
  if (run !== bedRun) return;
  if (pet.pos.distanceTo(V(b.x, 0, b.z)) > 0.4) {
    pet.hopTo(b.x, b.z, 3.6);
    const t0 = performance.now();
    await new Promise(r => { const k = () => { if (run !== bedRun || (pet.grounded && performance.now() - t0 > 250) || performance.now() - t0 > 2500) r(); else requestAnimationFrame(k); }; k(); });
    if (run !== bedRun || pet.mode === 'held') return;
  }
  pet.placeAt(b.x, b.z); pet.sleep(); world.blanket.visible = true;
}
pet.on('wake', () => { world.blanket.visible = false; });
pet.on('grab', () => { world.blanket.visible = false; bedRun++; winRun++; pet.gazeYaw = null; });
/* weather outside the window: it changes by itself now and then, and each tap on the window shows the next one */
const WX = ['sunny', 'cloudy', 'rainy', 'rainbow', 'snowy'];
const WXSAY = {
  sunny: ['It is sunny! The sun is shining.', 'happy'], cloudy: ['It is cloudy. Lots of grey clouds.', 'curious'],
  rainy: ['It is raining! Pitter patter. We need an umbrella.', 'wow'], snowy: ['It is snowing! The snow is cold and white.', 'giggle'],
  rainbow: ['Look, a rainbow! Red, orange, yellow, green, blue and purple.', 'wow']
};
world.setWeather(WX[Math.floor(Math.random() * 3)]);
setInterval(() => { if (app.cur === ROOM && !winBusy) world.setWeather(WX[(WX.indexOf(world.weather) + 1) % WX.length]); }, 150000);
let winRun = 0, winBusy = false;
async function lookOutWindow() {
  const run = ++winRun; hint.did('window');
  if (pet.mode === 'held') return;
  if (pet.sleeping) { pet.wake(); world.blanket.visible = false; }
  winBusy = true;
  const tx = -0.45, tz = -1.45; const w = world.winPos;
  if (Math.hypot(pet.pos.x - tx, pet.pos.z - tz) > 0.35) {
    pet.hopTo(tx, tz, 3.4); const t0 = performance.now();
    await new Promise(r => { const k = () => { if (run !== winRun || (pet.grounded && pet.mode === 'idle' && performance.now() - t0 > 250) || performance.now() - t0 > 2500) r(); else requestAnimationFrame(k); }; k(); });
    if (run !== winRun || pet.mode === 'held') { winBusy = false; return; }
  }
  pet.gazeYaw = Math.atan2(w.x - pet.pos.x, w.z - pet.pos.z); pet.look.copy(w);
  world.setWeather(WX[(WX.indexOf(world.weather) + 1) % WX.length]);
  await new Promise(r => setTimeout(r, 2200));
  if (run !== winRun) { winBusy = false; return; }
  pet.gazeYaw = null; pet.look.set(0, 2.2, 9);
  const night = world.nightT > 0.5;
  const [line, snd] = night && world.weather === 'sunny' ? ['It is night. I can see the moon and the stars.', 'yawn'] : WXSAY[world.weather];
  pet.say(snd); if (snd === 'happy' || snd === 'giggle') pet.cheer(0.7);
  say(line).catch(() => { });
  winBusy = false;
}
// hop the pet to a spot, waiting for it to land first; tries again if a wander got in the way
const waitFor = (ok, ms) => new Promise(r => { const t0 = performance.now(); const k = () => { if (ok() || performance.now() - t0 > ms) r(); else requestAnimationFrame(k); }; k(); });
async function hopNear(x, z, alive) {
  for (let i = 0; i < 3 && alive(); i++) {
    if (Math.hypot(pet.pos.x - x, pet.pos.z - z) < 0.4) return;
    await waitFor(() => pet.grounded && pet.mode !== 'held', 1500); if (!alive() || pet.mode === 'held') return;
    pet.hopTo(x, z, 3.4); const t0 = performance.now();
    await waitFor(() => !alive() || (pet.grounded && pet.mode === 'idle' && performance.now() - t0 > 250), 3000);
  }
}
// walk over to the wall chart, look at it, then open the star chart page
let chartRun = 0;
async function goChart() {
  const run = ++chartRun; if (busy || pet.mode === 'held') return;
  if (pet.sleeping) { pet.wake(); world.blanket.visible = false; }
  const P = world.chartPos, tx = P.x - 0.2, tz = -1.35;
  await hopNear(tx, tz, () => run === chartRun);
  if (run !== chartRun || pet.mode === 'held') return;
  pet.gazeYaw = Math.PI * 0.9; pet.look.set(P.x, 2.4, P.z); pet.wave = 1.2;
  await new Promise(r => setTimeout(r, 450)); if (run !== chartRun) return;
  openChart(() => { pet.gazeYaw = null; pet.cheer && pet.cheer(0.6); });
}
// the pet hops under the shelf, the book flies down into its paws and opens, and the pet reads it aloud
let bookRun = 0;
function flyBook(b, to, ms) {
  const from = b.position.clone(), r0 = b.rotation.y, r1 = to.y < from.y ? Math.PI * 0.5 : 0, t0 = performance.now();
  return new Promise(r => { const k = () => { const t = Math.min(1, (performance.now() - t0) / ms), e = t * t * (3 - 2 * t);
    b.position.lerpVectors(from, to, e); b.position.y += Math.sin(t * Math.PI) * 0.5; b.rotation.y = r0 + (r1 - r0) * e;
    if (t < 1) requestAnimationFrame(k); else r(); }; k(); });
}
async function readBook(i) {
  const run = ++bookRun; if (busy || pet.mode === 'held' || bookOpen()) return;
  const b = world.books && world.books[i]; if (!b) return;
  if (pet.sleeping) { pet.wake(); world.blanket.visible = false; }
  if (!b.userData.home) b.userData.home = b.position.clone();
  const H = b.userData.home;
  await hopNear(H.x, -1.35, () => run === bookRun);
  if (run !== bookRun || pet.mode === 'held') return;
  pet.gazeYaw = Math.PI; pet.look.set(H.x, H.y, H.z); pet.wave = 1;
  const c = pet.worldCenter();
  await flyBook(b, V(c.x, c.y + 0.55, c.z + 0.75), 650);
  if (run !== bookRun) { b.position.copy(H); b.rotation.y = 0; pet.gazeYaw = null; return; }
  pet.look.set(c.x, c.y + 0.5, c.z + 2);
  await new Promise(r => setTimeout(r, 250));
  b.visible = false;
  openBook(i, async () => {
    b.visible = true; pet.gazeYaw = null; pet.cheer && pet.cheer(0.6); pet.idleT = 2.5;
    await flyBook(b, H, 650); b.position.copy(H); b.rotation.y = 0;
  });
}
// the pet walks to the TV and the list of bought videos opens
let tvRun = 0;
async function goTv() {
  const run = ++tvRun; if (busy || pet.mode === 'held') return;
  if (pet.sleeping) { pet.wake(); world.blanket.visible = false; }
  const P = world.tvPos;
  await hopNear(P.x + 0.9, -1.2, () => run === tvRun);
  if (run !== tvRun || pet.mode === 'held') return;
  pet.gazeYaw = -Math.PI * 0.75; pet.look.set(P.x, 1.0, P.z); pet.wave = 1;
  await new Promise(r => setTimeout(r, 400)); if (run !== tvRun) return;
  openVid('tv', () => { pet.gazeYaw = null; pet.cheer && pet.cheer(0.5); app.redrawTv(); });
}
let outRun = 0;
async function goOutside() {
  const run = ++outRun; if (busy || pet.mode === 'held') return;
  if (pet.sleeping) { pet.wake(); world.blanket.visible = false; }
  const D = world.doorPos, B0 = world.bounds.slice();
  world.bounds = [B0[0], D.x + 0.2, D.z + 0.5, B0[3]]; // let the pet reach the doorway
  const hop = (x, z) => hopNear(x, z, () => run === outRun);
  try {
    if (Math.hypot(pet.pos.x - D.x, pet.pos.z - (D.z + 1.3)) > 0.5) { if (D.x - pet.pos.x > 2.6) await hop((pet.pos.x + D.x) / 2, -0.4); await hop(D.x - 0.1, D.z + 1.3); }
    if (run !== outRun || pet.mode === 'held') return;
    pet.gazeYaw = Math.PI; pet.look.set(D.x, 1.2, D.z - 2); pet.wave = 1.2;
    await new Promise(r => setTimeout(r, 300)); sfx.pop(); world.doorOpenT = 1;
    await new Promise(r => setTimeout(r, 900)); if (run !== outRun) return;
    pet.say('whee'); await hop(D.x, D.z + 0.55);
    if (run !== outRun) return;
    pet.gazeYaw = null; await go('street');
  } finally { world.bounds = B0; setTimeout(() => { world.doorOpenT = 0; }, 400); }
}
let evolving = false;
async function evolve(toStage) {
  if (evolving || pet.mode === 'held') return;
  evolving = true; audioInit(); purr(false);
  if (pet.sleeping) pet.wake();
  const to = toStage === undefined ? (pet.stage + 1) % 3 : toStage;
  if (to === 0) { pet.setStage(0); wearOutfit(); pet.say('happy'); banner('Back to Bolo'); evolving = false; S.stage = 0; save(); updateName(); return; }
  const from = petName(pet.stage);
  pet.setMode('evolve'); pet.look.set(0, 3, 9);
  // hop to centre
  pet.pos.set(pet.pos.x, 0, pet.pos.z);
  const startX = pet.pos.x, startZ = pet.pos.z;
  banner(`What? ${from} is evolving!`);
  sfx.evolve(); voice('wow', 1.3);
  const dim = $('#dim'); dim.style.opacity = 0.55;
  let t = 0; const T = 3.2;
  await new Promise(res => {
    let last = performance.now();
    const step = () => {
      const nowT = performance.now(); const dt = Math.min(0.1, (nowT - last) / 1000); last = nowT; t += dt;
      const k = t / T;
      pet.pos.x = startX + (0 - startX) * Math.min(1, t * 2); pet.pos.z = startZ + (0.2 - startZ) * Math.min(1, t * 2);
      pet.pos.y = Math.sin(Math.min(1, k) * Math.PI) * 1.4;
      pet.yawT = t * t * 6; pet.glow = Math.min(1, k * 1.4);
      pet.happyT = 1; pet.grounded = false;
      if (Math.random() < 0.5) world.fx.burst(pet.worldCenter().add(V(rnd(-1.4, 1.4), rnd(-1, 1.4), rnd(-0.5, 1))), 'sparkle', 1);
      if (Math.floor(t / 0.5) !== Math.floor((t - dt) / 0.5)) world.fx.ring(pet.worldCenter(), 0xfff2a8);
      if (t > T * 0.72 && pet.stage !== to) { pet.setStage(to); wearOutfit(); $('#flash').style.opacity = 1; setTimeout(() => $('#flash').style.opacity = 0, 160); sfx.tada(); world.fx.burst(pet.worldCenter(), 'star', 24); world.fx.ring(pet.worldCenter(), 0xffd23f); }
      if (t < T) requestAnimationFrame(step); else res();
    };
    requestAnimationFrame(step);
  });
  pet.yawT = 0; pet.yaw = pet.yaw % (Math.PI * 2);
  const glowDown = () => { pet.glow = Math.max(0, pet.glow - 0.05); if (pet.glow > 0) requestAnimationFrame(glowDown); };
  glowDown();
  dim.style.opacity = 0;
  pet.setMode('air'); pet.vel.set(0, 0, 0);
  banner(`${from} evolved into ${petName(to)}!`);
  setTimeout(() => { voice('happy', 1.1); pet.wave = 1.5; world.fx.burst(pet.worldCenter().add(V(0, 1.2, 0.3)), 'heart', 5); }, 900);
  updateName();
  evolving = false; S.stage = to; save();
  hint.did('evolve');
}

/* ---------------- UI ---------------- */
const ICON = {
  moon: '<svg viewBox="0 0 48 48"><path d="M30 6a18 18 0 1 0 12 30A15 15 0 0 1 30 6z" fill="#ffd23f" stroke="#9a6b00" stroke-width="3" stroke-linejoin="round"/></svg>',
  sun: '<svg viewBox="0 0 48 48"><g stroke="#e0a100" stroke-width="4" stroke-linecap="round">' + Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return `<line x1="${24 + Math.cos(a) * 15}" y1="${24 + Math.sin(a) * 15}" x2="${24 + Math.cos(a) * 21}" y2="${24 + Math.sin(a) * 21}"/>`; }).join('') + '</g><circle cx="24" cy="24" r="10" fill="#ffd23f" stroke="#e0a100" stroke-width="3"/></svg>',
  evolve: '<svg viewBox="0 0 48 48"><path d="M24 4l5 13 14 1-11 9 4 14-12-8-12 8 4-14L5 18l14-1z" fill="#ffd23f" stroke="#9a6b00" stroke-width="3" stroke-linejoin="round"/><path d="M24 15v12M18 21h12" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>',
  cal: '<svg viewBox="0 0 48 48"><rect x="6" y="9" width="36" height="33" rx="6" fill="#fff" stroke="#5b5a7a" stroke-width="3.5"/><path d="M6 18h36" stroke="#5b5a7a" stroke-width="3.5"/><rect x="6" y="9" width="36" height="9" rx="4" fill="#ff5c8a"/><path d="M15 5v8M33 5v8" stroke="#5b5a7a" stroke-width="3.5" stroke-linecap="round"/><path d="M24 23l2.4 5 5.4.6-4 3.7 1.1 5.3-4.9-2.8-4.9 2.8 1.1-5.3-4-3.7 5.4-.6z" fill="#ffd23f" stroke="#c98a00" stroke-width="1.5"/></svg>',
  sound: '<svg viewBox="0 0 48 48"><path d="M8 18v12h8l10 8V10l-10 8z" fill="#5b5a7a"/><path d="M32 17a9 9 0 0 1 0 14M36 12a15 15 0 0 1 0 24" stroke="#5b5a7a" stroke-width="4" fill="none" stroke-linecap="round"/></svg>',
  mute: '<svg viewBox="0 0 48 48"><path d="M8 18v12h8l10 8V10l-10 8z" fill="#5b5a7a"/><path d="M33 19l10 10M43 19L33 29" stroke="#e8473b" stroke-width="4" stroke-linecap="round"/></svg>',
  food: '<svg viewBox="0 0 48 48"><circle cx="24" cy="27" r="15" fill="#e8473b" stroke="#8a1f1a" stroke-width="3"/><path d="M24 12q2-6 7-7" stroke="#7a4b20" stroke-width="3" fill="none"/><ellipse cx="31" cy="10" rx="5" ry="3" fill="#4cbf6b"/></svg>',
  fun: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="17" fill="#fff" stroke="#24233d" stroke-width="3"/><path d="M24 7a17 17 0 0 1 0 34M24 7a17 17 0 0 0 0 34" fill="none"/><path d="M8 18q16 8 32 0" stroke="#ff5964" stroke-width="6" fill="none"/><path d="M8 30q16-8 32 0" stroke="#35a7ff" stroke-width="6" fill="none"/></svg>',
  sleep: '<svg viewBox="0 0 48 48"><path d="M28 8a16 16 0 1 0 12 26A13 13 0 0 1 28 8z" fill="#9b8cff" stroke="#3b2a8a" stroke-width="3"/></svg>'
};
$('#bNight').innerHTML = ICON.moon; $('#bCal').innerHTML = ICON.cal; $('#bSound').innerHTML = ICON.sound;
$('#mFood .ic').innerHTML = ICON.food; $('#mFun .ic').innerHTML = ICON.fun; $('#mSleep .ic').innerHTML = ICON.sleep;
$('#bNight').onclick = () => { audioInit(); toggleNight(); };
$('#bCal').onclick = () => { audioInit(); sfx.click(); openCal(); };
app.evolve = evolve;
$('#bSound').onclick = () => { audioInit(); muted.v = !muted.v; if (muted.v) purr(false); $('#bSound').innerHTML = muted.v ? ICON.mute : ICON.sound; };
function petName(st = pet.stage) {
  const P = S.pet || {}; const sp = SPECIES[P.species] ? P.species : 'bolo'; const nm = (P.name || '').trim();
  if (!nm && sp === 'bolo') return BOLO.names[st];
  const base = nm || SPECIES[sp].name; return [base, `Super ${base}`, `Mega ${base}`][st];
}
app.petName = petName;
function updateName() { $('#name').textContent = petName(); document.querySelectorAll('#pips i').forEach((p, i) => p.classList.toggle('on', i <= pet.stage)); }
updateName();
let bannerT = null;
function banner(txt) { const b = $('#banner'); b.textContent = txt; b.classList.add('show'); clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove('show'), 2600); }

/* hints: an animated hand shows the next thing to try */
const hint = (() => {
  const steps = [
    { id: 'poke', txt: 'Tap your pet', g: 'tap', at: () => pet.worldCenter().add(V(0.3, 0.2, 0.9)) },
    { id: 'tickle', txt: 'Tickle the tummy', g: 'rub', at: () => pet.worldCenter().add(V(0, -0.35, 0.95)) },
    { id: 'pet', txt: 'Stroke your pet’s head', g: 'stroke', at: () => pet.worldCenter().add(V(0, 0.85, 0.4)) },
    { id: 'throw0', txt: 'Drag your pet up and let go', g: 'lift', at: () => pet.worldCenter().add(V(0.5, 0.1, 0.9)) },
    { id: 'feed0', txt: 'Drag food to your pet’s mouth', g: 'drag', at: () => world.basketG.position.clone().add(V(0, 0.8, 0.3)) },
    { id: 'ball', txt: 'Throw the ball', g: 'flick', at: () => world.ball.pos.clone() },
    { id: 'sleep', txt: 'Tap the bed for bedtime', g: 'tap', at: () => world.bedPos.clone().add(V(0, 0.5, 0.4)) },
    { id: 'wardrobe', txt: 'Open the wardrobe', g: 'tap', at: () => world.wardrobeG.position.clone().add(V(0, 1.4, 0.5)) },
    { id: 'window', txt: 'Tap the window to see the weather', g: 'tap', at: () => world.winPos.clone().add(V(0.3, -0.3, 0.3)) }
  ];
  const done = new Set(); let idle = 0;
  const el = $('#hand'), lab = $('#hintTxt'), dots = $('#dots');
  dots.innerHTML = steps.map(s => `<i data-id="${s.id}"></i>`).join('');
  function cur() { return steps.find(s => !done.has(s.id)); }
  return {
    did(id) {
      if (done.has(id)) { idle = 0; return; } done.add(id); idle = 0;
      const d = dots.querySelector(`[data-id="${id}"]`); if (d) { d.classList.add('on'); sfx.ding(); }
      el.classList.remove('show'); lab.classList.remove('show');
      if (done.size === steps.length) banner('You found every game!');
    },
    update(dt) {
      idle += dt; const s = cur();
      const show = s && idle > 2.5 && pet.mode !== 'held' && pet.mode !== 'evolve' && !ptr;
      if (!show) { el.classList.remove('show'); lab.classList.toggle('show', !!s && idle > 2.5 && !ptr); if (s) lab.textContent = s.txt; return; }
      lab.textContent = s.txt; lab.classList.add('show');
      if (!s.at) { el.classList.remove('show'); return; }
      const p = s.at().project(camera); const r = canvas.getBoundingClientRect();
      const x = (p.x + 1) / 2 * r.width, y = (1 - p.y) / 2 * r.height;
      el.style.left = x + 'px'; el.style.top = y + 'px'; el.dataset.g = s.g; el.classList.add('show');
    }
  };
})();

/* ---------------- scenes: room, map and games ---------------- */
let busy = false;
const ROOM = {
  enter() {
    pet.moveTo(scene); pet.stay = false; pet.root.scale.setScalar(1); pet.placeAt(0, 0.2); pet.look.set(0, 2.5, 9);
    world.drawCalendar(S.log || {}); world.blanket.visible = false;
  },
  update(dt, T) {
    pet.update(dt, T, world);
    world.update(dt, T, pet);
    const cx = clamp(pet.pos.x * 0.25, -1, 1);
    camera.position.set(camBase.x + cx + Math.sin(T * 0.3) * 0.15, camBase.y + Math.sin(T * 0.4) * 0.06 + (pet.mode === 'held' ? pet.pos.y * 0.15 : 0), camBase.z);
    camera.lookAt(camLook.x + cx * 0.6, camLook.y + (pet.mode === 'held' ? pet.pos.y * 0.25 : 0), camLook.z);
    $('#mFood b').style.width = (pet.needs.food * 100) + '%';
    $('#mFun b').style.width = (pet.needs.fun * 100) + '%';
    $('#mSleep b').style.width = (pet.needs.sleep * 100) + '%';
    if (started) hint.update(dt);
  },
  scene
};
const MAP = new MapScene();
const HUB = new Hub();
const STREET = new Street();
const PLAY = new Playground();
app.cur = ROOM;
function setUI(mode) { document.body.dataset.mode = mode; delete document.body.dataset.g; }
function fadeSwap(fn) {
  return new Promise(res => {
    const f = $('#fade'); f.classList.add('on');
    setTimeout(() => { fn(); setTimeout(() => { f.classList.remove('on'); res(); }, 60); }, 320);
  });
}
async function go(where, arg) {
  if (busy) return; busy = true;
  app.token++; stopTalk(); purr(false); $('#win').classList.remove('show');
  if (app.cur && app.cur.exit) app.cur.exit();
  await fadeSwap(() => { try { swapTo(where, arg); } catch (e) { console.error(e); app.cur = ROOM; ROOM.enter(); setUI('room'); } });
  busy = false;
}
// never leave the screen stuck on the fade: if a scene fails to open, go home to the room
function swapTo(where, arg) {
  {
    if (where === 'room') { app.cur = ROOM; ROOM.enter(); setUI('room'); }
    else if (where === 'map') { app.cur = MAP; MAP.enter(arg); setUI('map'); }
    else if (where === 'street') { app.cur = STREET; STREET.enter(); setUI('street'); }
    else if (where === 'playground') { app.cur = PLAY; PLAY.enter(); setUI('street'); }
    else if (where === 'learn') { app.cur = HUB; HUB.enter(); setUI('learn'); LEARN.show(arg || {}); }
    else { // a game
      const def = ACT[where]; const G = GAMES[def.s];
      const g = new G(def); g.id = where; g.from = arg || 'map';
      app.cur = g; g.enter(); setUI('game'); document.body.dataset.g = def.s;
      $('#gTitle').textContent = pn(def.t); $('#gTitle').style.background = def.col || '#2f7df6';
      setRounds(0, def.rounds || 0);
      runGame(g);
    }
  }
  resize(); if (app.cur.cam) { camera.position.copy(app.cur.cam.pos); app.camLook = app.cur.cam.look.clone(); camera.lookAt(app.camLook); }
}
app.go = go;
function setRounds(n, of) { const r = $('#gRounds'); r.innerHTML = Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join(''); }
app.setRounds = setRounds;
const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const evolvePrize = g => g.evolveTo !== undefined ? `${petName(pet.stage)} is ready to evolve into ${petName(g.evolveTo)}!` : '';
async function runGame(g) {
  let stars = 0;
  try { stars = await g.run(); } catch (e) { if (e !== ABORT) console.error(e); return; }
  if (app.cur !== g) return;
  const prev = S.done[g.id] || 0; const gained = Math.max(0, stars - prev);
  S.done[g.id] = Math.max(prev, stars); S.stars += gained;
  // the day's log for the calendar
  const dk = dayKey(new Date()); (S.log[dk] = S.log[dk] || []).push({ id: g.id, t: g.def.t, s: stars, at: Date.now() });
  // prizes from challenges
  let prize = '';
  if (g.reward && OUTFITS[g.reward] && !S.won.includes(g.reward)) { S.won.push(g.reward); S.outfit[OUTFITS[g.reward].slot] = g.reward; wearOutfit(); prize = `New ${OUTFITS[g.reward].name}! It is in the wardrobe.`; }
  else if (g.badge) prize = 'You earned a new badge!';
  save();
  // celebration
  pet.cheer(1.2); sfx.tada();
  for (let i = 0; i < 4; i++) setTimeout(() => g.fx.burst(pet.worldCenter().add(V(rnd(-1, 1), 1.2, 0.5)), 'star', 6), i * 250);
  const w = $('#win'); w.querySelector('.st').innerHTML = [0, 1, 2].map(i => `<span class="${i < stars ? 'on' : ''}" style="animation-delay:${0.25 + i * 0.25}s">${STAR}</span>`).join('');
  w.querySelector('h2').textContent = g.winTitle || ['Good try!', 'Nice work!', 'Great job!', 'Superstar!'][stars];
  w.querySelector('.prize').textContent = evolvePrize(g) || prize;
  const evolveTo = g.evolveTo;
  const tp = TOPIC[g.def.topic]; const nextId = tp ? tp.ids.find(k => S.done[k] === undefined) : ORDER.find(k => !S.done[k]);
  w.querySelector('.next').style.display = (g.from === 'map' && !evolveTo && nextId) ? '' : 'none';
  w.querySelector('.back').innerHTML = evolveTo !== undefined ? '★ Evolve!' : ({ map: 'Map', street: 'Street' }[g.from] || 'Home');
  w.classList.add('show');
  w.querySelector('.back').onclick = async () => {
    sfx.click(); w.classList.remove('show');
    if (evolveTo !== undefined) { await go('room'); setTimeout(() => evolve(evolveTo), 600); }
    else go(g.from);
  };
  w.querySelector('.next').onclick = () => { sfx.click(); if (nextId) go(nextId, 'map'); else go('map'); };
}
const STAR = '<svg viewBox="0 0 48 48"><path d="M24 4l5.6 12.8 13.9 1.2-10.6 9.2 3.2 13.6L24 33.6 11.9 40.8l3.2-13.6L4.5 18l13.9-1.2z" stroke-width="3" stroke-linejoin="round"/></svg>';
$('#gHome').onclick = () => { sfx.click(); go(app.cur.from || 'map'); };
$('#gAgain').onclick = () => { sfx.click(); sayAgain(); };
$('#mPar').innerHTML = KEY; $('#mPar').onclick = () => openParents({ map: app.cur && app.cur.topic, refresh: () => { if (app.cur && app.cur.build) app.cur.build(); } });
$('#mHome').onclick = () => { sfx.click(); go('learn', app.topic ? { view: 'topic', topic: app.topic } : { view: 'subjects' }); };
$('#sHome').onclick = () => { sfx.click(); go(app.cur === PLAY ? 'street' : 'room'); };
$('#bMap').onclick = () => { audioInit(); sfx.click(); go('learn', { view: 'subjects' }); };
document.querySelectorAll('[data-care]').forEach(b => b.onclick = () => { audioInit(); sfx.click(); go(b.dataset.care, 'room'); });
setUI('room');

/* ---------------- calendar: what was done each day ---------------- */
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const ARR = d => `<svg viewBox="0 0 48 48"><path d="${d}" fill="none" stroke="#5b5a7a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
$('#calPrev').innerHTML = ARR('M29 10L15 24l14 14'); $('#calNext').innerHTML = ARR('M19 10l14 14-14 14'); $('#calX').innerHTML = ARR('M14 14l20 20M34 14L14 34');
const cal = { y: 0, m: 0, sel: null };
function openCal() { const d = new Date(); cal.y = d.getFullYear(); cal.m = d.getMonth(); cal.sel = dayKey(d); drawCal(); $('#cal').classList.add('show'); }
function drawCal() {
  const first = new Date(cal.y, cal.m, 1), days = new Date(cal.y, cal.m + 1, 0).getDate(), today = dayKey(new Date());
  $('#calTitle').textContent = `${MONTHS[cal.m]} ${cal.y}`;
  let h = ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(x => `<span class="wd">${x}</span>`).join('');
  for (let i = 0; i < first.getDay(); i++) h += '<span></span>';
  for (let d = 1; d <= days; d++) {
    const k = dayKey(new Date(cal.y, cal.m, d)); const L = S.log[k] || []; const st = L.reduce((a, e) => a + (e.s || 0), 0);
    h += `<button data-k="${k}" class="${L.length ? 'has' : ''} ${k === today ? 'today' : ''} ${k === cal.sel ? 'sel' : ''}" ${k > today ? 'disabled' : ''}>${d}${L.length ? `<i>★${st}</i>` : ''}</button>`;
  }
  $('#calGrid').innerHTML = h;
  $('#calGrid').querySelectorAll('button').forEach(b => b.onclick = () => { sfx.click(); cal.sel = b.dataset.k; drawCal(); });
  const L = S.log[cal.sel] || []; const [yy, mm, dd] = (cal.sel || today).split('-').map(Number);
  const title = cal.sel === today ? 'Today' : `${dd} ${MONTHS[mm - 1]}`;
  if (!L.length) { $('#calDay').innerHTML = `<h3>${title}</h3><p>Nothing done yet on this day.</p>`; return; }
  const stars = L.reduce((a, e) => a + (e.s || 0), 0);
  const ng = L.filter(e => !e.job).length, nj = L.length - ng, parts = [ng && `${ng} game${ng > 1 ? 's' : ''}`, nj && `${nj} good job${nj > 1 ? 's' : ''}`].filter(Boolean);
  $('#calDay').innerHTML = `<h3>${title}</h3><p>${parts.join(', ')} and ${stars} star${stars === 1 ? '' : 's'}</p><ul>` + L.map(e => {
    const a = ACT[e.id] || {}; const tp = TOPIC[a.topic]; const lvl = tp && tp.lvName ? ` (${tp.lvName})` : '';
    const where = e.job ? `Good job: ${e.t}` : a.challenge ? `${tp ? tp.name : ''}${lvl} challenge` : `${e.t}${tp ? ` · ${tp.name}${lvl}` : ''}`;
    const tm = new Date(e.at); const hh = tm.getHours(), mi = String(tm.getMinutes()).padStart(2, '0');
    return `<li><b style="background:${e.job ? '#ffd23f' : a.col || '#ff5c8a'}"></b><span>${where}</span><em>${'★'.repeat(e.s || 0) || '·'} ${hh % 12 || 12}:${mi}${hh < 12 ? 'am' : 'pm'}</em></li>`;
  }).join('') + '</ul>';
}
$('#calPrev').onclick = () => { sfx.click(); cal.m--; if (cal.m < 0) { cal.m = 11; cal.y--; } cal.sel = null; drawCal(); };
$('#calNext').onclick = () => { sfx.click(); cal.m++; if (cal.m > 11) { cal.m = 0; cal.y++; } cal.sel = null; drawCal(); };
$('#calX').onclick = () => { sfx.click(); $('#cal').classList.remove('show'); };
$('#cal').addEventListener('pointerdown', e => { if (e.target.id === 'cal') $('#cal').classList.remove('show'); });
app.openCal = openCal;

/* ---------------- choose a pet: kind, colour and name ---------------- */
const PETSVG = (sp, c) => {
  const col = '#' + c.toString(16).padStart(6, '0');
  const ears = { bolo: '<circle cx="13" cy="14" r="6"/><circle cx="35" cy="14" r="6"/>', pip: '<ellipse cx="17" cy="9" rx="4" ry="10"/><ellipse cx="31" cy="9" rx="4" ry="10"/>', moko: '<circle cx="11" cy="15" r="8"/><circle cx="37" cy="15" r="8"/>', zuzu: '<path d="M9 22L12 4l10 10zM39 22L36 4 26 14z"/><ellipse cx="41" cy="38" rx="6" ry="9"/>', chirp: '<ellipse cx="20" cy="9" rx="2.5" ry="6"/><ellipse cx="24" cy="7" rx="2.5" ry="7"/><ellipse cx="28" cy="9" rx="2.5" ry="6"/>' }[sp];
  const extra = sp === 'chirp' ? '<path d="M21 28l3 5 3-5z" fill="#ff9a2e" stroke="#8a4a10" stroke-width="1"/>' : sp === 'bolo' ? '<path d="M24 3l1.6 3.4 3.7.4-2.8 2.5.8 3.6-3.3-1.9-3.3 1.9.8-3.6-2.8-2.5 3.7-.4z" fill="#ffd23f" stroke="#9a6b00" stroke-width="1"/>' : '';
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><g fill="${col}" stroke="#24233d" stroke-width="1.6">${ears}<ellipse cx="24" cy="29" rx="17" ry="15"/></g><ellipse cx="24" cy="35" rx="9" ry="6" fill="#fff" opacity=".55"/><circle cx="18" cy="26" r="3.6" fill="#fff" stroke="#24233d"/><circle cx="30" cy="26" r="3.6" fill="#fff" stroke="#24233d"/><circle cx="18.6" cy="26.4" r="2" fill="#1d1b33"/><circle cx="30.6" cy="26.4" r="2" fill="#1d1b33"/>${extra}</svg>`);
};
const pk = { species: 'bolo', color: null };
function openPick() {
  const P = S.pet || {}; pk.species = SPECIES[P.species] ? P.species : 'bolo'; pk.color = P.color || null;
  $('#pkName').value = P.name || ''; drawPick(); $('#pick').classList.add('show');
}
function drawPick() {
  $('#pkPets').innerHTML = Object.entries(SPECIES).map(([k, v]) => `<button data-k="${k}" class="${k === pk.species ? 'on' : ''}"><img src="${PETSVG(k, v.col)}" alt="">${v.name}</button>`).join('');
  const cur = pk.color || SPECIES[pk.species].col;
  $('#pkCols').innerHTML = COLOURS.map(c => `<button data-c="${c}" class="${c === cur ? 'on' : ''}" style="background:#${c.toString(16).padStart(6, '0')}" aria-label="Colour"></button>`).join('');
  $('#pkName').placeholder = SPECIES[pk.species].name;
  $('#pkPets').querySelectorAll('button').forEach(b => b.onclick = () => { sfx.pop(); pk.species = b.dataset.k; pk.color = null; pet.restyle({ species: pk.species }); wearOutfit(); pet.cheer(0.8); pet.say('happy'); drawPick(); });
  $('#pkCols').querySelectorAll('button').forEach(b => b.onclick = () => { sfx.sparkle(); pk.color = +b.dataset.c; pet.restyle({ species: pk.species, color: pk.color }); wearOutfit(); pet.say('giggle'); drawPick(); });
}
$('#pkGo').onclick = () => {
  audioInit(); sfx.tada(); const nm = $('#pkName').value.replace(/[<>&"]/g, '').trim().slice(0, 12);
  S.pet = { species: pk.species, color: pk.color, name: nm }; save(); updateName();
  $('#pkName').blur(); $('#pick').classList.remove('show');
  pet.cheer(1.2); pet.wave = 1.6; banner(`Hello, ${petName(0)}!`);
};
$('#pkName').addEventListener('keydown', e => { if (e.key === 'Enter') $('#pkGo').click(); });
$('#tag').addEventListener('click', () => { if (app.cur === ROOM && started) { sfx.click(); openPick(); } });
app.openPick = openPick;

/* ---------------- start ---------------- */
let started = false, checking = false;
$('#start').addEventListener('pointerup', () => {
  if (started || checking) return; started = true; audioInit();
  $('#start').classList.add('gone'); sfx.pop(); setTimeout(() => { pet.say('hello'); pet.wave = 1.6; }, 300);
  if (!S.pet) setTimeout(openPick, 500);
});

/* ---------------- profile: this browser only, or saved on the Olares too ---------------- */
const escH = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const pf = { edit: false, msg: '', busy: false, sync: 'local' };
function drawProf() {
  const box = $('#prof'); const mode = storeMode(); if (mode === 'none') { box.hidden = true; return; }
  box.hidden = false; const name = profileName();
  let h;
  if (mode === 'off') h = `<p class="pt"><b>This device only.</b> Saving profiles on your Olares isn’t working on this install, so progress stays in this browser.</p>`;
  else if (name && !pf.edit) {
    const st = { synced: 'Saved on your Olares.', saving: 'Saving on your Olares…', error: 'Couldn’t reach your Olares just now, so progress is kept here and sent later.', local: 'Saved on your Olares.' }[pf.sync] || '';
    h = `<p class="pt"><b>Profile: ${escH(name)}</b> ${st} Type the same name in another browser to carry on there.</p><div class="pr"><button class="pb" data-a="edit">Change</button></div>`;
  } else {
    h = `<p class="pt"><b>${name ? 'Change profile' : 'Saved on this device only.'}</b> ${name ? 'Type another name, or keep progress on this device only.' : 'Type a profile name to save progress on your Olares too, and open it in any browser with the same name.'}</p>
<div class="pr"><input id="profIn" maxlength="40" placeholder="Profile name" autocomplete="off" autocapitalize="off" spellcheck="false" value="${name ? '' : escH(pf.last || '')}"><button class="pb go2" data-a="use"${pf.busy ? ' disabled' : ''}>${pf.busy ? 'Checking…' : 'Use'}</button>${name ? '<button class="pb" data-a="local">This device only</button><button class="pb" data-a="back">Keep</button>' : ''}</div>`;
  }
  if (pf.msg) h += `<p class="pm">${escH(pf.msg)}</p>`;
  box.innerHTML = h;
  box.querySelectorAll('[data-a]').forEach(b => b.onclick = () => profAct(b.dataset.a));
  const inp = $('#profIn'); if (inp) inp.addEventListener('keydown', e => { if (e.key === 'Enter') profAct('use'); });
}
async function profAct(a) {
  sfx.click && sfx.click(); pf.msg = '';
  if (a === 'edit') { pf.edit = true; return drawProf(); }
  if (a === 'back') { pf.edit = false; return drawProf(); }
  if (a === 'local') { leaveProfile(); pf.edit = false; pf.msg = 'Progress now stays on this device only. The copy on your Olares is kept.'; return drawProf(); }
  if (a !== 'use' || pf.busy) return;
  const raw = ($('#profIn') || {}).value || ''; pf.last = clean(raw);
  if (pf.last.length < 3) { pf.msg = 'Use at least 3 letters for the profile name.'; return drawProf(); }
  pf.busy = true; checking = true; drawProf();
  try {
    const r = await useProfile(raw, S);
    if (r === 'loaded') { location.reload(); return; }
    pf.edit = false; pf.msg = 'New profile made with the progress in this browser.';
  } catch (e) { pf.msg = 'Couldn’t reach your Olares just now. Progress stays on this device; try again in a moment.'; }
  pf.busy = false; checking = false; drawProf();
}
['pointerup', 'pointerdown', 'click'].forEach(ev => $('#prof').addEventListener(ev, e => e.stopPropagation()));
onState(s => { pf.sync = s; if (!pf.edit && !pf.busy) drawProf(); });
drawProf();
if (profileName()) {
  checking = true; $('#start').classList.add('wait');
  checkOnLoad().then(r => { if (r.reload) { location.reload(); return; } checking = false; $('#start').classList.remove('wait'); drawProf(); });
}

/* ---------------- loop ---------------- */
const clock = new THREE.Clock(); let T = 0;
function frame() {
  const dt = Math.min(clock.getDelta(), 1 / 20); T += dt;
  if (pet._fullT > 0) pet._fullT -= dt;
  const cur = app.cur;
  if (cur === ROOM) ROOM.update(dt, T);
  else {
    cur.update(dt, T);
    const c = cur.cam; camera.position.lerp(c.pos, 1 - Math.exp(-dt * 4)); app.camLook = (app.camLook || c.look.clone()).lerp(c.look, 1 - Math.exp(-dt * 4)); camera.lookAt(app.camLook);
  }
  renderer.render(cur.scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
