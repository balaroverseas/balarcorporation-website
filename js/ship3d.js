// Step 6 as a real 3D scene: a loaded container ship under way at dusk, with a living sea,
// bow wave and wake, lit bridge, and the camera drawing back from the bow to the whole ship.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

let seed = 4211; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2, RAD = Math.PI / 180, V = (x, y, z) => new THREE.Vector3(x, y, z);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const maxAniso = renderer.capabilities.getMaxAnisotropy();
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 2400);

const SUN = V(-0.34, 0.058, -0.94).normalize();
scene.add(new THREE.HemisphereLight(0xaac4ec, 0x0b1a2c, 0.8));
const key = new THREE.DirectionalLight(0xffdcb4, 2.3); key.position.set(0.55, 0.55, 0.7); scene.add(key);
const rim = new THREE.DirectionalLight(0xff9a55, 2.0); rim.position.copy(SUN).setY(0.25); scene.add(rim);

// ---------- sky and sea (the sea mirrors the same sky)
const COMMON = /* glsl */`
uniform vec3 uSun; uniform float uT;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
vec3 sky(vec3 d){
  float h = max(d.y, 0.0), s = max(dot(d, uSun), 0.0), side = max(dot(normalize(d.xz), normalize(uSun.xz)), 0.0);
  // dusk gradient: warm at the horizon on the sun's side, deep blue overhead
  vec3 c = mix(vec3(0.34, 0.41, 0.53), vec3(0.15, 0.26, 0.43), smoothstep(0.0, 0.07, h));
  c = mix(c, vec3(0.055, 0.115, 0.23), smoothstep(0.06, 0.18, h));
  c = mix(c, vec3(0.014, 0.036, 0.085), smoothstep(0.16, 0.5, h));
  c = mix(c, vec3(1.0, 0.50, 0.22), pow(side, 5.0) * exp(-h * 17.0) * 0.92);
  c = mix(c, vec3(1.0, 0.72, 0.40), pow(side, 24.0) * exp(-h * 30.0) * 0.8);
  // high broken cloud, laid on a flat ceiling so it draws together towards the horizon
  float cover = 0.0;
  if (h > 0.018 && h < 0.42) {          // cloud is only worked out where there can be some
    vec2 cp = d.xz / (h + 0.075);
    float w = fbm(cp * 0.55 + vec2(uT * 0.004, 0.0));
    float n = fbm(cp * vec2(0.75, 1.5) + w * 2.4) * 0.72 + fbm(cp * vec2(2.6, 4.2) - w) * 0.28;
    cover = smoothstep(0.46, 0.74, n) * smoothstep(0.018, 0.07, h) * (1.0 - smoothstep(0.22, 0.42, h));
    vec3 dim = mix(vec3(0.055, 0.090, 0.165), vec3(0.36, 0.17, 0.19), pow(side, 3.0));
    vec3 glow = mix(vec3(0.24, 0.27, 0.38), vec3(1.0, 0.55, 0.30), pow(side, 3.0));
    float edge = 1.0 - smoothstep(0.52, 0.70, n);          // thin edges catch the low sun
    c = mix(c, mix(dim, glow, edge * 0.85 + 0.1), cover * 0.9);
  }
  // a low bank of cloud sitting on the horizon
  vec2 bp = vec2(atan(d.z, d.x) * 9.0, h * 90.0);
  float bank = smoothstep(0.012 + 0.030 * fbm(vec2(bp.x * 0.7, 3.0)), 0.004, h) * 0.75;
  c = mix(c, mix(vec3(0.10, 0.15, 0.25), vec3(0.42, 0.20, 0.17), pow(side, 4.0)), bank * (0.7 + 0.3 * noise(bp)));
  // the sun and its halo
  c += vec3(1.0, 0.82, 0.55) * (smoothstep(0.99986, 0.99993, s) * 1.9 + pow(s, 900.0) * 0.55 + pow(s, 70.0) * 0.22) * (1.0 - cover * 0.75) * (1.0 - bank * 0.6);
  return c;
}`;
const uniforms = { uSun: { value: SUN }, uT: { value: 0 } };
const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 32), new THREE.ShaderMaterial({
  uniforms, side: THREE.BackSide, depthWrite: false,
  vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: COMMON + 'varying vec3 vD; void main(){ gl_FragColor = vec4(sky(normalize(vD)), 1.0); }',
}));
skyMesh.frustumCulled = false; scene.add(skyMesh);

