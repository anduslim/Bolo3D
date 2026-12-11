/* Shared app state and helpers used by the room, the map and every game */
import * as THREE from 'three';
import { speak, hush, phon } from './audio.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const $ = s => document.querySelector(s);
export const ABORT = Symbol('abort');

export const app = {
  renderer: null, camera: null, canvas: null, pet: null,
  ray: new THREE.Raycaster(), ndc: new THREE.Vector2(),
  cur: null, // the active scene controller
  S: null, save: null,
  token: 0 // bumps when a game is left, so pending scripts stop
};

export function setRay(e) {
  const r = app.canvas.getBoundingClientRect();
  app.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  app.ray.setFromCamera(app.ndc, app.camera);
}
export function hitList(objs) { return app.ray.intersectObjects(objs, true)[0] || null; }
export function onPlaneZ(z) { const p = V(); return app.ray.ray.intersectPlane(new THREE.Plane(V(0, 0, 1), -z), p) ? p : null; }
export function onPlaneY(y) { const p = V(); return app.ray.ray.intersectPlane(new THREE.Plane(V(0, 1, 0), -y), p) ? p : null; }
export function toScreen(p) { const v = p.clone().project(app.camera); const r = app.canvas.getBoundingClientRect(); return { x: (v.x + 1) / 2 * r.width, y: (1 - v.y) / 2 * r.height }; }

/* captions + narrator; Bolo's mouth moves while the narrator talks */
let capT = null;
export function caption(html) {
  const c = $('#cap'); if (!html) { c.classList.remove('show'); return; }
  c.innerHTML = html; c.classList.add('show');
}
export async function say(text, o = {}) {
  const tok = app.token;
  app.lastSay = [text, o];
  // use the child's own pet name wherever a line says Bolo
  const nm = app.petName ? app.petName(0) : 'Bolo';
  if (nm !== 'Bolo' && (!o.lang || o.lang === 'en')) { text = text.replace(/\bBolo\b/g, nm); if (o.cap) o = Object.assign({}, o, { cap: o.cap.replace(/\bBolo\b/g, nm) }); }
  let cap = o.cap !== undefined ? o.cap : text;
  if (cap) cap = cap.replace(/\{([a-z])\}/g, '/$1/');
  if (cap) { clearTimeout(capT); caption(cap); }
  const pet = app.pet; const talk = o.quiet ? null : setInterval(() => { if (pet) pet.talkT = 0.2; }, 120);
  // {s} in the text plays the pure letter sound, the rest is spoken
  const parts = text.split(/\{([a-z])\}/);
  for (let i = 0; i < parts.length; i++) {
    if (i % 2) await phon(parts[i]);
    else { const p = parts[i].replace(/^[\s,.!?]+$/, ''); if (p.trim()) await speak(p, o.lang || 'en', o.rate || 0.92); }
    if (tok !== app.token) break;
  }
  clearInterval(talk);
  if (cap && !o.keep) capT = setTimeout(() => caption(null), 1400);
  if (tok !== app.token) throw ABORT;
}
export function sayAgain() { if (app.lastSay) say(app.lastSay[0], Object.assign({}, app.lastSay[1], { keep: false })).catch(() => { }); }
export function stopTalk() { hush(); caption(null); }

export function banner(txt, ms = 2400) { const b = $('#banner'); b.textContent = txt; b.classList.add('show'); clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.remove('show'), ms); }

export const PRAISE = ['Well done!', 'Brilliant!', 'You got it!', 'Super!', 'Amazing!', 'Great job!', 'Yes!'];
export const NUMW = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const nw = n => NUMW[n] || String(n);
export const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const ri = (a, b) => Math.floor(a + Math.random() * (b - a + 1));

/* swap the default pet name for the child's own pet name in any label */
export const pn = t => (t && app.petName) ? String(t).replace(/\bBolo\b/g, app.petName(0)) : t;
