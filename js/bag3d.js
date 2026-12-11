// Step 4 as a real 3D scene: a woven 25 kg sack on a weighing scale is filled from a spout,
// the scale counts up, the mouth closes and a red thread stitches it shut.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

let seed = 131; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const maxAniso = renderer.capabilities.getMaxAnisotropy();
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
const LOOK = V(0.06, 0.12, 0);
camera.position.set(0.5, 1.35, 7.4); camera.lookAt(LOOK);

scene.add(new THREE.HemisphereLight(0xa9c2e2, 0x2a1d0e, 0.35));
const key = new THREE.DirectionalLight(0xfff0d8, 2.5); key.position.set(3.2, 3.4, 3.0); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 0.5, far: 13 });
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; scene.add(key);
const rim = new THREE.DirectionalLight(0x9cc8ff, 2.0); rim.position.set(-4, 2, -2.6); scene.add(rim);
const fill = new THREE.DirectionalLight(0xffe6c4, 0.45); fill.position.set(-2.4, 0.4, 3.5); scene.add(fill);

const world = new THREE.Group(); scene.add(world);
const steel = new THREE.MeshStandardMaterial({ color: 0xd3dbe2, metalness: 0.9, roughness: 0.34, envMapIntensity: 1.0 });
const steelDark = new THREE.MeshStandardMaterial({ color: 0x56646f, metalness: 0.85, roughness: 0.45 });
const paint = new THREE.MeshStandardMaterial({ color: 0x1d4568, metalness: 0.35, roughness: 0.45 });
const add = (geo, mat, pos, parent = world) => { const m = new THREE.Mesh(geo, mat); m.position.copy(pos); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
const box = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.2, h / 2.2, d / 2.2));

// ---------- weighing scale with a live display
const BASE = -1.2;                                   // top of the platform
add(box(2.0, 0.1, 1.3, 0.03), steel, V(0, BASE - 0.05, 0));
add(box(1.86, 0.15, 1.16, 0.04), paint, V(0, BASE - 0.175, 0));
[[-0.8, -0.46], [0.8, -0.46], [-0.8, 0.46], [0.8, 0.46]].forEach(([x, z]) => add(new THREE.CylinderGeometry(0.07, 0.09, 0.09, 20), steelDark, V(x, BASE - 0.29, z)));
add(new THREE.CylinderGeometry(0.035, 0.035, 0.78, 16), steel, V(1.34, BASE + 0.14, 0.42));
add(box(0.5, 0.06, 0.09), steelDark, V(1.12, BASE - 0.2, 0.42));
const lcd = document.createElement('canvas'); lcd.width = 512; lcd.height = 256;
const lcdTex = new THREE.CanvasTexture(lcd); lcdTex.colorSpace = THREE.SRGBColorSpace; lcdTex.anisotropy = maxAniso;
const head = new THREE.Group(); head.position.set(1.34, BASE + 0.72, 0.45); head.rotation.set(-0.12, -0.22, 0); world.add(head);
add(box(0.84, 0.46, 0.14, 0.05), steelDark, V(0, 0, 0), head);
const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.37), new THREE.MeshBasicMaterial({ map: lcdTex, toneMapped: false })); screen.position.z = 0.074; head.add(screen);
let shownKg = -1;
function drawKg(kg) {
  const v = Math.round(kg * 10); if (v === shownKg) return; shownKg = v;
  const c = lcd.getContext('2d'), done = v >= 12000;
  c.fillStyle = '#04140c'; c.fillRect(0, 0, 512, 256);
  c.fillStyle = 'rgba(120,255,180,.5)'; c.font = '700 34px Manrope,Arial'; c.textAlign = 'left'; c.fillText('NET WEIGHT', 28, 52);
  c.textAlign = 'right'; c.fillStyle = done ? '#8dffc0' : '#5ff0a4'; c.font = '800 138px Manrope,Arial'; c.fillText((v / 10).toFixed(1), 396, 196);
  c.font = '800 56px Manrope,Arial'; c.fillText('kg', 486, 196);
  if (done) { c.fillStyle = '#8dffc0'; c.beginPath(); c.arc(470, 42, 15, 0, TAU); c.fill(); }
  lcdTex.needsUpdate = true;
}