const WAVES = /* glsl */`
const float SPEED = 2.1;
vec3 wave(vec2 q, vec2 dir, float f, float a, float v){ float ph = dot(dir, q) * f + uT * v; return vec3(a * sin(ph), a * f * cos(ph) * dir); }
vec3 waves(vec2 q){
  return wave(q, vec2(0.80, 0.60), 0.55, 0.085, 1.1) + wave(q, vec2(0.20, 0.98), 0.93, 0.045, 1.5)
       + wave(q, vec2(-0.62, 0.78), 1.55, 0.022, 2.0) + wave(q, vec2(0.96, -0.28), 2.60, 0.010, 2.7);
}`;
// a ring grid: fine near the ship, coarse at the horizon
const seaGeo = (() => {
  const NR = 170, NA = 220, pos = [], idx = [];
  for (let i = 0; i <= NR; i++) { const r = 1400 * Math.pow(i / NR, 2.6); for (let j = 0; j <= NA; j++) { const a = j / NA * TAU; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
  for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + 1, c = a + NA + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
})();
const sea = new THREE.Mesh(seaGeo, new THREE.ShaderMaterial({
  uniforms,
  vertexShader: 'uniform float uT;' + WAVES + `
    varying vec3 vW;
    void main(){ vec3 w = position; float k = 1.0 - smoothstep(28.0, 120.0, length(w.xz));
      w.y += waves(w.xz + vec2(uT * SPEED, 0.0)).x * k; vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
  fragmentShader: COMMON + WAVES + `
    varying vec3 vW;
    // wind sea: trains of sharp-crested waves, each one pushing the next sideways. A train finer than a
    // pixel is faded out, so the far water stays calm instead of turning into grain.
    vec2 slopes(vec2 q, float px){
      vec2 g = vec2(0.0); float f = 0.75, a = 0.17, ang = 0.65;
      for (int i = 0; i < 11; i++) {
        vec2 dir = vec2(cos(ang), sin(ang));
        float ph = dot(dir, q) * f + uT * (1.25 * sqrt(f) + 0.3);
        float crest = exp(sin(ph) - 1.0), d = crest * cos(ph);
        g += dir * d * a * f * (1.0 - smoothstep(0.7, 2.2, px * f));
        q -= dir * d * a * 0.9;
        ang += (fract(float(i) * 0.618) - 0.5) * 2.6 + 0.12;
        if (abs(ang - 0.65) > 1.5) ang = 0.65 + (ang - 0.65) * 0.25;
        f *= 1.21; a *= 0.79;
      }
      return g;
    }
    void main(){
      vec3 toEye = cameraPosition - vW; float dist = length(toEye); vec3 E = toEye / dist;
      vec2 q = vW.xz + vec2(uT * SPEED, 0.0);
      float px = length(fwidth(q)) * 0.6;
      vec2 warp = vec2(noise(q * 0.11), noise(q * 0.11 + 7.3)) * 4.0;
      float gust = 0.55 + 0.9 * noise(q * 0.045 + vec2(uT * 0.03, 0.0));          // patches of rough and smooth water
      vec2 g = waves(q + warp).yz * (0.75 / (1.0 + dist * 0.006)) + slopes(q + warp, px) * gust;
      vec3 N = normalize(vec3(-g.x, 1.0, -g.y)), R = reflect(-E, N); R.y = abs(R.y);
      float fres = 0.025 + 0.975 * pow(1.0 - max(dot(N, E), 0.0), 5.0);
      float rough = smoothstep(25.0, 420.0, dist);
      R = normalize(R + vec3(0.0, rough * 0.035, 0.0));
      vec3 col = mix(vec3(0.004, 0.026, 0.050), sky(R), clamp(fres * 0.95 + 0.035, 0.0, 1.0));
      col += vec3(0.0, 0.040, 0.048) * pow(clamp(dot(g, E.xz) * 2.2 + 0.25, 0.0, 1.0), 2.0) * (1.0 - rough);   // light through the wave faces
      float glint = max(dot(R, uSun), 0.0);
      col += vec3(1.0, 0.62, 0.32) * (pow(glint, mix(420.0, 90.0, rough)) * mix(2.6, 0.75, rough) + pow(glint, 30.0) * 0.10);
      // foam: along the hull, the two arms of the bow wave and the churned wake astern
      float x = vW.x, z = abs(vW.z);
      float hb = 2.4;
      if (x > 8.0) hb = 2.4 * max(1.0 - pow(clamp((x - 8.0) / 6.4, 0.0, 1.0), 1.6), 0.0);
      if (x < -9.0) hb = 2.4 * (1.0 - 0.33 * pow(clamp((-9.0 - x) / 6.0, 0.0, 1.0), 2.0));
      float along = step(-15.2, x) * step(x, 14.9) * smoothstep(0.8, 0.0, z - hb) * (0.4 + 0.6 * smoothstep(5.0, 13.5, x));
      float back = 14.7 - x, arm = 0.0;
      if (back > 0.0) arm = exp(-pow((z - (0.15 + back * 0.34)) / (0.24 + back * 0.05), 2.0)) * exp(-back / 24.0);
      float astern = 0.0;
      if (x < -13.5) { float wd = 1.9 + (-13.5 - x) * 0.12; astern = smoothstep(wd, wd * 0.2, z) * exp((x + 13.5) / 30.0); }
      float f = along + arm * 0.95 + astern * 1.15;
      float n = fbm(q * vec2(1.15, 2.1)) + 0.35 * noise(q * 6.0);
      float foam = smoothstep(0.3, 1.0, f * (0.25 + 1.15 * n));
      col = mix(col, vec3(0.10, 0.27, 0.33), clamp(astern * 0.55, 0.0, 1.0));
      col = mix(col, vec3(0.78, 0.85, 0.90), foam * 0.93);
      col = mix(col, sky(normalize(vec3(-E.x, 0.004, -E.z))), smoothstep(140.0, 1250.0, dist) * 0.92);
      gl_FragColor = vec4(col, 1.0);
    }`,
}));
sea.frustumCulled = false; scene.add(sea);

// ---------- the ship
const ship = new THREE.Group(); scene.add(ship);
const std = (color, metalness = 0.2, roughness = 0.55, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, envMapIntensity: 0.35, ...extra });
const add = (geo, mat, x, y, z, parent = ship) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
const bx = (w, h, d, mat, x, y, z, r = 0.03, parent = ship) => add(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2)), mat, x, y, z, parent);
const rod = (r, h, mat, x, y, z, parent = ship) => add(new THREE.CylinderGeometry(r, r, h, 10), mat, x, y, z, parent);
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw && draw(c.getContext('2d'), w, h); return c; };
const tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; return t; };
const white = std(0xe7edf2, 0.2, 0.45), grey = std(0x7c8892, 0.6, 0.45), darkG = std(0x252d36, 0.5, 0.55), black = std(0x0c0f12, 0.2, 0.6);

// hull, lofted from the keel to the deck with a raked, flared bow
const DECK = 1.45, N = 90;
const LEVELS = [ // height, beam share, bow end, bow fullness, stern pinch
  [-0.95, 0.02, 13.5, 1.2, 0.9], [-0.9, 0.7, 13.6, 1.3, 0.85], [-0.55, 0.95, 13.9, 1.4, 0.65], [0.02, 0.99, 14.35, 1.6, 0.38],
  [0.14, 1.0, 14.45, 1.65, 0.33], [0.8, 1.0, 14.85, 2.0, 0.18], [DECK, 1.0, 15.35, 2.5, 0.09]];
const point = (k, u, side) => {
  const [y, f, end, full, pinch] = LEVELS[k], x = lerp(-15, end, u);
  let s = 1; if (u > 0.74) s = Math.max(0, 1 - Math.pow((u - 0.74) / 0.26, full)); if (u < 0.2) s = 1 - pinch * Math.pow((0.2 - u) / 0.2, 2);
  const lift = k === LEVELS.length - 1 ? 0.42 * smooth((u - 0.88) / 0.025) : k === LEVELS.length - 2 ? 0.18 * smooth((u - 0.88) / 0.06) : 0;
  return [x, y + lift, side * 2.4 * f * s];
};
const strip = (a, b, mat) => {
  const pos = [], idx = [];
  [1, -1].forEach((side) => {
    const base = pos.length / 3;
    for (let i = 0; i <= N; i++) pos.push(...point(a, i / N, side), ...point(b, i / N, side));
    for (let i = 0; i < N; i++) { const p = base + i * 2; if (side > 0) idx.push(p, p + 2, p + 1, p + 1, p + 2, p + 3); else idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return add(g, mat, 0, 0, 0);
};
const hullPaint = (color) => std(color, 0.35, 0.42, { side: THREE.DoubleSide, envMapIntensity: 0.55 });
const antifoul = hullPaint(0x9c1c22), boot = hullPaint(0xe9eef2), navy = hullPaint(0x143f66);
for (let k = 0; k < LEVELS.length - 1; k++) strip(k, k + 1, k < 3 ? antifoul : k === 3 ? boot : navy);
{ // flat stern
  const pos = [], mats = [antifoul, antifoul, antifoul, boot, navy, navy];
  for (let k = 0; k < LEVELS.length - 1; k++) { const a = point(k, 0, 1), b = point(k + 1, 0, 1), c = point(k + 1, 0, -1), d = point(k, 0, -1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.computeVertexNormals(); add(g, mats[k], 0, 0, 0); }
  const top = LEVELS.length - 1, idx = [];
  for (let i = 0; i <= N; i++) { const a = point(top, i / N, 1), b = point(top, i / N, -1); pos.push(a[0], a[1] - 0.02, a[2], b[0], b[1] - 0.02, b[2]); }
  for (let i = 0; i < N; i++) { const p = i * 2; idx.push(p, p + 2, p + 1, p + 1, p + 2, p + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); add(g, std(0x59323a, 0.2, 0.8, { side: THREE.DoubleSide }), 0, 0, 0);
  // deck edge and railings
  [1, -1].forEach((side) => {
    const edge = []; for (let i = 0; i <= N; i++) edge.push(V(...point(top, i / N, side)));
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge), 220, 0.035, 6), boot, 0, 0, 0);
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge.map((v) => v.clone().add(V(0, 0.2, 0)))), 220, 0.01, 5), white, 0, 0, 0);
    for (let i = 0; i <= N; i += 2) { const v = edge[i]; rod(0.008, 0.2, white, v.x, v.y + 0.1, v.z); }
    // anchor and its hawse
    const a = point(5, 0.935, side); const h = new THREE.Group(); h.position.set(a[0], a[1] + 0.12, a[2] + side * 0.05); ship.add(h);
    bx(0.08, 0.42, 0.06, black, 0, 0, 0, 0.02, h); bx(0.36, 0.08, 0.06, black, 0, -0.2, 0, 0.02, h);
  });
}
const bulb = add(new THREE.SphereGeometry(0.55, 24, 18), antifoul, 14.2, -0.5, 0); bulb.scale.set(1.8, 0.8, 0.8);

// containers
const ribs = tex(canvas(512, 128, (c, w, h) => {
  c.fillStyle = '#e9e9e9'; c.fillRect(0, 0, w, h);
  for (let x = 10; x < w - 8; x += 22) { c.fillStyle = '#a9a9a9'; c.fillRect(x, 8, 7, h - 16); c.fillStyle = '#ffffff'; c.fillRect(x + 7, 8, 4, h - 16); }
  c.strokeStyle = '#6e6e6e'; c.lineWidth = 9; c.strokeRect(2, 2, w - 4, h - 4);
}));
const CL = 1.5, CH = 0.36, CW = 0.35;
const colours = [0xa3262c, 0x1f5e8e, 0x136f72, 0xc4621f, 0x8d99a3, 0xdfe3e6, 0x2d6b45, 0x173a5e, 0x8a4330, 0xb98a1e];
const slots = [];
const heights = [3, 4, 5, 5, 6, 5, 6, 6, 5, 5, 4, 3];
heights.forEach((tall, b) => {
  const x = -8.15 + b * 1.64;
  for (let r = -6; r <= 6; r++) {
    const z = r * (CW + 0.01), u = (x + CL / 2 + 15) / 30.35, room = Math.abs(point(6, u, 1)[2]);
    if (Math.abs(z) + CW / 2 > room - 0.04) continue;
    const high = tall - (rnd() < 0.3 ? 1 : 0) - (Math.abs(r) === 6 && rnd() < 0.4 ? 1 : 0);
    for (let l = 0; l < high; l++) {
      const y = DECK + 0.06 + CH / 2 + l * (CH + 0.008);
      slots.push([x, y, z, 0.62 + 0.38 * Math.min(1, (l + 1) / tall)]);
    }
  }
});
const stack = new THREE.InstancedMesh(new THREE.BoxGeometry(CL, CH, CW), std(0xffffff, 0.3, 0.55, { map: ribs, envMapIntensity: 0.4 }), slots.length);
{ const m = new THREE.Matrix4(), col = new THREE.Color(); slots.forEach(([x, y, z, ao], i) => { m.makeTranslation(x, y, z); stack.setMatrixAt(i, m); col.setHex(colours[Math.floor(rnd() * colours.length)]).multiplyScalar(ao); stack.setColorAt(i, col); }); }
stack.frustumCulled = false; ship.add(stack);
// the name painted large along both sides of the hull
{
  const LW = 12.6, LH = 1.14, cv = canvas(4096, Math.round(4096 * LH / LW)), t = tex(cv);
  const paint = (logo) => {
    const c = cv.getContext('2d'), W = cv.width, H = cv.height; c.clearRect(0, 0, W, H);
    const cut = 0.372, mh = H * 0.96, mw = logo ? mh * logo.naturalWidth * cut / logo.naturalHeight : 0, gap = logo ? H * 0.28 : 0;
    const name = 'BALAR CORPORATION'; let size = H * 0.78; c.font = `800 ${size}px Manrope,Arial`;
    size *= Math.min(1, (W * 0.98 - mw - gap) / c.measureText(name).width); c.font = `800 ${size}px Manrope,Arial`;
    const x = (W - mw - gap - c.measureText(name).width) / 2;
    if (logo) c.drawImage(logo, 0, 0, logo.naturalWidth * cut, logo.naturalHeight, x, (H - mh) / 2, mw, mh);
    c.fillStyle = '#f4f8fb'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(name, x + mw + gap, H * 0.53);
    t.needsUpdate = true;
  };
  const im = new Image(); const redraw = () => paint(im.complete && im.naturalWidth ? im : null);
  paint(null); im.onload = redraw; im.src = '/assets/logo.png'; document.fonts && document.fonts.ready.then(redraw);
  const mat = std(0xffffff, 0.15, 0.5, { map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.28, transparent: true, depthWrite: false });
  [1, -1].forEach((side) => { add(new THREE.PlaneGeometry(LW, LH), mat, -0.9, 0.79, side * 2.414).rotation.y = side > 0 ? 0 : Math.PI; });
}
// lashing bridges between the bays
for (let b = 0; b <= 11; b++) { const x = -8.97 + b * 1.64, u = (x + 15) / 30.35, w = Math.min(2.34, Math.abs(point(6, u, 1)[2]) - 0.03); [-1, 1].forEach((s) => bx(0.07, 0.9, 0.07, darkG, x, DECK + 0.45, s * w, 0.01)); bx(0.07, 0.05, w * 2, darkG, x, DECK + 0.9, 0, 0.01); }
bx(21, 0.07, 4.5, darkG, 0.6, DECK + 0.03, 0, 0.02);

// bridge, funnel and masts at the stern
const winTex = tex(canvas(512, 256, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); for (let r = 0; r < 2; r++) for (let i = 0; i < 22; i++) if (rnd() < 0.72) { c.fillStyle = rnd() < 0.8 ? '#ffd594' : '#cfe8ff'; c.fillRect(i * w / 22 + 5, h * 0.2 + r * h * 0.42, w / 22 - 11, h * 0.17); } }));
const lit = std(0xe7edf2, 0.2, 0.45, { emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 1.15 });
bx(2.6, 0.75, 4.3, white, -11.0, DECK + 0.38, 0, 0.08);
for (let i = 0; i < 4; i++) { const y = DECK + 1.0 + i * 0.5; bx(1.7 - i * 0.06, 0.46, 3.5 - i * 0.08, lit, -10.85, y, 0, 0.04); bx(1.95 - i * 0.06, 0.045, 3.75 - i * 0.08, white, -10.85, y + 0.25, 0, 0.015); }
const topY = DECK + 3.0;
bx(1.35, 0.46, 4.1, std(0x0e2438, 0.7, 0.12, { emissive: 0x9fd0ff, emissiveIntensity: 0.28, envMapIntensity: 1 }), -10.75, topY + 0.1, 0, 0.06);
bx(0.85, 0.07, 5.5, white, -10.75, topY - 0.14, 0, 0.02); bx(1.55, 0.09, 4.35, white, -10.75, topY + 0.38, 0, 0.03);
[-2.66, 2.66].forEach((z) => bx(0.7, 0.28, 0.22, white, -10.75, topY + 0.03, z, 0.05));
for (let i = -9; i <= 9; i++) bx(0.03, 0.44, 0.025, white, -10.06, topY + 0.1, i * 0.21, 0.006);
rod(0.07, 1.5, white, -10.9, topY + 1.15, 0); [0.55, 1.05].forEach((y) => bx(0.06, 0.04, 1.5 - y * 0.5, white, -10.9, topY + 0.4 + y, 0, 0.008));
const radar = bx(0.1, 0.07, 1.15, white, -10.9, topY + 1.97, 0, 0.02);
[-1.1, 1.2].forEach((z) => add(new THREE.SphereGeometry(0.2, 20, 14), white, -11.0, topY + 0.65, z));
bx(1.25, 2.5, 1.5, navy, -13.0, DECK + 1.9, 0, 0.35); bx(1.28, 0.34, 1.53, std(0xc9102c, 0.25, 0.4), -13.0, DECK + 2.45, 0, 0.06); bx(1.27, 0.07, 1.52, boot, -13.0, DECK + 2.7, 0, 0.02);
bx(1.15, 0.32, 1.38, black, -13.0, DECK + 3.26, 0, 0.12); [-0.35, 0.35].forEach((z) => rod(0.13, 0.5, black, -13.05, DECK + 3.55, z));
bx(1.9, 0.85, 3.4, white, -13.1, DECK + 0.42, 0, 0.1);
// orange lifeboats on davits
[-1, 1].forEach((s) => { const b = add(new THREE.CapsuleGeometry(0.2, 0.75, 8, 16), std(0xff6a12, 0.15, 0.4, { emissive: 0x3a1200 }), -12.1, DECK + 1.12, s * 2.0); b.rotation.z = Math.PI / 2; b.scale.y = 1; [-0.4, 0.4].forEach((d) => rod(0.03, 0.9, white, -12.1 + d, DECK + 0.75, s * 2.16)); });
// foremast and forecastle gear
rod(0.05, 1.7, white, 13.5, DECK + 1.2, 0); bx(0.05, 0.04, 0.7, white, 13.5, DECK + 1.75, 0, 0.008);
[-0.45, 0.45].forEach((z) => { add(new THREE.CylinderGeometry(0.17, 0.17, 0.36, 16), darkG, 12.8, DECK + 0.62, z).rotation.x = Math.PI / 2; });

// lights
const dot = tex(canvas(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.16, 'rgba(255,255,255,.65)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }));
const lamps = [];
const lamp = (x, y, z, color, s) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); m.position.set(x, y, z); m.scale.setScalar(s); ship.add(m); lamps.push({ m, s, ph: rnd() * 9 }); };
lamp(-10.75, topY + 0.05, 2.82, 0x28ff80, 0.8); lamp(-10.75, topY + 0.05, -2.82, 0xff3030, 0.8);
lamp(13.5, DECK + 2.08, 0, 0xfff2d8, 0.9); lamp(-10.9, topY + 2.12, 0, 0xfff2d8, 0.8); lamp(-15.05, DECK + 0.35, 0, 0xfff2d8, 0.6);
for (let i = 0; i < 9; i++) lamp(-8.97 + i * 2.46, DECK + 0.2, Math.min(2.42, Math.abs(point(6, (-8.97 + i * 2.46 + 15) / 30.35, 1)[2]) + 0.02), 0xffcf8a, 0.34);

// funnel haze
const puffs = Array.from({ length: 16 }, (_, i) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: 0x8b97a8, transparent: true, depthWrite: false })); ship.add(m); return { m, ph: i / 16, z: rnd() - 0.5 }; });
// spray thrown up at the stem
const NS = 420, sprayPos = new Float32Array(NS * 3);
const sprayGeo = new THREE.BufferGeometry(); sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
const spray = new THREE.Points(sprayGeo, new THREE.PointsMaterial({ map: dot, color: 0xdcecf8, size: 0.2, transparent: true, opacity: 0.55, depthWrite: false })); spray.frustumCulled = false; scene.add(spray);
const drops = Array.from({ length: NS }, () => ({ ph: rnd(), side: rnd() < 0.5 ? -1 : 1, a: rnd(), b: rnd(), c: rnd() }));

// ---------- animation
let W0 = 0, H0 = 0;
const look = V(0, 0, 0);
window.ship3d = {
  ready: true,
  canvas: renderer.domElement,
  render({ W, H, cx, cy, bw, p, t }) {
    const d = Math.min(devicePixelRatio || 1, 1.35), phone = W < 900;
    if (W !== W0 || H !== H0) { W0 = W; H0 = H; renderer.setPixelRatio(d); renderer.setSize(W, H, false); }
    uniforms.uT.value = t % 600;
    const k = smooth(seg(p, 0.862, 0.952)), drift = seg(p, 0.952, 1);
    ship.position.y = 0.2 + Math.sin(t * 0.9) * 0.035;
    ship.rotation.set(Math.sin(t * 0.55) * 0.008, 0, Math.sin(t * 0.7) * 0.004);
    radar.rotation.y = t * 2.2;
    lamps.forEach((l) => l.m.scale.setScalar(l.s * (0.9 + 0.1 * Math.sin(t * 3 + l.ph))));
    puffs.forEach((q) => { const u = (t * 0.11 + q.ph) % 1; q.m.position.set(-13.1 - u * 11, DECK + 3.75 + Math.pow(u, 0.6) * 1.5, q.z * (0.4 + u * 2)); q.m.scale.setScalar(0.5 + u * 2.8); q.m.material.opacity = 0.24 * Math.min(1, u * 7) * (1 - u); });
    drops.forEach((q, i) => { const u = (t * (0.75 + q.c * 0.5) + q.ph) % 1, back = u * (1.6 + q.a * 2.6); sprayPos[i * 3] = 14.75 - back + (q.b - 0.5) * 0.3; sprayPos[i * 3 + 1] = 0.06 + Math.sin(Math.PI * u) * (0.2 + q.b * 0.75); sprayPos[i * 3 + 2] = q.side * (0.12 + back * 0.36 + q.c * u * 0.7); });
    sprayGeo.attributes.position.needsUpdate = true;

    // from close off the bow, back and up to the whole ship
    const az = (lerp(66, phone ? 44 : 36, k) - drift * 7) * RAD + Math.sin(t * 0.23) * 0.012, el = (lerp(3.6, 7.0, k) + drift * 0.6) * RAD;
    look.set(lerp(7.5, -0.6, k), lerp(2.0, 1.6, k), 0);
    const vw = lerp(phone ? 16 : 19, phone ? 31 : 33.5, k), R = lerp(52, 74, k);
    camera.position.set(look.x + Math.sin(az) * Math.cos(el) * R, look.y + Math.sin(el) * R, look.z + Math.cos(az) * Math.cos(el) * R);
    camera.lookAt(look);
    skyMesh.position.copy(camera.position);
    camera.aspect = W / H;
    camera.fov = 2 * Math.atan((H * vw / bw / 2) / R) / RAD;
    camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
    renderer.render(scene, camera);
  },
};
