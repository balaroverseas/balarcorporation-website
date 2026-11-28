// Live 3D corn for the first journey scene: every kernel is its own glossy 3D piece on a pitted cob,
// with veined husk leaves and silk. The kernels really fly off the cob as the visitor scrolls.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

let seed = 41; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const TAU = Math.PI * 2;

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const maxAniso = renderer.capabilities.getMaxAnisotropy();
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 50);
camera.position.set(0, 0.95, 7.7); camera.lookAt(0, 0.09, 0);

// photo-studio light: warm key from the right, cool rim from behind, very soft fill
scene.add(new THREE.HemisphereLight(0x8aa0c4, 0x241604, 0.16));
const key = new THREE.DirectionalLight(0xffeac0, 3.4); key.position.set(3.4, 2.2, 1.9); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.4, near: 0.5, far: 11 });
key.shadow.bias = -0.0006; key.shadow.normalBias = 0.012; key.shadow.radius = 4; scene.add(key);
const rim = new THREE.DirectionalLight(0xa9d2ff, 2.4); rim.position.set(-3.4, 1.4, -2.8); scene.add(rim);
const fill = new THREE.DirectionalLight(0xffd68a, 0.7); fill.position.set(-2.2, 0.2, 3.2); scene.add(fill);

const ear = new THREE.Group(), spin = new THREE.Group(), husk = new THREE.Group();
spin.add(husk); ear.add(spin); scene.add(ear);

// ---------- shape of the ear: radius along its axis
const YB = -1.04, YT = 1.14, RMAX = 0.43, COLS = 18;
const radius = (y) => {
  const s = clamp((y - YB) / (YT - YB));
  const base = s < 0.07 ? 0.86 + 0.14 * Math.sqrt(s / 0.07) : 1;
  const tip = s < 0.5 ? 1 : Math.sqrt(Math.max(0.05, 1 - Math.pow((s - 0.5) / 0.52, 2)));
  return RMAX * base * tip;
};

function canvasTex(w, h, draw, srgb = true) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; return t;
}

// ---------- kernels
function kernelGeometry() {
  let g = new THREE.BoxGeometry(1, 1, 1, 10, 10, 8);
  g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g);
  const p = g.attributes.position, col = new Float32Array(p.count * 3), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const len = Math.pow(Math.pow(Math.abs(v.x), 3.4) + Math.pow(Math.abs(v.y), 3.4) + Math.pow(Math.abs(v.z), 3.4), 1 / 3.4);
    v.multiplyScalar(0.5 / len);                                   // rounded cube
    const k = clamp(v.z + 0.5);                                    // 0 at the root, 1 at the crown
    const pinch = 0.74 + 0.26 * Math.sqrt(k);
    v.x *= pinch; v.y *= pinch;
    if (v.z > 0) v.z += 0.17 * Math.max(0, 1 - 3.2 * (v.x * v.x + (v.y + 0.04) * (v.y + 0.04)));   // domed crown
    if (v.z > 0.3) v.z -= 0.045 * Math.exp(-((v.x * v.x) * 30 + Math.pow(v.y - 0.2, 2) * 55));      // small dimple
    p.setXYZ(i, v.x, v.y, v.z);
    const crown = Math.pow(k, 1.25);
    col[i * 3] = 0.46 + 0.54 * crown; col[i * 3 + 1] = 0.34 + 0.66 * crown; col[i * 3 + 2] = 0.18 + 0.82 * crown;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
const kernelMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.18, specularColor: new THREE.Color(0xffe2a8),
  emissive: 0x3a2200, emissiveIntensity: 0.32, envMapIntensity: 0.26 });

