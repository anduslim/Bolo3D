/* The good behaviour chart page: a week of good jobs, wishes to spend stars on, and badges.
   Opened from the chart on the room wall. Grown-ups give and take stars behind the PIN. */
import { app, $, say } from './app.js';
import { sfx } from './audio.js';
import { grownUp, KEY } from './parents.js';
import { ensure, weekDays, dayKey, give, takeBack, redeem, handOver, addItem, removeItem, setValue, streak, earned, BADGES, badgeCtx, checkBadges, ICONS } from './chart.js';

const STAR = '<svg viewBox="0 0 48 48"><path d="M24 4l5.6 12.8 13.9 1.2-10.6 9.2 3.2 13.6L24 33.6 11.9 40.8l3.2-13.6L4.5 18l13.9-1.2z" stroke-width="3" stroke-linejoin="round"/></svg>';
const HOME = '<svg viewBox="0 0 48 48"><path d="M8 23L24 9l16 14" fill="none" stroke="#5b5a7a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 21v18h22V21" fill="#ffd23f" stroke="#5b5a7a" stroke-width="4" stroke-linejoin="round"/><rect x="20" y="28" width="8" height="11" fill="#ff7a3d"/></svg>';
const TABS = [['jobs', 'Good jobs'], ['wishes', 'Wishes'], ['badges', 'Badges']];
const ui = { tab: 'jobs', grown: false, form: null, onClose: null };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const stars = n => `${n} star${n === 1 ? '' : 's'}`;

function build() {
  if ($('#chart')) return;
  const d = document.createElement('div'); d.id = 'chart';
  d.innerHTML = `<div class="chd"><button class="rb" id="chBack" aria-label="Back to the room">${HOME}</button><h2>Star chart</h2>
    <div class="tabs">${TABS.map(([k, t]) => `<button class="tab" data-t="${k}">${t}</button>`).join('')}</div><div class="sp"></div>
    <button class="rb gu" id="chKey" aria-label="Grown-ups">${KEY}</button><div class="chip" id="chStars">${STAR}<span>0</span></div></div>
    <div class="chb" id="chBody"></div><div class="toast" id="chToast"></div>`;
  document.body.appendChild(d);
  $('#chBack').onclick = () => { sfx.click(); close(); };
  $('#chKey').onclick = () => { sfx.click(); if (ui.grown) { ui.grown = false; draw(); } else grownUp(() => { ui.grown = true; draw(); }); };
  d.querySelectorAll('.tab').forEach(b => b.onclick = () => { sfx.click(); ui.tab = b.dataset.t; ui.form = null; draw(); $('#chBody').scrollTop = 0; });
}

export function openChart(onClose) {
  build(); ensure(app.S); ui.grown = false; ui.form = null; ui.onClose = onClose;
  $('#chart').classList.add('show'); document.body.classList.add('charting'); draw();
  const m = app.S.chart.marks[dayKey(new Date())] || {}, n = Object.values(m).reduce((x, y) => x + y, 0);
  say(n ? `Look! ${stars(n)} on your chart today.` : 'This is your star chart. Do good jobs, and a grown-up gives you stars!', { cap: '' }).catch(() => { });
}
function close() { $('#chart').classList.remove('show'); document.body.classList.remove('charting'); if (ui.onClose) ui.onClose(); }
export const chartOpen = () => !!($('#chart') && $('#chart').classList.contains('show'));

function done(msg) { app.save(); if (app.redrawChart) app.redrawChart(); draw(); if (msg) toast(msg); }
let tT = null;
function toast(html) { const t = $('#chToast'); t.innerHTML = html; t.classList.add('show'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('show'), 2600); }
function newBadges() { const b = checkBadges(app.S); if (b.length) { sfx.tada(); setTimeout(() => toast(`<span class="ic">${b[0].ic}</span> New badge: <b>${b[0].t}</b>`), 900); } }
function popStar(el) {
  const r = el.getBoundingClientRect(), to = $('#chStars').getBoundingClientRect();
  const s = document.createElement('div'); s.className = 'flystar'; s.innerHTML = STAR; document.body.appendChild(s);
  s.style.left = r.left + r.width / 2 + 'px'; s.style.top = r.top + r.height / 2 + 'px';
  requestAnimationFrame(() => requestAnimationFrame(() => { s.style.transform = `translate(${to.left + 20 - r.left - r.width / 2}px,${to.top + to.height / 2 - r.top - r.height / 2}px) scale(.6)`; s.style.opacity = '.4'; }));
  setTimeout(() => s.remove(), 750);
}
const logDay = (S, day, job, n) => { S.log = S.log || {}; const L = S.log[day] = S.log[day] || []; const [y, m, d] = day.split('-').map(Number); const at = day === dayKey(new Date()) ? Date.now() : new Date(y, m - 1, d, 19).getTime(); L.push({ id: 'chart:' + job.id, t: job.t, s: n, at, job: 1 }); };
const unlogDay = (S, day, job) => { const L = S.log && S.log[day]; if (!L) return; const i = L.findIndex(e => e.id === 'chart:' + job.id); if (i >= 0) L.splice(i, 1); if (!L.length) delete S.log[day]; };

