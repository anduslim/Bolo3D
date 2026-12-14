// Plays the built page in headless Chrome: every activity starts without errors,
// and on phone-sized screens the buttons are big enough and clear of the corner.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer';
import { buildActs } from '../src/curriculum.js';

const PAGE = pathToFileURL(new URL('../index.html', import.meta.url).pathname).href;
const OUT = new URL('../test-results/', import.meta.url).pathname; mkdirSync(OUT, { recursive: true });
const ACT = {}; buildActs(ACT);
const sl = ms => new Promise(r => setTimeout(r, ms));
let browser;

before(async () => {
  const extra = process.env.CHROME_ARGS ? JSON.parse(process.env.CHROME_ARGS) : [];
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || undefined, headless: true,
    args: [...extra, '--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']
  });
});
after(async () => { if (browser) await browser.close(); });

async function open(width, height, touch = false) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, isMobile: touch, hasTouch: touch, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/WebGL|GL Driver|GPU stall/i.test(m.text())) errors.push(m.text()); });
  // speech is instant in tests
  await page.evaluateOnNewDocument(() => {
    const f = { speak(u) { setTimeout(() => u.onend && u.onend(), 50); }, cancel() { }, getVoices() { return []; }, onvoiceschanged: null };
    Object.defineProperty(window, 'speechSynthesis', { value: f });
    localStorage.setItem('bolo3d.v1', JSON.stringify({ stars: 5, done: {}, stage: 0, outfit: {}, seen: true, won: [], log: {}, pet: { species: 'bolo', color: 0, name: 'Bolo' } }));
  });
  await page.goto(PAGE, { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => window.__app && window.__app.go, { timeout: 60000 });
  await sl(1500);
  await page.evaluate(() => { const s = document.querySelector('#start'); if (s) s.dispatchEvent(new PointerEvent('pointerup')); });
  await sl(1500);
  return { page, errors };
}

test('the page loads and the room shows with no errors', async () => {
  const { page, errors } = await open(1280, 720);
  assert.equal(await page.evaluate(() => document.body.dataset.mode), 'room');
  await page.screenshot({ path: OUT + 'desktop-room.png' });
  assert.deepEqual(errors, []);
  await page.close();
});

test('every activity starts without errors', { timeout: 30 * 60 * 1000 }, async () => {
  const { page, errors } = await open(1280, 720);
  const failed = [];
  for (const id of Object.keys(ACT)) {
    const before = errors.length;
    await page.evaluate(id => window.__app.go(id, 'map'), id);
    await sl(1600);
    const mode = await page.evaluate(() => document.body.dataset.mode);
    if (mode !== 'game' || errors.length > before) failed.push(`${id} (${ACT[id].t}): ${mode} ${errors.slice(before).join(' | ')}`);
  }
  await page.evaluate(() => window.__app.go('room'));
  assert.deepEqual(failed, []);
  await page.close();
});

test('learning pages and maps open without errors', async () => {
  const { page, errors } = await open(1280, 720);
  for (const v of [{ view: 'subjects' }, { view: 'subject', sub: 'ma' }, { view: 'topic', topic: 'ma1' }, { view: 'topic', topic: 'en3' }, { view: 'topic', topic: 'zh1' }]) {
    await page.evaluate(v => window.__app.go('learn', v), v); await sl(1800);
  }
  for (const u of ['ma1e', 'ma1m', 'ma1h', 'en3e', 'zh2h']) { await page.evaluate(u => window.__app.go('map', u), u); await sl(1400); }
  assert.deepEqual(errors, []);
  await page.close();
});

