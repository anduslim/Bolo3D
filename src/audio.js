/* Synthesised sound: a cute creature voice and toy sound effects, no files needed */
let AC = null, master = null, purrNode = null;
export function audioInit() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = 0.7;
    const comp = AC.createDynamicsCompressor(); master.connect(comp); comp.connect(AC.destination);
  } catch (e) { AC = null; }
}
export const muted = { v: false };
const now = () => AC.currentTime;

function env(g, t, a, peak, d) {
  g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}
function osc(type, f0, f1, dur, vol = 0.3, t0 = 0, opts = {}) {
  if (!AC || muted.v) return;
  const t = now() + t0, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  let node = o;
  if (opts.bp) { const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = opts.bp; f.Q.value = opts.q || 4; o.connect(f); node = f; }
  if (opts.vib) { const l = AC.createOscillator(), lg = AC.createGain(); l.frequency.value = opts.vib; lg.gain.value = f0 * 0.04; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.1); }
  node.connect(g); g.connect(master); env(g, t, Math.min(0.02, dur * 0.2), vol, dur);
  o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, vol = 0.2, t0 = 0, fc = 1200, type = 'bandpass', q = 1) {
  if (!AC || muted.v) return;
  const t = now() + t0, n = Math.floor(AC.sampleRate * dur), b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = AC.createBufferSource(); s.buffer = b; const f = AC.createBiquadFilter(); f.type = type; f.frequency.value = fc; f.Q.value = q;
  const g = AC.createGain(); s.connect(f); f.connect(g); g.connect(master); env(g, t, 0.01, vol, dur); s.start(t);
}

/* creature voice: formant blips with vibrato */
function blip(f, dur, t0, vol = 0.22, vowel = 0) {
  if (!AC || muted.v) return;
  const t = now() + t0;
  const o = AC.createOscillator(); o.type = 'sawtooth';
  o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * (1 + rndr(-0.08, 0.12)), t + dur);
  const vib = AC.createOscillator(), vg = AC.createGain(); vib.frequency.value = 7; vg.gain.value = f * 0.03; vib.connect(vg); vg.connect(o.frequency);
  const F = [[800, 1200], [400, 2300], [300, 900], [600, 1700]][vowel % 4];
  const f1 = AC.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = F[0]; f1.Q.value = 5;
  const f2 = AC.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = F[1]; f2.Q.value = 7;
  const g = AC.createGain(); o.connect(f1); o.connect(f2); f1.connect(g); f2.connect(g); g.connect(master);
  env(g, t, 0.015, vol * 2.2, dur);
  o.start(t); vib.start(t); o.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
}
const rndr = (a, b) => a + Math.random() * (b - a);
export function voice(kind, pitch = 1) {
  if (!AC || muted.v) return;
  const P = 520 * pitch;
  const seqs = {
    happy: [[1, .09], [1.25, .09], [1.5, .16]],
    hello: [[1.1, .1], [0.9, .1], [1.4, .22]],
    giggle: Array.from({ length: 7 }, (_, i) => [1.5 + (i % 2) * .25 + i * .03, .06]),
    oof: [[0.9, .08], [0.6, .2]],
    wow: [[0.8, .1], [1.6, .3]],
    yum: [[1.1, .12], [1.0, .1], [1.3, .1], [1.2, .2]],
    no: [[1.0, .12], [0.8, .12]],
    yawn: [[1.2, .2], [0.9, .45]],
    sad: [[1.0, .2], [0.75, .35]],
    whee: [[1.0, .1], [1.8, .35]],
    curious: [[1.0, .1], [1.3, .18]]
  };
  const s = seqs[kind] || seqs.happy; let t = 0;
  s.forEach(([m, d], i) => { blip(P * m * rndr(0.96, 1.04), d, t, 0.2, i + (kind === 'giggle' ? 1 : 0)); t += d * 0.9 + 0.02; });
}

