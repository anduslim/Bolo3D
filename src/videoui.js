/* The video shop page (from the street) and the TV page (from the room).
   The shop sells videos for 5 stars each; the TV lists the bought ones and opens one in YouTube. */
import { app, $, say } from './app.js';
import { sfx } from './audio.js';
import { grownUp, KEY } from './parents.js';
import { PRICE, ensureVids, buy, watch, addVid, removeVid, youTubeUrl, VID_ICONS } from './videos.js';

const STAR = '<svg viewBox="0 0 48 48"><path d="M24 4l5.6 12.8 13.9 1.2-10.6 9.2 3.2 13.6L24 33.6 11.9 40.8l3.2-13.6L4.5 18l13.9-1.2z" stroke-width="3" stroke-linejoin="round"/></svg>';
const HOME = '<svg viewBox="0 0 48 48"><path d="M8 23L24 9l16 14" fill="none" stroke="#5b5a7a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 21v18h22V21" fill="#ffd23f" stroke="#5b5a7a" stroke-width="4" stroke-linejoin="round"/><rect x="20" y="28" width="8" height="11" fill="#ff7a3d"/></svg>';
const PLAY = '<svg viewBox="0 0 48 48"><path d="M17 11l22 13-22 13z" fill="#fff" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></svg>';
const ui = { mode: 'shop', grown: false, form: null, onClose: null };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function build() {
  if ($('#vid')) return;
  const d = document.createElement('div'); d.id = 'vid';
  d.innerHTML = `<div class="vh"><button class="rb" id="vBack" aria-label="Back">${HOME}</button><h2 id="vTitle"></h2><div class="sp"></div>
    <button class="rb gu" id="vKey" aria-label="Grown-ups">${KEY}</button><div class="chip" id="vStars">${STAR}<span>0</span></div></div>
    <div class="vb" id="vBody"></div><div class="toast" id="vToast"></div>`;
  document.body.appendChild(d);
  $('#vBack').onclick = () => { sfx.click(); closeVid(); };
  $('#vKey').onclick = () => { sfx.click(); if (ui.grown) { ui.grown = false; ui.form = null; draw(); } else grownUp(() => { ui.grown = true; draw(); }, 'Grown-ups can change the videos in the shop. Type your PIN.'); };
}

export function openVid(mode, onClose) {
  build(); ensureVids(app.S); ui.mode = mode; ui.grown = false; ui.form = null; ui.onClose = onClose;
  $('#vid').dataset.mode = mode; $('#vid').classList.add('show'); draw();
  const own = app.S.vids.own.length;
  const line = mode === 'shop' ? `Welcome to the video shop! Each video costs ${PRICE} stars.`
    : own ? `Pick a video to watch!` : `No videos yet. Buy one at the video shop on our street. Each one costs ${PRICE} stars.`;
  say(line, { cap: '' }).catch(() => { });
}
export const vidOpen = () => !!($('#vid') && $('#vid').classList.contains('show'));
export function closeVid() { if (!vidOpen()) return; $('#vid').classList.remove('show'); const f = ui.onClose; ui.onClose = null; if (f) f(); }

let tT = null;
function toast(html) { const t = $('#vToast'); t.innerHTML = html; t.classList.add('show'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('show'), 2600); }
function done(msg) { app.save(); if (app.redrawTv) app.redrawTv(); draw(); if (msg) toast(msg); }