const kernels = [];
{
  const dummy = new THREE.Object3D(), m = new THREE.Matrix4();
  for (let c = 0; c < COLS; c++) {
    let y = YB + 0.015 + rnd() * 0.05;
    const th = (c / COLS) * TAU + (rnd() - 0.5) * 0.035;
    while (y < YT - 0.03) {
      const R = radius(y), s = (y - YB) / (YT - YB);
      const h = 0.088 * (s > 0.72 ? 1 - (s - 0.72) * 1.2 : 1) * (0.94 + rnd() * 0.13);
      const w = (TAU * R / COLS) * (1.02 + rnd() * 0.05), d = 0.115 * (0.9 + rnd() * 0.2) * (0.75 + 0.25 * R / RMAX);
      const yc = y + h / 2, rc = radius(yc);
      const a = th + yc * 0.045 + Math.sin(yc * 5 + c) * 0.008;
      const slope = (radius(yc + 0.03) - radius(yc - 0.03)) / 0.06;
      const nOut = new THREE.Vector3(Math.cos(a), -slope, Math.sin(a)).normalize();
      const tan = new THREE.Vector3(Math.sin(a), 0, -Math.cos(a));
      const up = new THREE.Vector3().crossVectors(nOut, tan).normalize(); if (up.y < 0) up.negate();
      const right = new THREE.Vector3().crossVectors(up, nOut).normalize();
      m.makeBasis(right, up, nOut);
      dummy.quaternion.setFromRotationMatrix(m);
      dummy.rotateX((rnd() - 0.5) * 0.12); dummy.rotateZ((rnd() - 0.5) * 0.1);
      const pos = new THREE.Vector3(Math.cos(a) * (rc - d * 0.3), yc, Math.sin(a) * (rc - d * 0.3));
      kernels.push({ pos, q: dummy.quaternion.clone(), s: new THREE.Vector3(w, h * 1.06, d), n: nOut, r1: rnd(), r2: rnd(), r3: rnd(),
        axis: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), h: rnd(), tip: s });
      y += h * 0.985;
    }
  }
  // shuffled, so any prefix of the list is spread over the whole ear
  for (let i = kernels.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [kernels[i], kernels[j]] = [kernels[j], kernels[i]]; }
}
const kMesh = new THREE.InstancedMesh(kernelGeometry(), kernelMat, kernels.length);
kMesh.castShadow = kMesh.receiveShadow = true; kMesh.frustumCulled = false;
const colr = new THREE.Color();
kernels.forEach((k, i) => {
  colr.setHSL(0.117 + (k.h - 0.5) * 0.022 + (k.tip > 0.9 ? 0.01 : 0), 1.0, 0.455 + (k.r2 - 0.5) * 0.085 + (k.tip > 0.92 ? 0.08 : 0), THREE.SRGBColorSpace);
  kMesh.setColorAt(i, colr);
});
spin.add(kMesh);

