// Company home, step 1: a turning display stand. Each product comes round to the front in turn.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buildJute } from './jute3d.js?v=10';

let seed = 77; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const clamp = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const maxAniso = renderer.capabilities.getMaxAnisotropy();
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 80);
const LOOK = V(0, 0.55, 0);
camera.position.set(0, 3.1, 10.2); camera.lookAt(LOOK);
scene.add(new THREE.HemisphereLight(0xaec8ee, 0x241a10, 0.5));
const key = new THREE.DirectionalLight(0xfff0d8, 2.4); key.position.set(3.5, 5, 4); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 16 }); key.shadow.normalBias = 0.02; scene.add(key);
const rim = new THREE.DirectionalLight(0x8fc2ff, 2.2); rim.position.set(-4, 2.5, -3); scene.add(rim);

const std = (color, metalness = 0.1, roughness = 0.6, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, envMapIntensity: 0.5, ...extra });
const add = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
const tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; return t; };

// the stand
const table = new THREE.Group(); scene.add(table);
add(new THREE.CylinderGeometry(2.55, 2.65, 0.22, 90), std(0x12283d, 0.6, 0.35), 0, -0.55, 0, table);
add(new THREE.TorusGeometry(2.56, 0.022, 12, 120), std(0xe4002b, 0.3, 0.3, { emissive: 0xe4002b, emissiveIntensity: 0.7 }), 0, -0.44, 0, table).rotation.x = Math.PI / 2;
add(new THREE.TorusGeometry(1.9, 0.008, 8, 120), std(0x9cc6e0, 0.3, 0.3, { emissive: 0x9cc6e0, emissiveIntensity: 0.35 }), 0, -0.436, 0, table).rotation.x = Math.PI / 2;
add(new THREE.CylinderGeometry(1.1, 1.5, 0.5, 60), std(0x0a1826, 0.5, 0.5), 0, -0.9, 0, scene);

// product 1: a sack of corn cob grit with a heap of granules
const bedding = new THREE.Group(); table.add(bedding);
{
  const weave = (c, w, h) => { c.fillStyle = '#ddd7c5'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 6) for (let x = (y / 6 % 2) * 4; x < w; x += 8) { c.fillStyle = `rgba(115,102,74,${0.1 + rnd() * 0.15})`; c.fillRect(x, y, 4, 4); } };
  const plain = std(0xffffff, 0, 0.65, { map: tex(canvas(256, 256, weave)) });
  const printed = std(0xffffff, 0, 0.65, { map: tex(canvas(512, 700, (c, w, h) => { weave(c, w, h); c.textAlign = 'center'; c.fillStyle = '#0f2a42'; c.font = '800 92px Arial'; c.fillText('BALAR', w / 2, 210); c.fillStyle = '#c60025'; c.font = '800 36px Arial'; c.fillText('C O R P O R A T I O N', w / 2, 262); c.fillRect(70, 300, w - 140, 9); c.fillStyle = '#0f2a42'; c.font = '800 54px Arial'; c.fillText('CORN COB GRIT', w / 2, 400); c.font = '800 36px Arial'; c.fillText('ANIMAL BEDDING', w / 2, 456); c.font = '800 62px Arial'; c.fillText('25 KG', w / 2, 580); })) });
  const g = new RoundedBoxGeometry(1.15, 1.55, 0.6, 10, 0.24), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), v = y / 1.55 + 0.5, pinch = smooth((v - 0.72) / 0.28);
    p.setXYZ(i, x * (1 + 0.07 * Math.sin(v * Math.PI) - 0.05 * pinch), y + 0.07 * pinch * Math.pow(Math.abs(x) / 0.58, 4), z * (1 + 0.14 * Math.sin(v * Math.PI)) * (1 - pinch * 0.95) + 0.008 * Math.sin(x * 22 + y * 13));
  }
  g.computeVertexNormals();
  const sack = add(g, [plain, plain, plain, plain, printed, plain], 0, 0.34, -0.1, bedding); sack.rotation.y = -0.08;
  add(new RoundedBoxGeometry(1.08, 0.07, 0.07, 2, 0.02), std(0xece5cf, 0, 0.8), 0, 1.13, -0.1, bedding);
  const grain = new THREE.IcosahedronGeometry(1, 0);
  const N = 620, heap = new THREE.InstancedMesh(grain, std(0xffffff, 0, 0.75, { flatShading: true, emissive: 0x2a1700, emissiveIntensity: 0.3 }), N), d = new THREE.Object3D(), col = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const a = rnd() * TAU, r = Math.sqrt(rnd()) * 0.58, s = 0.022 + rnd() * 0.03, cx = 0.62, cz = 0.42;
    d.position.set(cx + Math.cos(a) * r, -0.44 + s * 0.6 + Math.max(0, 1 - r / 0.58) * 0.32 * rnd(), cz + Math.sin(a) * r * 0.7); d.rotation.set(rnd() * 6, rnd() * 6, 0); d.scale.setScalar(s); d.updateMatrix(); heap.setMatrixAt(i, d.matrix);
    col.setHSL(0.104 + (rnd() - 0.5) * 0.03, 0.78, 0.45 + rnd() * 0.2, THREE.SRGBColorSpace); heap.setColorAt(i, col);
  }
  heap.castShadow = heap.receiveShadow = true; bedding.add(heap);
}

