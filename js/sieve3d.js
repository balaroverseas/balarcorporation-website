// Step 3 as a real 3D sieving machine: grit drops from a hopper onto three shaking steel screens.
// Big pieces stay on a screen and slide off into their own bin; smaller ones fall through to the next.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

let seed = 97; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
const DIST = 7.6, LOOK = V(0.17, 0.02, 0);
camera.position.set(LOOK.x + 0.55, LOOK.y + 2.05, DIST); camera.lookAt(LOOK);

scene.add(new THREE.HemisphereLight(0xaac4e4, 0x241a0c, 0.45));
const key = new THREE.DirectionalLight(0xffefd2, 2.6); key.position.set(2.6, 4.2, 3.2); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 14 });
key.shadow.bias = -0.0005; key.shadow.normalBias = 0.015; scene.add(key);
const rim = new THREE.DirectionalLight(0x9cc8ff, 1.6); rim.position.set(-4, 1.8, -2.5); scene.add(rim);

const steel = new THREE.MeshStandardMaterial({ color: 0xc9d2da, metalness: 0.92, roughness: 0.34, envMapIntensity: 0.9 });
const steelDark = new THREE.MeshStandardMaterial({ color: 0x6f7d8a, metalness: 0.9, roughness: 0.42, envMapIntensity: 0.8 });
const wireMat = new THREE.MeshStandardMaterial({ color: 0xe4ebf1, metalness: 0.95, roughness: 0.26, envMapIntensity: 1.1 });
const paint = new THREE.MeshStandardMaterial({ color: 0x1d4568, metalness: 0.35, roughness: 0.45 });
const red = new THREE.MeshStandardMaterial({ color: 0xc8102e, metalness: 0.3, roughness: 0.4 });

const machine = new THREE.Group(); scene.add(machine);
const add = (parent, geo, mat, pos, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.copy(pos); m.rotation.z = rz; m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
const box = (w, h, d, r = 0.012) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2));

