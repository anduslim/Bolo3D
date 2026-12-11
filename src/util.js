import * as THREE from 'three';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rnd = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const smooth = t => t * t * (3 - 2 * t);

let GRADIENT = null;
function gradientMap() {
  if (GRADIENT) return GRADIENT;
  const data = new Uint8Array([120, 120, 120, 255, 180, 180, 180, 255, 228, 228, 228, 255, 255, 255, 255, 255]);
  GRADIENT = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  GRADIENT.minFilter = GRADIENT.magFilter = THREE.NearestFilter;
  GRADIENT.generateMipmaps = false; GRADIENT.needsUpdate = true;
  return GRADIENT;
}

/* toon material with a soft rim light */
export function toon(color, opts = {}) {
  const o = Object.assign({}, opts); const rim = o.rim === undefined ? 0.22 : o.rim * 0.6; delete o.rim;
  const m = new THREE.MeshToonMaterial(Object.assign({ color, gradientMap: gradientMap() }, o));
  m.userData.rim = { value: rim };
  m.userData.glow = { value: 0 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRim = m.userData.rim; sh.uniforms.uGlow = m.userData.glow;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uRim; uniform float uGlow;')
      .replace('#include <opaque_fragment>', `
        float fres = pow(1.0 - clamp(dot(normalize(vViewPosition) * -1.0, normal), 0.0, 1.0), 3.0);
        outgoingLight += vec3(1.0, 0.97, 0.9) * smoothstep(0.35, 0.75, fres) * uRim;
        outgoingLight = mix(outgoingLight, vec3(1.0), uGlow);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'toonrim';
  return m;
}

/* inverted hull outline that follows deformation (shares geometry) */
export function outlineMat(color = 0x24233d, thickness = 0.025) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.userData.t = { value: thickness };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = m.userData.t;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uT;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * uT;');
  };
  m.customProgramCacheKey = () => 'outline';
  return m;
}

export function withOutline(geo, mat, ocolor, thick = 0.025) {
  const g = new THREE.Group();
  const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = true;
  const ol = new THREE.Mesh(geo, outlineMat(ocolor, thick));
  g.add(mesh, ol); g.userData.mesh = mesh; g.userData.outline = ol;
  return g;
}

export function starShape(r1 = 1, r2 = 0.45, n = 5) {
  const s = new THREE.Shape();
  for (let i = 0; i <= n * 2; i++) {
    const a = Math.PI / 2 + i * Math.PI / n, r = i % 2 ? r2 : r1;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  return s;
}
export function starGeo(r = 0.2, depth = 0.08) {
  const g = new THREE.ExtrudeGeometry(starShape(r, r * 0.48), { depth, bevelEnabled: true, bevelThickness: depth * 0.5, bevelSize: r * 0.12, bevelSegments: 3, curveSegments: 4 });
  g.center(); return g;
}
export function heartGeo(s = 0.2) {
  const h = new THREE.Shape();
  h.moveTo(0, -0.9 * s);
  h.bezierCurveTo(-1.2 * s, -0.1 * s, -0.9 * s, 0.9 * s, 0, 0.45 * s);
  h.bezierCurveTo(0.9 * s, 0.9 * s, 1.2 * s, -0.1 * s, 0, -0.9 * s);
  const g = new THREE.ExtrudeGeometry(h, { depth: s * 0.35, bevelEnabled: true, bevelThickness: s * 0.15, bevelSize: s * 0.12, bevelSegments: 3, curveSegments: 10 });
  g.center(); return g;
}

/* canvas text texture (for Zzz) */
export function textSprite(txt, color = '#ffffff', size = 128) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d');
  x.font = `800 ${size * 0.8}px "Baloo 2", system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = size * 0.12; x.strokeStyle = '#3b2a8a'; x.strokeText(txt, size / 2, size / 2 + 4);
  x.fillStyle = color; x.fillText(txt, size / 2, size / 2 + 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
}