// ---------- cob core: the tan, pitted cob, built from 42 pieces so that it can break apart
const cobTex = (bump) => canvasTex(1024, 1024, (c, w, h) => {
  c.fillStyle = bump ? '#9a9a9a' : '#c99a5c'; c.fillRect(0, 0, w, h);
  const rows = 26, cw = w / COLS, ch = h / rows;
  for (let i = 0; i < COLS; i++) for (let j = -1; j <= rows; j++) {
    const x = (i + 0.5) * cw + (rnd() - 0.5) * 4, y = (j + 0.5 + (i % 2) * 0.5) * ch + (rnd() - 0.5) * 4;
    const g = c.createRadialGradient(x, y, 2, x, y, Math.min(cw, ch) * 0.62);
    if (bump) { g.addColorStop(0, '#101010'); g.addColorStop(0.6, '#555'); g.addColorStop(0.85, '#f0f0f0'); g.addColorStop(1, 'rgba(150,150,150,0)'); }
    else { g.addColorStop(0, '#6d4220'); g.addColorStop(0.55, '#a8733a'); g.addColorStop(0.84, '#ecd2a0'); g.addColorStop(1, 'rgba(201,154,92,0)'); }
    c.fillStyle = g; c.beginPath(); c.ellipse(x, y, cw * 0.55, ch * 0.55, 0, 0, TAU); c.fill();
  }
  for (let i = 0; i < 5000; i++) { c.fillStyle = bump ? (rnd() < 0.5 ? 'rgba(255,255,255,.18)' : 'rgba(0,0,0,.18)') : (rnd() < 0.5 ? 'rgba(255,232,190,.22)' : 'rgba(90,50,20,.2)'); c.fillRect(rnd() * w, rnd() * h, 2, 2 + rnd() * 3); }
}, !bump);
const pithTex = canvasTex(512, 512, (c, w, h) => {
  c.fillStyle = '#e3c58d'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { const r = rnd(); c.fillStyle = r < 0.4 ? 'rgba(255,240,205,.5)' : r < 0.75 ? 'rgba(186,140,76,.4)' : 'rgba(120,82,40,.35)'; c.beginPath(); c.arc(rnd() * w, rnd() * h, 0.6 + rnd() * 3.2, 0, TAU); c.fill(); }
});
const shellMat = new THREE.MeshStandardMaterial({ map: cobTex(false), bumpMap: cobTex(true), bumpScale: 3.2, roughness: 0.85, envMapIntensity: 0.35, side: THREE.DoubleSide });
const pithMat = new THREE.MeshStandardMaterial({ map: pithTex, bumpMap: pithTex, bumpScale: 3, roughness: 0.95, envMapIntensity: 0.3, side: THREE.DoubleSide, flatShading: true });
const coreR = (y) => Math.max(0.012, (radius(y) - 0.075) * (y > YT - 0.12 ? clamp((YT + 0.02 - y) / 0.14, 0.1, 1) : 1));
function wedge(y0, y1, a0, a1) {
  const NY = 7, NA = 8, pos = [], uvs = [], groups = [];
  const P = (y, a, inner) => {                              // jagged edges: noise depends only on position, so neighbours fit
    const yy = y + 0.04 * Math.sin(a * 7 + y * 4) * (y > YB + 0.01 && y < YT - 0.01 ? 1 : 0), aa = a + 0.09 * Math.sin(y * 13 + a * 2);
    const R = coreR(yy), r = inner ? R * (0.3 + 0.12 * Math.sin(aa * 5 + yy * 9)) : R;
    return [Math.cos(aa) * r, yy, Math.sin(aa) * r];
  };
  const quad = (A, B, C, D, ua, ub, uc, ud) => { pos.push(...A, ...B, ...C, ...A, ...C, ...D); uvs.push(...ua, ...ub, ...uc, ...ua, ...uc, ...ud); };
  const U = (y, a) => [(a / TAU), (y - YB) / (YT - YB)];
  for (let i = 0; i < NY; i++) for (let j = 0; j < NA; j++) {
    const ya = y0 + (y1 - y0) * i / NY, yb = y0 + (y1 - y0) * (i + 1) / NY, aa = a0 + (a1 - a0) * j / NA, ab = a0 + (a1 - a0) * (j + 1) / NA;
    quad(P(ya, aa), P(yb, aa), P(yb, ab), P(ya, ab), U(ya, aa), U(yb, aa), U(yb, ab), U(ya, ab));
  }
  const outer = pos.length / 3;
  for (let i = 0; i < NY; i++) for (let j = 0; j < NA; j++) {            // inner face
    const ya = y0 + (y1 - y0) * i / NY, yb = y0 + (y1 - y0) * (i + 1) / NY, aa = a0 + (a1 - a0) * j / NA, ab = a0 + (a1 - a0) * (j + 1) / NA;
    quad(P(ya, aa, 1), P(ya, ab, 1), P(yb, ab, 1), P(yb, aa, 1), [j / NA, i / NY], [(j + 1) / NA, i / NY], [(j + 1) / NA, (i + 1) / NY], [j / NA, (i + 1) / NY]);
  }
  [a0, a1].forEach((a) => { for (let i = 0; i < NY; i++) { const ya = y0 + (y1 - y0) * i / NY, yb = y0 + (y1 - y0) * (i + 1) / NY; quad(P(ya, a, 1), P(yb, a, 1), P(yb, a), P(ya, a), [0, i / NY], [0, (i + 1) / NY], [0.6, (i + 1) / NY], [0.6, i / NY]); } });
  [y0, y1].forEach((y) => { for (let j = 0; j < NA; j++) { const aa = a0 + (a1 - a0) * j / NA, ab = a0 + (a1 - a0) * (j + 1) / NA; quad(P(y, aa, 1), P(y, aa), P(y, ab), P(y, ab, 1), [j / NA, 0], [j / NA, 0.6], [(j + 1) / NA, 0.6], [(j + 1) / NA, 0]); } });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.addGroup(0, outer, 0); g.addGroup(outer, pos.length / 3 - outer, 1); g.computeVertexNormals();
  return g;
}
const wedges = [];
{
  const BANDS = 7, SECT = 6;
  for (let b = 0; b < BANDS; b++) for (let s = 0; s < SECT; s++) {
    const y0 = YB + (YT - YB) * b / BANDS, y1 = YB + (YT - YB) * (b + 1) / BANDS, off = (b % 2) * 0.5;
    const a0 = (s + off) / SECT * TAU, a1 = (s + 1 + off) / SECT * TAU, g = wedge(y0, y1, a0, a1);
    g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()); g.translate(-c.x, -c.y, -c.z);
    const m = new THREE.Mesh(g, [shellMat, pithMat]); m.position.copy(c); m.castShadow = m.receiveShadow = true; spin.add(m);
    wedges.push({ m, c, d: rnd() * 0.5 + (1 - b / (BANDS - 1)) * 0.5, axis: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), turn: 1 + rnd() * 2.5 });
  }
}
const stalk = new THREE.Mesh(new THREE.CylinderGeometry(radius(YB) * 0.72, 0.13, 0.3, 28), new THREE.MeshStandardMaterial({ color: 0x9a9a52, roughness: 0.9 }));
stalk.position.y = YB - 0.15; stalk.castShadow = stalk.receiveShadow = true; husk.add(stalk);

