// Company home, packing step: a pressed and strapped bale of empty jute sacks, beside the filled bag.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { cloths, noise } from './jute3d.js?v=10';

let seed = 531; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const maxAniso = renderer.capabilities.getMaxAnisotropy();
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 60);
const LOOK = V(0, 0.55, 0);
camera.position.set(0, 3.0, 8.2); camera.lookAt(LOOK);
scene.add(new THREE.HemisphereLight(0xaec8ee, 0x241a10, 0.55));
const key = new THREE.DirectionalLight(0xfff0d8, 2.5); key.position.set(3.5, 5, 4); key.castShadow = true;
key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 1, far: 14 }); key.shadow.normalBias = 0.02; scene.add(key);
const rim = new THREE.DirectionalLight(0x8fc2ff, 2.1); rim.position.set(-4, 2.5, -3); scene.add(rim);

const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; return t; };
const shade = (m) => { m.castShadow = m.receiveShadow = true; return m; };
const add = (geo, mat, x, y, z, parent) => { const m = shade(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); parent.add(m); return m; };
const cloth = cloths();
const fabric = (b, extra = {}) => new THREE.MeshPhysicalMaterial({ map: tex(b.col), normalMap: tex(b.nor, false), roughness: 0.94, envMapIntensity: 0.42, sheen: 0.35, sheenRoughness: 0.8, sheenColor: new THREE.Color(0xc79a62), ...extra });

const bale = new THREE.Group(); scene.add(bale);

// a low wooden pallet
const wood = new THREE.MeshStandardMaterial({ color: 0x9a7348, roughness: 0.85 });
[-0.36, -0.12, 0.12, 0.36].forEach((z) => add(new THREE.BoxGeometry(1.5, 0.035, 0.18), wood, 0, 0.152, z, bale));
[-0.66, 0, 0.66].forEach((x) => { add(new THREE.BoxGeometry(0.13, 0.09, 0.94), wood, x, 0.09, 0, bale); add(new THREE.BoxGeometry(0.16, 0.025, 0.94), wood, x, 0.03, 0, bale); });

// many folded sacks squeezed into one block; the straps pull the cloth in
const W = 1.3, D = 0.86, TH = 0.046, N = 19, BASE = 0.17, STRAPS = [-0.43, 0.43];
const squeeze = (x) => STRAPS.reduce((s, at) => s + Math.exp(-Math.pow((x - at) / 0.055, 2)), 0);
const side = fabric(cloth.edge, { vertexColors: true }), face = fabric(cloth.flat, { vertexColors: true });
const hairs = [], tint = [];
for (let n = 0; n < N; n++) {
  const wide = W * (0.97 + rnd() * 0.05), deep = D * (0.96 + rnd() * 0.06), ph = rnd() * 40, up = n / (N - 1), g = new THREE.BoxGeometry(wide, TH, deep, 56, 2, 30), p = g.attributes.position, col = [];
  const y0 = BASE + TH * 0.5 + n * TH * 0.93, ox = (rnd() - 0.5) * 0.03, oz = (rnd() - 0.5) * 0.026;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ex = Math.abs(x) / (wide / 2), ez = Math.abs(z) / (deep / 2), s = squeeze(x + ox);
    const pinch = 1 - 0.55 * Math.pow(ex, 10) - 0.45 * Math.pow(ez, 10), belly = 1 + 0.035 * Math.sin(Math.PI * up) * (1 - s) - 0.025 * s;
    const dome = n === N - 1 && y > 0 ? 0.03 * (1 - s) * (1 - ez * ez) - 0.012 * s : 0;
    p.setXYZ(i, (x + 0.014 * noise(z * 11 + ph, y * 30, 3) * Math.pow(ex, 6) * Math.sign(x)) * belly, y * Math.max(0.25, pinch) + 0.006 * noise(x * 8 + ph, z * 8, 1) + dome, (z + 0.012 * noise(x * 9, ph, 4) * Math.pow(ez, 6) * Math.sign(z)) * belly);
    const light = (y > 0 ? 1 - 0.2 * Math.max(Math.pow(ex, 14), Math.pow(ez, 14)) : 0.62) * (1 - 0.22 * Math.min(1, s)) * (0.9 + 0.1 * Math.sin(n * 2.4));
    col.push(light, light, light);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  add(g, [side, side, face, side, side, side], ox, y0, oz, bale);
  // loose threads round the cut edges
  for (let i = 0; i < 90; i++) {
    const t = rnd() - 0.5, end = i % 4, sx = end < 2 ? (end ? 1 : -1) : 0, sz = end < 2 ? 0 : (end === 2 ? 1 : -1);
    const a = V(ox + (sx ? sx * wide * 0.5 : t * wide), y0 + (rnd() - 0.5) * TH * 0.5, oz + (sz ? sz * deep * 0.5 : t * deep));
    const b = a.clone().add(V(sx * 0.016 + (rnd() - 0.5) * 0.018, (rnd() - 0.65) * 0.018, sz * 0.016 + (rnd() - 0.5) * 0.018));
    const lit = 0.55 + rnd() * 0.45, c = new THREE.Color().setRGB(0.78 * lit, 0.6 * lit, 0.38 * lit, THREE.SRGBColorSpace);
    hairs.push(a.x, a.y, a.z, b.x, b.y, b.z); tint.push(c.r, c.g, c.b, c.r, c.g, c.b);
  }
}
const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(hairs, 3)); fg.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
bale.add(new THREE.LineSegments(fg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false })));