/* ---------------- drawing ---------------- */
function draw() {
  const S = app.S, C = ensure(S);
  $('#chStars span').textContent = S.stars || 0;
  $('#chart').classList.toggle('grown', ui.grown);
  document.querySelectorAll('#chart .tab').forEach(b => b.classList.toggle('on', b.dataset.t === ui.tab));
  const B = $('#chBody');
  if (ui.form) B.innerHTML = formHtml();
  else B.innerHTML = ui.tab === 'jobs' ? jobsHtml(C) : ui.tab === 'wishes' ? wishesHtml(S, C) : badgesHtml(C);
  wire(B);
}

function jobsHtml(C) {
  const W = weekDays(), today = dayKey(new Date()), st = streak(C), wk = W.reduce((a, d) => a + Object.values(C.marks[d.key] || {}).reduce((x, y) => x + y, 0), 0);
  let h = `<div class="week"><div class="wh"><span class="nm">${ui.grown ? 'Tap a box to give a star' : 'This week'}</span>` + W.map(d => `<span class="dh ${d.key === today ? 'today' : ''}"><b>${d.wd}</b>${d.d.getDate()}</span>`).join('') + '</div>';
  C.jobs.forEach(j => {
    h += `<div class="row"><span class="nm"><i>${j.ic}</i><span>${esc(j.t)}</span>${ui.grown ? `<button class="val" data-val="${j.id}" aria-label="Stars for this job">★${j.n}</button><button class="del" data-del="${j.id}" aria-label="Remove">✕</button>` : `<em>★${j.n}</em>`}</span>`;
    W.forEach(d => { const m = (C.marks[d.key] || {})[j.id]; const fut = d.key > today; h += `<button class="cell ${m ? 'on' : ''} ${d.key === today ? 'today' : ''}" data-j="${j.id}" data-d="${d.key}" ${fut ? 'disabled' : ''} aria-label="${esc(j.t)} ${d.wd}">${m ? STAR + (m > 1 ? `<b>${m}</b>` : '') : d.key === today ? STAR.replace('<svg', '<svg class="gh"') : ''}</button>`; });
    h += '</div>';
  });
  if (ui.grown) h += `<div class="row add"><button class="addb" data-add="job">+ Add a good job</button></div>`;
  h += `</div><div class="foot"><span>🔥 <b>${st.now}</b> day${st.now === 1 ? '' : 's'} in a row</span><span>${STAR}<b>${wk}</b> this week</span>${ui.grown ? '' : `<span class="hint">A grown-up gives the stars ${KEY}</span>`}</div>`;
  return h;
}

function wishesHtml(S, C) {
  const wait = C.got.filter(g => !g.done);
  let h = '<div class="wishes">' + C.wishes.map(w => {
    const can = (S.stars || 0) >= w.n, more = w.n - (S.stars || 0);
    return `<div class="wish ${can ? 'can' : ''}"><i>${w.ic}</i><span class="wt">${esc(w.t)}</span>${ui.grown ? `<span class="cost"><button data-wc="${w.id}" data-dir="-1" aria-label="Fewer stars">−</button>${STAR}<b>${w.n}</b><button data-wc="${w.id}" data-dir="1" aria-label="More stars">+</button></span><button class="del" data-wdel="${w.id}" aria-label="Remove">✕</button>`
      : `<span class="cost">${STAR}<b>${w.n}</b></span>`}<button class="get" data-get="${w.id}" ${can ? '' : 'disabled'}>${can ? 'Get it!' : `${more} more ${STAR}`}</button></div>`;
  }).join('') + (ui.grown ? `<button class="wish addw" data-add="wish">+<span>Add a wish</span></button>` : '') + '</div>';
  if (wait.length) h += `<div class="onway"><h3>On its way</h3>${wait.map(g => `<div class="ow"><i>${g.ic}</i><span>${esc(g.t)}</span><button data-give="${g.id}">Given ✓</button></div>`).join('')}</div>`;
  return h;
}

function badgesHtml(C) {
  const cx = badgeCtx(C);
  return `<div class="badges">` + BADGES.map(b => { const v = Math.min(b.goal, b.of(cx)), got = C.badges.includes(b.id); return `<div class="badge ${got ? 'got' : ''}"><i>${b.ic}</i><span>${b.t}</span><em>${got ? 'Won!' : b.goal > 1 ? `${v} / ${b.goal}` : 'Not yet'}</em></div>`; }).join('') + `</div><div class="foot"><span>${STAR}<b>${earned(C)}</b> stars from good jobs</span><span>🔥 best: <b>${streak(C).best}</b> days in a row</span></div>`;
}

