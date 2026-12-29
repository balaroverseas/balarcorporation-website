// The three "sack types" pictures: each is rendered once from a code-made model and kept as a still.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { weave, noise } from './jute3d.js?v=10';

const clamp = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
let seed = 311; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
const stripes = (list) => (u) => { for (const [at, wide, c] of list) if (Math.abs(u - at) < wide) return c; return null; };
const SUN = V(3.2, 4.5, 4).normalize();

function kit(maxAniso) {
  const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; return t; };
  const fabric = (b, extra = {}) => new THREE.MeshPhysicalMaterial({ map: tex(b.col), normalMap: tex(b.nor, false), normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.94, envMapIntensity: 0.45, sheen: 0.35, sheenRoughness: 0.8, sheenColor: new THREE.Color(0xc79a62), vertexColors: true, ...extra });
  const shade = (m) => { m.castShadow = m.receiveShadow = true; return m; };
  function fibres(parent, count, sample, length, strength = 0.65) {
    const pos = [], col = [];
    for (let i = 0; i < count; i++) {
      const [p, n] = sample(i), len = length * (0.35 + rnd() * rnd() * 1.5), jit = () => V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(len * 1.1);
      const b = p.clone().addScaledVector(n, len * 0.6).add(jit()), d = b.clone().addScaledVector(n, len * 0.35).add(jit());
      const lit = (0.35 + 0.65 * Math.max(0, n.dot(SUN))) * (0.75 + rnd() * 0.5), c = new THREE.Color().setRGB(0.8 * lit, 0.63 * lit, 0.41 * lit, THREE.SRGBColorSpace);
      [p, b, b, d].forEach((v) => { pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); });
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    parent.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: strength, depthWrite: false })));
  }
  // a cloth tube shaped by rows of [height 0..1, half width, half depth]
  function shell({ keys, H, boxy, push, lift = () => 0, cols = 240, rows = 130 }) {
    const N = 300, cache = new Map();
    const size = (v) => { let i = 1; while (i < keys.length - 1 && v > keys[i][0]) i++; const a = keys[i - 1], b = keys[i], u = smooth((v - a[0]) / (b[0] - a[0])); return [mix(a[1], b[1], u), mix(a[2], b[2], u)]; };
    const slice = (v) => {
      const key = Math.round(v * 1200); if (cache.has(key)) return cache.get(key);
      const [hw, hd] = size(v), pts = [], len = [0];
      for (let i = 0; i <= N; i++) {
        const a = -Math.PI + (i / N) * TAU, s = Math.sin(a), c = Math.cos(a);
        pts.push([hw * Math.sign(s) * Math.pow(Math.abs(s), boxy), hd * Math.sign(c) * Math.pow(Math.abs(c), boxy)]);
        if (i) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      }
      const sl = { pts, len }; cache.set(key, sl); return sl;
    };
    const point = (u, v) => {
      const sl = slice(v), want = u * sl.len[N]; let lo = 0, hi = N;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (sl.len[m] < want) lo = m; else hi = m; }
      const k = (want - sl.len[lo]) / (sl.len[hi] - sl.len[lo] || 1);
      let x = mix(sl.pts[lo][0], sl.pts[hi][0], k), z = mix(sl.pts[lo][1], sl.pts[hi][1], k);
      const d = push(u, v), r = Math.hypot(x, z) || 1; x += (x / r) * d; z += (z / r) * d;
      return V(x, v * H + lift(u, v), z);
    };
    const normal = (u, v) => point((u + 0.003) % 1, v).sub(point(u, v)).cross(point(u, Math.min(1, v + 0.005)).sub(point(u, Math.max(0, v - 0.005)))).normalize();
    const pos = [], uv = [], col = [], idx = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const u = i / cols, v = j / rows, p = point(u, v), s = Math.max(0.5, Math.min(1.12, 1 + push(u, v) * 3)) * mix(0.45, 1, smooth(v / 0.14));
      pos.push(p.x, p.y, p.z); uv.push(u, v); col.push(s, s, s);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + cols + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    return { g, point, normal };
  }
  const cord = (parent, pts, closed, thick, colour) => parent.add(shade(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), 220, thick, 8, closed), new THREE.MeshStandardMaterial({ color: colour, roughness: 1 }))));
  return { fabric, shade, fibres, shell, cord };
}