// ---------- the woven sack: texture (weave + print)
const TW = 2048, TH = 2048;
const weaveCv = document.createElement('canvas'); weaveCv.width = TW; weaveCv.height = TH;
const bumpCv = document.createElement('canvas'); bumpCv.width = TW; bumpCv.height = TH;
{
  const c = weaveCv.getContext('2d'), b = bumpCv.getContext('2d');
  c.fillStyle = '#d9d4c6'; c.fillRect(0, 0, TW, TH); b.fillStyle = '#404040'; b.fillRect(0, 0, TW, TH);
  const cw = 13, ch = 11;                                   // woven tapes, over and under
  for (let y = 0; y < TH; y += ch) for (let x = 0; x < TW; x += cw) {
    const over = ((x / cw) + (y / ch)) % 2 === 0, tone = 222 + rnd() * 24 | 0;
    c.fillStyle = `rgb(${tone},${tone - 4},${tone - 17})`;
    if (over) c.fillRect(x, y + 1, cw - 1, ch - 3); else c.fillRect(x + 2, y, cw - 5, ch - 1);
    const gx = over ? b.createLinearGradient(0, y, 0, y + ch) : b.createLinearGradient(x, 0, x + cw, 0);
    gx.addColorStop(0, '#555'); gx.addColorStop(0.5, over ? '#f2f2f2' : '#c4c4c4'); gx.addColorStop(1, '#555'); b.fillStyle = gx;
    if (over) b.fillRect(x, y + 1, cw - 1, ch - 3); else b.fillRect(x + 2, y, cw - 5, ch - 1);
  }
  for (let i = 0; i < 500; i++) { const x = rnd() * TW, y = rnd() * TH, r = 12 + rnd() * 70, g = c.createRadialGradient(x, y, 0, x, y, r); const dark = rnd() < 0.5; g.addColorStop(0, dark ? `rgba(120,108,80,${rnd() * 0.08})` : `rgba(255,255,255,${rnd() * 0.12})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
}
const sackCv = document.createElement('canvas'); sackCv.width = TW; sackCv.height = TH;
const sackTex = new THREE.CanvasTexture(sackCv); sackTex.colorSpace = THREE.SRGBColorSpace; sackTex.anisotropy = maxAniso;
const bumpTex = new THREE.CanvasTexture(bumpCv); bumpTex.anisotropy = maxAniso;
function paintSack(logo) {
  const c = sackCv.getContext('2d'); c.globalCompositeOperation = 'source-over'; c.drawImage(weaveCv, 0, 0);
  c.globalCompositeOperation = 'multiply'; c.textAlign = 'center';
  const cx = TW * 0.5, w = TW * 0.31;                      // the front of the sack is the middle of the texture
  const Y = (v) => TH * (1 - v);
  // the print is squeezed sideways to suit how the texture wraps the sack
  const text = (s, v, size, weight, color) => { c.save(); c.translate(cx, Y(v)); c.scale(0.78, 1); c.fillStyle = color; c.font = `${weight} ${size}px Manrope,Arial`; c.fillText(s, 0, 0); c.restore(); };
  // mark from the logo, with the name set large enough to read on the sack
  if (logo) { const sw = logo.naturalWidth * 0.372, mw = w * 0.4, mh = mw * logo.naturalHeight / sw * 1.2; c.drawImage(logo, 0, 0, sw, logo.naturalHeight, cx - mw / 2, Y(0.745) - mh / 2, mw, mh); }
  text('BALAR', 0.65, 128, 800, '#0f2a42');
  text('C O R P O R A T I O N', 0.62, 50, 800, '#c60025');
  c.fillStyle = '#c60025'; c.fillRect(cx - w * 0.46, Y(0.598), w * 0.92, 12);
  if (window.COMPANY) {
    text('MADE IN INDIA', 0.505, 100, 800, '#0f2a42');
    c.strokeStyle = '#0f2a42'; c.lineWidth = 9; c.strokeRect(cx - w * 0.34, Y(0.435), w * 0.68, TH * 0.15);
    text('EXPORT', 0.345, 140, 800, '#0f2a42');
  } else {
    text('CORN COB GRIT', 0.537, 100, 800, '#0f2a42');
    text('ANIMAL BEDDING', 0.487, 66, 800, '#0f2a42');
    c.strokeStyle = '#0f2a42'; c.lineWidth = 9; c.strokeRect(cx - w * 0.34, Y(0.435), w * 0.68, TH * 0.15);
    text('1200 KG', 0.345, 132, 800, '#0f2a42');
    text('NET WEIGHT', 0.303, 52, 800, '#0f2a42');
    text('MADE IN INDIA', 0.232, 62, 800, '#0f2a42');
  }
  text('balarcorporation.com', 0.19, 54, 800, '#c60025');
  c.globalCompositeOperation = 'source-over';
  sackTex.needsUpdate = true;
}
paintSack(null);
{ const im = new Image(); im.onload = () => paintSack(im); im.src = '/assets/logo-dark.png'; document.fonts && document.fonts.ready.then(() => paintSack(im.complete && im.naturalWidth ? im : null)); }

// ---------- the sack: a surface that changes as it fills and is sealed
const NU = 150, NV = 96, EXP = 2 / 3.1;
const U = [];                                             // angle for each column, evenly spaced along the girth
{
  const pt = (t) => [Math.sign(Math.cos(t)) * Math.pow(Math.abs(Math.cos(t)), EXP) * 0.76, Math.sign(Math.sin(t)) * Math.pow(Math.abs(Math.sin(t)), EXP) * 0.43];
  const N = 600000, acc = [0]; let prev = pt(-Math.PI / 2);
  for (let i = 1; i <= N; i++) { const q = pt(-Math.PI / 2 - (i / N) * TAU); acc.push(acc[i - 1] + Math.hypot(q[0] - prev[0], q[1] - prev[1])); prev = q; }
  let k = 0;
  for (let j = 0; j <= NU; j++) { const want = (j / NU) * acc[N]; while (k < N && acc[k] < want) k++; U.push(-Math.PI / 2 - (k / N) * TAU); }
}
const geo = new THREE.BufferGeometry();
const P = new Float32Array((NU + 1) * (NV + 1) * 3), uv = new Float32Array((NU + 1) * (NV + 1) * 2), idx = [];
for (let i = 0; i <= NV; i++) for (let j = 0; j <= NU; j++) { uv[(i * (NU + 1) + j) * 2] = j / NU; uv[(i * (NU + 1) + j) * 2 + 1] = i / NV; }
for (let i = 0; i < NV; i++) for (let j = 0; j < NU; j++) { const a = i * (NU + 1) + j, b = a + 1, c = a + NU + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
const sackMat = new THREE.MeshPhysicalMaterial({ map: sackTex, bumpMap: bumpTex, bumpScale: 1.7, roughness: 0.52, clearcoat: 0.22, clearcoatRoughness: 0.45, envMapIntensity: 0.45 });
const innerMat = new THREE.MeshStandardMaterial({ color: 0x8f8873, bumpMap: bumpTex, bumpScale: 1.5, roughness: 0.9, side: THREE.BackSide, envMapIntensity: 0.2 });
const sack = new THREE.Group(); world.add(sack);
const outer = add(geo, sackMat, V(0, 0, 0), sack), inner = add(geo, innerMat, V(0, 0, 0), sack);
outer.frustumCulled = inner.frustumCulled = false; inner.castShadow = false;
const bottom = add(new THREE.CircleGeometry(1, 48), innerMat.clone(), V(0, BASE + 0.015, 0), sack); bottom.material.side = THREE.DoubleSide; bottom.rotation.x = -Math.PI / 2; bottom.scale.set(0.6, 0.2, 1);
const HEIGHT = 2.12;
function shape(f, close) {
  for (let i = 0; i <= NV; i++) {
    const v = i / NV;
    const full = smooth((f * 1.12 - v + 0.14) / 0.28);            // how packed this height is
    const s = close * smooth((v - 0.76) / 0.24);                   // how far this height is pinched shut
    let a = 0.76 * (0.9 + 0.1 * Math.sin(Math.PI * Math.min(1, v * 1.12)));
    let b = lerp(0.24 + 0.05 * Math.sin(v * 17), 0.45 * (0.8 + 0.2 * Math.sin(Math.PI * clamp(v * 1.08 + 0.02))), full);
    if (v < 0.09) { a *= 0.88 + 0.12 * Math.sqrt(v / 0.09); b *= 0.55 + 0.45 * Math.sqrt(v / 0.09); }
    const mouth = smooth((v - 0.87) / 0.13) * (1 - close);          // open, rounded mouth
    a = lerp(a, 0.68, mouth); b = lerp(b, 0.34, mouth);
    a = lerp(a, 0.75, s); b = lerp(b, 0.012, Math.pow(s, 0.75));
    const collar = smooth((v - 0.955) / 0.045) * (1 - close);
    for (let j = 0; j <= NU; j++) {
      const t = U[j], co = Math.cos(t), si = Math.sin(t), cx = Math.sign(co) * Math.pow(Math.abs(co), EXP), cz = Math.sign(si) * Math.pow(Math.abs(si), EXP);
      let w = 0.011 * Math.sin(t * 5 + v * 23) * Math.sin(v * 11 + t * 2)
        + 0.024 * (1 - full) * Math.sin(t * 9 + v * 31) * Math.sin(v * 13 + t)
        + 0.022 * s * Math.sin(t * 16 + v * 6) * (1 - smooth((v - 0.96) / 0.04))
        - 0.035 * Math.exp(-Math.pow(v - 0.075, 2) * 700) * Math.abs(Math.sin(t * 2))
        - 0.02 * Math.exp(-Math.pow(v - 0.16 - 0.05 * Math.sin(t * 3), 2) * 2500)
        - 0.016 * Math.exp(-Math.pow(v - 0.8 - 0.06 * Math.sin(t * 2 + 1), 2) * 1800);
      w *= 1 - 0.45 * Math.max(0, si) * Math.exp(-Math.pow(v - 0.47, 2) * 14);        // flatter where it is printed
      const ear = 1 + 0.07 * s * Math.pow(Math.abs(cx), 8) * smooth((v - 0.9) / 0.1);
      const x = cx * (a + w + collar * 0.045) * ear, z = cz * (b + w * (1 - s) + collar * 0.04);
      let y = BASE + 0.012 + v * HEIGHT * (0.95 + 0.05 * Math.max(f, close)) - collar * 0.05;
      y += 0.085 * smooth((v - 0.9) / 0.1) * s * Math.pow(Math.abs(cx), 5);            // corner ears stand up
      y += 0.014 * Math.sin(t * 4) * smooth((v - 0.9) / 0.1) * (1 - close);
      y -= 0.06 * (1 - full) * smooth((v - 0.7) / 0.3) * (1 - close) * Math.abs(Math.sin(t * 1.5));
      const k = (i * (NU + 1) + j) * 3; P[k] = x; P[k + 1] = y; P[k + 2] = z;
    }
  }
  geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
  const n = geo.attributes.normal;                                  // join the normals along the back seam
  for (let i = 0; i <= NV; i++) { const a = i * (NU + 1), b = a + NU; const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); }
  n.needsUpdate = true;
}
const topY = (close) => BASE + 0.012 + HEIGHT * (0.95 + 0.05 * Math.max(0, close));

// ---------- stitched top: paper tape and red thread
const stitch = new THREE.Group(); sack.add(stitch);
const tape = add(box(1.54, 0.12, 0.062, 0.02), new THREE.MeshStandardMaterial({ color: 0xe9e2cc, bumpMap: bumpTex, bumpScale: 0.8, roughness: 0.75 }), V(0, 0, 0), stitch);
const threadMat = new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.45, emissive: 0x2a0006 });
const NS = 38, loops = [];
for (let i = 0; i < NS; i++) {
  const x = -0.74 + 1.48 * (i + 0.5) / NS;
  [0.036, -0.036].forEach((z) => { const m = add(new THREE.CapsuleGeometry(0.008, 0.03, 4, 8), threadMat, V(x, 0, z), stitch); m.rotation.z = Math.PI / 2 - 0.22; loops.push({ m, i }); });
}
const tail = add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.74, 0, 0.036), V(0.84, 0.03, 0.05), V(0.9, -0.05, 0.1), V(0.87, -0.17, 0.12), V(0.93, -0.25, 0.1)]), 40, 0.007, 6), threadMat, V(0, 0, 0), stitch);

// ---------- filling spout and grit
const spout = new THREE.Group(); world.add(spout);
add(new THREE.CylinderGeometry(0.2, 0.17, 0.62, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0xdfe7ee, metalness: 0.9, roughness: 0.3, side: THREE.DoubleSide }), V(0, 1.55, 0), spout);
add(new THREE.TorusGeometry(0.185, 0.022, 12, 48), steel, V(0, 1.24, 0), spout).rotation.x = Math.PI / 2;
add(new THREE.TorusGeometry(0.21, 0.03, 12, 48), paint, V(0, 1.62, 0), spout).rotation.x = Math.PI / 2;
add(new THREE.CylinderGeometry(0.42, 0.21, 0.32, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0xdfe7ee, metalness: 0.85, roughness: 0.36, side: THREE.DoubleSide }), V(0, 2.02, 0), spout);

function chunk() { let g = new THREE.IcosahedronGeometry(1, 1); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g); const p = g.attributes.position, q = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i).multiplyScalar(0.7 + rnd() * 0.6); p.setXYZ(i, q.x, q.y * 0.82, q.z); } g.computeVertexNormals(); return g; }
const grit = new THREE.MeshStandardMaterial({ roughness: 0.82, flatShading: true, emissive: 0x2a1600, emissiveIntensity: window.COMPANY ? 0.05 : 0.35, envMapIntensity: 0.4 });
const col = new THREE.Color(), dummy = new THREE.Object3D();
const cloud = (n) => { const m = new THREE.InstancedMesh(chunk(), grit, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; for (let i = 0; i < n; i++) { col.setHSL(0.104 + (rnd() - 0.5) * 0.028, window.COMPANY ? 0.2 : 0.76 + rnd() * 0.2, (window.COMPANY ? 0.62 : 0.45) + rnd() * 0.2, THREE.SRGBColorSpace); m.setColorAt(i, col); } world.add(m); return m; };
const phone = innerWidth < 900;
const STREAM = phone ? 200 : 320, TOP = phone ? 380 : 560, SPILL = 130;
const stream = cloud(STREAM), pile = cloud(TOP), spill = cloud(SPILL);
const sP = Array.from({ length: STREAM }, () => ({ ph: rnd(), a: rnd() * TAU, r: Math.sqrt(rnd()), s: 0.02 + rnd() * 0.022, rx: rnd() * 6 }));
const pP = Array.from({ length: TOP }, () => { const a = rnd() * TAU, r = Math.sqrt(rnd()); return { x: Math.cos(a) * r, z: Math.sin(a) * r, j: rnd(), s: 0.025 + rnd() * 0.025, rx: rnd() * 6, ry: rnd() * 6 }; });
Array.from({ length: SPILL }).forEach((_, i) => { const side = rnd() < 0.5 ? -1 : 1, x = side * (0.42 + rnd() * 0.5), z = 0.2 + rnd() * 0.42, s = 0.008 + Math.pow(rnd(), 2) * 0.026; dummy.position.set(x, BASE + s * 0.6, z); dummy.rotation.set(rnd() * 6, rnd() * 6, 0); dummy.scale.setScalar(s); dummy.updateMatrix(); spill.setMatrixAt(i, dummy.matrix); });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(14, 7), new THREE.ShadowMaterial({ opacity: 0.38 }));
ground.rotation.x = -Math.PI / 2; ground.position.y = BASE - 0.34; ground.receiveShadow = true; scene.add(ground);

// ---------- animation
let W0 = 0, H0 = 0, last = '';
window.bag3d = {
  ready: true,
  canvas: renderer.domElement,
  render({ W, H, cx, cy, bw, bh, p, t }) {
    const d = Math.min(devicePixelRatio || 1, 1.5);
    if (W !== W0 || H !== H0) { W0 = W; H0 = H; renderer.setPixelRatio(d); renderer.setSize(W, H, false); }
    const perPx = Math.max(3.25 / bw, 3.8 / bh);
    camera.aspect = W / H;
    camera.fov = 2 * Math.atan((H * perPx / 2) / camera.position.distanceTo(LOOK)) * 180 / Math.PI;
    camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);

    const f = seg(p, 0.532, 0.612), close = smooth(seg(p, 0.616, 0.636)), sew = seg(p, 0.636, 0.656), turn = smooth(seg(p, 0.652, 0.668)), leave = smooth(seg(p, 0.666, 0.702));
    const key2 = f.toFixed(4) + close.toFixed(4);
    if (key2 !== last) { last = key2; shape(f, close); }
    drawKg(1200 * f);
    sack.rotation.y = lerp(-0.2, -0.2, 0) + turn * 0.52;
    world.position.x = -leave * 3.2;
    spout.position.y = smooth(seg(p, 0.613, 0.632)) * 1.5; spout.visible = p < 0.64;
    // thread and tape
    const y = topY(close) + 0.005;
    stitch.visible = sew > 0.001; stitch.position.y = y;
    tape.scale.x = Math.max(0.001, sew); tape.position.x = -0.77 * (1 - sew);
    loops.forEach((l) => { l.m.visible = l.i / NS < sew; });
    tail.visible = sew > 0.99;
    // grit pouring in and the heap inside the mouth
    const level = BASE + 0.012 + HEIGHT * (0.1 + 0.8 * f) * 0.975, pouring = f > 0.003 && f < 0.995;
    stream.visible = pouring;
    if (pouring) sP.forEach((q, i) => {
      const u = (t * 1.5 + q.ph) % 1, top = 1.28;
      dummy.position.set(Math.cos(q.a) * q.r * (0.09 + u * 0.05), lerp(top, Math.max(level + 0.1, topY(0) - 0.42), u * u * 0.55 + u * 0.45), Math.sin(q.a) * q.r * (0.07 + u * 0.03));
      dummy.rotation.set(q.rx + u * 7, q.rx * 2 + u * 5, 0); dummy.scale.setScalar(q.s); dummy.updateMatrix(); stream.setMatrixAt(i, dummy.matrix);
    });
    stream.instanceMatrix.needsUpdate = true;
    pile.visible = f > 0.8 && close < 0.55;
    const mouthW = lerp(0.62, 0.66, smooth(seg(f, 0.8, 1))), mouthD = lerp(0.36, 0.3, smooth(seg(f, 0.8, 1)));
    if (pile.visible) pP.forEach((q, i) => {
      const r2 = q.x * q.x + q.z * q.z;
      dummy.position.set(q.x * mouthW, level + (1 - r2) * 0.17 * Math.min(1, f * 4) - q.j * 0.06 - close * 0.2, q.z * mouthD * (1 - close * 0.8));
      dummy.rotation.set(q.rx, q.ry, 0); dummy.scale.setScalar(q.s * (1 - close * 0.6)); dummy.updateMatrix(); pile.setMatrixAt(i, dummy.matrix);
    });
    pile.instanceMatrix.needsUpdate = true;
    spill.visible = f > 0.08;
    renderer.render(scene, camera);
  },
};