export const sfx = {
  boing(v = 1) { osc('sine', 420 * v, 140 * v, 0.32, 0.35); osc('triangle', 210 * v, 90 * v, 0.3, 0.15); },
  pop() { osc('sine', 900, 1800, 0.08, 0.3); noise(0.05, 0.12, 0, 3000); },
  tap() { osc('triangle', 700, 500, 0.06, 0.2); },
  land(v = 1) { osc('sine', 160, 60, 0.18, 0.3 * v); noise(0.12, 0.15 * v, 0, 400, 'lowpass'); },
  whoosh() { noise(0.35, 0.18, 0, 900, 'bandpass', 0.7); },
  chomp() { noise(0.07, 0.25, 0, 1800); osc('square', 180, 120, 0.06, 0.08); },
  crunch() { for (let i = 0; i < 3; i++) noise(0.04, 0.2, i * 0.05, 2500 + i * 500); },
  sparkle() { [0, .07, .14, .21].forEach((t, i) => osc('sine', 1600 + i * 300, 2200 + i * 300, 0.12, 0.08, t)); },
  bounce() { osc('sine', 300, 200, 0.12, 0.2); },
  splash() { noise(0.4, 0.2, 0, 1500, 'highpass'); },
  ding() { osc('sine', 1046, 1046, 0.5, 0.18); osc('sine', 1568, 1568, 0.6, 0.1, 0.08); },
  evolve() { for (let i = 0; i < 16; i++) osc('triangle', 300 + i * 70, 320 + i * 75, 0.12, 0.1, i * 0.09); },
  tada() { [523, 659, 784, 1046].forEach((f, i) => osc('triangle', f, f, 0.35, 0.16, i * 0.11)); osc('sine', 1046, 1046, 0.9, 0.12, 0.45); },
  bells() { [1319, 1568, 1760, 2093, 1760, 2637].forEach((f, i) => { osc('sine', f, f, 0.5, 0.09, i * 0.12); osc('triangle', f * 2, f * 2, 0.2, 0.03, i * 0.12); }); },
  click() { osc('square', 1200, 900, 0.03, 0.08); },
  snore(t = 0) { noise(0.9, 0.08, t, 300, 'lowpass'); }
};
export function purr(on) {
  if (!AC || muted.v) { on = false; }
  if (on && !purrNode) {
    const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 55;
    const lfo = AC.createOscillator(), lg = AC.createGain(); lfo.frequency.value = 22; lg.gain.value = 0.5;
    const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
    const g = AC.createGain(); g.gain.value = 0; const am = AC.createGain(); am.gain.value = 0.5;
    lfo.connect(lg); lg.connect(am.gain); o.connect(f); f.connect(am); am.connect(g); g.connect(master);
    g.gain.linearRampToValueAtTime(0.18, now() + 0.3); o.start(); lfo.start();
    purrNode = { o, lfo, g };
  } else if (!on && purrNode) {
    const p = purrNode; purrNode = null;
    try { p.g.gain.linearRampToValueAtTime(0, now() + 0.3); p.o.stop(now() + 0.35); p.lfo.stop(now() + 0.35); } catch (e) { }
  }
}

/* extra toy sounds for the games */
Object.assign(sfx, {
  scrub() { noise(0.12, 0.12, 0, 2200, 'bandpass', 2); },
  spray() { noise(0.25, 0.1, 0, 3500, 'highpass'); },
  bubble() { const f = 500 + Math.random() * 500; osc('sine', f, f * 2, 0.09, 0.14); },
  wrong() { osc('sine', 330, 220, 0.25, 0.18); },
  right() { osc('sine', 784, 784, 0.12, 0.18); osc('sine', 1175, 1175, 0.3, 0.15, 0.1); },
  choo() { osc('square', 600, 580, 0.3, 0.06); osc('square', 480, 470, 0.4, 0.06, 0.35); },
  rocket() { noise(1.6, 0.25, 0, 300, 'lowpass'); osc('sawtooth', 80, 500, 1.6, 0.05); },
  ink() { osc('sine', 260, 520, 0.2, 0.15); noise(0.1, 0.06, 0, 2000); },
  sizzle() { noise(0.8, 0.06, 0, 4000, 'highpass'); },
  count(n) { const f = 523 * Math.pow(2, (n - 1) * 2 / 12); osc('triangle', f, f, 0.18, 0.14); },
  inflate(k) { osc('sine', 200 + k * 300, 220 + k * 320, 0.12, 0.05); },
  deflate() { noise(0.6, 0.12, 0, 700, 'bandpass', 1.5); osc('sine', 500, 150, 0.6, 0.05); }
});