const ridge = (n) => Math.pow(1 - Math.abs(n), 3) - 0.35;
let WOVEN = null;
function woven() {
  if (WOVEN) return WOVEN;
  const blue = [38, 66, 122], [mark, c] = canvas(900, 1150);
  c.textAlign = 'center'; c.fillStyle = 'rgb(18,34,52)';
  c.strokeStyle = 'rgb(18,34,52)'; c.lineWidth = 16; c.strokeRect(190, 400, 520, 300);
  c.font = '800 130px Arial'; c.fillText('YOUR', 450, 535); c.fillText('MARK', 450, 655);
  c.fillStyle = 'rgb(150,18,40)'; c.fillRect(250, 760, 400, 20);
  return (WOVEN = {
    twill: weave(1536, 800, 9, { seed: 71, twill: true, tone: 0.98, dye: stripes([[0.462, 0.006, blue], [0.5, 0.006, blue], [0.538, 0.006, blue]]) }),
    plain: weave(1536, 800, 12.5, { seed: 83, open: true, tone: 1.14 }),
    print: weave(900, 1150, 9.5, { seed: 97, tone: 1.08, ink: mark, dye: stripes([[0.09, 0.012, [32, 112, 74]], [0.125, 0.012, [168, 40, 38]], [0.16, 0.012, [32, 112, 74]], [0.84, 0.012, [32, 112, 74]], [0.875, 0.012, [168, 40, 38]], [0.91, 0.012, [32, 112, 74]]]) }),
    sample: { twill: weave(256, 256, 26, { seed: 7, twill: true, tone: 0.98 }), plain: weave(256, 256, 32, { seed: 9, open: true, tone: 1.14 }) },
  });
}

