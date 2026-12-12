/* Grown-ups gate: a 4-digit PIN that lets a parent open locked levels, paths and outfits */
import { app, $ } from './app.js';
import { sfx } from './audio.js';
import { TOPIC, LEVELS, levelOpen } from './curriculum.js';
import { pinHash, pinOk, grownUpSum, unlocked, wrongTry, waitLeft } from './pin.js';

export const KEY = '<svg viewBox="0 0 48 48"><circle cx="16" cy="24" r="9" fill="#ffd23f" stroke="#9a6b00" stroke-width="3.5"/><circle cx="16" cy="24" r="3" fill="#9a6b00"/><path d="M25 24h18M37 24v7M42 24v5" fill="none" stroke="#9a6b00" stroke-width="4" stroke-linecap="round"/></svg>';
const BACKSP = '<svg viewBox="0 0 48 48"><path d="M17 12h23a3 3 0 0 1 3 3v18a3 3 0 0 1-3 3H17L5 24z" fill="#f3f5fb" stroke="#5b5a7a" stroke-width="3.5" stroke-linejoin="round"/><path d="M23 18l12 12M35 18L23 30" stroke="#5b5a7a" stroke-width="3.5" stroke-linecap="round"/></svg>';
const OK = '<svg viewBox="0 0 48 48"><path d="M11 25l9 9 17-19" fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const X = '<svg viewBox="0 0 48 48"><path d="M14 14l20 20M34 14L14 34" fill="none" stroke="#5b5a7a" stroke-width="5" stroke-linecap="round"/></svg>';

const st = { mode: 'enter', buf: '', first: '', sum: null, ctx: null, gate: {}, timer: null };
const el = () => $('#pin');