// ---------- granules: irregular crushed pieces that fall from the breaking cob into a heap
const FLOOR = -1.24, HEAPR = 1.2, HEAPH = 0.9;
const NG = innerWidth < 900 ? 1100 : 2200;
function chunkGeometry() {
  let g = new THREE.IcosahedronGeometry(1, 1); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g);
  const p = g.attributes.position, v = new THREE.Vector3(), sx = 0.8 + rnd() * 0.5, sy = 0.55 + rnd() * 0.45, sz = 0.8 + rnd() * 0.4;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).multiplyScalar(0.68 + rnd() * 0.62); p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz); const k = 0.72 + rnd() * 0.28; col[i * 3] = k; col[i * 3 + 1] = k * (0.94 + rnd() * 0.06); col[i * 3 + 2] = k * (0.82 + rnd() * 0.18); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
const gritMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, flatShading: true, emissive: 0x2a1600, emissiveIntensity: 0.35, envMapIntensity: 0.35 });
const gritMeshes = Array.from({ length: 5 }, () => { const m = new THREE.InstancedMesh(chunkGeometry(), gritMat, Math.ceil(NG / 5)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; });
const grains = Array.from({ length: Math.ceil(NG / 5) * 5 }, (_, i) => {
  const w = wedges[i % wedges.length], rr = Math.pow(rnd(), 0.62) * HEAPR, a = rnd() * TAU;
  const top = HEAPH * Math.pow(Math.max(0, 1 - rr / HEAPR), 1.05);
  const size = (i % 11 === 0 ? 0.052 : 0.026) + rnd() * 0.022;
  const from = w.c.clone().add(new THREE.Vector3((rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.26, (rnd() - 0.5) * 0.3));
  const to = new THREE.Vector3(Math.cos(a) * rr, FLOOR + top * (0.86 + rnd() * 0.18) + size * 0.5, Math.sin(a) * rr * 0.82);
  const col = new THREE.Color().setHSL(0.103 + (rnd() - 0.5) * 0.028, 0.74 + rnd() * 0.22, 0.43 + rnd() * 0.22, THREE.SRGBColorSpace);
  gritMeshes[i % 5].setColorAt(Math.floor(i / 5), col);
  return { from, to, size, t0: 0.236 + w.d * 0.036 + rnd() * 0.016, dur: 0.036 + rnd() * 0.026, lift: rnd() * 0.45, q: new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6), spin: (rnd() - 0.5) * 9 };
});
// solid bed under the loose grains, and a ground that only shows shadows
const bed = new THREE.Mesh(new THREE.LatheGeometry(Array.from({ length: 24 }, (_, i) => { const r = (i / 23) * HEAPR * 0.98; return new THREE.Vector2(Math.max(0.001, HEAPR * 0.98 - r), HEAPH * 0.86 * Math.pow(Math.max(0, r / (HEAPR * 0.98)), 1.05)); }), 64),
  new THREE.MeshStandardMaterial({ color: 0x7a4c14, roughness: 1, flatShading: true, side: THREE.DoubleSide, transparent: true }));
bed.position.y = FLOOR; bed.receiveShadow = true; scene.add(bed);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), new THREE.ShadowMaterial({ opacity: 0 }));
ground.rotation.x = -Math.PI / 2; ground.position.y = FLOOR - 0.005; ground.receiveShadow = true; scene.add(ground);