const MODELS = {
  // a filled sacking bag, sewn flat across the top
  twill(k, cloth) {
    const group = new THREE.Group(), H = 1.55;
    const push = (u, v) => {
      const a = (u - 0.5) * TAU, x = Math.sin(a), z = Math.cos(a), calm = 1 - 0.6 * smooth(z);
      return 0.036 * noise(x * 1.8, v * 3.4 + 4, z * 1.8) + 0.05 * ridge(noise(x * 4 + 2, v * 2 + x, z * 4)) * smooth((v - 0.68) / 0.24) * calm + 0.045 * ridge(noise(x * 2, v * 13 + x * 2, z * 2 + 3)) * Math.max(0, 1 - Math.abs(v - 0.15) / 0.17) * calm + 0.005 * noise(x * 15, v * 24, z * 15);
    };
    const s = k.shell({ keys: [[0, 0.46, 0.27], [0.06, 0.58, 0.4], [0.3, 0.62, 0.45], [0.62, 0.57, 0.38], [0.82, 0.52, 0.22], [0.93, 0.52, 0.045], [1, 0.545, 0.012]], H, boxy: 0.74, push,
      lift: (u, v) => 0.07 * Math.pow(Math.abs(Math.sin(u * TAU)), 8) * smooth((v - 0.86) / 0.14) + 0.022 * noise(Math.sin(u * TAU) * 4, 1, Math.cos(u * TAU) * 2) * smooth((v - 0.7) / 0.3) });
    group.add(k.shade(new THREE.Mesh(s.g, k.fabric(cloth.twill))));
    // the sewn mouth: a row of heavy stitches and a loose tail
    const thread = new THREE.MeshStandardMaterial({ color: 0x1f3f78, roughness: 0.8 }), stitch = new THREE.CapsuleGeometry(0.0085, 0.05, 3, 8);
    for (let i = 0; i <= 24; i++) {
      const x = -0.47 + i * 0.0392, u = 0.5 + x * 0.36, p = s.point(u, 0.945), m = new THREE.Mesh(stitch, thread);
      m.position.set(p.x, p.y, p.z + 0.012); m.rotation.z = -0.75; group.add(k.shade(m));
    }
    const end = s.point(0.675, 0.945);
    k.cord(group, [end, V(end.x + 0.08, end.y + 0.02, end.z + 0.03), V(end.x + 0.12, end.y - 0.08, end.z + 0.05), V(end.x + 0.1, end.y - 0.2, end.z + 0.09)], false, 0.0075, 0x1f3f78);
    k.fibres(group, 2600, () => { const u = rnd(), v = 0.02 + rnd() * 0.96; return [s.point(u, v), s.normal(u, v)]; }, 0.024);
    k.fibres(group, 500, () => { const u = rnd(); return [s.point(u, 0.995), V(rnd() - 0.5, 1, 0).normalize()]; }, 0.035, 0.85);
    group.rotation.y = -0.22;
    return group;
  },
  // a light hessian bag gathered and tied at the neck
  plain(k, cloth) {
    const group = new THREE.Group(), H = 1.5;
    const push = (u, v) => {
      const a = (u - 0.5) * TAU, x = Math.sin(a), z = Math.cos(a), tie = Math.max(0, 1 - Math.abs(v - 0.76) / 0.24), frill = smooth((v - 0.8) / 0.2);
      return 0.04 * noise(x * 2, v * 3, z * 2) * (1 - frill) + 0.055 * Math.sin(a * 13 + noise(x * 3, 2, z * 3) * 3) * tie * (1 - 0.35 * frill) + 0.075 * Math.sin(a * 7 + 1) * frill + 0.036 * ridge(noise(x * 2.4, v * 12 + x * 2, z * 2.4)) * Math.max(0, 1 - Math.abs(v - 0.14) / 0.16) + 0.006 * noise(x * 15, v * 22, z * 15);
    };
    const s = k.shell({ keys: [[0, 0.4, 0.28], [0.07, 0.55, 0.43], [0.28, 0.6, 0.48], [0.52, 0.47, 0.37], [0.7, 0.2, 0.18], [0.76, 0.155, 0.14], [0.86, 0.24, 0.2], [1, 0.42, 0.32]], H, boxy: 0.9, push,
      lift: (u, v) => 0.09 * noise(Math.sin(u * TAU) * 3.5, 5, Math.cos(u * TAU) * 3.5) * smooth((v - 0.82) / 0.18) });
    group.add(k.shade(new THREE.Mesh(s.g, k.fabric(cloth.plain, { side: THREE.DoubleSide }))));
    const ring = (v, out) => Array.from({ length: 60 }, (_, i) => { const p = s.point(i / 60, v), n = V(p.x, 0, p.z).normalize(); return p.addScaledVector(n, out); });
    k.cord(group, ring(0.755, 0.012), true, 0.017, 0x8a6535); k.cord(group, ring(0.778, 0.014), true, 0.015, 0x94703f);
    const knot = s.point(0.54, 0.765); knot.z += 0.04;
    const ball = new THREE.Mesh(new THREE.TorusKnotGeometry(0.03, 0.013, 80, 8, 2, 3), new THREE.MeshStandardMaterial({ color: 0x8a6535, roughness: 1 })); ball.position.copy(knot); group.add(k.shade(ball));
    [[0.07, -0.34, 0.2], [-0.12, -0.3, 0.24]].forEach(([dx, dy, dz]) => k.cord(group, [knot.clone(), knot.clone().add(V(dx * 0.6, 0.01, dz * 0.55)), knot.clone().add(V(dx, dy * 0.45, dz)), knot.clone().add(V(dx * 1.3, dy, dz * 1.1))], false, 0.012, 0x94703f));
    k.fibres(group, 2600, () => { const u = rnd(), v = 0.02 + rnd() * 0.96; return [s.point(u, v), s.normal(u, v)]; }, 0.028);
    k.fibres(group, 700, () => { const u = rnd(); return [s.point(u, 1), s.normal(u, 0.98).add(V(0, 1.2, 0)).normalize()]; }, 0.05, 0.85);
    group.rotation.y = 0.12;
    return group;
  },
  // an empty sack laid flat, carrying the buyer's own mark
  print(k, cloth) {
    const group = new THREE.Group(), W = 1.18, H = 1.52, g = new THREE.BoxGeometry(W, H, 0.07, 90, 110, 4), p = g.attributes.position, col = [];
    const bend = (x, y) => 0.045 * noise(x * 2.4, y * 2.1, 7) + 0.016 * ridge(noise(x * 5 + y * 2, y * 3.5, 2)) + 0.004 * noise(x * 19, y * 19, 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ex = Math.abs(x) / (W / 2), ey = Math.abs(y) / (H / 2);
      const pinch = 1 - 0.75 * Math.pow(ex, 12) - 0.75 * Math.pow(ey, 14);
      const nx = x + 0.012 * noise(y * 6, 1, 9) * Math.pow(ex, 8) * Math.sign(x), ny = y + 0.014 * noise(x * 7, 3, 5) * Math.pow(ey, 10) * Math.sign(y);
      p.setXYZ(i, nx * (1 - 0.018 * Math.pow(Math.max(0, 1 - Math.abs(y) / 0.5), 2)), ny, z * Math.max(0.15, pinch) + bend(x, y));
      const s = Math.max(0.72, Math.min(1.1, 1 + bend(x, y) * 2.2)) * (1 - 0.2 * Math.max(Math.pow(ex, 16), Math.pow(ey, 20))); col.push(s, s, s);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const face = k.fabric(cloth.print), side = new THREE.MeshStandardMaterial({ color: 0x8a6838, roughness: 1, vertexColors: true });
    const body = k.shade(new THREE.Mesh(g, [side, side, side, side, face, side])); body.position.y = H / 2; group.add(body);
    // stitched hem along the top
    const stitch = new THREE.CapsuleGeometry(0.0055, 0.032, 3, 8), thread = new THREE.MeshStandardMaterial({ color: 0x8c2226, roughness: 0.8 });
    for (let i = 0; i < 34; i++) { const x = -0.55 + i * 0.0333, y = H / 2 - 0.07, m = new THREE.Mesh(stitch, thread); m.position.set(x, y + H / 2, 0.036 + bend(x, y)); m.rotation.z = -0.7; group.add(m); }
    k.fibres(body, 1300, (i) => { const t = rnd() - 0.5, s = i % 2 ? 1 : -1; return i % 4 < 2 ? [V(s * W * 0.5, t * H, bend(s * W / 2, t * H)), V(s, rnd() - 0.5, 0).normalize()] : [V(t * W, s * H * 0.5, bend(t * W, s * H / 2)), V(rnd() - 0.5, s, 0).normalize()]; }, 0.03, 0.8);
    k.fibres(body, 700, () => { const x = (rnd() - 0.5) * W, y = (rnd() - 0.5) * H; return [V(x, y, 0.036 + bend(x, y)), V(0, 0, 1)]; }, 0.014, 0.5);
    group.rotation.y = -0.2;
    group.userData.size = [W, H];
    return group;
  },
};

function shoot(host) {
  const kind = host.dataset.sack, w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
  const d = Math.min(devicePixelRatio || 1, 2), renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(d); renderer.setSize(w, h, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.add(new THREE.HemisphereLight(0xaec8ee, 0x241a10, 0.55));
  const key = new THREE.DirectionalLight(0xfff0d8, 2.7); key.position.set(3.2, 4.5, 4); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2.5, bottom: -1.5, near: 1, far: 14 }); key.shadow.normalBias = 0.02; scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fc2ff, 2.1); rim.position.set(-4, 2.5, -3); scene.add(rim);
  const cloth = woven(), model = MODELS[kind](kit(renderer.capabilities.getMaxAnisotropy()), cloth); scene.add(model);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 8), new THREE.ShadowMaterial({ opacity: 0.42 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.004; floor.receiveShadow = true; scene.add(floor);
  const [blot, bc] = canvas(256, 256), fade = bc.createRadialGradient(128, 128, 16, 128, 128, 128);
  fade.addColorStop(0, 'rgba(0,0,0,.85)'); fade.addColorStop(0.6, 'rgba(0,0,0,.45)'); fade.addColorStop(1, 'rgba(0,0,0,0)'); bc.fillStyle = fade; bc.fillRect(0, 0, 256, 256);
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(1.75, kind === 'print' ? 0.6 : 1.3), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(blot), transparent: true, depthWrite: false })); contact.rotation.x = -Math.PI / 2; scene.add(contact);
  // frame the sack: the same height on every card, a little left of the middle where a close-up sits beside it
  const camera = new THREE.PerspectiveCamera(22, w / h, 0.1, 60), top = kind === 'twill' ? 1.65 : kind === 'plain' ? 1.62 : 1.66;
  const span = Math.max(top * 1.12, 2.05 / (w / h)), dist = span / 2 / Math.tan(11 * Math.PI / 180);
  camera.position.set(0, top * 0.5 + dist * 0.16, dist); camera.lookAt(0, top * 0.5, 0);
  const aside = Math.min(w * 0.1, h * 0.2);
  if (kind !== 'print') camera.setViewOffset(w, h, aside, 0, w, h);
  renderer.render(scene, camera);

  const [shot, c] = canvas(Math.round(w * d), Math.round(h * d));
  c.drawImage(renderer.domElement, 0, 0, shot.width, shot.height); c.setTransform(d, 0, 0, d, 0, 0);
  if (kind === 'print') {
    // width and length marks beside the sack
    scene.updateMatrixWorld(true);
    const [W, H] = model.userData.size, at = (x, y) => { const q = V(x, y, 0.05).applyMatrix4(model.matrixWorld).project(camera); return [(q.x + 1) / 2 * w, (1 - q.y) / 2 * h]; };
    const rule = (a, b, text) => {
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      c.strokeStyle = '#E4002B'; c.fillStyle = '#E4002B'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke();
      [[a, ang], [b, ang + Math.PI]].forEach(([q, t]) => { c.beginPath(); c.moveTo(...q); c.lineTo(q[0] + Math.cos(t - 0.45) * 9, q[1] + Math.sin(t - 0.45) * 9); c.lineTo(q[0] + Math.cos(t + 0.45) * 9, q[1] + Math.sin(t + 0.45) * 9); c.fill(); });
      c.beginPath(); c.arc(mx, my, 12, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.font = '800 12px Manrope,Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, mx, my + 0.5);
    };
    rule(at(-W / 2 - 0.17, 0.02), at(-W / 2 - 0.17, H - 0.02), 'L');
    rule(at(-W / 2 + 0.02, H + 0.13), at(W / 2 - 0.02, H + 0.13), 'W');
  } else {
    // a close-up of the weave
    const r = Math.min(h * 0.21, w * 0.17), x = Math.min(w - r - 14, w / 2 - aside + h * 0.62), y = h - r - 14, s = cloth.sample[kind].col;
    c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 18; c.fillStyle = '#000'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.restore();
    c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip(); c.drawImage(s, x - r, y - r, r * 2, r * 2);
    const light = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); light.addColorStop(0, 'rgba(255,240,214,.2)'); light.addColorStop(1, 'rgba(20,10,0,.45)'); c.fillStyle = light; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore();
    c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); c.strokeStyle = '#E4002B'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, r + 4, 0, TAU); c.stroke();
  }
  host.querySelector('canvas')?.remove(); host.appendChild(shot); host.dataset.w = w;
  scene.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => { m.map?.dispose(); m.normalMap?.dispose(); m.dispose(); }); });
  renderer.dispose(); renderer.forceContextLoss();
}

// pictures are made one at a time, only when the section is close
const hosts = [...document.querySelectorAll('[data-sack]')];
const queue = [];
let busy = false;
function next() { const host = queue.shift(); if (!host) { busy = false; return; } busy = true; shoot(host); setTimeout(next, 30); }
const want = (host) => { if (!queue.includes(host)) queue.push(host); if (!busy) next(); };
const near = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { near.unobserve(e.target); want(e.target); } }), { rootMargin: '700px' });
hosts.forEach((host) => near.observe(host));
let timer = 0;
addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => hosts.forEach((host) => { if (host.dataset.w && Math.abs(host.clientWidth - host.dataset.w) > 12) want(host); }), 250); });
