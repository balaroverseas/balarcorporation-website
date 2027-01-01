// Step 5 as a real 3D scene: a forklift puts the last pallet of bags into the container,
// the doors swing shut and lock, the camera walks round and the truck drives off to the port.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let seed = 977; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2, RAD = Math.PI / 180, V = (x, y, z) => new THREE.Vector3(x, y, z);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;          // shadows are redrawn only when the scene actually moves
const maxAniso = renderer.capabilities.getMaxAnisotropy();
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(20, 1, 1, 90);

scene.add(new THREE.HemisphereLight(0xb7cdec, 0x241a10, 0.45));
const key = new THREE.DirectionalLight(0xfff0d8, 2.4); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 40 });
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.025; scene.add(key, key.target);
const rim = new THREE.DirectionalLight(0x8fc2ff, 2.2); scene.add(rim, rim.target);

// ---------- helpers
const std = (color, metalness = 0.2, roughness = 0.55, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
const coat = (color, extra = {}) => new THREE.MeshPhysicalMaterial({ color, metalness: 0.25, roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.2, envMapIntensity: 0.8, ...extra });
const chrome = std(0xe2e8ee, 0.95, 0.2), alloy = std(0xaab4bd, 0.9, 0.38), black = std(0x14171a, 0.3, 0.62), dark = std(0x2a323a, 0.6, 0.5);
const rubber = std(0x121314, 0.0, 0.88, { envMapIntensity: 0.35 });
const glass = new THREE.MeshPhysicalMaterial({ color: 0x0b1a2a, metalness: 0.4, roughness: 0.06, clearcoat: 1, envMapIntensity: 1.5 });
const red = coat(0xb50d27), blue = coat(0x17507c, { roughness: 0.55, clearcoat: 0.35 });
const add = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
const rbox = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.2, h / 2.2, d / 2.2));
const bx = (w, h, d, mat, x, y, z, parent, r = 0.02) => add(rbox(w, h, d, r), mat, x, y, z, parent);
const cyl = (r, len, mat, x, y, z, parent, axis = 'y', n = 28) => { const g = new THREE.CylinderGeometry(r, r, len, n); if (axis === 'x') g.rotateZ(Math.PI / 2); if (axis === 'z') g.rotateX(Math.PI / 2); return add(g, mat, x, y, z, parent); };
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw && draw(c.getContext('2d'), w, h); return c; };
const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; return t; };

// ---------- road
const roadCv = canvas(512, 820, (c, w, h) => {
  c.fillStyle = '#1b242d'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { const g = 20 + rnd() * 45 | 0; c.fillStyle = `rgba(${g + 8},${g + 14},${g + 22},${0.25 + rnd() * 0.5})`; const s = 1 + rnd() * 2.4; c.fillRect(rnd() * w, rnd() * h, s, s); }
  c.fillStyle = '#c9d3dc'; c.fillRect(0, h * 0.09, w, 10); c.fillRect(0, h * 0.9, w * 0.52, 12);
});
const roadTex = tex(roadCv); roadTex.wrapS = THREE.RepeatWrapping; roadTex.repeat.x = 10;
const fadeTex = tex(canvas(512, 256, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.translate(w / 2, h / 2); c.scale(w / 2, h / 2); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, '#fff'); g.addColorStop(0.55, '#e8e8e8'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); }), false);
const road = new THREE.Mesh(new THREE.PlaneGeometry(40, 8), new THREE.MeshStandardMaterial({ map: roadTex, alphaMap: fadeTex, transparent: true, roughness: 0.85, metalness: 0, envMapIntensity: 0.25, depthWrite: false }));
road.rotation.x = -Math.PI / 2; road.position.set(3.6, 0, 0.1); road.receiveShadow = true; road.renderOrder = -2; scene.add(road);

// ---------- wheels
const wheels = [];
function wheel(x, z, width, parent, r = 0.52) {
  const g = new THREE.Group(); g.position.set(x, r, z); parent.add(g);
  const h = width / 2, k = r / 0.52;
  const pr = [[0.31, -h], [0.43, -h - 0.012], [0.49, -h + 0.012], [0.515, -h + 0.05], [0.52, -0.075], [0.497, -0.062], [0.497, -0.048], [0.52, -0.036], [0.52, 0.036], [0.497, 0.048], [0.497, 0.062], [0.52, 0.075], [0.515, h - 0.05], [0.49, h - 0.012], [0.43, h + 0.012], [0.31, h]].map(([a, b]) => new THREE.Vector2(a * k, b));
  add(new THREE.LatheGeometry(pr, 56).rotateX(Math.PI / 2), rubber, 0, 0, 0, g);
  cyl(0.315 * k, width * 0.86, dark, 0, 0, 0, g, 'z');
  [-1, 1].forEach((s) => {
    cyl(0.29 * k, 0.03, alloy, 0, 0, s * h * 0.88, g, 'z', 40);
    add(new THREE.TorusGeometry(0.3 * k, 0.022 * k, 10, 48), chrome, 0, 0, s * h * 0.93, g);
    cyl(0.1 * k, 0.1, chrome, 0, 0, s * (h * 0.88 + 0.04), g, 'z');
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; cyl(0.045 * k, 0.012, black, Math.cos(a) * 0.205 * k, Math.sin(a) * 0.205 * k, s * (h * 0.88 + 0.016), g, 'z', 14); cyl(0.016 * k, 0.04, chrome, Math.cos(a + 0.39) * 0.135 * k, Math.sin(a + 0.39) * 0.135 * k, s * (h * 0.88 + 0.025), g, 'z', 10); }
  });
  wheels.push({ g, r });
  return g;
}