function draw() {
  const S = app.S, V = ensureVids(S);
  $('#vStars span').textContent = S.stars || 0;
  $('#vTitle').textContent = ui.mode === 'shop' ? 'Video shop' : 'Our TV';
  $('#vKey').style.display = ui.mode === 'shop' ? '' : 'none';
  $('#vid').classList.toggle('grown', ui.grown);
  const B = $('#vBody');
  B.innerHTML = ui.form ? formHtml() : ui.mode === 'shop' ? shopHtml(S, V) : tvHtml(V);
  wire(B);
}
function shopHtml(S, V) {
  const have = id => V.own.filter(o => o.v === id).length;
  return `<div class="vg">${V.list.map(v => {
    const ok = (S.stars || 0) >= PRICE, h = have(v.id);
    return `<div class="vc"><div class="vic">${v.ic}</div><div class="vt">${esc(v.t)}</div>${h ? `<div class="vown">On the TV: ${h}</div>` : ''}
      ${ui.grown ? `<button class="vx" data-del="${v.id}" aria-label="Remove ${esc(v.t)}">✕</button>` : ''}
      <button class="pill ${ok ? 'yes' : 'no'}" data-buy="${v.id}" ${ok ? '' : 'disabled'}>${ok ? `${STAR}<b>${PRICE}</b> Buy` : `${PRICE - (S.stars || 0)} more ${STAR}`}</button></div>`;
  }).join('')}${ui.grown ? `<button class="vc add" data-add="1">+ Add a video</button>` : ''}</div>
  ${ui.grown ? `<p class="vnote">A new video needs a YouTube link. Copy it from the YouTube app with Share, then Copy link.</p>` : ''}`;
}
function tvHtml(V) {
  if (!V.own.length) return `<div class="vempty"><div class="vic">📺</div><p>No videos yet.<br>Buy one at the video shop on our street. Each one costs ${PRICE} stars.</p></div>`;
  return `<div class="vg">${V.own.map(o => `<div class="vc"><div class="vic">${o.ic}</div><div class="vt">${esc(o.t)}</div>
    <button class="pill play" data-watch="${o.k}">${PLAY} Watch</button></div>`).join('')}</div><p class="vnote">Each video you bought plays once. It opens in YouTube.</p>`;
}
function formHtml() {
  const f = ui.form;
  return `<div class="form"><h3>New video</h3><div class="fr"><input id="vName" maxlength="24" placeholder="Name, like Bus song" value="${esc(f.t || '')}" autocomplete="off"></div>
    <div class="fr"><input id="vUrl" placeholder="YouTube link" value="${esc(f.url || '')}" autocomplete="off" inputmode="url"></div>
    <div class="icons">${VID_ICONS.map(ic => `<button data-ic="${ic}" class="${ic === f.ic ? 'on' : ''}">${ic}</button>`).join('')}</div>
    <div class="fb"><button class="pill no" data-fx="0">Cancel</button><button class="pill yes" data-fx="1">Save</button></div></div>`;
}

function openUrl(url) {
  let w = null; try { w = window.open(url, '_blank'); } catch (e) { }
  if (w) { try { w.opener = null; } catch (e) { } return true; }
  return false;
}
function wire(B) {
  const S = app.S, V = S.vids;
  B.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
    const o = buy(S, b.dataset.buy); if (!o) { sfx.wrong(); return; }
    sfx.tada(); done(`<b>${esc(o.t)}</b> is on the TV at home!`);
    say(`You bought ${o.t}! Tap the TV at home to watch it.`, { cap: '' }).catch(() => { });
  });
  B.querySelectorAll('[data-watch]').forEach(b => b.onclick = () => {
    const k = b.dataset.watch, keep = V.own.find(x => x.k === k); const url = watch(S, k);
    if (!url) { sfx.wrong(); done(); return; }
    if (openUrl(url)) { sfx.click(); done(); return; }
    // the page could not open a new window here: put the video back and offer a plain link
    V.own.push(keep); app.save(); draw();
    b.outerHTML = `<a class="pill play" href="${esc(url)}" target="_blank" rel="noopener noreferrer" data-k="${k}">${PLAY} Open YouTube</a>`;
    const a = B.querySelector(`a[data-k="${k}"]`); if (a) a.onclick = () => { const i = V.own.findIndex(x => x.k === k); if (i >= 0) V.own.splice(i, 1); app.save(); setTimeout(() => { done(); }, 300); };
  });
  B.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { sfx.click(); const v = V.list.find(x => x.id === b.dataset.del); removeVid(S, v.id); done(`Removed ${esc(v.t)}. Bought ones stay on the TV.`); });
  B.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { sfx.click(); ui.form = { t: '', url: '', ic: '🎬' }; draw(); });
  B.querySelectorAll('[data-ic]').forEach(b => b.onclick = () => { ui.form.t = $('#vName').value; ui.form.url = $('#vUrl').value; ui.form.ic = b.dataset.ic; sfx.click(); draw(); });
  B.querySelectorAll('[data-fx]').forEach(b => b.onclick = () => {
    sfx.click(); if (b.dataset.fx === '0') { ui.form = null; return draw(); }
    const t = $('#vName').value, url = $('#vUrl').value;
    $('#vName').classList.toggle('bad', !t.trim()); $('#vUrl').classList.toggle('bad', !youTubeUrl(url));
    if (!t.trim() || !youTubeUrl(url)) return toast(!t.trim() ? 'Give the video a name' : 'That is not a YouTube link');
    addVid(S, t, ui.form.ic, url); ui.form = null; done(`Added ${esc(t.trim())}`);
  });
}