// ---------- the three screen decks (screen 1 is the longest, so each outlet is clear of the deck below)
const SLOPE = 0.17, X0 = -1.28, HZ = 0.5;
const DECKS = [
  { y0: 0.98, x1: 1.56, pitch: 0.155, wire: 0.0075 },
  { y0: 0.47, x1: 0.93, pitch: 0.098, wire: 0.0055 },
  { y0: -0.04, x1: 0.3, pitch: 0.056, wire: 0.0038 },
];
const deckY = (i, x) => DECKS[i].y0 - SLOPE * (x - X0);
const ang = -Math.atan(SLOPE);
const cyl = new THREE.CylinderGeometry(1, 1, 1, 6);
const UP = V(0, 1, 0), dummy = new THREE.Object3D();
DECKS.forEach((d, i) => {
  const len = (d.x1 - X0) / Math.cos(-ang), mid = (X0 + d.x1) / 2, ym = deckY(i, mid);
  [-1, 1].forEach((s) => {                                      // side rails, front one low so the screen stays visible
    add(machine, box(len + 0.06, s > 0 ? 0.075 : 0.17, 0.055), s > 0 ? steel : steelDark, V(mid, ym + (s > 0 ? 0.012 : 0.06), s * (HZ + 0.025)), ang);
    for (let k = 0; k <= 4; k++) { const x = X0 + (d.x1 - X0) * (0.04 + 0.92 * k / 4); const b = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), steelDark); b.position.set(x, deckY(i, x) + 0.012, s * (HZ + 0.056)); machine.add(b); }
  });
  add(machine, box(0.05, 0.15, 2 * HZ + 0.1), steelDark, V(X0 - 0.03, deckY(i, X0) + 0.05, 0), ang);
  add(machine, box(0.075, 0.022, 2 * HZ + 0.1), red, V(d.x1 + 0.03, deckY(i, d.x1) - 0.008, 0), ang);   // outlet lip
  const nz = Math.round((2 * HZ) / d.pitch), nx = Math.round(len / d.pitch);
  const wires = new THREE.InstancedMesh(cyl, wireMat, nz + 1 + nx + 1); wires.castShadow = true; let n = 0;
  const along = V(Math.cos(ang), Math.sin(ang), 0);
  for (let k = 0; k <= nz; k++) { dummy.position.set(mid, ym, -HZ + (2 * HZ) * k / nz); dummy.quaternion.setFromUnitVectors(UP, along); dummy.scale.set(d.wire, len, d.wire); dummy.updateMatrix(); wires.setMatrixAt(n++, dummy.matrix); }
  for (let k = 0; k <= nx; k++) { const x = X0 + (d.x1 - X0) * k / nx; dummy.position.set(x, deckY(i, x), 0); dummy.quaternion.setFromUnitVectors(UP, V(0, 0, 1)); dummy.scale.set(d.wire, 2 * HZ, d.wire); dummy.updateMatrix(); wires.setMatrixAt(n++, dummy.matrix); }
  machine.add(wires);
});
// collecting pan for the finest grade: slopes down to the left
const PAN = { xa: -1.34, xb: 0.36, ya: -0.78, slope: 0.15 };
const panY = (x) => PAN.ya + PAN.slope * (x - PAN.xa);
{
  const mid = (PAN.xa + PAN.xb) / 2, len = (PAN.xb - PAN.xa) * 1.012, a = Math.atan(PAN.slope);
  add(machine, box(len, 0.024, 2 * HZ + 0.04), steel, V(mid, panY(mid) - 0.025, 0), a);
  add(machine, box(len, 0.1, 0.04), steelDark, V(mid, panY(mid) + 0.01, -HZ - 0.03), a);
  add(machine, box(len, 0.055, 0.04), steel, V(mid, panY(mid) - 0.005, HZ + 0.03), a);
}
// frame: back posts and springs (this is what shakes)
[-1.18, 0.2].forEach((x) => {
  add(machine, box(0.07, 2.05, 0.07), paint, V(x, 0.18, -HZ - 0.12));
  const pts = []; for (let k = 0; k <= 120; k++) { const a = (k / 120) * TAU * 7; pts.push(V(Math.cos(a) * 0.07, (k / 120) * 0.32, Math.sin(a) * 0.07)); }
  const sp = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 180, 0.014, 8), red);
  sp.position.set(x, -1.17, -HZ - 0.12); sp.castShadow = true; scene.add(sp);
});
add(scene, box(1.75, 0.09, 0.4), paint, V(-0.49, -1.22, -HZ - 0.12));
// hopper
{
  const prof = [V(0.13, 0, 0), V(0.14, 0.12, 0), V(0.44, 0.46, 0), V(0.47, 0.5, 0)].map((v) => new THREE.Vector2(v.x, v.y));
  const h = add(machine, new THREE.LatheGeometry(prof, 40), new THREE.MeshStandardMaterial({ color: 0xeaf1f6, metalness: 0.7, roughness: 0.42, side: THREE.DoubleSide, envMapIntensity: 1.5, emissive: 0x18222c }), V(-1.06, 1.2, 0));
  h.scale.set(1, 1, 0.9);
}

// ---------- four collecting bins
const FLOOR = -1.36;
const BINS = [1.92, 1.17, 0.46, -1.68];                 // class 0 (coarsest) .. 3 (finest)
BINS.forEach((x) => {
  const g = new THREE.Group(); g.position.set(x, FLOOR, 0.04); scene.add(g);
  add(g, box(0.62, 0.035, 0.95), steelDark, V(0, 0, 0));
  add(g, box(0.035, 0.34, 0.95), steel, V(-0.31, 0.17, 0));
  add(g, box(0.035, 0.34, 0.95), steel, V(0.31, 0.17, 0));
  add(g, box(0.65, 0.34, 0.035), steelDark, V(0, 0.17, -0.47));
  add(g, box(0.65, 0.15, 0.035), steel, V(0, 0.075, 0.47));
  add(g, box(0.65, 0.022, 0.05), red, V(0, 0.157, 0.47));
});
const ground = new THREE.Mesh(new THREE.PlaneGeometry(14, 7), new THREE.ShadowMaterial({ opacity: 0.35 }));
ground.rotation.x = -Math.PI / 2; ground.position.y = FLOOR - 0.025; ground.receiveShadow = true; scene.add(ground);