// ---------- truck
const truck = new THREE.Group(); scene.add(truck);
const EXT = 6.12;                                      // a 40 ft box: everything ahead of the doors moves forward
// chassis
[-0.55, 0.55].forEach((z) => bx(7.9 + EXT, 0.2, 0.14, dark, 0.85 + EXT / 2, 1.14, z, truck));
[-2.9, -1.8, -0.6, 0.6, 1.8, 3.0, 4.2, 5.4, 6.6, 7.8, 9.0].forEach((x) => bx(0.14, 0.1, 2.3, dark, x, 1.26, 0, truck));
[-2.35, -1.2, -0.05].forEach((x) => { cyl(0.09, 1.9, black, x, 0.52, 0, truck, 'z'); [-1, 1].forEach((s) => { wheel(x, s * 1.08, 0.28, truck); wheel(x, s * 0.75, 0.28, truck); }); });
[1.42 + EXT, 2.58 + EXT].forEach((x) => { cyl(0.09, 1.9, black, x, 0.52, 0, truck, 'z'); [-1, 1].forEach((s) => { wheel(x, s * 1.08, 0.28, truck); wheel(x, s * 0.75, 0.28, truck); }); });
[-1, 1].forEach((s) => wheel(4.95 + EXT, s * 1.07, 0.36, truck));
[-1, 1].forEach((s) => { bx(0.1, 0.8, 0.1, dark, 5.3, 0.72, s * 0.8, truck); bx(0.3, 0.05, 0.28, black, 5.3, 0.34, s * 0.8, truck); });
// rear bumper, lamps, flaps
const stripes = tex(canvas(512, 48, (c, w, h) => { for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#f2f2f2' : '#d5102c'; c.fillRect(i * w / 12, 0, w / 12 + 1, h); } }));
const bumper = add(new THREE.BoxGeometry(0.08, 0.16, 2.36), [new THREE.MeshStandardMaterial({ color: 0x222222 }), new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.35, emissive: 0xffffff, emissiveMap: stripes, emissiveIntensity: 0.12 }), dark, dark, dark, dark], -3.1, 0.72, 0, truck);
bumper.castShadow = false;
[-0.7, 0.7].forEach((z) => bx(0.08, 0.5, 0.08, dark, -3.08, 0.98, z, truck));
const tail = std(0x7a0510, 0.2, 0.3, { emissive: 0xff1c2e, emissiveIntensity: 0.6 });
[-0.98, 0.98].forEach((z) => bx(0.06, 0.13, 0.34, tail, -3.12, 0.96, z, truck));
[-0.92, 0.92].forEach((z) => bx(0.04, 0.55, 0.62, rubber, -3.0, 0.55, z, truck));

// ---------- tractor cab
const cab = new THREE.Group(); cab.position.x = EXT; truck.add(cab);
{
  const s = new THREE.Shape();
  s.moveTo(3.62, 1.02); s.lineTo(4.47, 1.02); s.absarc(4.95, 0.52, 0.69, 133.6 * RAD, 46.4 * RAD, true); s.lineTo(5.6, 1.02);
  s.quadraticCurveTo(5.72, 1.04, 5.72, 1.18); s.lineTo(5.72, 2.24); s.lineTo(5.48, 3.22); s.quadraticCurveTo(5.4, 3.48, 5.1, 3.5);
  s.lineTo(3.78, 3.5); s.quadraticCurveTo(3.6, 3.48, 3.6, 3.3); s.lineTo(3.62, 1.02);
  add(new THREE.ExtrudeGeometry(s, { depth: 2.38, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.07, bevelSegments: 4, curveSegments: 24 }).translate(0, 0, -1.19), red, 0, 0, 0, cab);
  const d = new THREE.Shape(); d.moveTo(3.66, 3.5); d.lineTo(5.15, 3.52); d.quadraticCurveTo(4.55, 3.62, 3.8, 3.95); d.quadraticCurveTo(3.64, 4.0, 3.65, 3.84); d.lineTo(3.66, 3.5);
  add(new THREE.ExtrudeGeometry(d, { depth: 2.14, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.06, bevelSegments: 3 }).translate(0, 0, -1.07), red, 0, 0, 0, cab);
  // windscreen (slanted) and sun visor
  const q = (pts, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap((i) => pts[i]), 3)); g.computeVertexNormals(); return add(g, mat, 0, 0, 0, cab); };
  q([[5.783, 2.3, 1.1], [5.783, 2.3, -1.1], [5.573, 3.16, -1.1], [5.573, 3.16, 1.1]], glass);
  bx(0.05, 0.9, 0.04, black, 5.69, 2.73, 0, cab).rotation.z = 0.24;
  bx(0.3, 0.09, 2.36, black, 5.6, 3.27, 0, cab).rotation.z = -0.14;
  [-0.55, 0.35].forEach((z) => { const w = bx(0.02, 0.5, 0.025, black, 5.75, 2.55, z, cab, 0.005); w.rotation.set(0.65, 0, 0.24); });
  [-1, 1].forEach((side) => {
    const z = side * 1.268;
    const win = new THREE.Shape(); win.moveTo(4.5, 2.33); win.lineTo(5.54, 2.33); win.lineTo(5.34, 3.14); win.quadraticCurveTo(5.3, 3.22, 5.18, 3.22); win.lineTo(4.58, 3.22); win.quadraticCurveTo(4.5, 3.22, 4.5, 3.12);
    const wm = add(new THREE.ExtrudeGeometry(win, { depth: 0.02, bevelEnabled: false }).translate(0, 0, -0.01), glass, 0, 0, z, cab); wm.castShadow = false;
    [[4.4, 2.2, 0.025, 2.2], [5.6, 1.72, 0.025, 1.12]].forEach(([x, y, w, h]) => bx(w, h, 0.012, black, x, y, z, cab, 0.004));
    bx(1.2, 0.025, 0.012, black, 5.0, 1.17, z, cab, 0.004);
    bx(0.22, 0.05, 0.05, chrome, 4.62, 2.08, side * 1.29, cab);
    bx(0.62, 0.06, 0.3, alloy, 4.05, 0.62, side * 1.12, cab); bx(0.55, 0.06, 0.28, alloy, 4.05, 0.92, side * 1.15, cab);
    add(new THREE.TorusGeometry(0.66, 0.07, 10, 40, Math.PI * 0.52), black, 4.95, 0.52, side * 1.2, cab).rotation.z = Math.PI * 0.24;
    // mirrors
    bx(0.06, 0.05, 0.34, black, 5.56, 2.98, side * 1.4, cab); bx(0.05, 0.75, 0.05, black, 5.58, 2.65, side * 1.55, cab); bx(0.12, 0.55, 0.24, red, 5.6, 2.58, side * 1.57, cab, 0.06);
    // fuel tank and straps
    cyl(0.32, 1.02, alloy, 3.74, 0.74, side * 0.96, cab, 'x', 40);
    [3.42, 4.06].forEach((x) => add(new THREE.TorusGeometry(0.326, 0.018, 8, 40), black, x, 0.74, side * 0.96, cab).rotation.y = Math.PI / 2);
    // rear mudguards
    add(new THREE.CylinderGeometry(0.64, 0.64, 0.7, 32, 1, true, Math.PI * 0.62, Math.PI * 0.76).rotateX(Math.PI / 2), std(0x14171a, 0.3, 0.6, { side: THREE.DoubleSide }), 2.58, 0.52, side * 0.92, cab);
  });
  // face
  bx(0.06, 0.72, 1.7, black, 5.76, 1.72, 0, cab, 0.02);
  for (let i = 0; i < 6; i++) bx(0.03, 0.03, 1.58, chrome, 5.8, 1.46 + i * 0.105, 0, cab, 0.01);
  bx(0.28, 0.38, 2.52, dark, 5.66, 0.86, 0, cab, 0.1);
  bx(0.05, 0.1, 1.0, black, 5.81, 0.86, 0, cab, 0.01);
  cyl(0.09, 1.9, chrome, 3.4, 3.0, -0.98, cab); cyl(0.12, 0.9, alloy, 3.4, 2.2, -0.98, cab);
  [-0.8, -0.27, 0.27, 0.8].forEach((z) => bx(0.09, 0.07, 0.14, std(0xffa51e, 0.2, 0.3, { emissive: 0xff9500, emissiveIntensity: 0.9 }), 5.3, 3.52, z, cab));
}
const lampMat = std(0xfff6dc, 0.2, 0.15, { emissive: 0xfff0c0, emissiveIntensity: 0.4 });
[-0.92, 0.92].forEach((z) => { bx(0.08, 0.2, 0.42, black, 5.76, 1.22, z, cab, 0.03); bx(0.05, 0.13, 0.32, lampMat, 5.8, 1.22, z, cab, 0.04); });
const glowTex = tex(canvas(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,246,214,1)'); g.addColorStop(0.18, 'rgba(255,226,160,.55)'); g.addColorStop(1, 'rgba(255,200,100,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }));
const glows = [-0.92, 0.92].map((z) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); s.position.set(5.92, 1.22, z); s.scale.setScalar(1.15); cab.add(s); return s; });
const beam = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3.0), new THREE.MeshBasicMaterial({ map: glowTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
beam.rotation.x = -Math.PI / 2; beam.position.set(7.4 + EXT, 0.02, 0); truck.add(beam);

// ---------- container
const box = new THREE.Group(); box.position.x = EXT / 2; truck.add(box);
const HL = 3.05 + EXT / 2;                             // half length
const sideCv = canvas(4096, 796), sideTex = tex(sideCv);
function paintSide(logo) {
  const c = sideCv.getContext('2d'), w = 4096, h = 796;
  c.fillStyle = '#17507c'; c.fillRect(0, 0, w, h);
  let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 520; i++) { c.fillStyle = r() < 0.5 ? `rgba(3,20,36,${r() * 0.13})` : `rgba(200,225,245,${r() * 0.06})`; c.fillRect(r() * w, r() * h * 0.7, 2 + r() * 9, 40 + r() * 330); }
  const mid = w * 0.37;
  if (logo) { const lh = h * 0.53, lw = lh * logo.naturalWidth / logo.naturalHeight; c.drawImage(logo, mid - lw / 2, h * 0.07, lw, lh); }
  else { c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '800 280px Manrope,Arial'; c.fillText('BALAR', mid, h * 0.45); }
  c.textAlign = 'center'; c.fillStyle = '#ffffff'; c.font = '800 98px Manrope,Arial'; c.fillText(window.COMPANY ? 'EXPORTS FROM INDIA' : 'CORN COB GRIT  ·  ANIMAL BEDDING', mid, h * 0.77);
  c.fillStyle = '#cfe2f0'; c.font = '700 64px Manrope,Arial'; c.fillText('balarcorporation.com', mid, h * 0.885);
  c.fillStyle = '#e4002b'; c.fillRect(0, h * 0.93, w, h * 0.035);
  sideTex.needsUpdate = true;
}
paintSide(null);
{ const im = new Image(); im.onload = () => paintSide(im); im.src = '/assets/logo.png'; document.fonts && document.fonts.ready.then(() => paintSide(im.complete && im.naturalWidth ? im : null)); }
// a corrugated steel panel: flat ribs with sloped sides
function corrugated(len, h, depth, pitch) {
  const n = Math.round(len / pitch), step = len / n, pos = [], uv = [];
  const prof = [[0, 0], [0.34, 0], [0.47, -depth], [0.83, -depth], [0.96, 0], [1, 0]];
  for (let i = 0; i < n; i++) for (let k = 0; k < prof.length - 1; k++) {
    const [a, za] = prof[k], [b, zb] = prof[k + 1], x0 = -len / 2 + (i + a) * step, x1 = -len / 2 + (i + b) * step;
    [[x0, -h / 2, za], [x1, -h / 2, zb], [x1, h / 2, zb], [x0, -h / 2, za], [x1, h / 2, zb], [x0, h / 2, za]].forEach(([x, y, z]) => { pos.push(x, y, z); uv.push(x / len + 0.5, y / h + 0.5); });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
const sideMat = coat(0xffffff, { map: sideTex, roughness: 0.55, clearcoat: 0.35 });
[1, -1].forEach((s) => { const m = add(corrugated(2 * HL - 0.24, 2.32, 0.017, 0.27), sideMat, 0, 2.635, s * 1.215, box); if (s < 0) m.rotation.y = Math.PI; });
add(corrugated(2.2, 2.32, 0.045, 0.27), blue, HL - 0.04, 2.635, 0, box).rotation.y = Math.PI / 2;
add(corrugated(2 * HL - 0.2, 2.3, 0.025, 0.24), blue, 0, 3.912, 0, box).rotation.x = -Math.PI / 2;
[-1.19, 1.19].forEach((z) => { bx(2 * HL, 0.16, 0.1, blue, 0, 1.4, z, box); bx(2 * HL, 0.13, 0.1, blue, 0, 3.855, z, box); [0.05 - HL, HL - 0.05].forEach((x) => { bx(0.13, 2.59, 0.11, blue, x, 2.625, z, box); [1.4, 3.85].forEach((y) => { bx(0.19, 0.15, 0.15, dark, x, y, z * 1.008, box); bx(0.06, 0.07, 0.02, black, x, y, z * 1.075, box, 0.01); }); }); });
[0.05 - HL, HL - 0.05].forEach((x) => { bx(0.1, 0.16, 2.34, blue, x, 1.4, 0, box); bx(0.1, 0.11, 2.34, blue, x, 3.865, 0, box); });
// inside: plank floor and steel lining
const woodTex = tex(canvas(512, 256, (c, w, h) => { for (let i = 0; i < 12; i++) { const t = 78 + rnd() * 34 | 0; c.fillStyle = `rgb(${t + 30},${t},${t - 28})`; c.fillRect(0, i * h / 12, w, h / 12 - 1.5); for (let k = 0; k < 26; k++) { c.fillStyle = `rgba(40,22,8,${rnd() * 0.3})`; c.fillRect(rnd() * w, i * h / 12 + rnd() * h / 12, 10 + rnd() * 90, 1); } } }));
const inside = (w, h, mat, x, y, z, rx, ry) => { const m = add(new THREE.PlaneGeometry(w, h), mat, x, y, z, box); m.rotation.set(rx, ry, 0); m.castShadow = false; };
const lining = std(0x8d98a0, 0.5, 0.6, { envMapIntensity: 0.3 });
inside(2 * HL - 0.14, 2.24, std(0xffffff, 0, 0.8, { map: woodTex, envMapIntensity: 0.3 }), 0, 1.372, 0, -Math.PI / 2, 0);
inside(2 * HL - 0.14, 2.45, lining, 0, 2.6, 1.14, 0, Math.PI); inside(2 * HL - 0.14, 2.45, lining, 0, 2.6, -1.14, 0, 0);
inside(2.28, 2.45, lining, HL - 0.1, 2.6, 0, 0, -Math.PI / 2); inside(2 * HL - 0.14, 2.28, lining, 0, 3.8, 0, Math.PI / 2, 0);
const lamp = new THREE.PointLight(0xffe6bf, 5, 4.5, 2); lamp.position.set(-2.7, 3.55, 0.2); truck.add(lamp);
// doors with lock rods
const doorCv = canvas(512, 1080, (c, w, h) => { c.fillStyle = '#17507c'; c.fillRect(0, 0, w, h); for (let i = 1; i < 6; i++) { c.fillStyle = 'rgba(0,12,24,.34)'; c.fillRect(24, i * h / 6, w - 48, 12); c.fillStyle = 'rgba(210,232,250,.2)'; c.fillRect(24, i * h / 6 + 12, w - 48, 6); } c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = '800 74px Arial'; c.fillText('BALAR', w / 2, h * 0.27); c.fillStyle = '#cfe2f0'; c.font = '700 34px Arial'; c.fillText('CORPORATION', w / 2, h * 0.31); c.fillStyle = '#e4002b'; c.fillRect(0, h * 0.93, w, h * 0.03); });
const doorMat = coat(0xffffff, { map: tex(doorCv), roughness: 0.55, clearcoat: 0.35 });
const handles = [];
const doors = [1, -1].map((s) => {
  const g = new THREE.Group(); g.position.set(-3.07, 2.63, s * 1.2); truck.add(g);
  add(new THREE.BoxGeometry(0.055, 2.42, 1.18), [blue, doorMat, blue, blue, blue, blue], 0, 0, -s * 0.6, g);
  [0.38, 0.86].forEach((u) => {
    cyl(0.022, 2.5, chrome, -0.055, 0, -s * u, g, 'y', 12);
    [-1.14, -0.45, 0.45, 1.14].forEach((y) => bx(0.05, 0.07, 0.1, dark, -0.045, y, -s * u, g, 0.01));
    const h = new THREE.Group(); h.position.set(-0.085, -0.28, -s * u); g.add(h); bx(0.035, 0.05, 0.34, chrome, 0, 0, s * 0.15, h, 0.01); handles.push({ h, s });
  });
  [-0.95, -0.32, 0.32, 0.95].forEach((y) => cyl(0.035, 0.14, dark, 0, y, 0, g, 'y', 12));
  return { g, s };
});

// ---------- pallets of 25 kg bags
const bagTex = tex(canvas(512, 320, (c, w, h) => {
  c.fillStyle = '#ddd7c6'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 6) for (let x = (y / 6 % 2) * 4; x < w; x += 8) { c.fillStyle = `rgba(120,108,80,${0.1 + rnd() * 0.14})`; c.fillRect(x, y, 4, 4); }
  c.textAlign = 'center'; c.fillStyle = '#0f2a42'; c.font = '800 92px Arial'; c.fillText('BALAR', w / 2, h * 0.43); c.fillStyle = '#c60025'; c.fillRect(w * 0.22, h * 0.51, w * 0.56, 8); c.fillStyle = '#0f2a42'; c.font = '800 54px Arial'; c.fillText(window.COMPANY ? 'INDIA' : '1200 KG', w / 2, h * 0.74);
}));
const bagMat = std(0xffffff, 0, 0.62, { map: bagTex, envMapIntensity: 0.4 });
const woodMat = std(0xb58a52, 0, 0.85, { envMapIntensity: 0.3 });
function palletGeo() {
  const bags = [], wood = [];
  const plank = (w, h, d, x, y, z) => wood.push(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
  [-0.42, -0.14, 0.14, 0.42].forEach((z) => plank(1.1, 0.025, 0.16, 0, 0.127, z));
  [-0.43, 0, 0.43].forEach((z) => { [-0.48, 0, 0.48].forEach((x) => plank(0.14, 0.09, 0.12, x, 0.07, z)); plank(1.1, 0.022, 0.12, 0, 0.012, z); });
  for (let l = 0; l < 5; l++) for (let i = 0; i < 2; i++) for (let k = 0; k < 3; k++) {
    const g = rbox(0.535, 0.215, 0.325, 0.09), n = g.attributes.normal, u = g.attributes.uv;
    for (let v = 0; v < n.count; v++) if (Math.abs(n.getY(v)) > 0.75) u.setXY(v, u.getX(v) * 0.18, u.getY(v) * 0.18);
    g.rotateY((rnd() - 0.5) * 0.07);
    g.translate((i - 0.5) * 0.54 + (rnd() - 0.5) * 0.018, 0.245 + l * 0.204, (k - 1) * 0.325 + (rnd() - 0.5) * 0.014);
    bags.push(g);
  }
  return [mergeGeometries(bags), mergeGeometries(wood)];
}
const [bagGeo, woodGeo] = palletGeo();
const pallet = (x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); truck.add(g); add(bagGeo, bagMat, 0, 0, 0, g); add(woodGeo, woodMat, 0, 0, 0, g); return g; };
const stowed = [[-2.4, -0.54], [-1.24, -0.54], [-1.24, 0.54], [-0.08, -0.54], [-0.08, 0.54], [1.08, -0.54], [1.08, 0.54], [2.24, -0.54], [2.24, 0.54]].map(([x, z]) => pallet(x, 1.375, z));
const moving = pallet(-5.4, 1.45, 0.54);

// ---------- forklift: pearl white with a red band, graphite frame and chrome mast
const fork = new THREE.Group(); fork.position.z = 0.54; truck.add(fork);
const forkMats = [], forkGlows = [], forkWheels = [];
const carriage = new THREE.Group(); fork.add(carriage);
let beaconMat, beaconGlow;
{
  const pearl = coat(0xe4eaf0, { metalness: 0.18, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.75 });
  const accent = coat(0xc90f2c, { roughness: 0.25, clearcoat: 1 });
  const graph = coat(0x1d232a, { metalness: 0.55, roughness: 0.36 });
  const matte = std(0x15181c, 0.2, 0.75), tyre = std(0x111213, 0, 0.9, { envMapIntensity: 0.3 });
  const shine = std(0xeaf0f5, 1, 0.12), gun = std(0x59636d, 0.9, 0.32);
  const lens = std(0xfff6dc, 0.2, 0.1, { emissive: 0xfff0c4, emissiveIntensity: 1.5 });
  const stop = std(0x7a0510, 0.2, 0.25, { emissive: 0xff1c2e, emissiveIntensity: 1.1 });
  beaconMat = std(0xffa51e, 0.2, 0.2, { emissive: 0xff8800, emissiveIntensity: 1.2 });
  const tube = (pts, r, mat, parent = fork) => {
    const path = new THREE.CurvePath();
    pts.forEach((s) => path.add(s.length === 2 ? new THREE.LineCurve3(V(...s[0]), V(...s[1])) : new THREE.QuadraticBezierCurve3(V(...s[0]), V(...s[1]), V(...s[2]))));
    return add(new THREE.TubeGeometry(path, 80, r, 12), mat, 0, 0, 0, parent);
  };
  const limb = (a, b, r, mat) => { const p = V(...a), q = V(...b), d = q.clone().sub(p); const m = add(new THREE.CapsuleGeometry(r, d.length(), 8, 14), mat, 0, 0, 0, fork); m.position.copy(p).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return m; };
  const glow = (x, y, z, s, color, parent = fork) => { const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); g.position.set(x, y, z); g.scale.setScalar(s); parent.add(g); forkGlows.push(g); return g; };

  // sculpted body
  const s = new THREE.Shape();
  s.moveTo(-0.22, 0.74); s.lineTo(-0.22, 0.636); s.absarc(-0.55, 0.36, 0.43, 40 * RAD, 180 * RAD, false); s.lineTo(-0.98, 0.27); s.lineTo(-1.32, 0.27);
  s.absarc(-1.68, 0.28, 0.35, 0, Math.PI, false); s.lineTo(-2.08, 0.3); s.quadraticCurveTo(-2.18, 0.33, -2.18, 0.46); s.lineTo(-2.18, 0.94);
  s.quadraticCurveTo(-2.16, 1.16, -1.92, 1.18); s.quadraticCurveTo(-1.66, 1.2, -1.58, 1.06); s.quadraticCurveTo(-1.52, 0.97, -1.4, 0.96); s.lineTo(-0.82, 0.96);
  s.quadraticCurveTo(-0.66, 0.98, -0.56, 1.1); s.quadraticCurveTo(-0.46, 1.19, -0.3, 1.14); s.quadraticCurveTo(-0.22, 1.11, -0.22, 1.02); s.lineTo(-0.22, 0.74);
  add(new THREE.ExtrudeGeometry(s, { depth: 0.96, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.07, bevelSegments: 5, curveSegments: 28 }).translate(0, 0, -0.48), pearl, 0, 0, 0, fork);
  bx(0.4, 0.5, 1.15, graph, -2.02, 0.56, 0, fork, 0.16);                       // counterweight
  bx(1.16, 0.05, 0.9, matte, -1.1, 0.985, 0, fork, 0.02);                      // deck mat
  const chevron = tex(canvas(512, 96, (c, w, h) => { c.fillStyle = '#f4f4f4'; c.fillRect(0, 0, w, h); c.fillStyle = '#d5102c'; for (let x = -h; x < w; x += 92) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + 46, h); c.lineTo(x + 46 + h, 0); c.lineTo(x + h, 0); c.fill(); } }));
  const decal = (w, h, map, x, y, z, ry) => { const m = add(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.3, metalness: 0.1, transparent: true, alphaTest: 0.02 }), x, y, z, fork); m.rotation.y = ry; m.castShadow = false; return m; };
  decal(0.92, 0.14, chevron, -2.223, 0.43, 0, -Math.PI / 2);
  const word = (color) => tex(canvas(512, 140, (c, w, h) => { c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color; c.font = '900 104px Arial'; c.fillText('BALAR', w / 2, h / 2 + 4); }));
  decal(0.66, 0.18, word('#ffffff'), -2.223, 0.66, 0, -Math.PI / 2);
  const navy = word('#0f2a42');
  [-1, 1].forEach((side) => {
    const z = side * 0.553;
    decal(0.6, 0.164, navy, -1.37, 0.66, side * 0.556, side > 0 ? 0 : Math.PI);
    bx(1.78, 0.055, 0.012, accent, -1.19, 0.865, z, fork, 0.005); bx(1.62, 0.016, 0.012, shine, -1.24, 0.815, z, fork, 0.004);
    add(new THREE.TorusGeometry(0.44, 0.045, 12, 48, Math.PI * 0.76), graph, -0.55, 0.36, side * 0.54, fork).rotation.z = Math.PI * 0.2;
    add(new THREE.TorusGeometry(0.36, 0.035, 12, 48, Math.PI), graph, -1.68, 0.28, side * 0.54, fork);
    bx(0.3, 0.05, 0.16, gun, -1.12, 0.33, side * 0.55, fork);                  // step
    bx(0.035, 0.11, 0.2, stop, -2.225, 0.9, side * 0.38, fork, 0.015); glow(-2.28, 0.9, side * 0.38, 0.34, 0xff3040);
  });
  // wheels
  [[-0.55, 0.36, 0.28], [-1.68, 0.28, 0.24]].forEach(([x, r, w]) => [-1, 1].forEach((side) => {
    const g = new THREE.Group(); g.position.set(x, r, side * 0.56); fork.add(g); forkWheels.push({ g, r });
    const h = w / 2, pr = [[0.56, -h], [0.82, -h - 0.012], [0.95, -h + 0.014], [0.995, -h + 0.05], [1, -0.035], [0.95, -0.022], [0.95, 0.022], [1, 0.035], [0.995, h - 0.05], [0.95, h - 0.014], [0.82, h + 0.012], [0.56, h]].map(([a, b]) => new THREE.Vector2(a * r, b));
    add(new THREE.LatheGeometry(pr, 48).rotateX(Math.PI / 2), tyre, 0, 0, 0, g);
    cyl(r * 0.58, w * 0.86, gun, 0, 0, 0, g, 'z', 36);
    const o = side * (h * 0.9);
    cyl(r * 0.5, 0.025, pearl, 0, 0, o, g, 'z', 36); add(new THREE.TorusGeometry(r * 0.55, r * 0.04, 10, 40), shine, 0, 0, o + side * 0.008, g);
    cyl(r * 0.18, 0.07, accent, 0, 0, o + side * 0.02, g, 'z', 20); cyl(r * 0.07, 0.1, shine, 0, 0, o + side * 0.03, g, 'z', 14);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; cyl(r * 0.05, 0.035, shine, Math.cos(a) * r * 0.33, Math.sin(a) * r * 0.33, o + side * 0.012, g, 'z', 8); }
  }));
  // overhead guard, lamps, beacon and mirror
  [-0.47, 0.47].forEach((z) => tube([[[-0.36, 1.08, z], [-0.56, 2.06, z]], [[-0.56, 2.06, z], [-0.6, 2.24, z], [-0.8, 2.25, z]], [[-0.8, 2.25, z], [-1.52, 2.27, z]], [[-1.52, 2.27, z], [-1.7, 2.27, z], [-1.74, 2.08, z]], [[-1.74, 2.08, z], [-1.9, 1.14, z]]], 0.036, graph));
  [-0.68, -0.92, -1.16, -1.4, -1.6].forEach((x) => cyl(0.022, 0.94, graph, x, 2.262, 0, fork, 'z', 12));
  bx(0.06, 0.06, 0.94, graph, -0.6, 2.2, 0, fork); cyl(0.022, 0.94, graph, -1.75, 2.0, 0, fork, 'z', 12);
  bx(0.7, 0.025, 0.66, glass.clone(), -1.14, 2.3, 0, fork, 0.012);
  [-0.4, 0.4].forEach((z) => { cyl(0.065, 0.09, graph, -0.52, 2.08, z, fork, 'x', 20); cyl(0.05, 0.02, lens, -0.468, 2.08, z, fork, 'x', 20); glow(-0.43, 2.08, z, 0.42, 0xfff0c8); });
  [-0.3, 0.3].forEach((z) => { cyl(0.04, 0.05, stop, -1.78, 2.12, z * 1.35, fork, 'x', 14); });
  cyl(0.085, 0.04, graph, -1.46, 2.33, 0.22, fork);
  add(new THREE.SphereGeometry(0.07, 24, 14, 0, TAU, 0, Math.PI / 2), beaconMat, -1.46, 2.35, 0.22, fork).scale.y = 1.35;
  beaconGlow = glow(-1.46, 2.42, 0.22, 0.75, 0xffa020);
  cyl(0.012, 0.24, graph, -0.45, 1.62, 0.58, fork, 'z', 8); bx(0.05, 0.18, 0.11, graph, -0.45, 1.62, 0.7, fork, 0.025);
  // mast: twin channels, chrome rams, chains and hoses
  [-0.4, 0.4].forEach((z) => {
    bx(0.09, 2.5, 0.075, graph, -0.16, 1.45, z, fork); bx(0.035, 2.42, 0.03, shine, -0.108, 1.47, z, fork, 0.008);
    cyl(0.038, 1.25, gun, -0.245, 0.95, z * 0.72, fork); cyl(0.024, 1.1, shine, -0.245, 2.05, z * 0.72, fork); cyl(0.045, 0.07, graph, -0.245, 1.6, z * 0.72, fork);
    bx(0.012, 2.0, 0.035, matte, -0.2, 1.62, z * 0.36, fork, 0.004); cyl(0.07, 0.05, gun, -0.17, 2.62, z * 0.36, fork, 'z', 20);
  });
  [0.34, 1.5, 2.67].forEach((y) => bx(0.07, 0.085, 0.88, graph, -0.18, y, 0, fork, 0.015));
  tube([[[-0.27, 0.9, 0.12], [-0.5, 1.5, 0.12], [-0.27, 2.3, 0.12]]], 0.012, matte); tube([[[-0.27, 0.85, -0.12], [-0.46, 1.35, -0.12], [-0.27, 2.2, -0.12]]], 0.012, matte);
  // carriage, load guard and tapered forks
  [0.12, 0.6].forEach((y) => bx(0.07, 0.12, 0.92, graph, -0.07, y, 0, carriage, 0.015));
  bx(0.012, 0.04, 0.9, accent, -0.108, 0.6, 0, carriage, 0.004);
  [-0.44, -0.22, 0, 0.22, 0.44].forEach((z) => bx(0.03, 0.5, 0.025, graph, -0.065, 0.9, z, carriage, 0.008)); bx(0.045, 0.045, 0.94, graph, -0.065, 1.16, 0, carriage, 0.012);
  const tine = new THREE.Shape(); tine.moveTo(-0.045, 0.025); tine.lineTo(1.02, 0.025); tine.lineTo(1.13, 0.046); tine.lineTo(1.13, 0.058); tine.lineTo(0.03, 0.068); tine.lineTo(0.025, 0.66); tine.lineTo(-0.045, 0.66); tine.lineTo(-0.045, 0.025);
  const tineGeo = new THREE.ExtrudeGeometry(tine, { depth: 0.1, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }).translate(0, 0, -0.05);
  [-0.28, 0.28].forEach((z) => add(tineGeo, gun, 0, 0, z, carriage));
  // seat, controls and driver
  bx(0.36, 0.13, 0.46, matte, -1.38, 1.07, 0, fork, 0.06); bx(0.12, 0.52, 0.46, matte, -1.57, 1.34, 0, fork, 0.06).rotation.z = 0.12;
  limb([-0.6, 1.08, 0], [-0.82, 1.36, 0], 0.026, graph);
  add(new THREE.TorusGeometry(0.15, 0.022, 12, 36), matte, -0.84, 1.39, 0, fork).rotation.set(-Math.PI / 2, 0.55, 0, 'YXZ');
  [-0.3, -0.22].forEach((z) => { limb([-0.66, 1.1, z], [-0.74, 1.34, z], 0.01, shine); add(new THREE.SphereGeometry(0.026, 12, 10), accent, -0.745, 1.36, z, fork); });
  const vest = std(0xff5a12, 0, 0.55, { emissive: 0x3a1000 }), shirt = std(0x1c3556, 0, 0.8), pant = std(0x18202e, 0, 0.85), skin = std(0x9c6c4a, 0, 0.7), band = std(0xdfe8ee, 0.85, 0.2, { emissive: 0x26303a }), hat = coat(0xf6f7f9), boot = std(0x2a1b10, 0.1, 0.6);
  limb([-1.36, 1.24, 0], [-1.33, 1.55, 0], 0.17, vest);
  [1.33, 1.45].forEach((y) => add(new THREE.TorusGeometry(0.172, 0.012, 8, 36), band, -1.35 + (y - 1.33) * 0.1, y, 0, fork).rotation.x = Math.PI / 2);
  limb([-1.33, 1.68, 0], [-1.31, 1.75, 0], 0.055, skin);
  add(new THREE.SphereGeometry(0.115, 28, 20), skin, -1.29, 1.85, 0, fork);
  add(new THREE.SphereGeometry(0.135, 28, 14, 0, TAU, 0, Math.PI / 2), hat, -1.29, 1.885, 0, fork); cyl(0.158, 0.016, hat, -1.265, 1.89, 0, fork); add(new THREE.TorusGeometry(0.133, 0.008, 8, 36), accent, -1.29, 1.91, 0, fork).rotation.x = Math.PI / 2;
  [-1, 1].forEach((k) => {
    limb([-1.33, 1.6, k * 0.2], [-1.12, 1.36, k * 0.25], 0.058, shirt); limb([-1.12, 1.36, k * 0.25], [-0.87, 1.41, k * 0.14], 0.045, shirt); add(new THREE.SphereGeometry(0.045, 14, 12), skin, -0.84, 1.415, k * 0.135, fork);
    limb([-1.34, 1.17, k * 0.11], [-0.98, 1.22, k * 0.14], 0.082, pant); limb([-0.98, 1.22, k * 0.14], [-0.82, 1.02, k * 0.14], 0.065, pant); bx(0.2, 0.09, 0.12, boot, -0.77, 1.01, k * 0.14, fork, 0.04);
  });
}
fork.traverse((o) => { if (o.isMesh && !forkMats.includes(o.material)) forkMats.push(o.material); });