/* speech: the narrator voice, with captions handled by the caller */
const VOICES = { en: null, zh: null };
function pickVoices() {
  if (!('speechSynthesis' in window)) return; const vs = speechSynthesis.getVoices(); if (!vs.length) return;
  const pref = (list, tests) => { for (const t of tests) { const v = list.find(t); if (v) return v; } return list[0] || null; };
  const en = vs.filter(v => /^en/i.test(v.lang));
  VOICES.en = pref(en, [v => /Samantha|Karen|Moira|Tessa|Serena/i.test(v.name), v => /Google UK English Female|Google US English/i.test(v.name), v => /female/i.test(v.name), v => /en-GB/i.test(v.lang), () => true]);
  const zh = vs.filter(v => /^(zh|cmn)/i.test(v.lang));
  VOICES.zh = pref(zh, [v => /zh-CN|cmn/i.test(v.lang) && /Tingting|Ting-Ting|Google|Xiaoxiao/i.test(v.name), v => /zh-CN|cmn/i.test(v.lang), () => true]);
}
if (typeof window !== 'undefined' && 'speechSynthesis' in window) { pickVoices(); speechSynthesis.onvoiceschanged = pickVoices; }
function speakLocal(text, lang, rate) {
  return new Promise(res => {
    const est = 700 + text.length * (lang === 'zh' ? 330 : 70) / rate;
    let done = false; const fin = () => { if (!done) { done = true; res(); } };
    if (muted.v || !('speechSynthesis' in window)) { setTimeout(fin, Math.min(est, 3200)); return; }
    try {
      const u = new SpeechSynthesisUtterance(text); u.lang = lang === 'zh' ? 'zh-CN' : 'en-GB';
      const v = VOICES[lang]; if (v) u.voice = v; u.rate = rate; u.pitch = lang === 'zh' ? 1.1 : 1.15;
      u.onend = fin; u.onerror = fin; speechSynthesis.cancel(); speechSynthesis.speak(u);
      setTimeout(fin, est + 2500);
    } catch (e) { setTimeout(fin, est); }
  });
}

/* Kokoro voice. On Olares the page carries <meta name="bolo-tts" content="/tts"> and Bolo's own nginx
   passes /tts on to the Kokoro server on the same box. Anywhere else, or if a clip fails or takes more
   than 4 s, the browser's own voice (speechSynthesis) reads instead. */
const TTS = { off: false, el: null, stop: null, seq: 0, cache: new Map(), MAX: 300, WAIT: 4000, via: '', last: '', note(m) { this.last = m; this.show(); },
  // open the page with ?voice in the address to see which voice read the last line, and why
  show() {
    if (typeof location === 'undefined' || !/[?&]voice\b/.test(location.search)) return;
    let d = document.getElementById('ttsDbg');
    if (!d) { d = document.createElement('div'); d.id = 'ttsDbg'; d.style.cssText = 'position:fixed;left:8px;top:8px;z-index:99;background:#000c;color:#fff;font:12px system-ui;padding:6px 8px;border-radius:8px;max-width:60vw;pointer-events:none'; document.body.appendChild(d); }
    d.textContent = `tag: ${ttsUrl() ? 'yes' : (TTS.off ? 'off after an error' : 'no')} · voice: ${this.via || '-'} · last problem: ${this.last || 'none'}`;
  } };