// ---------- grit: four sizes
const SIZE = [0.064, 0.046, 0.032, 0.021];
function chunk() {
  let g = new THREE.IcosahedronGeometry(1, 1); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).multiplyScalar(0.7 + rnd() * 0.6); p.setXYZ(i, v.x, v.y * 0.82, v.z); }
  g.computeVertexNormals(); return g;
}
const grit = new THREE.MeshStandardMaterial({ roughness: 0.82, flatShading: true, emissive: 0x2a1600, emissiveIntensity: 0.35, envMapIntensity: 0.4 });
const phone = innerWidth < 900;
const FLOW = phone ? [55, 70, 90, 120] : [80, 105, 135, 180];
const PILE = phone ? [110, 190, 320, 480] : [150, 270, 450, 700];
const col = new THREE.Color();

// a particle's journey: list of legs, each either a free fall or a ride along a screen
function journey(c) {
  const legs = [], z = (rnd() - 0.5) * (2 * HZ - 0.16), r = SIZE[c];
  let x = -1.06 + (rnd() - 0.5) * 0.14, y = 1.3;
  const fall = (nx, ny, nz) => { const h = Math.max(0.02, y - ny); legs.push({ type: 0, x0: x, y0: y, x1: nx, y1: ny, z0: legs.length ? legs[legs.length - 1].z1 : 0, z1: nz, t: Math.sqrt(h) * 0.5 }); x = nx; y = ny; };
  const ride = (deck, to) => { legs.push({ type: 1, deck, x0: x, x1: to, z0: z, z1: z, t: Math.abs(to - x) / (deck === 3 ? 0.75 : 0.62) * (0.85 + rnd() * 0.3), hop: 0.015 + rnd() * 0.03 }); x = to; y = deck === 3 ? panY(to) + r * 0.8 : deckY(deck, to) + r * 0.8; };
  const bin = () => { const bx = BINS[c] + (rnd() - 0.5) * 0.34; fall(bx, FLOOR + 0.16 + rnd() * 0.1, (rnd() - 0.5) * 0.5); };
  let px = -1.04 + rnd() * 0.2;
  fall(px, deckY(0, px) + r * 0.8, z);
  for (let deck = 0; deck < 3; deck++) {
    if (c === deck) { ride(deck, DECKS[deck].x1 + 0.04); bin(); return legs; }     // too big for this screen: rides off its end
    const room = DECKS[deck].x1 - x;
    ride(deck, x + room * (0.08 + rnd() * 0.5));                                  // small enough: drops through
    const nx = x + 0.04 + rnd() * 0.06;
    fall(nx, deck < 2 ? deckY(deck + 1, nx) + r * 0.8 : panY(nx) + r * 0.8, z);
  }
  ride(3, PAN.xa - 0.02); bin(); return legs;
}

const sets = SIZE.map((r, c) => {
  const total = FLOW[c] + PILE[c], mesh = new THREE.InstancedMesh(chunk(), grit, total);
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh);
  for (let i = 0; i < total; i++) { col.setHSL(0.104 + (rnd() - 0.5) * 0.028, 0.76 + rnd() * 0.2, 0.45 + rnd() * 0.2, THREE.SRGBColorSpace); mesh.setColorAt(i, col); }
  const flow = Array.from({ length: FLOW[c] }, () => { const legs = journey(c); return { legs, dur: legs.reduce((a, l) => a + l.t, 0), ph: rnd(), s: r * (0.82 + rnd() * 0.36), rx: rnd() * 6, ry: rnd() * 6 }; });
  // mound inside the bin, built bottom-up
  const pile = Array.from({ length: PILE[c] }, () => {
    const u = (rnd() - 0.5) * 2, w = (rnd() - 0.5) * 2, d = Math.min(1, Math.hypot(u, w) / 1.15), top = 0.36 * Math.pow(1 - d, 0.8) + 0.07;
    return { x: BINS[c] + u * 0.27, y: FLOOR + 0.04 + top * (0.35 + 0.65 * Math.sqrt(rnd())), z: 0.04 + w * 0.4, s: r * (0.85 + rnd() * 0.4), rx: rnd() * 6, ry: rnd() * 6 };
  }).sort((a, b) => a.y - b.y);
  return { mesh, flow, pile };
});