function formHtml() {
  const f = ui.form, wish = f.kind === 'wish';
  return `<div class="form"><h3>${wish ? 'New wish' : 'New good job'}</h3><div class="fr"><input id="chName" maxlength="24" placeholder="${wish ? 'Zoo trip' : 'Say thank you'}" value="${esc(f.t || '')}" autocomplete="off"><span class="cost"><button data-fv="-1" aria-label="Fewer stars">−</button>${STAR}<b>${f.n}</b><button data-fv="1" aria-label="More stars">+</button></span></div>
    <div class="icons">${ICONS.map(ic => `<button data-ic="${ic}" class="${ic === f.ic ? 'on' : ''}">${ic}</button>`).join('')}</div>
    <div class="fb"><button class="pill no" data-fx="0">Cancel</button><button class="pill yes" data-fx="1">Save</button></div></div>`;
}

/* ---------------- taps ---------------- */
function gate(fn, why) { if (ui.grown) fn(); else grownUp(() => { ui.grown = true; fn(); draw(); }, why); }
function wire(B) {
  const S = app.S, C = S.chart;
  B.querySelectorAll('.cell').forEach(b => b.onclick = () => {
    const j = C.jobs.find(x => x.id === b.dataset.j), d = b.dataset.d, has = (C.marks[d] || {})[j.id];
    if (has && !ui.grown) { sfx.pop(); say(`You did it! ${j.t}.`, { cap: '' }).catch(() => { }); return; }
    gate(() => {
      if ((C.marks[d] || {})[j.id]) { const n = takeBack(S, j.id, d); unlogDay(S, d, j); sfx.click(); return done(`Took back ${stars(n)}`); }
      const n = give(S, j.id, d); if (!n) return;
      logDay(S, d, j, n); sfx.tada(); const cell = $(`#chart .cell[data-j="${j.id}"][data-d="${d}"]`); if (cell) popStar(cell);
      say(`Great job! ${j.t}. ${n === 1 ? 'One star' : n + ' stars'}!`, { cap: '' }).catch(() => { });
      done(); const c2 = $(`#chart .cell[data-j="${j.id}"][data-d="${d}"]`); if (c2) c2.classList.add('pop'); newBadges(); app.save();
    }, `A grown-up gives the star for <b>${esc(j.t)}</b>. Type your PIN.`);
  });
  B.querySelectorAll('[data-val]').forEach(b => b.onclick = () => { const j = C.jobs.find(x => x.id === b.dataset.val); sfx.click(); setValue(S, 'job', j.id, j.n % 3 + 1); done(); });
  B.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { sfx.click(); const j = C.jobs.find(x => x.id === b.dataset.del); removeItem(S, 'job', j.id); done(`Removed ${esc(j.t)}. Stars already given stay.`); });
  B.querySelectorAll('[data-wdel]').forEach(b => b.onclick = () => { sfx.click(); const w = C.wishes.find(x => x.id === b.dataset.wdel); removeItem(S, 'wish', w.id); done(`Removed ${esc(w.t)}`); });
  B.querySelectorAll('[data-wc]').forEach(b => b.onclick = () => { sfx.click(); const w = C.wishes.find(x => x.id === b.dataset.wc); setValue(S, 'wish', w.id, w.n + +b.dataset.dir); done(); });
  B.querySelectorAll('[data-get]').forEach(b => b.onclick = () => {
    const w = C.wishes.find(x => x.id === b.dataset.get);
    gate(() => {
      const g = redeem(S, w.id); if (!g) { sfx.wrong(); return draw(); }
      sfx.tada(); say(`Yay! ${w.t} is on its way!`, { cap: '' }).catch(() => { });
      done(`<span class="ic">${w.ic}</span> <b>${esc(w.t)}</b> is on its way`); newBadges(); app.save();
    }, `Spend ${stars(w.n)} on <b>${esc(w.t)}</b>? Type your PIN.`);
  });
  B.querySelectorAll('[data-give]').forEach(b => b.onclick = () => gate(() => { sfx.pop(); handOver(S, b.dataset.give); done(); }, 'Type your PIN to mark it as given.'));
  B.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { sfx.click(); const wish = b.dataset.add === 'wish'; ui.form = { kind: b.dataset.add, t: '', ic: wish ? '🎈' : '🙏', n: wish ? 10 : 1 }; draw(); });
  if (ui.form) {
    const f = ui.form, nm = $('#chName'); nm.oninput = () => { f.t = nm.value; };
    B.querySelectorAll('[data-ic]').forEach(b => b.onclick = () => { sfx.click(); f.ic = b.dataset.ic; draw(); });
    B.querySelectorAll('[data-fv]').forEach(b => b.onclick = () => { sfx.click(); const top = f.kind === 'wish' ? 99 : 3; f.n = Math.max(1, Math.min(top, f.n + +b.dataset.fv)); draw(); });
    B.querySelectorAll('[data-fx]').forEach(b => b.onclick = () => {
      sfx.click(); if (b.dataset.fx === '0') { ui.form = null; return draw(); }
      const it = addItem(S, f.kind === 'wish' ? 'wish' : 'job', f.t, f.ic, f.n); if (!it) { nm.focus(); nm.classList.add('bad'); return; }
      ui.form = null; done(`Added <b>${esc(it.t)}</b>`);
    });
  }
}
