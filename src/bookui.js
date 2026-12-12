/* The picture book the pet reads aloud: one big picture and one sentence per page.
   Bolo reads each page, then turns to the next. Arrows turn pages, the house closes the book. */
import { app, $, say } from './app.js';
import { sfx, hush } from './audio.js';
import { BOOKS } from './stories.js';

const HOME = '<svg viewBox="0 0 48 48"><path d="M8 23L24 9l16 14" fill="none" stroke="#5b5a7a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 21v18h22V21" fill="#ffd23f" stroke="#5b5a7a" stroke-width="4" stroke-linejoin="round"/><rect x="20" y="28" width="8" height="11" fill="#ff7a3d"/></svg>';
const ARROW = d => `<svg viewBox="0 0 48 48"><path d="${d ? 'M18 10l14 14-14 14' : 'M30 10L16 24l14 14'}" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const COLS = ['#ff6f91', '#5bc0eb', '#ffb703', '#9b5de5'];
const st = { b: 0, p: 0, run: 0, onClose: null };


function build() {
  if ($('#book')) return;
  const d = document.createElement('div'); d.id = 'book';
  d.innerHTML = `<div class="bkh"><button class="rb" id="bkBack" aria-label="Close the book">${HOME}</button><h2 id="bkTitle"></h2></div>
    <div class="bkm"><button class="bkar" id="bkPrev" aria-label="Page back">${ARROW(0)}</button>
    <div class="bkpg"><div class="bkl"><div class="bkpic" id="bkPic"></div></div><div class="bkr"><p id="bkTxt"></p><div class="bkdots" id="bkDots"></div></div></div>
    <button class="bkar" id="bkNext" aria-label="Next page">${ARROW(1)}</button></div>`;
  document.body.appendChild(d);
  $('#bkBack').onclick = () => { sfx.click(); closeBook(); };
  $('#bkPrev').onclick = () => { sfx.click(); turn(st.p - 1); };
  $('#bkNext').onclick = () => { sfx.click(); if (st.p >= BOOKS[st.b].pages.length) closeBook(); else turn(st.p + 1); };
}

export function openBook(i, onClose) {
  build(); st.b = i % BOOKS.length; st.onClose = onClose;
  const B = BOOKS[st.b];
  $('#book').style.setProperty('--bk', COLS[st.b % COLS.length]);
  $('#bkTitle').textContent = B.t;
  $('#book').classList.add('show'); document.body.classList.add('reading');
  turn(0);
}
export const bookOpen = () => !!($('#book') && $('#book').classList.contains('show'));

export function closeBook() {
  if (!bookOpen()) return;
  st.run++; hush(); $('#book').classList.remove('show'); document.body.classList.remove('reading');
  const f = st.onClose; st.onClose = null; if (f) f();
}

// page 0 is the cover, pages 1..n are the story, n+1 is "The end"
function turn(p) {
  const B = BOOKS[st.b], n = B.pages.length;
  st.p = Math.max(0, Math.min(n, p));
  const run = ++st.run; hush();
  const pg = $('#book .bkpg'); pg.classList.remove('flip'); void pg.offsetWidth; pg.classList.add('flip');
  const [pic, txt] = st.p === 0 ? ['📖', B.t] : B.pages[st.p - 1];
  $('#bkPic').textContent = pic; $('#bkTxt').textContent = txt;
  $('#bkDots').innerHTML = Array.from({ length: n + 1 }, (_, k) => `<i class="${k === st.p ? 'on' : ''}"></i>`).join('');
  $('#bkPrev').style.visibility = st.p === 0 ? 'hidden' : 'visible';
  $('#bkNext').classList.toggle('end', st.p === n);
  const line = st.p === 0 ? `${B.t}. Let's read!` : txt;
  say(line, { cap: '' }).catch(() => { }).then(() => new Promise(r => setTimeout(r, 1300))).then(() => {
    if (run !== st.run || !bookOpen()) return;
    if (st.p < n) turn(st.p + 1);
    else say('The end! Tap the house to close the book.', { cap: '' }).catch(() => { });
  });
}