const labelPts = {
  bins: BINS.map((x) => V(x, FLOOR - 0.02, 0.62)),
  decks: DECKS.map((d, i) => V(i === 0 ? 0.86 : i === 1 ? 0.3 : -0.3, deckY(i, i === 0 ? 0.86 : i === 1 ? 0.3 : -0.3) - 0.02, HZ + 0.08)),
  hopper: V(-1.06, 1.78, 0),
};
const tmp = new THREE.Vector3();
let W0 = 0, H0 = 0;
function project(v, shake) { tmp.copy(v); if (shake) tmp.add(machine.position); tmp.project(camera); return [(tmp.x + 1) / 2, (1 - tmp.y) / 2]; }

window.sieve3d = {
  ready: true,
  canvas: renderer.domElement,
  // box (bw x bh css px) centred on (cx, cy) of the W x H stage; t = seconds; p = journey progress
  render({ W, H, cx, cy, bw, bh, p, t }) {
    const d = Math.min(devicePixelRatio || 1, 1.5);
    if (W !== W0 || H !== H0) { W0 = W; H0 = H; renderer.setPixelRatio(d); renderer.setSize(W, H, false); }
    const perPx = Math.max(4.55 / bw, 3.55 / bh);
    camera.aspect = W / H;
    camera.fov = 2 * Math.atan((H * perPx / 2) / camera.position.distanceTo(LOOK)) * 180 / Math.PI;
    camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
    machine.position.set(Math.sin(t * 47) * 0.006, Math.sin(t * 61) * 0.004, 0);          // the shake
    const feed = seg(p, 0.335, 0.37), fill = seg(p, 0.355, 0.47);
    sets.forEach((s) => {
      s.flow.forEach((q, i) => {
        let u = ((t * 0.9 + q.ph * q.dur) % q.dur);
        let k = 0; while (k < q.legs.length - 1 && u > q.legs[k].t) { u -= q.legs[k].t; k++; }
        const l = q.legs[k], f = clamp(u / l.t);
        if (l.type === 0) dummy.position.set(l.x0 + (l.x1 - l.x0) * f, l.y0 + (l.y1 - l.y0) * f * f, l.z0 + (l.z1 - l.z0) * f);
        else {
          const x = l.x0 + (l.x1 - l.x0) * f;
          dummy.position.set(x, (l.deck === 3 ? panY(x) : deckY(l.deck, x)) + q.s * 0.8 + Math.abs(Math.sin(f * l.t * 19 + q.ph * 9)) * l.hop, l.z0);
          dummy.position.add(machine.position);
        }
        dummy.rotation.set(q.rx + u * 6, q.ry + u * 4, 0);
        dummy.scale.setScalar(i / s.flow.length < feed ? q.s : 0);
        dummy.updateMatrix(); s.mesh.setMatrixAt(i, dummy.matrix);
      });
      const shown = Math.floor(s.pile.length * (0.06 * feed + 0.94 * fill));
      s.pile.forEach((q, i) => { dummy.position.set(q.x, q.y, q.z); dummy.rotation.set(q.rx, q.ry, 0); dummy.scale.setScalar(i < shown ? q.s : 0); dummy.updateMatrix(); s.mesh.setMatrixAt(s.flow.length + i, dummy.matrix); });
      s.mesh.instanceMatrix.needsUpdate = true;
    });
    renderer.render(scene, camera);
  },
  // screen positions (0..1 of the stage) for the page's labels and for the packing step
  labels() { return { bins: labelPts.bins.map((v) => project(v)), decks: labelPts.decks.map((v) => project(v, true)), hopper: project(labelPts.hopper) }; },
  binTop(c) { return project(tmp.set(BINS[c], FLOOR + 0.42, 0.1).clone()); },
};