// steel hoops
const steel = new THREE.MeshStandardMaterial({ color: 0x77838d, metalness: 0.85, roughness: 0.38 });
const top = BASE + N * TH * 0.93 + 0.012, front = D / 2 + 0.014;
STRAPS.forEach((x) => {
  add(new THREE.BoxGeometry(0.055, 0.007, front * 2), steel, x, top, 0, bale);
  [-1, 1].forEach((s) => add(new THREE.BoxGeometry(0.055, top - BASE + 0.007, 0.007), steel, x, (top + BASE) / 2, s * front, bale));
  add(new THREE.BoxGeometry(0.075, 0.05, 0.016), steel, x, BASE + (top - BASE) * 0.7, front + 0.004, bale);
});

// the printed cloth sewn on the front
const label = document.createElement('canvas'); label.width = 640; label.height = 420;
{
  const c = label.getContext('2d'); c.drawImage(cloth.flat.col, 0, 0, 640, 420);
  c.fillStyle = 'rgba(255,238,205,.35)'; c.fillRect(0, 0, 640, 420);
  c.textAlign = 'center'; c.fillStyle = '#122234'; c.font = '800 104px Arial'; c.fillText('BALAR', 320, 130); c.font = '800 34px Arial'; c.fillText('C O R P O R A T I O N', 320, 180);
  c.fillStyle = '#96122a'; c.fillRect(130, 205, 380, 10); c.fillStyle = '#122234'; c.font = '800 68px Arial'; c.fillText('JUTE SACKS', 320, 300); c.font = '800 38px Arial'; c.fillText('MADE IN INDIA', 320, 365);
  c.strokeStyle = 'rgba(120,34,38,.9)'; c.lineWidth = 6; c.setLineDash([20, 13]); c.strokeRect(14, 14, 612, 392);
}
const patch = new THREE.PlaneGeometry(0.66, 0.43, 24, 16), pp = patch.attributes.position;
for (let i = 0; i < pp.count; i++) pp.setZ(i, 0.012 * noise(pp.getX(i) * 7, pp.getY(i) * 7, 2) + 0.012 * (1 - Math.pow(pp.getX(i) / 0.33, 2)));
patch.computeVertexNormals();
add(patch, new THREE.MeshStandardMaterial({ map: tex(label), roughness: 0.92, envMapIntensity: 0.4 }), 0, BASE + (top - BASE) * 0.5, D / 2 + 0.028, bale);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 6), new THREE.ShadowMaterial({ opacity: 0.42 }));
floor.rotation.x = -Math.PI / 2; floor.position.y = -0.002; floor.receiveShadow = true; scene.add(floor);

let W0 = 0, H0 = 0;
window.bale3d = {
  ready: true,
  canvas: renderer.domElement,
  render({ W, H, cx, cy, bw, bh, t }) {
    const d = Math.min(devicePixelRatio || 1, 1.5);
    if (W !== W0 || H !== H0) { W0 = W; H0 = H; renderer.setPixelRatio(d); renderer.setSize(W, H, false); }
    bale.rotation.y = -0.42 + Math.sin(t * 0.5) * 0.09;
    const perPx = Math.max(2.0 / bw, 1.55 / bh);
    camera.aspect = W / H;
    camera.fov = 2 * Math.atan((H * perPx / 2) / camera.position.distanceTo(LOOK)) * 180 / Math.PI;
    camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
    renderer.render(scene, camera);
  },
};