// ---------- husk leaves
const leafTex = (inner) => canvasTex(512, 1024, (c, w, h) => {
  const g = c.createLinearGradient(0, h, 0, 0);            // canvas bottom = leaf base
  if (inner) { g.addColorStop(0, '#d6cd85'); g.addColorStop(0.4, '#a9bb52'); g.addColorStop(1, '#6f8c2c'); }
  else { g.addColorStop(0, '#b3bd62'); g.addColorStop(0.35, '#6f8d2b'); g.addColorStop(1, '#3d5a18'); }
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 3 + rnd() * 8) {
    const light = rnd() < 0.55; c.strokeStyle = light ? `rgba(246,244,190,${0.12 + rnd() * 0.4})` : `rgba(52,74,16,${0.08 + rnd() * 0.28})`; c.lineWidth = 0.6 + rnd() * 2.4;
    c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + (rnd() - 0.5) * 18, h * 0.33, x + (rnd() - 0.5) * 18, h * 0.66, x + (rnd() - 0.5) * 10, h); c.stroke();
  }
  for (let i = 0; i < 70; i++) { const x = rnd() * w, y = rnd() * h * 0.45, r = 6 + rnd() * 26, s = c.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, `rgba(150,120,50,${rnd() * 0.22})`); s.addColorStop(1, 'rgba(150,120,50,0)'); c.fillStyle = s; c.fillRect(x - r, y - r, r * 2, r * 2); }
  [0, w].forEach((x) => { const e = c.createLinearGradient(x, 0, x ? x - 40 : 40, 0); e.addColorStop(0, 'rgba(228,214,150,.75)'); e.addColorStop(1, 'rgba(228,214,150,0)'); c.fillStyle = e; c.fillRect(x ? x - 40 : 0, 0, 40, h); });
});
const leafOuter = leafTex(false), leafInner = leafTex(true);
function leaf({ a, len, up, out, droop, wide, y0 = YB - 0.06, cup = 0.5, twist = 0, curl = 0, tex }) {
  const NU = 60, NV = 18, pos = [], uvs = [], idx = [];
  for (let i = 0; i <= NU; i++) {
    const u = i / NU;
    const r = 0.17 + radius(YB + 0.2) * 0.78 * Math.min(1, u * 4) + out * Math.pow(u, 2.1);
    const y = y0 + len * (up * u - droop * u * u * u) + curl * Math.sin(Math.max(0, u - 0.6) * Math.PI * 2) * 0.22;
    const half = wide * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.78 + 0.2)), 0.8) * (1 - Math.pow(u, 5) * 0.94);
    for (let j = 0; j <= NV; j++) {
      const v = (j / NV) * 2 - 1;
      const ang = a + (v * half) / Math.max(r, 0.34) + twist * u * u + Math.sin(u * 7 + a * 3) * 0.03 * u;
      const rr = r + cup * v * v * half * (0.25 + u * 0.75) - Math.abs(Math.sin(v * 9)) * 0.004 + Math.sin(u * 17 + v * 4) * 0.012 * u * Math.abs(v);
      const yy = y + Math.sin(u * 11 + v * 5 + a) * 0.016 * u;
      pos.push(Math.cos(ang) * rr, yy, Math.sin(ang) * rr); uvs.push(j / NV, u);
    }
  }
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const k = i * (NV + 1) + j; idx.push(k, k + NV + 1, k + 1, k + 1, k + NV + 1, k + NV + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 1.6, side: THREE.DoubleSide, roughness: 0.68, emissive: 0x121a04, emissiveIntensity: 0.35, envMapIntensity: 0.18 });
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; husk.add(m); return m;
}
// angles: +PI/2 faces the camera at yaw 0
leaf({ a: -0.55, len: 1.95, up: 1.0, out: 0.34, droop: 0.06, wide: 0.46, cup: 0.25, twist: -0.25, curl: 0.2, tex: leafInner });
leaf({ a: -2.2, len: 1.65, up: 0.98, out: 0.62, droop: 0.22, wide: 0.42, cup: 0.45, twist: 0.35, tex: leafOuter });
leaf({ a: 0.12, len: 1.75, up: 0.6, out: 1.05, droop: 0.12, wide: 0.26, cup: 0.8, twist: 0.12, curl: 0.3, tex: leafInner });
leaf({ a: 2.9, len: 1.5, up: 0.72, out: 0.98, droop: 0.55, wide: 0.27, cup: 0.7, twist: -0.3, tex: leafOuter });
leaf({ a: 2.15, len: 1.2, up: 0.42, out: 1.05, droop: 0.42, wide: 0.24, cup: 0.9, twist: 0.45, curl: -0.4, tex: leafInner });
leaf({ a: 0.92, len: 0.95, up: 0.4, out: 0.8, droop: 0.34, wide: 0.22, cup: 0.9, twist: -0.4, curl: 0.35, tex: leafOuter });
leaf({ a: -1.4, len: 1.1, up: 0.55, out: 0.75, droop: 0.38, wide: 0.34, cup: 0.5, twist: 0.2, tex: leafOuter });
// short bracts wrapped round the base
for (let i = 0; i < 6; i++) leaf({ a: i / 6 * TAU + 0.3, len: 0.5 + rnd() * 0.18, up: 0.9, out: 0.06, droop: 0.02, wide: 0.3, cup: 0.08, y0: YB - 0.1, tex: leafInner });
// silk threads
const silk = new THREE.Group(); spin.add(silk);
{
  const silkMat = new THREE.MeshStandardMaterial({ color: 0xd9b977, roughness: 0.55, emissive: 0x2a1a05, emissiveIntensity: 0.6 });
  for (let i = 0; i < 70; i++) {
    const a = rnd() * TAU, y = YT - 0.08 + rnd() * 0.07, r = radius(y) * rnd() * 0.5, L = 0.12 + rnd() * 0.3;
    const p0 = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    const p1 = p0.clone().add(new THREE.Vector3(Math.cos(a) * L * 0.3 + (rnd() - 0.5) * 0.12, L * 0.75, Math.sin(a) * L * 0.3 + (rnd() - 0.5) * 0.12));
    const p2 = p1.clone().add(new THREE.Vector3((rnd() - 0.4) * 0.28, (rnd() - 0.25) * 0.18, (rnd() - 0.5) * 0.28));
    silk.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p0, p1, p2), 14, 0.0022, 4), silkMat));
  }
}