// Phone sizes to support: an iPhone in landscape inside the Claude app, and a full-screen one.
for (const [w, h] of [[742, 295], [844, 390]]) {
  test(`on a ${w}x${h} phone the buttons are big and clear of the corner`, async () => {
    const { page, errors } = await open(w, h, true);
    const zone = 64; // the round button in the bottom right corner of the Claude app
    const check = async (label, sel) => {
      const boxes = await page.$$eval(sel, els => els.filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return { id: e.id || e.className, x: r.left, y: r.top, w: r.width, h: r.height }; }));
      assert.ok(boxes.length > 0, `${label}: no buttons found for ${sel}`);
      for (const b of boxes) {
        assert.ok(b.w >= 38 && b.h >= 38, `${label}: ${b.id} is only ${b.w.toFixed(0)}x${b.h.toFixed(0)}px`);
        assert.ok(b.x + b.w <= w + 1 && b.y + b.h <= h + 1 && b.x >= -1 && b.y >= -1, `${label}: ${b.id} is off screen`);
        const inCorner = b.x + b.w > w - zone && b.y + b.h > h - zone;
        assert.ok(!inCorner, `${label}: ${b.id} sits under the corner button`);
      }
    };
    await check('room', '#side .rb, #dock .rb');
    await page.screenshot({ path: OUT + `phone-${w}x${h}-room.png` });
    // a path's home button goes back to its topic page (this once left a purple screen)
    await page.evaluate(() => window.__app.go('map', 'ma1e')); await sl(2200);
    await page.click('#mHome'); await sl(2200);
    assert.equal(await page.evaluate(() => document.body.dataset.mode), 'learn', 'home from a path opens the topic page');
    for (let i = 0; i < 20 && await page.evaluate(() => document.body.dataset.mode) !== 'room'; i++) { await page.evaluate(() => window.__app.go('room')); await sl(400); }
    await sl(1200);
    // the star chart on the wall: the pet walks over and the chart page opens
    const onScreen = name => page.evaluate(n => { const A = window.__app; const o = n === 'chart' ? A.world.chartG : A.world.books[0]; const v = o.getWorldPosition(o.position.clone()); v.project(A.camera); const r = A.renderer.domElement.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; }, name);
    const cp = await onScreen('chart'); await page.mouse.click(cp.x, cp.y);
    await page.waitForSelector('#chart.show', { timeout: 8000 }); await sl(600);
    const sizes = label => page.$$eval('#chart .chb button', els => els.map(e => { const r = e.getBoundingClientRect(); return [e.className, r.width, r.height, r.right]; })).then(bs => { assert.ok(bs.length, label); for (const [c, bw, bh, br] of bs) { assert.ok(bw >= 38 && bh >= 38, `${label}: ${c} is only ${bw.toFixed(0)}x${bh.toFixed(0)}px`); assert.ok(br <= w - 40, `${label}: ${c} runs under the corner button`); } });
    await check('star chart', '#chart .chd button'); await sizes('good jobs');
    await page.click('#chart .tab[data-t="wishes"]'); await sl(400); await sizes('wishes');
    await page.click('#chart .tab[data-t="jobs"]'); await sl(300);
    await page.screenshot({ path: OUT + `phone-${w}x${h}-chart.png` });
    await page.click('#chBack'); await sl(1500);
    // a book on the shelf: the pet takes it down and reads it
    const bp = await onScreen('book'); await page.mouse.click(bp.x, bp.y);
    await page.waitForSelector('#book.show', { timeout: 8000 }); await sl(600);
    await check('book', '#book button');
    await page.screenshot({ path: OUT + `phone-${w}x${h}-book.png` });
    await page.click('#bkBack'); await sl(1500);
    // the TV: with nothing bought it says where to buy videos
    const tvp = await page.evaluate(() => { const A = window.__app; const v = A.world.tvG.getWorldPosition(A.world.tvG.position.clone()); v.y = 0.8; v.project(A.camera); const r = A.renderer.domElement.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; });
    await page.mouse.click(tvp.x, tvp.y);
    await page.waitForSelector('#vid.show', { timeout: 8000 }); await sl(500);
    assert.ok(await page.$('#vid .vempty'), 'empty TV says how to get a video');
    await check('TV', '#vid .vh button');
    await page.click('#vBack'); await sl(1200);
    // the street outside, the bank and a shop
    // tap the front door: the pet walks over, opens it and goes out
    const dp = await page.evaluate(() => { const A = window.__app; const v = A.world.doorPos.clone(); v.y = 1.0; v.z += 0.1; v.project(A.camera); const r = A.renderer.domElement.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; });
    assert.ok(dp.x > 0 && dp.x < w - 64 && dp.y > 0 && dp.y < h, `door on screen at ${w}x${h}: ${dp.x},${dp.y}`);
    await page.mouse.click(dp.x, dp.y);
    for (let i = 0; i < 40 && await page.evaluate(() => document.body.dataset.mode) !== 'street'; i++) await sl(250);
    await sl(1500);
    assert.equal(await page.evaluate(() => document.body.dataset.mode), 'street');
    await check('street', '#shud .rb');
    await page.screenshot({ path: OUT + `phone-${w}x${h}-street.png` });
    // the video shop: buy a video for 5 stars
    const vsp = await page.evaluate(() => { const A = window.__app; const s = A.app.cur.spots.videos.b; const v = s.getWorldPosition(s.position.clone()); v.y = 1.2; v.project(A.camera); const r = A.renderer.domElement.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; });
    assert.ok(vsp.x > 0 && vsp.x < w - 64 && vsp.y > 0 && vsp.y < h, `video shop on screen: ${vsp.x},${vsp.y}`);
    await page.evaluate(() => { window.__app.app.S.stars = Math.max(5, window.__app.app.S.stars || 0); });
    await page.mouse.click(vsp.x, vsp.y);
    await page.waitForSelector('#vid.show', { timeout: 10000 }); await sl(500);
    await check('video shop', '#vid .vh button');
    const vb = await page.$$eval('#vid .vb button', els => els.map(e => { const r = e.getBoundingClientRect(); return [e.className, r.width, r.height, r.right]; }));
    for (const [c, bw, bh, br] of vb) { assert.ok(bw >= 38 && bh >= 38, `video shop: ${c} is only ${bw.toFixed(0)}x${bh.toFixed(0)}px`); assert.ok(br <= w - 40, `video shop: ${c} runs under the corner button`); }
    await page.screenshot({ path: OUT + `phone-${w}x${h}-videos.png` });
    const before = await page.evaluate(() => window.__app.app.S.stars);
    await page.click('#vid [data-buy]'); await sl(500);
    assert.equal(await page.evaluate(() => window.__app.app.S.stars), before - 5);
    assert.equal(await page.evaluate(() => window.__app.app.S.vids.own.length), 1);
    await page.click('#vBack'); await sl(800);
    for (const id of ['BK1', 'SH1', 'SH2']) {
      await page.evaluate(id => window.__app.go(id, 'street'), id); await sl(2500);
      assert.equal(await page.evaluate(() => document.body.dataset.mode), 'game', id);
      await check(id, '#ghud button');
      await page.screenshot({ path: OUT + `phone-${w}x${h}-${id}.png` });
    }
    await page.evaluate(() => window.__app.go('room')); await sl(1500);
    await page.evaluate(() => window.__app.go('ma1e.0', 'map')); await sl(2500);
    await check('game', '#ghud button');
    await page.evaluate(() => window.__app.go('learn', { view: 'topic', topic: 'ma1' })); await sl(2500);
    const cards = await page.$$eval('.lvc', els => els.map(e => e.getBoundingClientRect().bottom));
    for (const b of cards) assert.ok(b <= h + 2, `level card bottom ${b.toFixed(0)} is below the screen`);
    await page.screenshot({ path: OUT + `phone-${w}x${h}-levels.png` });
    await check('learn header', '#learn .lh .rb');
    // grown-ups gate: answer the sum, set a PIN twice, open the medium level
    const tap = async sel => { await page.click(sel); await sl(200); };
    const keys = async s => { for (const c of s) await tap(`#pinPad .k[data-k="${c}"]`); await sl(400); };
    await tap('#learn .gu');
    await check('pin pad', '#pin .k, #pin .x');
    const [a, b] = (await page.$eval('#pinMsg b', e => e.textContent)).match(/\d+/g).map(Number);
    await keys(String(a * b)); await tap('#pinPad .k[data-k="ok"]');
    await keys('2580'); await keys('2580');
    assert.equal(await page.$eval('#pin', e => e.dataset.mode), 'menu');
    await check('grown-ups menu', '#pin .mi, #pin .x');
    await page.screenshot({ path: OUT + `phone-${w}x${h}-grownups.png` });
    const locked = () => page.$$eval('.lvc.lock', els => els.length);
    assert.equal(await locked(), 2);
    await page.evaluate(() => [...document.querySelectorAll('#pin .mi')].find(e => /medium/i.test(e.textContent)).click()); await sl(400);
    assert.equal(await locked(), 1);
    await tap('#pinX');
    // a wrong PIN three times locks the keypad
    await tap('#learn .gu');
    assert.equal(await page.$eval('#pin', e => e.dataset.mode), 'enter');
    await keys('1111'); await keys('1111'); await keys('1111');
    assert.ok(await page.$eval('#pinPad', e => e.classList.contains('off')), 'keypad should wait after three wrong PINs');
    await tap('#pinX');
    const zoomOff = await page.evaluate(() => /user-scalable=no|maximum-scale=1/.test(document.querySelector('meta[name=viewport]')?.content || ''));
    assert.ok(zoomOff, 'pinch and double tap zoom should be off');
    assert.deepEqual(errors, []);
    await page.close();
  });
}

