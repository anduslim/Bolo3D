import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as THREE from 'three';
import { toon, outlineMat, withOutline, heartGeo, starGeo, textSprite, rnd, clamp, pick } from './util.js';
import { sfx } from './audio.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

function shadowAllW(g) { g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); }
export class World {
  constructor(scene) {
    this.scene = scene;
    this.bounds = [-3.5, 3.5, -1.5, 1.5];
    this.night = 0; this.nightT = 0;
    this.pickables = [];
    this.build();
    this.fx = new FX(scene);
    this.foods = [];
    this.buildBasket();
    this.ball = new Ball(scene);
    this.pickables.push(this.ball.mesh);
  }
  build() {
    const S = this.scene;
    // lights
    this.hemi = new THREE.HemisphereLight(0xdff3ff, 0xf3d7b0, 1.25); S.add(this.hemi);
    const sun = new THREE.DirectionalLight(0xfff4e0, 1.9);
    sun.position.set(4, 9, 6); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 4; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.02;
    Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -4, near: 1, far: 25 });
    S.add(sun); this.sun = sun;
    this.lampLight = new THREE.PointLight(0xffb45a, 0, 9, 1.6); this.lampLight.position.set(2.75, 2.6, -2.2); S.add(this.lampLight);

    // floor: wooden planks
    const floorTex = canvasTex(1024, 512, (x, w, h) => {
      x.fillStyle = '#e9b98a'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#e3b07f' : '#eec196'; x.fillRect(0, i * h / 8, w, h / 8 - 3); x.fillStyle = '#c99366'; x.fillRect(0, i * h / 8 + h / 8 - 3, w, 3); for (let k = 0; k < 3; k++) { const px = ((i * 337 + k * 401) % w); x.fillRect(px, i * h / 8, 3, h / 8); } }
    });
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 2);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 14), new THREE.MeshToonMaterial({ map: floorTex, color: 0xffffff }));
    floor.rotation.x = -Math.PI / 2; floor.position.z = 2; floor.receiveShadow = true; S.add(floor);
    // round rug
    const rugTex = canvasTex(512, 512, (x, w, h) => {
      const cs = ['#ffd6e7', '#b8e3ff', '#fff1b8', '#c9f2c7', '#e5d4ff'];
      for (let i = 6; i > 0; i--) { x.beginPath(); x.arc(w / 2, h / 2, i * w / 12, 0, Math.PI * 2); x.fillStyle = cs[i % cs.length]; x.fill(); }
      x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 6; x.setLineDash([14, 14]);
      for (let i = 1; i <= 6; i++) { x.beginPath(); x.arc(w / 2, h / 2, i * w / 12 - 8, 0, Math.PI * 2); x.stroke(); }
    });
    const rug = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.05, 64), [new THREE.MeshToonMaterial({ color: 0xf2b8cf }), new THREE.MeshToonMaterial({ map: rugTex }), new THREE.MeshToonMaterial({ color: 0xf2b8cf })]);
    rug.scale.z = 0.62; rug.position.set(0, 0.025, 0.1); rug.receiveShadow = true; S.add(rug);

    // back wall with soft wallpaper
    const wallTex = canvasTex(1024, 512, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#bfe3ff'); g.addColorStop(1, '#e7f5ff'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(255,255,255,.55)';
      for (let i = 0; i < 40; i++) { const px = (i * 173) % w, py = (i * 97) % (h * 0.75); x.beginPath(); for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 6 : 14; x.lineTo(px + Math.cos(a) * r, py - Math.sin(a) * r); } x.fill(); }
      x.fillStyle = '#9fd0f2'; x.fillRect(0, h * 0.8, w, h * 0.2); x.fillStyle = '#ffffff'; x.fillRect(0, h * 0.8 - 6, w, 10);
    });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 10), new THREE.MeshToonMaterial({ map: wallTex }));
    wall.position.set(0, 4.5, -3); wall.receiveShadow = true; S.add(wall);
    this.wallMat = wall.material;

    // window with animated sky
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uNight: { value: 0 }, uCloud: { value: 0 }, uRain: { value: 0 }, uSnow: { value: 0 }, uBow: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `varying vec2 vUv; uniform float uT; uniform float uNight; uniform float uCloud; uniform float uRain; uniform float uSnow; uniform float uBow;
        float blob(vec2 p, vec2 c, float r){ return smoothstep(r, r*0.7, length(p-c)); }
        float h1(vec2 v){ return fract(sin(dot(v, vec2(12.9898,78.233)))*43758.5); }
        void main(){
          vec3 day = mix(vec3(0.55,0.82,1.0), vec3(0.85,0.95,1.0), vUv.y*0.2+0.1);
          day = mix(vec3(0.62,0.86,1.0), vec3(0.38,0.7,1.0), vUv.y);
          vec3 nightc = mix(vec3(0.09,0.08,0.25), vec3(0.18,0.15,0.42), 1.0-vUv.y);
          day = mix(day, mix(vec3(0.72,0.76,0.84), vec3(0.58,0.62,0.72), vUv.y), uCloud);
          vec3 col = mix(day, nightc, uNight);
          vec2 p = vUv; float cl = 0.0;
          float big = 1.0 + uCloud * 0.7;
          for(int i=0;i<6;i++){ float fi=float(i); if (fi > 3.0 + uCloud * 2.5) break; vec2 c = vec2(fract(fi*0.31 + uT*0.012*(1.0+fi*0.3))*1.4-0.2, 0.35+0.12*fi);
            cl = max(cl, blob(p,c,0.11*big)); cl = max(cl, blob(p,c+vec2(0.09,0.02)*big,0.08*big)); cl = max(cl, blob(p,c-vec2(0.09,-0.01)*big,0.075*big)); }
          vec3 cloudc = mix(vec3(1.0), vec3(0.62,0.65,0.74), uCloud * (1.0 - uSnow * 0.6));
          // rainbow behind the clouds
          float rr = length(p - vec2(0.45, 0.05)); float rt = (rr - 0.5) / 0.22;
          vec3 rb = 0.5 + 0.5 * cos(6.2832 * (rt * 0.85 + vec3(0.0, 0.33, 0.67)));
          col = mix(col, rb, uBow * 0.6 * step(0.0, rt) * step(rt, 1.0) * (1.0 - uNight));
          col = mix(col, mix(cloudc, vec3(0.45,0.42,0.7), uNight), cl*0.95);
          // hills
          float hill = smoothstep(0.0, 0.01, 0.22 + 0.06*sin(p.x*7.0) - p.y);
          col = mix(col, mix(mix(mix(vec3(0.45,0.78,0.42), vec3(0.38,0.62,0.4), uCloud*0.6), vec3(0.95,0.97,1.0), uSnow), vec3(0.15,0.25,0.3), uNight*(1.0-uSnow*0.5)), hill);
          // stars + moon at night
          vec2 g = floor(p*28.0); float s = fract(sin(dot(g, vec2(12.9898,78.233)))*43758.5);
          float tw = step(0.93, s) * smoothstep(0.08, 0.0, length(fract(p*28.0)-0.5)) * (0.6+0.4*sin(uT*3.0+s*30.0));
          col += vec3(tw) * uNight * (1.0-hill);
          col = mix(col, vec3(1.0,0.97,0.8), smoothstep(0.075, 0.068, length(p-vec2(0.75,0.75))) * uNight);
          col = mix(col, vec3(1.0,0.86,0.35), smoothstep(0.085, 0.075, length(p-vec2(0.75,0.75))) * (1.0-uNight) * (1.0-uCloud));
          // rain streaks
          vec2 q = vec2(p.x * 34.0 + p.y * 5.0, p.y * 5.0 + uT * 7.0); vec2 id = floor(q); vec2 f = fract(q);
          float hr = h1(id); float sx = 0.2 + 0.6 * h1(id + 7.0);
          float drop = step(0.45, hr) * smoothstep(0.14, 0.0, abs(f.x - sx)) * smoothstep(0.0, 0.25, f.y) * smoothstep(0.75, 0.45, f.y);
          col = mix(col, vec3(0.82,0.9,1.0), drop * uRain * 0.85);
          // snowflakes in two layers
          for (int k = 0; k < 2; k++) { float fk = float(k); vec2 sq = p * vec2(12.0 + fk * 7.0, 9.0 + fk * 5.0) + vec2(sin(uT * 0.8 + p.y * 7.0 + fk) * 0.35, uT * (1.0 + fk * 0.6));
            vec2 sid = floor(sq); vec2 sf = fract(sq) - 0.5 - (vec2(h1(sid), h1(sid + 3.0)) - 0.5) * 0.6;
            float fl = step(0.35, h1(sid + 11.0)) * smoothstep(0.13 - fk * 0.03, 0.06 - fk * 0.02, length(sf));
            col = mix(col, vec3(1.0), fl * uSnow); }
          gl_FragColor = vec4(col,1.0);
          #include <colorspace_fragment>
        }`
    });
    const win = new THREE.Mesh(new THREE.CircleGeometry(1.25, 48), this.skyMat); win.position.set(-1.8, 3.4, -2.98); S.add(win);
    const frame = withOutline(new THREE.TorusGeometry(1.28, 0.12, 12, 48), toon(0xffffff, { rim: 0.2 }), 0x7aa8c8, 0.02); frame.position.copy(win.position); S.add(frame);
    const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.5, 0.06), toon(0xffffff)); bar1.position.copy(win.position).add(V(0, 0, 0.02)); S.add(bar1);
    const bar2 = bar1.clone(); bar2.rotation.z = Math.PI / 2; S.add(bar2);
    const winHit = new THREE.Mesh(new THREE.CircleGeometry(1.4, 16), new THREE.MeshBasicMaterial({ visible: false })); winHit.position.copy(win.position).add(V(0, 0, 0.1)); winHit.name = 'window'; S.add(winHit); this.pickables.push(winHit);
    this.winPos = win.position.clone();

    // shelf with toys
    const shelf = withOutline(new THREE.BoxGeometry(2.4, 0.12, 0.5), toon(0xffffff), 0x7aa8c8, 0.015); shelf.position.set(2.2, 3.2, -2.75); S.add(shelf); shelf.userData.mesh.castShadow = false;
    const toyCols = [0xff6f91, 0x5bc0eb, 0xffd23f, 0x9b5de5];
    for (let i = 0; i < 4; i++) {
      const b = withOutline(new THREE.BoxGeometry(0.28, 0.55 + (i % 2) * 0.15, 0.35), toon(toyCols[i]), 0x333355, 0.012);
      b.position.set(1.3 + i * 0.32, 3.26 + (0.55 + (i % 2) * 0.15) / 2, -2.72); S.add(b);
      // each book can be tapped and read by the pet
      const bh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.9, 0.5), new THREE.MeshBasicMaterial({ visible: false })); bh.name = 'book'; bh.userData.i = i; b.add(bh); this.pickables.push(bh);
      (this.books = this.books || []).push(b); b.userData.col = toyCols[i];
    }
    const ts = withOutline(starGeo(0.22, 0.08), toon(0xffd23f), 0x9a6b00, 0.012); ts.position.set(2.9, 3.6, -2.7); S.add(ts); this.shelfStar = ts;

    // plant
    const PX = 0.02, PZ = -2.5;
    const pot = withOutline(new THREE.CylinderGeometry(0.36, 0.28, 0.52, 24), toon(0xf26b3a), 0x8a3a1a, 0.02); pot.position.set(PX, 0.26, PZ); S.add(pot);
    for (let i = 0; i < 6; i++) {
      const leaf = withOutline(new THREE.SphereGeometry(0.28, 16, 12), toon(0x4cbf6b), 0x23703a, 0.018);
      const a = i / 6 * Math.PI * 2; leaf.scale.set(0.4, 1.15, 0.22); leaf.position.set(PX + Math.cos(a) * 0.19, 0.85 + (i % 2) * 0.18, PZ + Math.sin(a) * 0.19); leaf.rotation.set(Math.sin(a) * 0.5, a, Math.cos(a) * 0.5);
      S.add(leaf);
    }

    // the TV on a low cabinet in the corner (tap it to watch a video bought at the video shop)
    const tvg = new THREE.Group(); tvg.position.set(-3.65, 0, -2.35); tvg.rotation.y = 0.35; S.add(tvg); this.tvG = tvg; this.tvPos = V(-3.65, 0, -2.35);
    const cab = withOutline(new RoundedBoxGeometry(1.4, 0.42, 0.6, 2, 0.06), toon(0xc98a5a), 0x6b4423, 0.016); cab.position.y = 0.22; tvg.add(cab);
    [-0.38, 0.38].forEach(x => { const k = withOutline(new THREE.SphereGeometry(0.045, 10, 8), toon(0xffd23f), 0x9a6b00, 0.01); k.position.set(x, 0.24, 0.31); tvg.add(k); });
    const tv = makeTv(this.tvScreen = []); tv.scale.setScalar(0.88); tv.position.set(0, 0.43, 0); tvg.add(tv);
    const tvHit = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.75, 0.9), new THREE.MeshBasicMaterial({ visible: false })); tvHit.position.y = 0.75; tvHit.name = 'tv'; tvg.add(tvHit); this.pickables.push(tvHit);
    this.drawTv(0);

    // Bolo's bed: a round plush cushion with a pillow and a blanket (tap it for bedtime)
    const bedG = new THREE.Group(); bedG.position.set(-1.85, 0, -1.3); S.add(bedG); this.bedG = bedG; this.bedPos = V(-1.85, 0, -1.25);
    const rimB = withOutline(new THREE.TorusGeometry(0.92, 0.26, 16, 48), toon(0x9b8cff, { rim: 0.3 }), 0x4a3a9a, 0.02); rimB.rotation.x = Math.PI / 2; rimB.scale.set(1, 1.1, 1); rimB.position.y = 0.2; bedG.add(rimB);
    const cush = withOutline(new THREE.CylinderGeometry(0.86, 0.9, 0.16, 40), toon(0xcfc6ff, { rim: 0.2 }), 0x4a3a9a, 0.015); cush.position.y = 0.08; bedG.add(cush);
    const pil = withOutline(new RoundedBoxGeometry(0.85, 0.22, 0.42, 3, 0.1), toon(0xffffff), 0x8a8fb0, 0.015); pil.position.set(0, 0.36, -0.62); pil.rotation.x = -0.35; bedG.add(pil);
    const dotsTex = canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#ffd36b'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff3c4'; for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { x.beginPath(); x.arc(16 + i * 32 + (k % 2) * 16, 16 + k * 32, 6, 0, 7); x.fill(); } });
    this.blanket = withOutline(new THREE.SphereGeometry(0.75, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshToonMaterial({ map: dotsTex }), 0x9a6b00, 0.015);
    this.blanket.scale.set(1, 0.42, 0.85); this.blanket.position.set(0, 0.12, 0.18); this.blanket.visible = false; bedG.add(this.blanket);
    shadowAllW(bedG);
    const bedHit = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.7, 12), new THREE.MeshBasicMaterial({ visible: false })); bedHit.position.y = 0.3; bedHit.name = 'bed'; bedG.add(bedHit); this.pickables.push(bedHit); this.bedHit = bedHit;

    // wardrobe: tap it to dress up
    const wg = new THREE.Group(); wg.position.set(1.6, 0, -2.55); S.add(wg); this.wardrobeG = wg;
    const wb = withOutline(new RoundedBoxGeometry(1.4, 2.3, 0.62, 3, 0.08), toon(0xffb3cf, { rim: 0.25 }), 0xb0506e, 0.02); wb.position.y = 1.2; wg.add(wb);
    const top = withOutline(new RoundedBoxGeometry(1.55, 0.14, 0.72, 2, 0.05), toon(0xff8fb8, { rim: 0.25 }), 0xb0506e, 0.016); top.position.y = 2.4; wg.add(top);
    this.wDoors = [-1, 1].map(k => {
      const piv = new THREE.Group(); piv.position.set(k * 0.66, 1.22, 0.32); wg.add(piv);
      const d = withOutline(new RoundedBoxGeometry(0.64, 2.05, 0.06, 2, 0.03), toon(0xfff1f6, { rim: 0.25 }), 0xb0506e, 0.014); d.position.x = -k * 0.32; piv.add(d);
      const kn = withOutline(new THREE.SphereGeometry(0.05, 12, 8), toon(0xffd23f), 0x9a6b00, 0.01); kn.position.set(-k * 0.58, 0, 0.05); piv.add(kn);
      const st = withOutline(starGeo(0.12, 0.05), toon(0xffd23f, { rim: 0.4 }), 0x9a6b00, 0.01); st.position.set(-k * 0.32, 0.55, 0.05); piv.add(st);
      return piv;
    });
    [-0.45, 0.45].forEach(x => { const f = withOutline(new THREE.CylinderGeometry(0.07, 0.07, 0.12, 10), toon(0xb0506e), 0x6a2a40, 0.01); f.position.set(x, 0.03, 0.2); wg.add(f); });
    // a hanger peeking out on top
    const hook = withOutline(new THREE.TorusGeometry(0.12, 0.025, 8, 20, Math.PI * 1.3), toon(0xffd23f), 0x9a6b00, 0.01); hook.position.set(0.35, 2.62, 0); wg.add(hook);
    shadowAllW(wg);
    const wHit = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.6, 1.0), new THREE.MeshBasicMaterial({ visible: false })); wHit.position.y = 1.3; wHit.name = 'wardrobe'; wg.add(wHit); this.pickables.push(wHit);
    this.wOpen = 0; this.wOpenT = 0;
    // front door on the right: tap it and the pet opens it and goes out to the street
    const dg = new THREE.Group(); dg.position.set(4.45, 0, -2.97); S.add(dg); this.doorG = dg; this.doorPos = V(4.45, 0, -2.97);
    const DW = 1.3, DH = 2.55;
    const outside = new THREE.Mesh(new THREE.PlaneGeometry(DW, DH), new THREE.MeshBasicMaterial({ map: canvasTex(256, 512, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h * 0.6); g.addColorStop(0, '#7cc7ff'); g.addColorStop(1, '#d8f0ff'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = '#fff3a8'; x.beginPath(); x.arc(w * 0.75, h * 0.14, 26, 0, 7); x.fill();
      x.fillStyle = '#ffffff'; [[0.25, 0.2], [0.45, 0.28]].forEach(([a, b]) => { x.beginPath(); x.arc(w * a, h * b, 20, 0, 7); x.arc(w * a + 24, h * b - 6, 24, 0, 7); x.arc(w * a + 48, h * b, 18, 0, 7); x.fill(); });
      x.fillStyle = '#ffb3cf'; x.fillRect(w * 0.05, h * 0.38, w * 0.4, h * 0.24); x.fillStyle = '#ff5c8a'; x.fillRect(w * 0.02, h * 0.35, w * 0.46, h * 0.05);
      x.fillStyle = '#8fb8ff'; x.fillRect(w * 0.55, h * 0.4, w * 0.42, h * 0.22); x.fillStyle = '#2f5fb8'; x.fillRect(w * 0.52, h * 0.37, w * 0.48, h * 0.05);
      x.fillStyle = '#9be07a'; x.fillRect(0, h * 0.62, w, h * 0.38);
      x.fillStyle = '#e6e1d6'; x.beginPath(); x.moveTo(w * 0.35, h * 0.62); x.lineTo(w * 0.65, h * 0.62); x.lineTo(w * 0.95, h); x.lineTo(w * 0.05, h); x.fill();
    }) }));
    outside.position.set(0, DH / 2, 0.005); dg.add(outside);
    const frameMat = toon(0xffffff, { rim: 0.2 });
    [[-DW / 2 - 0.08, DH / 2 + 0.04, 0.16, DH + 0.08], [DW / 2 + 0.08, DH / 2 + 0.04, 0.16, DH + 0.08], [0, DH + 0.08, DW + 0.32, 0.16]].forEach(([x, y, w, h]) => { const f = withOutline(new THREE.BoxGeometry(w, h, 0.14), frameMat, 0x7aa8c8, 0.012); f.position.set(x, y, 0.05); dg.add(f); });
    const step = withOutline(new THREE.BoxGeometry(DW + 0.4, 0.06, 0.4), toon(0x9fd0f2), 0x5b8fb8, 0.01); step.position.set(0, 0.03, 0.2); dg.add(step);
    const hinge = new THREE.Group(); hinge.position.set(-DW / 2, 0, 0.04); dg.add(hinge); this.doorHinge = hinge;
    const panel = withOutline(new RoundedBoxGeometry(DW, DH, 0.08, 2, 0.03), toon(0x3dbe9a, { rim: 0.25 }), 0x1a6f58, 0.016); panel.position.set(DW / 2, DH / 2, 0); hinge.add(panel);
    [[0.62, 0.55], [0.62, 1.15]].forEach(([y, h], i) => { const ip = withOutline(new RoundedBoxGeometry(DW * 0.66, i ? 0.62 : 0.9, 0.04, 2, 0.02), toon(0x5fd6b3, { rim: 0.2 }), 0x1a6f58, 0.01); ip.position.set(DW / 2, i ? 1.65 : 0.72, 0.05); hinge.add(ip); });
    const pw = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), new THREE.MeshBasicMaterial({ color: 0xbfe8ff })); pw.position.set(DW / 2, 2.2, 0.05); hinge.add(pw);
    const knob = withOutline(new THREE.SphereGeometry(0.075, 14, 10), toon(0xffd23f, { rim: 0.6 }), 0x9a6b00, 0.01); knob.position.set(DW - 0.17, 1.12, 0.1); hinge.add(knob);
    const mat = new THREE.Mesh(new THREE.CircleGeometry(0.55, 32), new THREE.MeshToonMaterial({ color: 0xff8a3d })); mat.rotation.x = -Math.PI / 2; mat.scale.y = 0.55; mat.position.set(0, 0.012, 0.75); dg.add(mat);
    shadowAllW(dg); outside.castShadow = false; outside.receiveShadow = false;
    const dHit = new THREE.Mesh(new THREE.BoxGeometry(DW + 0.4, DH + 0.3, 0.6), new THREE.MeshBasicMaterial({ visible: false })); dHit.position.set(0, DH / 2, 0.2); dHit.name = 'door'; dg.add(dHit); this.pickables.push(dHit);
    this.doorOpen = 0; this.doorOpenT = 0;
    // wall calendar: tap it to see what was done each day
    this.calCanvas = document.createElement('canvas'); this.calCanvas.width = 256; this.calCanvas.height = 300;
    this.calTex = new THREE.CanvasTexture(this.calCanvas); this.calTex.colorSpace = THREE.SRGBColorSpace; this.calTex.anisotropy = 4;
    const cg = new THREE.Group(); cg.position.set(-3.75, 2.15, -2.9); S.add(cg); this.calG = cg;
    const cb = withOutline(new RoundedBoxGeometry(0.86, 1.0, 0.05, 2, 0.04), toon(0xffffff), 0x7aa8c8, 0.012); cg.add(cb);
    const cp = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.94), new THREE.MeshBasicMaterial({ map: this.calTex })); cp.position.z = 0.03; cg.add(cp);
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), toon(0xe8473b)); pin.position.set(0, 0.5, 0.04); cg.add(pin);
    const cHit = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.2), new THREE.MeshBasicMaterial({ visible: false })); cHit.position.z = 0.06; cHit.name = 'calendar'; cg.add(cHit); this.pickables.push(cHit);
    this.drawCalendar({});
    // good behaviour chart on the left wall: tap it to open the star chart
    this.chartCanvas = document.createElement('canvas'); this.chartCanvas.width = 320; this.chartCanvas.height = 384;
    this.chartTex = new THREE.CanvasTexture(this.chartCanvas); this.chartTex.colorSpace = THREE.SRGBColorSpace; this.chartTex.anisotropy = 4;
    const hg = new THREE.Group(); hg.position.set(0.17, 2.72, -2.92); S.add(hg); this.chartG = hg; this.chartPos = V(0.17, 0, -2.92);
    const hb = withOutline(new RoundedBoxGeometry(1.16, 1.38, 0.05, 2, 0.05), toon(0xffe7a8), 0xc98a00, 0.012); hg.add(hb);
    const hp = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 1.26), new THREE.MeshBasicMaterial({ map: this.chartTex })); hp.position.z = 0.03; hg.add(hp);
    [-0.42, 0.42].forEach(px => { const tp = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), toon(0x2f7df6)); tp.position.set(px * 1.05, 0.63, 0.04); hg.add(tp); });
    const hHit = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.55), new THREE.MeshBasicMaterial({ visible: false })); hHit.position.z = 0.06; hHit.name = 'chart'; hg.add(hHit); this.pickables.push(hHit);
    this.drawChart(null);

    // lamp (tap to make it night)
    const lampG = new THREE.Group(); lampG.position.set(2.75, 0, -2.2);
    const stand = withOutline(new THREE.CylinderGeometry(0.05, 0.05, 2.1, 10), toon(0x5b5a7a), 0x24233d, 0.012); stand.position.y = 1.05;
    const base = withOutline(new THREE.CylinderGeometry(0.35, 0.42, 0.12, 24), toon(0x5b5a7a), 0x24233d, 0.015); base.position.y = 0.06;
    this.shadeMat = toon(0xffd36b, { rim: 0.3 });
    const shade = withOutline(new THREE.CylinderGeometry(0.32, 0.58, 0.6, 28, 1, true), this.shadeMat, 0x9a6b00, 0.015); shade.position.y = 2.35;
    shade.userData.mesh.material.side = THREE.DoubleSide;
    lampG.add(stand, base, shade); S.add(lampG); shade.userData.mesh.castShadow = false; stand.userData.mesh.castShadow = false;
    this.lamp = shade.userData.mesh; this.lamp.name = 'lamp'; this.pickables.push(this.lamp);
    const lampHit = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 2.6, 8), new THREE.MeshBasicMaterial({ visible: false })); lampHit.position.y = 1.4; lampHit.name = 'lamp'; lampG.add(lampHit); this.pickables.push(lampHit);
  }

  buildBasket() {
    const S = this.scene;
    const bg = new THREE.Group(); bg.position.set(-3.25, 0, 1.0); S.add(bg); this.basketG = bg;
    const bTex = canvasTex(256, 64, (x, w, h) => { x.fillStyle = '#d9a066'; x.fillRect(0, 0, w, h); x.strokeStyle = '#a8703c'; x.lineWidth = 5; for (let i = 0; i < w; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 8, h); x.stroke(); } for (let j = 8; j < h; j += 16) { x.beginPath(); x.moveTo(0, j); x.lineTo(w, j); x.stroke(); } });
    bTex.wrapS = THREE.RepeatWrapping; bTex.repeat.set(3, 1);
    const basket = withOutline(new THREE.CylinderGeometry(0.85, 0.65, 0.55, 32, 1, true), new THREE.MeshToonMaterial({ map: bTex, side: THREE.DoubleSide }), 0x6b4423, 0.02);
    basket.position.y = 0.3; bg.add(basket);
    const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.65, 32), toon(0xa8703c)); bottom.rotation.x = -Math.PI / 2; bottom.position.y = 0.05; bg.add(bottom);
    const rim = withOutline(new THREE.TorusGeometry(0.85, 0.07, 10, 40), toon(0xc48a50), 0x6b4423, 0.015); rim.rotation.x = Math.PI / 2; rim.position.y = 0.58; bg.add(rim);
    const kinds = ['apple', 'banana', 'cookie', 'carrot'];
    const spots = [V(-0.3, 0.62, 0.15), V(0.32, 0.6, 0.12), V(0.0, 0.66, -0.25), V(0.05, 0.6, 0.38)];
    kinds.forEach((k, i) => { const f = new Food(k, bg.localToWorld(spots[i].clone()), S); this.foods.push(f); this.pickables.push(f.hit); });
    this.basketHit = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1.4, 12), new THREE.MeshBasicMaterial({ visible: false })); this.basketHit.position.y = 0.6; this.basketHit.name = 'basket'; bg.add(this.basketHit);
  }

  setNight(on) { this.nightT = on ? 1 : 0; }
  setWeather(k) { this.weather = k; const W = { sunny: [0, 0, 0, 0], cloudy: [1, 0, 0, 0], rainy: [1, 1, 0, 0], snowy: [0.8, 0, 1, 0], rainbow: [0.15, 0, 0, 1] }[k] || [0, 0, 0, 0]; this.wxT = W; }
  openWardrobe() { this.wOpenT = 1; setTimeout(() => { this.wOpenT = 0; }, 1500); }
  // the wall chart shows this week's stamped stars, one row per good job
  drawChart(C) {
    const x = this.chartCanvas.getContext('2d'), W = 320, H = 384;
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H); x.fillStyle = '#ff5c8a'; x.fillRect(0, 0, W, 64);
    x.fillStyle = '#fff'; x.font = '800 38px "Baloo 2", system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Star chart', W / 2, 36);
    const jobs = (C && C.jobs || []).slice(0, 7), rows = Math.max(5, jobs.length), rh = Math.min(42, 300 / rows), x0 = 62, cw = 36;
    const m0 = new Date(); m0.setDate(m0.getDate() - ((m0.getDay() + 6) % 7));
    const keys = Array.from({ length: 7 }, (_, i) => { const d = new Date(m0); d.setDate(m0.getDate() + i); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
    x.font = '700 18px "Baloo 2", system-ui'; x.fillStyle = '#8a8fa8'; 'MTWTFSS'.split('').forEach((c, i) => x.fillText(c, x0 + i * cw + cw / 2, 82));
    const star = (cx, cy, r) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.closePath(); x.fillStyle = '#ffd23f'; x.fill(); x.strokeStyle = '#c98a00'; x.lineWidth = 2; x.stroke(); };
    for (let r = 0; r < rows; r++) {
      const cy = 100 + r * rh + rh / 2, j = jobs[r];
      x.strokeStyle = '#eef0f7'; x.lineWidth = 2; x.beginPath(); x.moveTo(10, cy + rh / 2); x.lineTo(W - 10, cy + rh / 2); x.stroke();
      if (j) { x.font = `${Math.round(rh * 0.7)}px "Noto Color Emoji", "Apple Color Emoji", sans-serif`; x.fillText(j.ic, 34, cy + 2); }
      for (let i = 0; i < 7; i++) if (j && C.marks[keys[i]] && C.marks[keys[i]][j.id]) star(x0 + i * cw + cw / 2, cy, rh * 0.45);
    }
    this.chartTex.needsUpdate = true;
  }
  // the TV screen shows a play button and how many bought videos are waiting
  drawTv(n) {
    const scr = this.tvScreen && this.tvScreen[0]; if (!scr) return;
    scr.userData.draw((x, W, H) => {
      const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, n ? '#3a2f8f' : '#2b3550'); g.addColorStop(1, n ? '#7a4fe0' : '#3d4a6b'); x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.fillStyle = n ? '#ff3d3d' : '#55617f'; x.beginPath(); x.roundRect(W / 2 - 70, H / 2 - 52, 140, 104, 30); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.moveTo(W / 2 - 18, H / 2 - 30); x.lineTo(W / 2 + 32, H / 2); x.lineTo(W / 2 - 18, H / 2 + 30); x.closePath(); x.fill();
      if (n) { x.fillStyle = '#ffd23f'; x.beginPath(); x.arc(W - 46, 46, 34, 0, 7); x.fill(); x.fillStyle = '#5a3a00'; x.font = '800 44px "Baloo 2", system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), W - 46, 50); }
    });
  }
  drawCalendar(log) {
    const x = this.calCanvas.getContext('2d'), W = 256, Hh = 300, d = new Date();
    const M = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, Hh); x.fillStyle = '#ff5c8a'; x.fillRect(0, 0, W, 62);
    x.fillStyle = '#fff'; x.font = '800 40px "Baloo 2", system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(M[d.getMonth()], W / 2, 34);
    const first = new Date(d.getFullYear(), d.getMonth(), 1).getDay(), days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    const key = n => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(n).padStart(2, '0')}`;
    for (let n = 1; n <= days; n++) {
      const i = first + n - 1, cx = 22 + (i % 7) * 35, cy = 88 + Math.floor(i / 7) * 40; const has = log[key(n)] && log[key(n)].length;
      if (n === d.getDate()) { x.fillStyle = '#2f7df6'; x.beginPath(); x.arc(cx, cy, 17, 0, 7); x.fill(); }
      else if (has) { x.fillStyle = '#ffd23f'; x.beginPath(); x.arc(cx, cy, 16, 0, 7); x.fill(); }
      x.fillStyle = n === d.getDate() ? '#fff' : '#5b5a7a'; x.font = '700 22px "Baloo 2", system-ui'; x.fillText(String(n), cx, cy + 1);
    }
    this.calTex.needsUpdate = true;
  }
  update(dt, t, pet) {
    this.night += (this.nightT - this.night) * (1 - Math.exp(-dt * 2.5));
    const n = this.night;
    this.skyMat.uniforms.uT.value = t; this.skyMat.uniforms.uNight.value = n;
    if (!this.wx) { this.wx = [0, 0, 0, 0]; this.wxT = this.wxT || [0, 0, 0, 0]; }
    const U = this.skyMat.uniforms, kk = 1 - Math.exp(-dt * 1.2); ['uCloud', 'uRain', 'uSnow', 'uBow'].forEach((u, i) => { this.wx[i] += (this.wxT[i] - this.wx[i]) * kk; U[u].value = this.wx[i]; });
    const gloom = this.wx[0] * 0.25;
    this.hemi.intensity = 1.25 - n * 0.9; this.hemi.color.setRGB(0.87 - n * 0.5, 0.95 - n * 0.5, 1);
    this.sun.intensity = 1.9 * (1 - n * 0.9) * (1 - gloom);
    this.lampLight.intensity = n * 14;
    this.shadeMat.emissive = this.shadeMat.emissive || new THREE.Color(); this.shadeMat.emissive.setRGB(n * 0.9, n * 0.6, n * 0.15);
    this.wallMat.color.setRGB(1 - n * 0.55, 1 - n * 0.55, 1 - n * 0.35);
    this.shelfStar.rotation.y = t * 0.8;
    if (this.wDoors) { this.wOpen += (this.wOpenT - this.wOpen) * (1 - Math.exp(-dt * 6)); this.wDoors.forEach((p, i) => { p.rotation.y = (i ? 1 : -1) * this.wOpen * 1.6; }); }
    if (this.doorHinge) { this.doorOpen += (this.doorOpenT - this.doorOpen) * (1 - Math.exp(-dt * 4)); this.doorHinge.rotation.y = this.doorOpen * 1.7; }
    this.foods.forEach(f => f.update(dt, t, this, pet));
    this.ball.update(dt, this, pet);
    this.fx.update(dt);
  }
}

/* ---------------- foods ---------------- */
/* a cartoon TV; push its screen mesh into out so its picture can be redrawn */
export function makeTv(out = []) {
  const g = new THREE.Group();
  const body = withOutline(new RoundedBoxGeometry(1.2, 0.85, 0.22, 3, 0.08), toon(0x5b5a7a), 0x2b2a40, 0.016); body.position.y = 0.5; g.add(body);
  const c = document.createElement('canvas'); c.width = 320; c.height = 216; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 0.69), new THREE.MeshBasicMaterial({ map: t })); scr.position.set(0, 0.5, 0.115); g.add(scr);
  scr.userData.draw = f => { const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); f(x, c.width, c.height); t.needsUpdate = true; };
  out.push(scr);
  const foot = withOutline(new THREE.CylinderGeometry(0.16, 0.22, 0.08, 16), toon(0x5b5a7a), 0x2b2a40, 0.01); foot.position.y = 0.04; g.add(foot);
  [-1, 1].forEach(k => { const a = withOutline(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 6), toon(0x5b5a7a), 0x2b2a40, 0.008); a.position.set(k * 0.14, 1.08, -0.02); a.rotation.z = -k * 0.5; g.add(a);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), toon(0xff5c8a)); b.position.set(k * 0.24, 1.27, -0.02); g.add(b); });
  return g;
}
export function foodMesh(kind) {
  const g = new THREE.Group();
  if (kind === 'apple') {
    const a = withOutline(new THREE.SphereGeometry(0.24, 24, 18), toon(0xe8473b, { rim: 0.5 }), 0x8a1f1a, 0.018); a.scale.set(1, 0.92, 1);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.14, 6), toon(0x7a4b20)); stem.position.y = 0.25; stem.rotation.z = 0.2;
    const leaf = withOutline(new THREE.SphereGeometry(0.08, 12, 8), toon(0x4cbf6b), 0x23703a, 0.01); leaf.scale.set(1.3, 0.35, 0.7); leaf.position.set(0.08, 0.28, 0); leaf.rotation.z = -0.5;
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })); shine.position.set(-0.1, 0.1, 0.19); shine.scale.set(1, 1.4, 0.5);
    g.add(a, stem, leaf, shine);
  } else if (kind === 'banana') {
    const c = new THREE.QuadraticBezierCurve3(V(-0.3, 0.12, 0), V(0, -0.18, 0), V(0.3, 0.12, 0));
    const tub = new THREE.TubeGeometry(c, 20, 0.09, 12);
    const b = withOutline(tub, toon(0xffd23f, { rim: 0.5 }), 0x9a6b00, 0.016);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), toon(0x6b4423)); tip.position.set(0.3, 0.12, 0);
    const tip2 = tip.clone(); tip2.position.set(-0.3, 0.12, 0);
    g.add(b, tip, tip2);
  } else if (kind === 'cookie') {
    const c = withOutline(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 28), toon(0xd9a066, { rim: 0.4 }), 0x7a4b20, 0.016); c.rotation.x = Math.PI / 2 * 0.85;
    g.add(c);
    for (let i = 0; i < 6; i++) { const ch = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), toon(0x5a3410)); const a = i * 1.1; ch.position.set(Math.cos(a) * 0.13 * (i % 2 ? 1 : 0.5), Math.sin(a) * 0.13 * (i % 2 ? 1 : 0.5), 0.05); c.add(ch); ch.position.set(Math.cos(a) * 0.14 * (0.4 + (i % 3) * 0.3), 0.045, Math.sin(a) * 0.14 * (0.4 + (i % 3) * 0.3)); }
  } else if (kind === 'strawberry') {
    const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector2(Math.sin(t * Math.PI) * 0.2 * (0.55 + 0.45 * t) + 0.001, -0.22 + t * 0.4)); }
    const b = withOutline(new THREE.LatheGeometry(pts, 20), toon(0xe8334a, { rim: 0.5 }), 0x8a1f1a, 0.016);
    g.add(b);
    for (let i = 0; i < 14; i++) { const sd = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffe28a })); const a = i * 2.39, y = -0.15 + (i % 5) * 0.06; const r = Math.sin((y + 0.22) / 0.4 * Math.PI) * 0.2 * (0.55 + 0.45 * (y + 0.22) / 0.4); sd.position.set(Math.cos(a) * r * 1.02, y, Math.sin(a) * r * 1.02); g.add(sd); }
    for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 4), toon(0x4cbf6b)); const a = i * 1.257; l.position.set(Math.cos(a) * 0.08, 0.19, Math.sin(a) * 0.08); l.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2); g.add(l); }
  } else if (kind === 'carrot') {
    const c = withOutline(new THREE.ConeGeometry(0.12, 0.5, 16), toon(0xff8a3d, { rim: 0.4 }), 0x9a4a10, 0.016); c.rotation.z = Math.PI; c.position.y = -0.05;
    g.add(c);
    for (let i = 0; i < 3; i++) { const l = withOutline(new THREE.ConeGeometry(0.04, 0.22, 6), toon(0x4cbf6b), 0x23703a, 0.01); l.position.set((i - 1) * 0.05, 0.3, 0); l.rotation.z = (i - 1) * 0.4; g.add(l); }
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
export const FOOD_COL = { strawberry: 0xe8334a, apple: 0xe8473b, banana: 0xffd23f, cookie: 0xd9a066, carrot: 0xff8a3d };

class Food {
  constructor(kind, home, scene) {
    this.kind = kind; this.home = home.clone(); this.scene = scene;
    this.mesh = foodMesh(kind); this.mesh.position.copy(home); scene.add(this.mesh);
    this.hit = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
    this.hit.name = 'food'; this.hit.userData.food = this; this.mesh.add(this.hit);
    this.state = 'home'; this.pos = home.clone(); this.vel = V(); this.target = V(); this.scale = 1; this.respawn = 0;
    this.rot = rnd(0, 6);
  }
  grab() { if (this.state !== 'home' && this.state !== 'free') return false; this.state = 'held'; sfx.pop(); return true; }
  drag(p) { this.target.copy(p); }
  release(v) { this.state = 'free'; this.vel.copy(v).clampLength(0, 8); }
  update(dt, t, world, pet) {
    const m = this.mesh;
    if (this.state === 'home') { m.position.copy(this.home); m.position.y += Math.sin(t * 2 + this.rot) * 0.02; m.rotation.y = Math.sin(t + this.rot) * 0.2; }
    else if (this.state === 'held') {
      this.pos.lerp(this.target, 1 - Math.exp(-dt * 20)); m.position.copy(this.pos); m.rotation.z = Math.sin(t * 6) * 0.15;
      pet.wantFood(this.pos);
      if (pet.mouthWorld().distanceTo(this.pos) < 0.75 * Math.max(1, pet.size)) this.feed(pet, world);
    } else if (this.state === 'free') {
      this.vel.y -= 14 * dt; this.pos.addScaledVector(this.vel, dt);
      if (this.pos.y < 0.2) { this.pos.y = 0.2; if (this.vel.y < -2) { this.vel.y *= -0.35; sfx.bounce(); } else this.vel.y = 0; this.vel.x *= 0.9; this.vel.z *= 0.9; }
      const B = world.bounds; this.pos.x = clamp(this.pos.x, B[0], B[1]); this.pos.z = clamp(this.pos.z, B[2], B[3]);
      m.position.copy(this.pos); m.rotation.z += this.vel.x * dt * -2;
      pet.wantFood(null);
      // pet waddles over and eats food on the floor
      if (pet.grounded && pet.mode === 'idle' && Math.abs(this.vel.y) < 0.5) {
        const d = Math.hypot(this.pos.x - pet.pos.x, this.pos.z - (pet.pos.z + 0.9 * pet.size));
        if (d > 0.5) { const dx = this.pos.x - pet.pos.x, dz = this.pos.z - 0.9 * pet.size - pet.pos.z; const L = Math.hypot(dx, dz), s = Math.min(1.6, L) / L; pet.hopQ = [[pet.pos.x + dx * s, pet.pos.z + dz * s, 3.2]]; pet.setMode('hop'); pet.look.copy(this.pos); }
        else this.feed(pet, world);
      }
    } else if (this.state === 'eaten') {
      this.scale = Math.max(0, this.scale - dt * 4); const mw = pet.mouthWorld();
      m.position.lerp(mw, 1 - Math.exp(-dt * 18)); m.scale.setScalar(this.scale);
      if (this.scale <= 0) { this.state = 'gone'; m.visible = false; this.respawn = 2.2; }
    } else if (this.state === 'gone') {
      this.respawn -= dt;
      if (this.respawn < 0) { this.state = 'grow'; m.visible = true; this.scale = 0; m.position.copy(this.home); }
    } else if (this.state === 'grow') {
      this.scale = Math.min(1, this.scale + dt * 3); m.scale.setScalar(this.scale * (1 + Math.sin(this.scale * 9) * 0.15 * (1 - this.scale)));
      if (this.scale >= 1) { this.state = 'home'; m.scale.setScalar(1); world.fx.burst(this.home.clone(), 'sparkle', 4); }
    }
  }
  feed(pet, world) {
    if (pet.needs.food > 0.96) { // full!
      if (pet.mode !== 'eat' && !(pet._fullT > 0)) { pet.say('no'); pet.rollT = 0.3; pet._fullT = 1.2; pet.emit('full'); }
      this.state = 'free'; this.vel.set(rnd(-2, 2), 3, 1.5); pet.wantFood(null); return;
    }
    this.state = 'eaten'; pet.wantFood(null); pet.eat(this.kind);
  }
}

/* ---------------- beach ball ---------------- */
class Ball {
  constructor(scene) {
    const r = 0.38; this.r = r;
    const geo = new THREE.SphereGeometry(r, 32, 24);
    const cols = [0xff5964, 0xffffff, 0x35a7ff, 0xffd23f, 0x4cd07d, 0xffffff];
    const c = new Float32Array(geo.attributes.position.count * 3), p = geo.attributes.position, tmp = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); const k = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 6) % 6; tmp.setHex(Math.abs(p.getY(i)) > r * 0.93 ? 0xffffff : cols[k]); c[i * 3] = tmp.r; c[i * 3 + 1] = tmp.g; c[i * 3 + 2] = tmp.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    this.g = withOutline(geo, toon(0xffffff, { vertexColors: true, rim: 0.4 }), 0x24233d, 0.02);
    this.mesh = this.g.userData.mesh; this.mesh.name = 'ball';
    scene.add(this.g);
    this.pos = V(2.5, r, 1.0); this.vel = V(); this.q = new THREE.Quaternion(); this.moving = false; this.held = false; this.target = V();
  }
  grab() { this.held = true; sfx.pop(); return true; }
  drag(p) { this.target.copy(p); }
  release(v) { this.held = false; this.vel.copy(v).clampLength(0, 13); }
  update(dt, world, pet) {
    const r = this.r;
    if (this.held) { const prev = this.pos.clone(); this.pos.lerp(this.target, 1 - Math.exp(-dt * 20)); this.vel.copy(this.pos).sub(prev).divideScalar(Math.max(dt, 1e-3)); }
    else {
      this.vel.y -= 16 * dt; this.pos.addScaledVector(this.vel, dt);
      if (this.pos.y < r) { this.pos.y = r; if (this.vel.y < -1.5) { this.vel.y *= -0.72; sfx.bounce(); } else this.vel.y = 0; this.vel.x *= 0.985; this.vel.z *= 0.985; }
      if (this.pos.y <= r + 0.001) { this.vel.x *= Math.exp(-dt * 0.9); this.vel.z *= Math.exp(-dt * 0.9); }
      const B = world.bounds;
      if (this.pos.x < B[0] - 0.3) { this.pos.x = B[0] - 0.3; this.vel.x = Math.abs(this.vel.x) * 0.8; sfx.bounce(); }
      if (this.pos.x > B[1] + 0.3) { this.pos.x = B[1] + 0.3; this.vel.x = -Math.abs(this.vel.x) * 0.8; sfx.bounce(); }
      if (this.pos.z < B[2] - 0.6) { this.pos.z = B[2] - 0.6; this.vel.z = Math.abs(this.vel.z) * 0.8; sfx.bounce(); }
      if (this.pos.z > B[3]) { this.pos.z = B[3]; this.vel.z = -Math.abs(this.vel.z) * 0.8; }
      // bump the pet
      const pc = pet.worldCenter(); const d = this.pos.clone().sub(pc); const R = pet.size * 0.95 + r; const L = d.length();
      if (L < R && L > 1e-4) {
        d.divideScalar(L); this.pos.copy(pc).addScaledVector(d, R);
        const vn = this.vel.dot(d); const pv = pet.vel.dot(d);
        const kick = pet.mode === 'hop' || !pet.grounded ? 5 : 2.5;
        if (vn < kick) { this.vel.addScaledVector(d, kick - vn + Math.max(0, pv)); this.vel.y = Math.max(this.vel.y, 3); sfx.boing(1.5); pet.poke(this.pos.clone().addScaledVector(d, -r), 0.5); pet.happyT = 1; }
      }
    }
    const sp = Math.hypot(this.vel.x, this.vel.z);
    this.moving = !this.held && (sp > 0.6 || this.pos.y > r + 0.05);
    if (!this.held && sp > 0.01) { const ax = V(this.vel.z, 0, -this.vel.x).normalize(); this.q.premultiply(new THREE.Quaternion().setFromAxisAngle(ax, sp * dt / r)); }
    this.g.position.copy(this.pos); this.g.quaternion.copy(this.q);
  }
}

/* ---------------- particles ---------------- */
export class FX {
  constructor(scene) {
    this.scene = scene; this.items = [];
    this.geo = { heart: heartGeo(0.16), star: starGeo(0.12, 0.05), puff: new THREE.SphereGeometry(0.14, 10, 8), crumb: new THREE.BoxGeometry(0.06, 0.06, 0.06), sparkle: new THREE.OctahedronGeometry(0.07) };
    this.mat = { heart: toon(0xff5c8a, { rim: 0.6 }), star: toon(0xffd23f, { rim: 0.6 }), puff: new THREE.MeshToonMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }), sparkle: new THREE.MeshBasicMaterial({ color: 0xfff6b0 }) };
  }
  burst(p, type, n = 6, kind) {
    for (let i = 0; i < n; i++) {
      let mat = this.mat[type];
      if (type === 'crumb') mat = new THREE.MeshToonMaterial({ color: FOOD_COL[kind] || 0xd9a066 });
      if (type === 'puff') mat = this.mat.puff.clone();
      const m = new THREE.Mesh(this.geo[type], mat); m.position.copy(p);
      const it = { m, type, life: 0, max: type === 'heart' ? 1.6 : type === 'puff' ? 0.6 : 1.0, vel: V(), spin: V(rnd(-4, 4), rnd(-4, 4), rnd(-4, 4)), s0: 1 };
      if (type === 'heart') { it.vel.set(rnd(-0.4, 0.4), rnd(1.2, 1.8), rnd(0, 0.3)); it.spin.set(0, rnd(-2, 2), 0); it.grav = -0.4; }
      else if (type === 'star') { it.vel.set(rnd(-1.5, 1.5), rnd(1.5, 3), rnd(0, 1)); it.grav = 4; }
      else if (type === 'puff') { const a = rnd(0, Math.PI * 2); it.vel.set(Math.cos(a) * 1.6, rnd(0.2, 0.6), Math.sin(a) * 0.8); it.grav = 0; it.s0 = rnd(0.7, 1.3); }
      else if (type === 'crumb') { it.vel.set(rnd(-1.2, 1.2), rnd(0.5, 2), rnd(0.5, 1.5)); it.grav = 9; }
      else if (type === 'sparkle') { it.vel.set(rnd(-1, 1), rnd(0.5, 2), rnd(-0.5, 1)); it.grav = 0.5; }
      else if (type === 'ring') { }
      this.scene.add(m); this.items.push(it);
    }
  }
  zzz(p) {
    const s = textSprite('Z', '#ffffff'); s.position.copy(p); s.scale.setScalar(0.35);
    this.scene.add(s); this.items.push({ m: s, type: 'z', life: 0, max: 2.4, vel: V(0.25, 0.55, 0), grav: 0, spin: V(), s0: 1 });
  }
  ring(p, color = 0xffffff) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 64), new THREE.MeshBasicMaterial({ color, transparent: true }));
    m.position.copy(p); m.rotation.x = Math.PI / 2;
    this.scene.add(m); this.items.push({ m, type: 'ring', life: 0, max: 0.9, vel: V(), grav: 0, spin: V(), s0: 1 });
  }
  update(dt) {
    this.items = this.items.filter(it => {
      it.life += dt; const k = it.life / it.max;
      if (k >= 1) { this.scene.remove(it.m); if (it.type === 'crumb' || it.type === 'puff' || it.type === 'ring') it.m.material.dispose(); if (it.type === 'z') { it.m.material.map.dispose(); it.m.material.dispose(); } return false; }
      it.vel.y -= (it.grav || 0) * dt; it.m.position.addScaledVector(it.vel, dt);
      if (it.type === 'crumb' && it.m.position.y < 0.04) { it.m.position.y = 0.04; it.vel.set(0, 0, 0); }
      it.m.rotation.x += it.spin.x * dt; it.m.rotation.y += it.spin.y * dt; it.m.rotation.z += it.spin.z * dt;
      const pop = Math.min(1, it.life * 8);
      if (it.type === 'puff') { it.m.scale.setScalar(it.s0 * (0.6 + k * 1.4)); it.m.material.opacity = 0.8 * (1 - k); it.vel.multiplyScalar(Math.exp(-dt * 4)); }
      else if (it.type === 'z') { it.m.scale.setScalar(0.3 + k * 0.4); it.m.material.opacity = 1 - k; it.m.position.x += Math.sin(it.life * 3) * dt * 0.3; }
      else if (it.type === 'ring') { it.m.scale.setScalar(0.5 + k * 3.5); it.m.material.opacity = 1 - k; }
      else it.m.scale.setScalar(pop * (k > 0.75 ? (1 - k) * 4 : 1));
      return true;
    });
  }
}