if (typeof window !== 'undefined') window.__boloTTS = TTS;
const TTS_MODEL = 'speaches-ai/Kokoro-82M-v1.0-ONNX';
const TTS_VOICE = { en: 'af_heart', zh: 'zf_xiaobei' };
const SILENT = 'data:audio/wav;base64,UklGRsQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YaAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';
function ttsUrl() {
  if (TTS.off || typeof document === 'undefined' || typeof fetch !== 'function' || !/^https?:$/.test(location.protocol)) return null;
  const m = document.querySelector('meta[name="bolo-tts"]'); return m && m.content === '/tts' ? '/tts' : null;
}
function clipEl() { if (!TTS.el) { TTS.el = new Audio(); TTS.el.preload = 'auto'; } return TTS.el; }
// phones only let a page play sound it started from a tap, so the first tap plays a moment of silence
function unlock() {
  if (!ttsUrl()) return;
  audioInit(); if (AC && AC.state === 'suspended') AC.resume().catch(() => { });
  const a = clipEl(); if (a.src) return; a.src = SILENT; const p = a.play(); if (p && p.catch) p.catch(() => { a.removeAttribute('src'); });
}
async function fetchClip(url, voice, text, speed) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: TTS_MODEL, voice, input: text, response_format: 'mp3', speed }) });
  const type = r.headers.get('content-type') || '';
  // no /tts here, or something that is not sound: stop asking for this visit
  if ([403, 404, 405].includes(r.status) || (r.ok && !/audio|mpeg|octet-stream/i.test(type))) TTS.off = true;
  if (!r.ok) throw new Error('/tts answered ' + r.status);
  if (TTS.off) throw new Error('/tts sent ' + (type || 'no type') + ', not sound');
  const b = await r.blob(); if (!b.size) throw new Error('tts empty'); return b;
}
function clip(url, voice, text, speed) {
  const key = voice + '|' + speed + '|' + text;
  let p = TTS.cache.get(key);
  if (p) { TTS.cache.delete(key); TTS.cache.set(key, p); return p; }
  p = fetchClip(url, voice, text, speed); TTS.cache.set(key, p);
  p.catch(() => { if (TTS.cache.get(key) === p) TTS.cache.delete(key); });
  while (TTS.cache.size > TTS.MAX) TTS.cache.delete(TTS.cache.keys().next().value);
  return p;
}
function stopClip() { const s = TTS.stop; TTS.stop = null; if (s) s(); }
function playBuffer(buf) {
  return new Promise(res => {
    const src = AC.createBufferSource(), g = AC.createGain(); g.gain.value = 1; src.buffer = buf; src.connect(g); g.connect(AC.destination);
    let done = false; const fin = () => { if (done) return; done = true; clearTimeout(guard); src.onended = null; if (TTS.stop === stop) TTS.stop = null; res(); };
    const stop = () => { try { src.stop(); } catch (e) { } fin(); };
    TTS.stop = stop; src.onended = fin; const guard = setTimeout(fin, buf.duration * 1000 + 2500); src.start();
  });
}
function playElement(blob) {
  return new Promise((res, rej) => {
    const a = clipEl(), url = URL.createObjectURL(blob); let done = false, guard = null;
    const fin = err => {
      if (done) return; done = true; clearTimeout(guard); a.onended = a.onerror = a.onloadedmetadata = null;
      URL.revokeObjectURL(url); if (TTS.stop === stop) TTS.stop = null; err ? rej(err) : res();
    };
    const stop = () => { try { a.pause(); } catch (e) { } fin(); };
    TTS.stop = stop;
    a.onended = () => fin(); a.onerror = () => fin(new Error('audio element error'));
    a.onloadedmetadata = () => { if (isFinite(a.duration)) { clearTimeout(guard); guard = setTimeout(() => fin(), a.duration * 1000 + 2500); } };
    guard = setTimeout(() => fin(), 30000);
    a.src = url; const pr = a.play(); if (pr && pr.catch) pr.catch(e => fin(e));
  });
}
// Web Audio first: the app's sound context is already allowed after the first tap, even when the clip
// arrives later (phones refuse to start an Audio element then). The Audio element is the second try.
async function playClip(blob) {
  if (AC && AC.state !== 'closed') {
    if (AC.state === 'suspended') await Promise.race([AC.resume().catch(() => { }), new Promise(r => setTimeout(r, 300))]);
    if (AC.state === 'running') {
      let buf = null;
      try { const data = await blob.arrayBuffer(); buf = await new Promise((res, rej) => { const p = AC.decodeAudioData(data, res, rej); if (p && p.catch) p.catch(rej); }); } catch (e) { TTS.note('decode failed: ' + e); }
      if (buf) { TTS.via = 'kokoro (web audio)'; TTS.show(); return playBuffer(buf); }
    }
  }
  TTS.via = 'kokoro (audio element)'; TTS.show();
  return playElement(blob);
}
export function speak(text, lang = 'en', rate = 0.92) {
  const url = muted.v ? null : ttsUrl();
  if (!url) return speakLocal(text, lang, rate);
  const my = ++TTS.seq; stopClip(); try { speechSynthesis.cancel(); } catch (e) { }
  const voice = TTS_VOICE[lang] || TTS_VOICE.en, speed = Math.round(Math.min(1.5, Math.max(0.5, rate / 0.92)) * 100) / 100;
  return new Promise(res => {
    let settled = false;
    const fallback = why => { if (why) TTS.note(String(why && why.message || why)); if (my === TTS.seq) { TTS.via = 'browser'; TTS.show(); speakLocal(text, lang, rate).then(res); } else res(); };
    // a slow first clip (the model wakes up after a break) keeps loading and is cached for next time
    const timer = setTimeout(() => { if (!settled) { settled = true; fallback('slower than 4 s'); } }, TTS.WAIT);
    clip(url, voice, text, speed).then(blob => {
      if (settled) return; settled = true; clearTimeout(timer);
      if (my !== TTS.seq) return res();
      playClip(blob).then(res, fallback);
    }, e => { if (!settled) { settled = true; clearTimeout(timer); fallback(e); } });
  });
}
export function hush() { TTS.seq++; stopClip(); try { speechSynthesis.cancel(); } catch (e) { } }
if (typeof window !== 'undefined') {
  // pointerup, touchend and click count as a tap on phones; pointerdown from a finger does not
  for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, unlock, { capture: true });
  // wake the Kokoro model early, so the first real line is quick
  setTimeout(() => { const url = ttsUrl(); if (url) clip(url, TTS_VOICE.en, 'Hello!', 1).catch(() => { }); }, 1500);
}