function build() {
  if ($('#pin')) return;
  const d = document.createElement('div'); d.id = 'pin';
  d.innerHTML = `<div class="box"><button class="rb x" id="pinX" aria-label="Close">${X}</button>
  <div class="pl"><h2>Grown-ups only</h2><p id="pinMsg"></p><div class="dots" id="pinDots"></div><button class="lnk" id="pinForgot">Forgot PIN?</button></div>
  <div class="pr" id="pinPad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button class="k" data-k="${n}">${n}</button>`).join('')}<button class="k fn" data-k="del" aria-label="Delete">${BACKSP}</button><button class="k" data-k="0">0</button><button class="k ok" data-k="ok" aria-label="OK">${OK}</button></div>
  <div class="pr" id="pinMenu"></div></div>`;
  document.body.appendChild(d);
  d.addEventListener('pointerdown', e => { if (e.target === d) close(); });
  $('#pinX').onclick = () => { sfx.click(); close(); };
  $('#pinForgot').onclick = () => { sfx.click(); ask('reset'); };
  d.querySelectorAll('#pinPad .k').forEach(b => b.onclick = () => key(b.dataset.k));
  addEventListener('keydown', e => { if (!el().classList.contains('show') || st.mode === 'menu') return; if (/^\d$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') key('del'); else if (e.key === 'Enter') key('ok'); else if (e.key === 'Escape') close(); });
}

export function openParents(ctx = {}) {
  build(); st.ctx = ctx; st.buf = ''; sfx.click();
  if (!app.S.pinH) ask('set'); else mode('enter');
  el().classList.add('show'); el().dataset.mode = st.mode;
}
// a grown-up check for one action (like giving a star): PIN, then run onOk instead of the menu
export function grownUp(onOk, why) { openParents({ onOk, why }); if (why && st.mode === 'enter') $('#pinMsg').innerHTML = why; }
function pass() { const f = st.ctx && st.ctx.onOk; if (!f) return false; st.ctx = null; close(); f(); return true; }
function close() { clearInterval(st.timer); el().classList.remove('show'); }
function ask(why) { st.why = why; st.sum = grownUpSum(); mode('ask'); }

function mode(m, msg) {
  st.mode = m; st.buf = ''; el().dataset.mode = m;
  const M = { ask: `${st.why === 'reset' ? 'To make a new PIN, solve' : 'To set up a PIN, solve'}: <b>${st.sum && st.sum.q} = ?</b>`, new: 'Choose a 4-digit PIN', again: 'Type the same PIN again', enter: 'Type your PIN', menu: '' };
  $('#pinMsg').innerHTML = msg || M[m];
  $('#pinForgot').style.visibility = m === 'enter' ? 'visible' : 'hidden';
  if (m === 'menu') menu();
  dots(); lockTick();
}
function dots() {
  const d = $('#pinDots');
  if (st.mode === 'ask') { d.className = 'dots num'; d.textContent = st.buf || ' '; return; }
  d.className = 'dots'; d.innerHTML = [0, 1, 2, 3].map(i => `<i class="${i < st.buf.length ? 'on' : ''}"></i>`).join('');
}
function shake(msg) { sfx.wrong(); const b = el().querySelector('.box'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); st.buf = ''; $('#pinMsg').innerHTML = msg; dots(); }

function lockTick() {
  clearInterval(st.timer);
  const pad = $('#pinPad'), left = () => waitLeft(st.gate, Date.now());
  const upd = () => { const s = left(); pad.classList.toggle('off', s > 0); if (s > 0) $('#pinMsg').innerHTML = `Too many tries. Wait ${s} seconds.`; else { clearInterval(st.timer); if (pad.dataset.was) { delete pad.dataset.was; $('#pinMsg').innerHTML = 'Type your PIN'; } } };
  if (st.mode === 'enter' && left() > 0) { pad.dataset.was = 1; upd(); st.timer = setInterval(upd, 500); } else pad.classList.remove('off');
}

function key(k) {
  if ($('#pinPad').classList.contains('off')) return;
  sfx.click();
  if (k === 'del') { st.buf = st.buf.slice(0, -1); return dots(); }
  if (k === 'ok') return submit();
  if (st.buf.length >= (st.mode === 'ask' ? 3 : 4)) return;
  st.buf += k; dots();
  if (st.mode !== 'ask' && st.buf.length === 4) setTimeout(submit, 160);
}

function submit() {
  const S = app.S, v = st.buf;
  if (st.mode === 'ask') { if (!v) return; if (+v === st.sum.a) return mode('new'); st.sum = grownUpSum(); return shake(`Not quite. Try this one: <b>${st.sum.q} = ?</b>`); }
  if (v.length < 4) return;
  if (st.mode === 'new') { st.first = v; return mode('again'); }
  if (st.mode === 'again') { if (v !== st.first) return mode('new', 'Those didn’t match. Choose a 4-digit PIN'); S.pinH = pinHash(v); app.save(); sfx.win && sfx.win(); if (pass()) return; return mode('menu', 'PIN saved.'); }
  if (st.mode === 'enter') {
    if (pinOk(S, v)) { st.gate = {}; if (pass()) return; return mode('menu'); }
    wrongTry(st.gate, Date.now()); shake('That PIN isn’t right'); lockTick();
  }
}

function menu() {
  const S = app.S; S.unlock = S.unlock || { all: false, lv: {} }; S.unlock.lv = S.unlock.lv || {};
  const items = [], c = st.ctx || {};
  const tp = c.topic && TOPIC[c.topic];
  if (tp && tp.lv) tp.lv.forEach(u => { if (!levelOpen(u, S.done) && !unlocked(S, u.id)) items.push([`Open ${LEVELS[u.k].name.toLowerCase()}`, () => { S.unlock.lv[u.id] = true; }]); });
  if (c.map && TOPIC[c.map] && !unlocked(S, c.map)) items.push(['Open every stop here', () => { S.unlock.lv[c.map] = true; }]);
  if (!S.unlock.all) items.push(['Open everything', () => { S.unlock.all = true; }]);
  const any = S.unlock.all || Object.keys(S.unlock.lv).length;
  if (any) items.push(['Lock again', () => { S.unlock = { all: false, lv: {} }; }]);
  items.push(['Change PIN', null]);
  const n = Object.keys(S.unlock.lv).length;
  if (!$('#pinMsg').innerHTML) $('#pinMsg').innerHTML = S.unlock.all ? 'Everything is open.' : n ? `You opened ${n} ${n > 1 ? 'parts' : 'part'}. The rest opens as challenges are won.` : 'Levels open as challenges are won.';
  const m = $('#pinMenu'); m.innerHTML = items.map(([t], i) => `<button class="mi ${t === 'Lock again' ? 'warn' : ''}" data-i="${i}">${t}</button>`).join('');
  m.querySelectorAll('.mi').forEach(b => b.onclick = () => {
    const [t, fn] = items[+b.dataset.i]; sfx.click();
    if (!fn) return mode('new');
    fn(); app.save(); if (c.refresh) c.refresh();
    $('#pinMsg').innerHTML = t === 'Lock again' ? 'Locked again. Levels open as challenges are won.' : 'Done. It’s open now.';
    menu();
  });
}