// Read-aloud on Olares: the page carries the bolo-tts tag, lines go to /tts, repeats come from memory,
// Chinese uses a Chinese voice, and a broken or missing /tts falls back to the browser's voice.
test('read-aloud uses Kokoro at /tts and falls back to the browser voice', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace('<head>', '<head><meta name="bolo-tts" content="/tts">');
  const n = 4000, wav = Buffer.concat([Buffer.from('RIFF'), Buffer.from(new Uint32Array([36 + n]).buffer), Buffer.from('WAVEfmt '),
    Buffer.from(new Uint32Array([16]).buffer), Buffer.from(new Uint16Array([1, 1]).buffer), Buffer.from(new Uint32Array([8000, 8000]).buffer),
    Buffer.from(new Uint16Array([1, 8]).buffer), Buffer.from('data'), Buffer.from(new Uint32Array([n]).buffer), Buffer.alloc(n, 128)]);
  const page = await browser.newPage(); await page.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const calls = []; let mode = 'ok';
  await page.setRequestInterception(true);
  page.on('request', req => {
    const u = new URL(req.url());
    if (u.host !== 'bolo.test') return req.continue();
    if (u.pathname === '/tts') {
      calls.push({ method: req.method(), body: JSON.parse(req.postData() || '{}') });
      if (mode === 'down') return req.respond({ status: 502, contentType: 'text/html', body: 'bad gateway' });
      if (mode === 'slow') return void setTimeout(() => req.respond({ status: 200, contentType: 'audio/wav', body: wav }), 5000);
      return req.respond({ status: 200, contentType: 'audio/wav', body: wav });
    }
    return req.respond({ status: 200, contentType: 'text/html', body: html });
  });
  await page.evaluateOnNewDocument(() => {
    window.__spoken = [];
    const f = { speak(u) { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 50); }, cancel() { }, getVoices() { return []; }, onvoiceschanged: null };
    Object.defineProperty(window, 'speechSynthesis', { value: f });
    localStorage.setItem('bolo3d.v1', JSON.stringify({ stars: 5, done: {}, stage: 0, outfit: {}, seen: true, won: [], log: {}, pet: { species: 'bolo', color: 0, name: 'Bolo' } }));
  });
  await page.goto('http://bolo.test/', { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => window.__app && window.__app.say, { timeout: 60000 });
  await page.touchscreen.tap(420, 200); await sl(2000);
  const warm = calls.length; // the model is woken once on load
  await page.evaluate(() => window.__app.say('Hello Zayn', { quiet: true }));
  await page.evaluate(() => window.__app.say('Hello Zayn', { quiet: true }));
  await page.evaluate(() => window.__app.say('你好', { lang: 'zh', quiet: true }));
  const used = calls.slice(warm);
  assert.equal(used.length, 2, 'the repeated line comes from memory');
  assert.deepEqual(used[0].body, { model: 'speaches-ai/Kokoro-82M-v1.0-ONNX', voice: 'af_heart', input: 'Hello Zayn', response_format: 'mp3', speed: 1 });
  assert.equal(used[1].body.voice, 'zf_xiaobei');
  assert.deepEqual(await page.evaluate(() => window.__spoken), [], 'Kokoro read every line');
  assert.equal(await page.evaluate(() => window.__boloTTS.via), 'kokoro (web audio)', 'clips play through the sound context a tap allowed');
  mode = 'down';
  await page.evaluate(() => window.__app.say('Good job', { quiet: true }));
  assert.deepEqual(await page.evaluate(() => window.__spoken), ['Good job'], 'a failed clip is read by the browser');
  mode = 'slow'; // the model waking up after a break: the browser reads now, the clip is kept for next time
  await page.evaluate(() => window.__app.say('Well done', { quiet: true }));
  assert.deepEqual(await page.evaluate(() => window.__spoken), ['Good job', 'Well done']);
  await sl(2500); mode = 'ok';
  await page.evaluate(() => window.__app.say('Well done', { quiet: true }));
  assert.deepEqual(await page.evaluate(() => window.__spoken), ['Good job', 'Well done'], 'the slow clip was kept');
  assert.deepEqual(errors, []);
  await page.close();
});