// ---------- animation (everything is a pure function of the journey progress p, so scrolling back works)
const dummy = new THREE.Object3D(), tmp = new THREE.Vector3(), turn = new THREE.Quaternion();
const out = (t) => 1 - (1 - t) * (1 - t);
const burstOf = (i, p) => { const k = kernels[i % kernels.length]; return seg(p, 0.088 + k.r1 * 0.082, 0.168 + k.r1 * 0.082); };
let lastP = -1, W0 = 0, H0 = 0, S0 = 0;
function place(p) {
  if (Math.abs(p - lastP) < 1e-5) return; lastP = p;
  // 1. kernels pop off, tumble and fall out of the picture
  kernels.forEach((k, i) => {
    const t = burstOf(i, p), shrink = 1 - ease(seg(t, 0.7, 1));
    dummy.position.copy(k.pos).addScaledVector(k.n, t * (0.9 + k.r2 * 1.5));
    dummy.position.y += t * (0.25 + k.r3 * 0.75) - t * t * (3.2 + k.r2 * 1.2);
    dummy.quaternion.copy(k.q);
    if (t > 0) dummy.quaternion.premultiply(turn.setFromAxisAngle(k.axis, t * (2.5 + k.r3 * 5)));
    dummy.scale.copy(k.s).multiplyScalar(shrink);
    dummy.updateMatrix(); kMesh.setMatrixAt(i, dummy.matrix);
  });
  kMesh.instanceMatrix.needsUpdate = true; kMesh.visible = p < 0.262;
  // 2. husk and silk slide away, leaving the bare cob
  const away = ease(seg(p, 0.155, 0.215));
  husk.position.y = -away * away * 4.2; husk.visible = away < 1;
  silk.visible = p < 0.13;
  // 3. the cob cracks, comes apart and crumbles
  wedges.forEach((w) => {
    const crack = seg(p, 0.218, 0.236), t = seg(p, 0.234 + w.d * 0.036, 0.27 + w.d * 0.036);
    const radial = tmp.set(w.c.x, 0, w.c.z).normalize();
    w.m.position.copy(w.c).addScaledVector(radial, ease(crack) * 0.035 + out(t) * 0.42);
    w.m.position.y += ease(crack) * (w.c.y) * 0.03 - t * t * Math.max(0, w.c.y - FLOOR - 0.35);
    w.m.quaternion.setFromAxisAngle(w.axis, t * w.turn);
    const s = 1 - ease(seg(t, 0.25, 0.95)); w.m.scale.setScalar(s); w.m.visible = s > 0.01;
  });
  // 4. granules fall and pile up
  grains.forEach((g, i) => {
    const t = seg(p, g.t0, g.t0 + g.dur);
    if (t <= 0) dummy.scale.setScalar(0);
    else {
      dummy.position.lerpVectors(g.from, g.to, out(t));
      dummy.position.y = g.from.y + (g.to.y - g.from.y) * t * t + Math.sin(Math.PI * t) * g.lift * (1 - t);
      dummy.rotation.set(g.q.x + g.spin * out(t), g.q.y + g.spin * out(t) * 0.6, g.q.z);
      dummy.scale.setScalar(g.size * ease(seg(t, 0, 0.22)));
    }
    dummy.updateMatrix(); gritMeshes[i % 5].setMatrixAt(Math.floor(i / 5), dummy.matrix);
  });
  gritMeshes.forEach((m) => { m.instanceMatrix.needsUpdate = true; m.visible = p > 0.235; });
  const heap = ease(seg(p, 0.27, 0.32)); bed.visible = heap > 0.05; bed.material.opacity = seg(heap, 0.1, 0.7); bed.scale.set(0.22 + 0.58 * heap, Math.max(0.02, heap * 0.92), 0.82 * (0.22 + 0.58 * heap));
  ground.material.opacity = 0.3 * seg(p, 0.22, 0.29);
  const close = ease(seg(p, 0.16, 0.225)) * (1 - ease(seg(p, 0.235, 0.27)));
  ear.scale.setScalar(1 + close * 0.1);
}

window.corn3d = {
  ready: true,
  count: grains.length,
  canvas: renderer.domElement,
  // draws the whole stage (W x H css px); the ear is centred on (cx, cy) as if in a square of `side` px
  render({ W, H, cx, cy, side, yaw, lean, p }) {
    const d = Math.min(devicePixelRatio || 1, 1.5);
    if (W !== W0 || H !== H0) { W0 = W; H0 = H; renderer.setPixelRatio(d); renderer.setSize(W, H, false); }
    camera.aspect = W / H;
    camera.fov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(12)) * H / side) * 180 / Math.PI;
    camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
    place(p);
    spin.rotation.y = yaw; ear.rotation.z = lean;
    renderer.render(scene, camera);
  },
  // where granule i lies in the heap, 0..1 of the stage
  point(i) {
    tmp.copy(grains[(i * 7) % grains.length].to).project(camera);
    return [(tmp.x + 1) / 2, (1 - tmp.y) / 2];
  },
};