// product 2: jute sacks
const next = new THREE.Group(); table.add(next);
{ const jute = buildJute(maxAniso); jute.position.y = -0.44; next.add(jute); }

// product 3: a pressed bale of wood shavings with a heap of curls
const wood = new THREE.Group(); table.add(wood);
{
  const film = std(0xf1ead9, 0, 0.38);
  const printed = std(0xffffff, 0, 0.38, { map: tex(canvas(640, 520, (c, w, h) => { c.fillStyle = '#f1ead9'; c.fillRect(0, 0, w, h); c.textAlign = 'center'; c.fillStyle = '#0f2a42'; c.font = '800 92px Arial'; c.fillText('BALAR', w / 2, 120); c.fillStyle = '#c60025'; c.font = '800 34px Arial'; c.fillText('C O R P O R A T I O N', w / 2, 170); c.fillRect(80, 205, w - 160, 9); c.fillStyle = '#0f2a42'; c.font = '800 62px Arial'; c.fillText('PINE WOOD', w / 2, 305); c.fillText('SHAVINGS', w / 2, 375); c.font = '800 34px Arial'; c.fillText('HORSE BEDDING', w / 2, 450); })) });
  const bale = add(new RoundedBoxGeometry(1.3, 1.05, 0.75, 6, 0.14), [film, film, film, film, printed, film], 0, 0.09, -0.1, wood); bale.rotation.y = -0.08;
  const curl = new THREE.TorusGeometry(1, 0.34, 4, 10, Math.PI * 1.5); curl.scale(1, 1, 1.9);
  const N = 420, heap = new THREE.InstancedMesh(curl, std(0xffffff, 0, 0.8, { flatShading: true, side: THREE.DoubleSide }), N), d = new THREE.Object3D(), col = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const a = rnd() * TAU, r = Math.sqrt(rnd()) * 0.6, s = 0.03 + rnd() * 0.035;
    d.position.set(0.62 + Math.cos(a) * r, -0.44 + s * 0.6 + Math.max(0, 1 - r / 0.6) * 0.3 * rnd(), 0.42 + Math.sin(a) * r * 0.7); d.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); d.scale.setScalar(s); d.updateMatrix(); heap.setMatrixAt(i, d.matrix);
    col.setHSL(0.095 + (rnd() - 0.5) * 0.02, 0.55, 0.66 + rnd() * 0.18, THREE.SRGBColorSpace); heap.setColorAt(i, col);
  }
  heap.castShadow = heap.receiveShadow = true; wood.add(heap);
}

// product 3: a jumbo bag of broiler bedding with a heap of fine shavings
const broiler = new THREE.Group(); table.add(broiler);
{
  const weave = (c, w, h) => { c.fillStyle = '#eceae2'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 6) for (let x = (y / 6 % 2) * 4; x < w; x += 8) { c.fillStyle = `rgba(120,115,98,${0.08 + rnd() * 0.12})`; c.fillRect(x, y, 4, 4); } };
  const plain = std(0xffffff, 0, 0.7, { map: tex(canvas(256, 256, weave)) });
  const printed = std(0xffffff, 0, 0.7, { map: tex(canvas(640, 640, (c, w, h) => { weave(c, w, h); c.textAlign = 'center'; c.fillStyle = '#0f2a42'; c.font = '800 96px Arial'; c.fillText('BALAR', w / 2, 140); c.fillStyle = '#c60025'; c.font = '800 34px Arial'; c.fillText('C O R P O R A T I O N', w / 2, 190); c.fillRect(80, 225, w - 160, 9); c.fillStyle = '#0f2a42'; c.font = '800 66px Arial'; c.fillText('BROILER', w / 2, 340); c.fillText('BEDDING', w / 2, 415); c.font = '800 34px Arial'; c.fillText('WOOD SHAVINGS', w / 2, 480); c.font = '800 44px Arial'; c.fillText('600 KG', w / 2, 570); })) });
  const bag = add(new RoundedBoxGeometry(1.05, 1.1, 0.8, 6, 0.1), [plain, plain, plain, plain, printed, plain], 0, 0.11, -0.1, broiler); bag.rotation.y = -0.08;
  const strap = std(0x0f2a42, 0, 0.6);
  [[-0.4, -0.3], [0.4, -0.3], [-0.4, 0.1], [0.4, 0.1]].forEach(([x, z]) => { const l = add(new THREE.TorusGeometry(0.13, 0.025, 8, 20, Math.PI), strap, x, 0.66, z - 0.1, broiler); l.rotation.z = 0; });
  const flake = new THREE.TorusGeometry(1, 0.3, 4, 8, Math.PI * 1.4); flake.scale(1, 1, 1.6);
  const N = 520, heap = new THREE.InstancedMesh(flake, std(0xffffff, 0, 0.85, { flatShading: true, side: THREE.DoubleSide }), N), d = new THREE.Object3D(), col = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const a = rnd() * TAU, r = Math.sqrt(rnd()) * 0.6, s = 0.018 + rnd() * 0.022;
    d.position.set(0.66 + Math.cos(a) * r, -0.44 + s * 0.6 + Math.max(0, 1 - r / 0.6) * 0.28 * rnd(), 0.44 + Math.sin(a) * r * 0.7); d.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); d.scale.setScalar(s); d.updateMatrix(); heap.setMatrixAt(i, d.matrix);
    col.setHSL(0.11 + (rnd() - 0.5) * 0.025, 0.5, 0.72 + rnd() * 0.16, THREE.SRGBColorSpace); heap.setColorAt(i, col);
  }
  heap.castShadow = heap.receiveShadow = true; broiler.add(heap);
}