// The playground on a phone, with no play server: sand building, the slide and a swing all work on your own,
// and the home button goes back to the street.
test('the playground works on its own on a phone', async () => {
  const { page, errors } = await open(844, 390, true);
  await page.evaluate(() => window.__app.go('street')); await sl(1500);
  assert.equal(await page.evaluate(() => document.querySelector('#sPets').style.display), 'none', 'no count without a server');
  await page.evaluate(() => window.__app.go('playground')); await sl(2500);
  assert.equal(await page.evaluate(() => document.querySelector('#sTitle').textContent), 'Playground');
  await page.evaluate(() => { const g = window.__app.app.cur; for (const k of ['cube', 'cube', 'tower', 'roof', 'flag']) g.autoPlace(k); });
  assert.equal(await page.evaluate(() => window.__app.app.cur.all().length), 5, 'five pieces in the sand');
  // in December the tree lights up when tapped and a present opens
  if (await page.evaluate(() => !!window.__app.app.cur.tree)) {
    await page.evaluate(() => { const g = window.__app.app.cur; g.tapTree(); g.openGift(g.gifts[0]); });
    assert.deepEqual(await page.evaluate(() => { const g = window.__app.app.cur; return [g.boost > 0, g.gifts[0].userData.open]; }), [true, true]);
  }
  await page.evaluate(() => window.__app.app.cur.startSlide());
  await page.waitForFunction(() => !window.__app.app.cur.ride, { timeout: 30000 });
  await page.evaluate(() => window.__app.app.cur.startSwing(0));
  await page.waitForFunction(() => { const r = window.__app.app.cur.ride; return r && r.ph >= 2; }, { timeout: 30000 });
  await page.evaluate(() => { window.__app.app.cur.ride.stop = true; });
  await page.waitForFunction(() => !window.__app.app.cur.ride, { timeout: 30000 });
  await page.evaluate(() => window.__app.app.cur.clearPit());
  assert.equal(await page.evaluate(() => window.__app.app.cur.all().length), 0, 'the bucket empties the sand');
  await page.screenshot({ path: OUT + 'playground-844.png' });
  await page.evaluate(() => document.querySelector('#sHome').click()); await sl(1500);
  assert.equal(await page.evaluate(() => document.querySelector('#sTitle').textContent), 'Our street');
  assert.deepEqual(errors, []);
  await page.close();
});
