/* Learn screens: subject cards, topic rows and a topic page, shown over a 3D meadow where Bolo guides */
import * as THREE from 'three';
import { app, $, say, pn } from './app.js';
import { Game } from './game.js';
import { meadow } from './games_learn.js';
import { icon } from './map.js';
import { SUBJECTS, TOPIC, SUBJ, LEVELS, levelOpen } from './curriculum.js';
import { ACT } from './map.js';
import { sfx } from './audio.js';
import { openParents, KEY } from './parents.js';
import { unlocked } from './pin.js';

/* thumbnails: render each 3D icon once into a picture */
const THUMB = {}; let rt = null, ts = null, tc = null, cv = null;
export function thumb(kind, bg) {
  const key = kind; if (THUMB[key]) return THUMB[key];
  const R = app.renderer, N = 192;
  if (!rt) {
    rt = new THREE.WebGLRenderTarget(N, N, { samples: 4 }); rt.texture.colorSpace = THREE.SRGBColorSpace;
    ts = new THREE.Scene(); ts.add(new THREE.HemisphereLight(0xffffff, 0xd8c6a8, 1.4)); const d = new THREE.DirectionalLight(0xfff4e0, 1.6); d.position.set(2, 4, 5); ts.add(d);
    tc = new THREE.PerspectiveCamera(30, 1, 0.1, 50); tc.position.set(0, 0.35, 3.4); tc.lookAt(0, 0, 0);
    cv = document.createElement('canvas'); cv.width = cv.height = N;
  }
  const o = icon(kind); const box = new THREE.Box3().setFromObject(o); const c = box.getCenter(new THREE.Vector3()); const sz = box.getSize(new THREE.Vector3());
  const k = 1.25 / Math.max(sz.x, sz.y, 0.01); o.scale.multiplyScalar(k); o.position.sub(c.multiplyScalar(k)); o.rotation.y = -0.35;
  const g = new THREE.Group(); g.add(o); ts.add(g);
  const prev = R.getRenderTarget(), pc = new THREE.Color(), pa = R.getClearAlpha(); R.getClearColor(pc);
  R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.clear(); R.render(ts, tc);
  const px = new Uint8Array(N * N * 4); R.readRenderTargetPixels(rt, 0, 0, N, N, px);
  R.setRenderTarget(prev); R.setClearColor(pc, pa); ts.remove(g);
  const x = cv.getContext('2d'); const im = x.createImageData(N, N);
  for (let y = 0; y < N; y++) im.data.set(px.subarray((N - 1 - y) * N * 4, (N - y) * N * 4), y * N * 4);
  x.clearRect(0, 0, N, N); x.putImageData(im, 0, 0);
  const url = cv.toDataURL('image/png'); THUMB[key] = url; return url;
}

export class Hub extends Game {
  constructor() {
    super({}); meadow(this, { top: '#9ad7ff', bottom: '#f3fbff' });
    this.petAt = [-3.9, 0.6]; this.world.bounds = [-4.2, -3.6, 0.4, 0.8];
    this.cam = { pos: new THREE.Vector3(-1.1, 2.5, 8.6), look: new THREE.Vector3(-1.1, 1.3, 0), fov: 34 };
  }
  enter() { super.enter(); app.pet.root.scale.setScalar(0.85); app.pet.look.set(3, 1.6, 6); }
  tick() { const p = app.pet; if (p.mode === 'idle') p.look.set(3, 1.6, 6); }
}

const done = id => app.S.done[id] !== undefined;
export function topicProgress(tp) { const n = tp.ids.length, d = tp.ids.filter(done).length, stars = tp.ids.reduce((s, id) => s + (app.S.done[id] || 0), 0); return { n, d, stars, max: n * 3, badge: Array.isArray(tp.lv) ? tp.lv.some(u => done(u.id + '.c')) : (tp.ch && done(tp.id + '.c')) }; }
const badgeCount = () => Object.keys(app.S.done).filter(k => /\.c$/.test(k)).length;
const BACK = '<svg viewBox="0 0 48 48"><path d="M28 10L14 24l14 14" fill="none" stroke="#5b5a7a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const STAR = '<svg viewBox="0 0 48 48"><path d="M24 4l5.6 12.8 13.9 1.2-10.6 9.2 3.2 13.6L24 33.6 11.9 40.8l3.2-13.6L4.5 18l13.9-1.2z" stroke-width="3" stroke-linejoin="round"/></svg>';
const BADGE = '<svg viewBox="0 0 48 48"><circle cx="24" cy="20" r="14" fill="#ffd23f" stroke="#c98a00" stroke-width="3"/><path d="M15 31l-5 12 7-3 4 6 3-12M33 31l5 12-7-3-4 6-3-12" fill="#ff5c8a" stroke="#b0306a" stroke-width="2.5" stroke-linejoin="round"/><path d="M24 12l2.5 5.5 6 .6-4.5 4 1.3 5.9L24 25l-5.3 3 1.3-5.9-4.5-4 6-.6z" fill="#fff"/></svg>';