const ground = new THREE.Mesh(new THREE.PlaneGeometry(36, 12), new THREE.ShadowMaterial({ opacity: 0.46, depthWrite: false }));
ground.rotation.x = -Math.PI / 2; ground.position.set(3.6, 0.004, 0); ground.receiveShadow = true; ground.renderOrder = -1; scene.add(ground);

// ---------- animation
let W0 = 0, H0 = 0, prevT = 0, dist = 0, shadowP = -1, shadowW = 0;
const look = V(0, 0, 0);
window.truck3d = {
  ready: true,
  canvas: renderer.domElement,
  render({ W, H, cx, cy, bw, bh, p, t }) {
    const d = Math.min(devicePixelRatio || 1, 1.5), phone = W < 900;
    if (W !== W0 || H !== H0) { W0 = W; H0 = H; renderer.setPixelRatio(d); renderer.setSize(W, H, false); }
    const come = smooth(seg(p, 0.69, 0.724)), down = smooth(seg(p, 0.724, 0.732)), back = smooth(seg(p, 0.733, 0.752));
    const shut = smooth(seg(p, 0.751, 0.771)), lock = smooth(seg(p, 0.769, 0.777));
    const orbit = smooth(seg(p, 0.778, 0.803)), drive = smooth(seg(p, 0.787, 0.804)), leave = seg(p, 0.826, 0.858);

    // forklift and the last pallet
    const fx = p < 0.732 ? lerp(-5.25, -3.02, come) : lerp(-3.02, -5.1, back);
    const lift = p < 0.732 ? lerp(lerp(0.72, 1.45, smooth(come * 1.5)), 1.375, down) : lerp(1.36, 0.45, smooth(seg(back, 0.35, 1)));
    fork.position.x = fx;
    carriage.position.y = lift - 0.02;
    moving.position.set(p < 0.732 ? fx + 0.62 : -2.4, p < 0.732 ? lift : 1.375, 0.54);
    const gone = smooth(seg(p, 0.743, 0.752)), see = 1 - gone; fork.visible = gone < 1;
    forkMats.forEach((m) => { const fading = gone > 0 || m.alphaTest > 0; if (m.transparent !== fading) { m.transparent = fading; m.needsUpdate = true; } m.opacity = see; });
    forkWheels.forEach((w) => { w.g.rotation.z = -fx / w.r; });
    const flash = Math.pow(Math.max(0, Math.sin(t * 7)), 3);
    beaconMat.emissiveIntensity = 0.5 + flash * 2.4;
    forkGlows.forEach((g) => { g.material.opacity = see * (g === beaconGlow ? 0.15 + flash * 0.85 : 0.6); });
    // doors swing shut, then the handles drop into their catches
    doors.forEach(({ g, s }) => { g.rotation.y = s > 0 ? lerp(262, 0, shut) * RAD : lerp(-104, 0, shut) * RAD; });
    handles.forEach(({ h, s }) => { h.rotation.x = s * (1 - lock) * 0.85; });
    const open = shut < 0.995; stowed.forEach((g) => { g.visible = open; }); moving.visible = open; lamp.intensity = open ? 5 * (1 - shut) : 0;
    // driving
    const dt = clamp(t - prevT, 0, 0.1); prevT = t;
    const speed = drive * (3.4 + 5 * leave);
    dist += dt * speed;
    wheels.forEach((w) => { w.g.rotation.z = -dist / w.r; });
    roadTex.offset.x = (dist / 4) % 1;
    const bob = drive * (Math.sin(t * 13) * 0.006 + Math.sin(t * 7.3) * 0.004);
    cab.position.y = bob; box.position.y = bob * 0.6; doors.forEach(({ g }) => { g.position.y = 2.63 + bob * 0.6; });
    truck.position.x = leave * leave * 4.5;
    lampMat.emissiveIntensity = 0.25 + drive * 2.4; tail.emissiveIntensity = 0.5 + drive * 0.9;
    glows.forEach((s) => { s.material.opacity = drive * 0.9; }); beam.material.opacity = drive * 0.2;

    // the camera: close on the open doors, then round to the front
    const az = lerp(-54, phone ? 42 : 31, orbit) * RAD + Math.sin(t * 0.35) * 0.012, el = lerp(13.5, 10.5, orbit) * RAD;
    look.set(lerp(phone ? -1.7 : -2.25, phone ? 5.1 : 4.75, orbit), lerp(1.95, 1.9, orbit), 0);
    const vw = lerp(phone ? 7.6 : 8.5, phone ? 14.3 : 15.3, orbit), vh = lerp(4.25, 4.9, orbit);
    const R = 34;
    camera.position.set(look.x + Math.sin(az) * Math.cos(el) * R, look.y + Math.sin(el) * R, look.z + Math.cos(az) * Math.cos(el) * R);
    camera.lookAt(look);
    const perPx = Math.max(vw / bw, vh / bh);
    camera.aspect = W / H;
    camera.fov = 2 * Math.atan((H * perPx / 2) / R) / RAD;
    camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
    const lx = lerp(1.6, 4.35, orbit), place = (l, a, e, r) => { l.position.set(lx + Math.sin(a) * Math.cos(e) * r, Math.sin(e) * r, Math.cos(a) * Math.cos(e) * r); l.target.position.set(lx, 1, 0); };
    place(key, az + 0.55, 0.82, 19); place(rim, az + 2.5, 0.42, 18);
    // while the truck stands still the last shadow map is reused, which halves the drawing per frame
    if (drive > 0 || Math.abs(p - shadowP) > 1e-5 || W !== shadowW) { shadowP = p; shadowW = W; renderer.shadowMap.needsUpdate = true; }
    renderer.render(scene, camera);
  },
};