const items = [bedding, next, wood, broiler];
const R = 1.5, STEP = TAU / 4;
items.forEach((g, i) => { const a = i * STEP; g.position.set(Math.sin(a) * R, 0, Math.cos(a) * R); });

const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), new THREE.ShadowMaterial({ opacity: 0.4 }));
floor.rotation.x = -Math.PI / 2; floor.position.y = -1.16; floor.receiveShadow = true; scene.add(floor);

// the same bale on its own, for the packing step
const soloScene = new THREE.Scene(); soloScene.environment = scene.environment;
soloScene.add(new THREE.HemisphereLight(0xaec8ee, 0x241a10, 0.55));
const soloKey = new THREE.DirectionalLight(0xfff0d8, 2.4); soloKey.position.set(3.5, 5, 4); soloScene.add(soloKey);
const soloRim = new THREE.DirectionalLight(0x8fc2ff, 2.1); soloRim.position.set(-4, 2.5, -3); soloScene.add(soloRim);
const soloW = wood.clone(), soloB = broiler.clone(); [soloW, soloB].forEach((g) => { g.position.set(0, 0, 0); g.scale.setScalar(1); soloScene.add(g); });
let solo = soloW;
const soloCam = new THREE.PerspectiveCamera(24, 1, 0.1, 60), SOLO = V(0.25, 0.05, 0.1);
soloCam.position.set(0.25, 2.6, 7.6); soloCam.lookAt(SOLO);

let W0 = 0, H0 = 0, front = 0;
const size = (W, H) => { if (W === W0 && H === H0) return; W0 = W; H0 = H; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); renderer.setSize(W, H, false); };
window.showcase3d = {
  ready: true,
  canvas: renderer.domElement,
  front: () => front,
  packed({ W, H, cx, cy, bw, bh, t, which }) {
    size(W, H);
    solo = which === 'broiler' ? soloB : soloW; soloW.visible = solo === soloW; soloB.visible = solo === soloB;
    solo.rotation.y = -0.3 + Math.sin(t * 0.5) * 0.09;
    const perPx = Math.max(2.1 / bw, 1.55 / bh);
    soloCam.aspect = W / H;
    soloCam.fov = 2 * Math.atan((H * perPx / 2) / soloCam.position.distanceTo(SOLO)) * 180 / Math.PI;
    soloCam.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
    renderer.render(soloScene, soloCam);
  },
  render({ W, H, cx, cy, bw, bh, p, t }) {
    size(W, H);
    // hold each product in turn
    const turn = smooth((p - 0.12) / 0.16) + smooth((p - 0.42) / 0.16) + smooth((p - 0.72) / 0.16), still = Math.abs(turn - Math.round(turn)) < 0.01, angle = -turn * STEP + Math.sin(t * 0.5) * 0.07 * (still ? 1 : 0.2);
    front = Math.round(turn);
    table.rotation.y = angle;
    // each product faces the viewer wherever the stand has carried it
    items.forEach((g, i) => { g.rotation.y = -angle + Math.sin(t * 0.6 + i * 2) * 0.12 - 0.1; g.position.y = (front === i ? 0.05 + Math.sin(t * 1.6) * 0.025 : -0.08); g.scale.setScalar(front === i ? 1.08 : 0.76); });
    const perPx = Math.max(5.9 / bw, 4.4 / bh);
    camera.aspect = W / H;
    camera.fov = 2 * Math.atan((H * perPx / 2) / camera.position.distanceTo(LOOK)) * 180 / Math.PI;
    camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
    renderer.render(scene, camera);
  },
};