export const LEARN = {
  view: 'subjects', sub: null, topic: null, said: {},
  show(v = {}) {
    Object.assign(this, v); const el = $('#learn'); el.dataset.view = this.view;
    // a path (easy, medium or hard) belongs to its topic page
    if (this.topic && TOPIC[this.topic] && TOPIC[this.topic].parent) this.topic = TOPIC[this.topic].parent;
    if (this.view === 'subjects') el.innerHTML = this.subjects();
    else if (this.view === 'subject') el.innerHTML = this.subject(SUBJ[this.sub]);
    else el.innerHTML = this.topicPage(TOPIC[this.topic]);
    el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { sfx.click(); const [k, v2] = b.dataset.go.split(':'); this.nav(k, v2); });
    const line = { subjects: 'What shall we learn today?', subject: SUBJ[this.sub] && `Let's learn ${SUBJ[this.sub].name.replace(/[^A-Za-z ]/g, '').trim()}! Pick a topic.`, topic: TOPIC[this.topic] && (Array.isArray(TOPIC[this.topic].lv) ? `${TOPIC[this.topic].name}. Easy, medium, then hard. Tap the arrow to start.` : `${TOPIC[this.topic].name}. Tap the arrow to start.`) }[this.view];
    if (line) say(line, { cap: '' }).catch(() => { });
    app.pet.wave = 1.2;
  },
  nav(k, v) {
    if (k === 'home') return app.go('room');
    if (k === 'subjects') return this.show({ view: 'subjects' });
    if (k === 'sub') return this.show({ view: 'subject', sub: v });
    if (k === 'topic') return this.show({ view: 'topic', topic: v, sub: TOPIC[v].sub });
    if (k === 'start') return app.go('map', v);
    if (k === 'parents') return openParents({ topic: this.view === 'topic' ? this.topic : null, refresh: () => this.show({}) });
    if (k === 'lock') { sfx.wrong(); return say('Finish the challenge before this one to open it!', { cap: '' }).catch(() => { }); }
  },
  head(title, back, col) {
    return `<div class="lh"><button class="rb" data-go="${back}" aria-label="Back">${back === 'home' ? HOME : BACK}</button><h1 style="text-shadow:0 4px 0 ${col},0 8px 16px rgba(0,0,0,.18)">${title}</h1><div class="sp"></div><button class="rb gu" data-go="parents" aria-label="Grown-ups">${KEY}</button><div class="chip">${BADGE}<span>${badgeCount()}</span></div><div class="chip">${STAR}<span>${app.S.stars}</span></div></div>`;
  },
  subjects() {
    return this.head('What shall we learn?', 'home', '#2f7df6') + `<div class="subs">` + SUBJECTS.map(s => {
      const tps = s.topics.length, dn = s.topics.filter(t => topicProgress(t).d === t.ids.length).length;
      return `<button class="sc" data-go="sub:${s.id}" style="--c:${s.col};--d:${s.dark}"><img src="${thumb(s.icon, s.col)}" alt=""><b>${s.name}</b><span>${s.blurb}</span><i class="bar"><u style="width:${dn / tps * 100}%"></u></i><em>${dn} of ${tps} topics done</em></button>`;
    }).join('') + `</div>`;
  },
  subject(s) {
    return this.head(s.name, 'subjects', s.col) + `<div class="tps">` + s.topics.map((t, i) => {
      const p = topicProgress(t);
      return `<button class="tc" data-go="topic:${t.id}" style="--c:${s.col};--d:${s.dark}"><div class="tt"><img src="${thumb(t.icon, s.col)}" alt="">${p.badge ? `<i class="bd">${BADGE}</i>` : ''}<i class="no">${i + 1}</i></div><b>${t.name}</b><span class="st">${STAR}${p.stars} / ${p.max}</span><i class="bar"><u style="width:${p.d / p.n * 100}%"></u></i></button>`;
    }).join('') + `</div>`;
  },
  topicPage(t) {
    if (Array.isArray(t.lv)) return this.levelPage(t);
    const s = SUBJ[t.sub]; const p = topicProgress(t); const na = t.acts.length;
    const steps = t.ids.map(id => { const a = ACT[id]; const st = app.S.done[id]; return `<li class="${st !== undefined ? 'ok' : ''}"><img src="${thumb(a.icon, s.col)}" alt=""><span>${a.challenge ? 'Challenge' : pn(a.t)}</span><em>${[0, 1, 2].map(k => `<i class="${st > k ? 'on' : ''}">${STAR}</i>`).join('')}</em></li>`; }).join('');
    return this.head(s.name, 'sub:' + s.id, s.col) + `<div class="tpage" style="--c:${s.col};--d:${s.dark}"><div class="big"><img src="${thumb(t.icon, s.col)}" alt=""></div><div class="info"><h2>${t.name}</h2><p>${t.goal}</p><div class="tags"><span>${s.name}</span><span>Age 4 to 5</span><span>${na} activities${t.ch ? ' and 1 challenge' : ''}</span></div><ol>${steps}</ol></div><button class="goarrow" data-go="start:${t.id}" aria-label="Start"><svg viewBox="0 0 48 48"><path d="M18 11l15 13-15 13" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>`;
  },
  levelPage(t) {
    const s = SUBJ[t.sub]; const D = app.S.done;
    const isOpen = u => levelOpen(u, D) || unlocked(app.S, u.id);
    const cur = t.lv.find(u => isOpen(u) && !done(u.id + '.c')) || t.lv[t.lv.length - 1];
    const cards = t.lv.map(u => {
      const L = LEVELS[u.k]; const open = isOpen(u); const n = u.ids.length, d = u.ids.filter(done).length, fin = done(u.id + '.c');
      const prize = u.reward === 'evolve' ? `${SPARK}<span>Evolve</span>` : `${HANGER}<span>New outfit</span>`;
      const pics = u.ids.map(id => { const a = ACT[id]; return `<i class="${done(id) ? 'ok' : ''}"><img src="${thumb(a.challenge ? 'castle' : a.icon)}" alt=""></i>`; }).join('');
      return `<button class="lvc ${open ? '' : 'lock'} ${fin ? 'fin' : ''} ${u === cur ? 'cur' : ''}" data-go="${open ? 'start:' + u.id : 'lock:' + u.id}" style="--lc:${L.col};--ld:${L.dark}"><div class="lt"><b>${L.name}</b><em>${d}/${n}</em></div><div class="pics">${pics}</div><div class="pz">${prize}</div>${open ? '' : `<div class="lk">${LOCK}</div>`}</button>`;
    }).join('');
    return this.head(s.name, 'sub:' + s.id, s.col) + `<div class="tpage lvp" style="--c:${s.col};--d:${s.dark}"><div class="big"><img src="${thumb(t.icon, s.col)}" alt=""></div><div class="info"><h2>${t.name}</h2><p>${t.goal}</p><div class="lvs">${cards}</div></div><button class="goarrow" data-go="start:${cur.id}" aria-label="Start"><svg viewBox="0 0 48 48"><path d="M18 11l15 13-15 13" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>`;
  }
};
const SPARK = '<svg viewBox="0 0 48 48"><path d="M24 3l4 15 15 6-15 5-4 16-4-16-15-5 15-6z" fill="#ffd23f" stroke="#c98a00" stroke-width="3" stroke-linejoin="round"/></svg>';
const HANGER = '<svg viewBox="0 0 48 48"><path d="M24 14a4 4 0 1 1 4 -4" fill="none" stroke="#5b5a7a" stroke-width="3.5" stroke-linecap="round"/><path d="M24 14v4L5 32h38L24 18" fill="#ff8fb8" stroke="#5b5a7a" stroke-width="3.5" stroke-linejoin="round"/></svg>';
const LOCK = '<svg viewBox="0 0 48 48"><path d="M15 21v-6a9 9 0 0 1 18 0v6" fill="none" stroke="#9a6b00" stroke-width="5"/><rect x="10" y="21" width="28" height="21" rx="4" fill="#ffd23f" stroke="#9a6b00" stroke-width="3"/><circle cx="24" cy="31" r="3.5" fill="#9a6b00"/></svg>';
const HOME = '<svg viewBox="0 0 48 48"><path d="M8 23L24 9l16 14" fill="none" stroke="#5b5a7a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 21v18h22V21" fill="#ffd23f" stroke="#5b5a7a" stroke-width="4" stroke-linejoin="round"/><rect x="20" y="28" width="8" height="11" fill="#ff7a3d"/></svg>';