/* ---------------- pure letter sounds (phonics), synthesised so each letter says only its sound ---------------- */
function src(t, dur, f0) { const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * 0.9, t + dur); const v = AC.createOscillator(), vg = AC.createGain(); v.frequency.value = 5.5; vg.gain.value = f0 * 0.015; v.connect(vg); vg.connect(o.frequency); o.start(t); v.start(t); o.stop(t + dur + 0.1); v.stop(t + dur + 0.1); return o; }
function formants(t, dur, F, vol, f0 = 205, att = 0.03) {
  const o = src(t, dur, f0), g = AC.createGain(); g.connect(master);
  F.forEach(([f, a]) => { const b = AC.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = f / 90; const k = AC.createGain(); k.gain.value = a * 3; o.connect(b); b.connect(k); k.connect(g); });
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.setValueAtTime(vol, t + dur - 0.07); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}
function hiss(t, dur, fc, q, vol, type = 'bandpass', att = 0.04) {
  const n = Math.floor(AC.sampleRate * (dur + 0.05)), b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = AC.createBufferSource(); s.buffer = b; const f = AC.createBiquadFilter(); f.type = type; f.frequency.value = fc; f.Q.value = q;
  const g = AC.createGain(); s.connect(f); f.connect(g); g.connect(master);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.setValueAtTime(vol, t + Math.max(att, dur - 0.06)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.start(t); s.stop(t + dur + 0.05);
}
const VOW = { a: [[760, 1], [1750, 0.6], [2600, 0.25]], e: [[580, 1], [1900, 0.5], [2600, 0.2]], i: [[420, 1], [2050, 0.45], [2750, 0.2]], o: [[620, 1], [950, 0.65], [2500, 0.12]], u: [[680, 1], [1250, 0.55], [2600, 0.15]] };
const NAS = { m: [[250, 1], [1100, 0.08], [2300, 0.04]], n: [[280, 1], [1700, 0.12], [2600, 0.05]], l: [[360, 1], [1250, 0.3], [2700, 0.15]], r: [[420, 1], [1150, 0.5], [1550, 0.45]], w: [[300, 1], [700, 0.5], [2200, 0.1]], y: [[300, 1], [2200, 0.5], [3000, 0.2]] };
const BURST = { p: [1100, 0.7, 'lowpass', 1400], b: [900, 0.6, 'lowpass', 1000], t: [3800, 0.7, 'highpass', 4200], d: [3200, 0.55, 'highpass', 1700], c: [1900, 0.9, 'bandpass', 2200], k: [1900, 0.9, 'bandpass', 2200], g: [1800, 0.75, 'bandpass', 1800], q: [1900, 0.9, 'bandpass', 2200] };
export function phon(l) {
  l = String(l).toLowerCase();
  if (!AC || muted.v) return new Promise(r => setTimeout(r, 450));
  const t = now() + 0.04; let d = 0.5;
  if (VOW[l]) { formants(t, 0.42, VOW[l], 0.55); d = 0.42; }
  else if (NAS[l]) { formants(t, 0.55, NAS[l], 0.5, 190, 0.05); d = 0.55; }
  else if (l === 's') { hiss(t, 0.6, 5200, 0.6, 0.45, 'highpass', 0.08); hiss(t, 0.6, 7000, 1.4, 0.35, 'bandpass', 0.08); d = 0.6; }
  else if (l === 'z') { hiss(t, 0.55, 5200, 0.6, 0.3, 'highpass', 0.06); formants(t, 0.55, [[250, 1], [1500, 0.1]], 0.25, 170); d = 0.55; }
  else if (l === 'f') { hiss(t, 0.55, 2800, 0.35, 0.32, 'bandpass', 0.07); d = 0.55; }
  else if (l === 'v') { hiss(t, 0.5, 2800, 0.35, 0.18, 'bandpass', 0.06); formants(t, 0.5, [[250, 1], [1200, 0.15]], 0.3, 170); d = 0.5; }
  else if (l === 'h') { hiss(t, 0.35, 1300, 0.5, 0.3, 'bandpass', 0.05); d = 0.35; }
  else if (l === 'j') { hiss(t, 0.05, 2500, 1, 0.5, 'bandpass', 0.005); hiss(t + 0.04, 0.16, 2600, 0.8, 0.3, 'bandpass', 0.02); formants(t + 0.02, 0.14, [[300, 1], [2000, 0.3]], 0.22, 180); d = 0.3; }
  else if (l === 'x') { hiss(t, 0.04, 1900, 2, 0.8, 'bandpass', 0.003); hiss(t + 0.08, 0.45, 5200, 0.6, 0.4, 'highpass', 0.06); d = 0.55; }
  else if (BURST[l]) {
    const [fc, v, ty, asp] = BURST[l]; hiss(t, 0.035, fc, ty === 'bandpass' ? 2 : 0.7, v, ty, 0.003);
    if ('bdg'.includes(l)) formants(t + 0.01, 0.09, [[320, 1], [asp, 0.3]], 0.28, 150, 0.01);
    else hiss(t + 0.03, 0.13, asp, 0.6, 0.22, 'bandpass', 0.01);
    d = 0.25;
  } else return speak(l);
  return new Promise(r => setTimeout(r, (d + 0.12) * 1000));
}
