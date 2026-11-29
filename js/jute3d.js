// Jute sack made by code: a standing sack with a rolled mouth and a tied bundle of folded sacks.
import * as THREE from 'three';

const clamp = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// smooth 3D noise, -1..1
const hash = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
export function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = smooth(x - X), v = smooth(y - Y), w = smooth(z - Z);
  const at = (i, j, k) => hash(X + i, Y + j, Z + k);
  return mix(mix(mix(at(0, 0, 0), at(1, 0, 0), u), mix(at(0, 1, 0), at(1, 1, 0), u), v), mix(mix(at(0, 0, 1), at(1, 0, 1), u), mix(at(0, 1, 1), at(1, 1, 1), u), v), w) * 2 - 1;
}
const maker = (start) => { let seed = start; return () => (seed = (seed * 16807) % 2147483647) / 2147483647; };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };

// Woven burlap, worked out pixel by pixel: uneven yarns going over and under, twisted fibres, dark gaps.
// "ink" is a drawing whose colours soak into the threads; "dye" gives some upright yarns their own colour.
export function weave(w, h, pitch, { seed = 5, tone = 1, ink = null, dye = null, relief = 2.4, twill = false, open = false } = {}) {
  const rnd = maker(seed);
  const yarns = (count, length) => Array.from({ length: count }, (_, i) => {
    const centre = new Float32Array(length), half = new Float32Array(length), light = new Float32Array(length);
    const p = [rnd() * 9, rnd() * 9, rnd() * 9, rnd() * 9], base = (i - 0.5) * pitch + (rnd() - 0.5) * pitch * 0.22, thick = (open ? 0.31 : 0.46) + rnd() * (open ? 0.11 : 0.14), shade = 0.84 + rnd() * 0.3, warm = rnd();
    for (let s = 0; s < length; s++) {
      const q = s / pitch;
      centre[s] = base + pitch * (0.13 * Math.sin(q * 0.31 + p[0]) + 0.07 * Math.sin(q * 1.13 + p[1]));
      const slub = Math.max(0, Math.sin(q * 0.19 + p[2]) * Math.sin(q * 0.057 + p[3]) - 0.55);
      half[s] = pitch * thick * (1 + 0.2 * Math.sin(q * 0.53 + p[1]) + 0.1 * Math.sin(q * 2.1 + p[2]) + slub * 0.9);
      light[s] = shade * (1 + 0.09 * Math.sin(q * 0.23 + p[3]));
    }
    return { centre, half, light, warm, phase: p[0] * 7 };
  });
  const nx = Math.ceil(w / pitch) + 3, ny = Math.ceil(h / pitch) + 3;
  const warp = yarns(nx, h), weft = yarns(ny, w);
  const dyed = dye ? Array.from({ length: nx }, (_, i) => dye((i - 0.5) * pitch / w)) : null;
  const inkData = ink ? ink.getContext('2d').getImageData(0, 0, w, h).data : null;
  const [col, cc] = canvas(w, h), out = cc.createImageData(w, h), px = out.data, height = new Float32Array(w * h);
  let grain = seed * 7919;
  const speck = () => { grain = (Math.imul(grain, 1664525) + 1013904223) | 0; return (grain >>> 24) / 255 - 0.5; };
  const wave = new Float32Array(2048); for (let i = 0; i < 2048; i++) wave[i] = Math.sin(i / 2048 * TAU);
  const sin = (v) => wave[(v * 325.949) & 2047];
  const upDown = (n) => Float32Array.from({ length: n }, (_, v) => Math.cos(Math.PI * (v / pitch - 0.5)));
  const cosY = upDown(h), cosX = upDown(w);
  // twill: the upright yarns float over three and under one, stepping by one, which draws the diagonal rib
  const rib = (v) => Math.max(-1, Math.min(1, 1.6 * Math.cos(Math.PI / 2 * v) + 0.9));
  // the yarn covering a point: which one, and how far from its middle (-1..1)
  const A = { k: -1, d: 0 }, B = { k: -1, d: 0 };
  const find = (hit, set, cell, across, along) => {
    let d = 1, at = -1;
    for (let k = cell, end = Math.min(cell + 3, set.length); k < end; k++) { const y = set[k], q = (across - y.centre[along]) / y.half[along]; if (q < d && q > -d) { d = q < 0 ? -q : q; at = k; hit.d = q; } }
    hit.k = at;
  };
  for (let y = 0; y < h; y++) {
    const j0 = Math.floor(y / pitch);
    for (let x = 0; x < w; x++) {
      find(A, warp, Math.floor(x / pitch), x, y); find(B, weft, j0, y, x);
      let ha = 0, hb = 0;
      if (A.k >= 0) ha = Math.sqrt(1 - A.d * A.d) * (0.62 + 0.38 * (twill ? rib(y / pitch - 0.5 + A.k) : A.k & 1 ? -cosY[y] : cosY[y]));
      if (B.k >= 0) hb = Math.sqrt(1 - B.d * B.d) * (0.62 - 0.38 * (twill ? rib(x / pitch - 0.5 + B.k) : B.k & 1 ? -cosX[x] : cosX[x]));
      const n = speck();
      let r, g, bl, top = 0;
      if (ha === 0 && hb === 0) { r = 52 + n * 26; g = 34 + n * 18; bl = 17 + n * 10; }
      else {
        const up = ha >= hb, s = up ? A : B, yarn = up ? warp[A.k] : weft[B.k], along = up ? y : x;
        top = up ? ha : hb;
        const twist = sin((along + s.d * pitch * 1.25) * (6.6 / pitch) + yarn.phase) * 0.085 + sin(s.d * 7 + along * 0.11 + yarn.phase) * 0.05;
        const lit = (0.5 + 0.56 * top) * yarn.light[along] * (1 + twist + n * 0.2) * tone;
        r = (187 + yarn.warm * 14) * lit; g = (137 + yarn.warm * 8) * lit; bl = (86 - yarn.warm * 8) * lit;
        const tint = up && dyed ? dyed[A.k] : null;
        if (tint) { r = tint[0] * lit; g = tint[1] * lit; bl = tint[2] * lit; }
      }
      const o = (y * w + x) * 4;
      if (inkData && inkData[o + 3] > 0) {
        const k = (inkData[o + 3] / 255) * clamp(0.62 + 0.45 * top + n * 0.35 + 0.2 * noise(x / 90, y / 90, seed));
        r = mix(r, inkData[o] * (0.6 + 0.5 * top), k); g = mix(g, inkData[o + 1] * (0.6 + 0.5 * top), k); bl = mix(bl, inkData[o + 2] * (0.6 + 0.5 * top), k);
      }
      px[o] = r; px[o + 1] = g; px[o + 2] = bl; px[o + 3] = 255;
      height[y * w + x] = top;
    }
  }
  cc.putImageData(out, 0, 0);
  // loose fibres lying across the cloth
  for (let i = 0; i < w * h / 900; i++) {
    const x = rnd() * w, y = rnd() * h, a = rnd() * TAU, len = pitch * (0.8 + rnd() * 3.2);
    cc.strokeStyle = rnd() < 0.62 ? `rgba(240,208,156,${0.14 + rnd() * 0.32})` : `rgba(70,44,18,${0.18 + rnd() * 0.34})`;
    cc.lineWidth = 0.5 + rnd() * 1.1; cc.beginPath(); cc.moveTo(x, y);
    cc.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + (rnd() - 0.5) * pitch, y + Math.sin(a) * len * 0.5 + (rnd() - 0.5) * pitch, x + Math.cos(a) * len, y + Math.sin(a) * len); cc.stroke();
  }
  // the relief as a normal map
  const [nor, nc] = canvas(w, h), nd = nc.createImageData(w, h), q = nd.data;
  for (let y = 0, i = 0; y < h; y++) {
    const above = y ? -w : 0, below = y < h - 1 ? w : 0;
    for (let x = 0; x < w; x++, i++) {
      const dx = (height[x ? i - 1 : i + w - 1] - height[x < w - 1 ? i + 1 : i - w + 1]) * relief, dy = (height[i + below] - height[i + above]) * relief, f = 127.5 / Math.sqrt(dx * dx + dy * dy + 1), o = i * 4;
      q[o] = dx * f + 127.5; q[o + 1] = dy * f + 127.5; q[o + 2] = f + 127.5; q[o + 3] = 255;
    }
  }
  nc.putImageData(nd, 0, 0);
  return { col, nor };
}

// all the cloth is woven once and shared by every renderer on the page
let CLOTH = null;
export function cloths() {
  if (CLOTH) return CLOTH;
  const k = innerWidth < 900 ? 0.62 : 1, S = (v) => Math.round(v * k);
  const green = [44, 112, 76], red = [158, 46, 44];
  const stripes = (list) => (u) => { for (const [at, wide, c] of list) if (Math.abs(u - at) < wide) return c; return null; };

  // the printed face
  const W = S(2304), H = S(912), [ink, c] = canvas(W, H), rnd = maker(41);
  c.scale(k, k);
  const mid = 1152, Y = (v) => 912 * (1 - v), navy = 'rgb(18,34,52)';
  c.textAlign = 'center'; c.fillStyle = navy;
  c.font = '800 132px Arial'; c.fillText('BALAR', mid, Y(0.575));
  c.font = '800 41px Arial'; c.fillText('C O R P O R A T I O N', mid, Y(0.513));
  c.fillStyle = 'rgb(150,18,40)'; c.fillRect(mid - 250, Y(0.48), 500, 12);
  c.fillStyle = navy; c.font = '800 86px Arial'; c.fillText('JUTE SACKS', mid, Y(0.355));
  c.font = '800 44px Arial'; c.fillText('MADE IN INDIA', mid, Y(0.255));
  // stencil printing wears unevenly
  c.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(0,0,0,${rnd() * 0.5})`; c.beginPath(); c.arc(mid - 380 + rnd() * 760, Y(0.68) + rnd() * 450, rnd() * 4.5, 0, TAU); c.fill(); }
  c.globalCompositeOperation = 'source-over';
  // side seams, sewn with heavy thread, and the bottom seam
  const thread = (x0, y0, x1, y1, step, colour, wide) => {
    const len = Math.hypot(x1 - x0, y1 - y0), n = Math.floor(len / step), ux = (x1 - x0) / len, uy = (y1 - y0) / len;
    c.strokeStyle = colour; c.lineWidth = wide; c.lineCap = 'round';
    for (let i = 0; i < n; i++) { const x = x0 + ux * i * step + (rnd() - 0.5) * 3, y = y0 + uy * i * step + (rnd() - 0.5) * 3; c.beginPath(); c.moveTo(x - uy * 10 - ux * 5, y + ux * 10 - uy * 5); c.lineTo(x + uy * 10 + ux * 5, y - ux * 10 + uy * 5); c.stroke(); }
  };
  [576, 1728].forEach((x) => { c.fillStyle = 'rgba(40,24,8,.5)'; c.fillRect(x - 3, 0, 6, 912); thread(x, 0, x, 912, 21, 'rgba(236,212,170,.95)', 6); });
  thread(0, Y(0.045), 2304, Y(0.045), 24, 'rgba(236,212,170,.95)', 6);

  CLOTH = {
    body: weave(W, H, 10 * k, { seed: 5, ink, dye: stripes([[0.172, 0.0045, green], [0.19, 0.0045, red], [0.208, 0.0045, green], [0.792, 0.0045, green], [0.81, 0.0045, red], [0.828, 0.0045, green]]) }),
    cuff: weave(S(1536), S(128), 8.5 * k, { seed: 17, tone: 1.05 }),
    inner: weave(S(1024), S(320), 8 * k, { seed: 29, tone: 0.55 }),
    flat: weave(S(640), S(448), 9 * k, { seed: 53, tone: 1.08, dye: stripes([[0.15, 0.024, [26, 128, 80]], [0.215, 0.022, [180, 38, 36]], [0.28, 0.024, [26, 128, 80]]]) }),
    edge: weave(S(640), S(64), 6.5 * k, { seed: 67, tone: 0.92 }),
  };
  // a folded sack shows its two walls along the edge
  const e = CLOTH.edge.col.getContext('2d'), ew = CLOTH.edge.col.width, eh = CLOTH.edge.col.height;
  const gap = e.createLinearGradient(0, eh * 0.28, 0, eh * 0.72); gap.addColorStop(0, 'rgba(28,16,4,0)'); gap.addColorStop(0.5, 'rgba(28,16,4,.8)'); gap.addColorStop(1, 'rgba(28,16,4,0)');
  e.fillStyle = gap; e.fillRect(0, eh * 0.28, ew, eh * 0.44);
  return CLOTH;
}

let MODEL = null;
export function buildJute(maxAniso = 4) {
  if (!MODEL) MODEL = model(maxAniso);
  return MODEL.clone();
}

function model(maxAniso) {
  const rnd = maker(913), cloth = cloths();
  const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; return t; };
  const fabric = (b, extra = {}) => new THREE.MeshPhysicalMaterial({ map: tex(b.col), normalMap: tex(b.nor, false), normalScale: new THREE.Vector2(0.85, 0.85), roughness: 0.94, metalness: 0, envMapIntensity: 0.42, sheen: 0.35, sheenRoughness: 0.8, sheenColor: new THREE.Color(0xc79a62), ...extra });
  const group = new THREE.Group(), sack = new THREE.Group(), bundle = new THREE.Group(); group.add(sack, bundle);
  const shade = (m) => { m.castShadow = m.receiveShadow = true; return m; };
  const SUN = V(3.5, 5, 4).normalize();
  // fine fibres that stick out of the cloth and soften every outline
  function fibres(parent, count, sample, length, strength = 0.6) {
    const pos = [], col = [];
    for (let i = 0; i < count; i++) {
      const [p, n] = sample(i), len = length * (0.35 + rnd() * rnd() * 1.5), jit = () => V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(len * 1.1);
      const a = p, b = p.clone().addScaledVector(n, len * 0.6).add(jit()), d = b.clone().addScaledVector(n, len * 0.35).add(jit());
      const lit = (0.3 + 0.7 * Math.max(0, n.dot(SUN))) * (0.75 + rnd() * 0.5), c = new THREE.Color().setRGB(0.78 * lit, 0.6 * lit, 0.38 * lit, THREE.SRGBColorSpace);
      [a, b, b, d].forEach((v) => { pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); });
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    parent.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: strength, depthWrite: false })));
  }

  // ---------- the standing sack
  const H = 1.46;
  const keys = [[0, 0.52, 0.32], [0.045, 0.625, 0.435], [0.2, 0.665, 0.485], [0.45, 0.61, 0.43], [0.68, 0.545, 0.36], [0.83, 0.505, 0.315], [0.92, 0.535, 0.33], [1, 0.585, 0.37]];
  function size(v) {
    let i = 1; while (i < keys.length - 1 && v > keys[i][0]) i++;
    const a = keys[i - 1], b = keys[i], u = smooth((v - a[0]) / (b[0] - a[0]));
    return [a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
  }
  const N = 360, slices = new Map();
  // one horizontal slice, measured by length along the cloth so the print is not stretched
  function slice(v) {
    const key = Math.round(v * 1400); if (slices.has(key)) return slices.get(key);
    const [hw, hd] = size(v), pts = [], len = [0];
    for (let i = 0; i <= N; i++) {
      const a = -Math.PI + (i / N) * TAU, s = Math.sin(a), co = Math.cos(a);
      pts.push([hw * Math.sign(s) * Math.pow(Math.abs(s), 0.72), hd * Math.sign(co) * Math.pow(Math.abs(co), 0.72)]);
      if (i) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    }
    const sl = { pts, len }; slices.set(key, sl); return sl;
  }
  // how far the cloth is pushed in or out here: lumps, gathers under the neck, buckles at the foot
  function folds(u, v) {
    const a = (u - 0.5) * TAU, x = Math.sin(a), z = Math.cos(a);
    const ridge = (n) => Math.pow(1 - Math.abs(n), 3) - 0.35;
    const neck = smooth((v - 0.52) / 0.34), foot = Math.max(0, 1 - Math.abs(v - 0.14) / 0.17);
    const face = smooth(z) * Math.max(0, 1 - Math.abs(v - 0.42) / 0.34);
    let d = 0.04 * noise(x * 1.7 + 3, v * 3.1, z * 1.7) * (1 - 0.4 * face);
    d += 0.062 * ridge(noise(x * 4.6 + 9, v * 1.7 - x * 0.8, z * 4.6)) * neck * (1 - 0.5 * face);
    d += 0.043 * ridge(noise(x * 1.9, v * 15 + x * 2.2, z * 1.9 + 5)) * foot * (1 - 0.35 * face);
    d += 0.022 * ridge(noise(x * 3.2 + v * 5, v * 6.5 - z * 2, z * 3.2 + 11)) * (1 - 0.65 * face);
    d += 0.005 * noise(x * 16, v * 26, z * 16);
    d += 0.014 * (Math.exp(-Math.pow((u - 0.25) / 0.006, 2)) + Math.exp(-Math.pow((u - 0.75) / 0.006, 2)));
    return d;
  }
  function pointAt(u, v, grow = 1) {
    const sl = slice(v), want = u * sl.len[N];
    let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (sl.len[m] < want) lo = m; else hi = m; }
    const k = (want - sl.len[lo]) / (sl.len[hi] - sl.len[lo] || 1);
    let x = mix(sl.pts[lo][0], sl.pts[hi][0], k), z = mix(sl.pts[lo][1], sl.pts[hi][1], k);
    const d = folds(u, v), r = Math.hypot(x, z) || 1; x += (x / r) * d; z += (z / r) * d;
    // the two bottom corners stick out as little ears
    x += Math.sign(x) * 0.11 * Math.pow(clamp(Math.abs(x) / 0.6), 10) * smooth(1 - v / 0.19);
    const top = smooth((v - 0.55) / 0.45), a = u * TAU;
    const y = v * H + (0.05 * Math.sin(a * 2 + 1.1) + 0.03 * noise(Math.sin(a) * 3.4, 2, Math.cos(a) * 3.4)) * top - 0.012 * smooth(1 - v / 0.1) * Math.max(0, noise(a * 3, 0, 0));
    x += 0.04 * Math.sin(v * 2.7) * v; z += 0.016 * Math.sin(v * 4.1) * v;
    return V(x * grow, y, z * grow);
  }
  const normalAt = (u, v, grow = 1) => pointAt((u + 0.002) % 1, v, grow).sub(pointAt(u, v, grow)).cross(pointAt(u, Math.min(1, v + 0.004), grow).sub(pointAt(u, Math.max(0, v - 0.004), grow))).normalize();
  // a band of cloth between two heights; folds and the ground darken it
  function wall(low, high, cols, rows, grow, darken = () => 1) {
    const pos = [], uv = [], col = [], idx = [];
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const u = i / cols, v0 = low(u), v1 = high(u), v = v0 + (v1 - v0) * j / rows, p = pointAt(u, v, grow);
        pos.push(p.x, p.y, p.z); uv.push(u, j / rows);
        const s = Math.max(0.5, Math.min(1.12, 1 + folds(u, v) * 3.4)) * mix(0.42, 1, smooth(v / 0.13)) * darken(u, v);
        col.push(s, s, s);
      }
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i, b = a + cols + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    // join the two ends of the band so no line shows down the back
    const n = g.attributes.normal;
    for (let j = 0; j <= rows; j++) { const a = j * (cols + 1), b = a + cols; const m = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, m.x, m.y, m.z); n.setXYZ(b, m.x, m.y, m.z); }
    return g;
  }
  const ring = (u, at, k) => at + k * noise(Math.sin(u * TAU) * 3.1, at * 9, Math.cos(u * TAU) * 3.1);
  const cuffLow = (u) => ring(u, 0.85, 0.022), cuffTop = (u) => ring(u, 0.99, 0.01);
  const underCuff = (u, v) => 1 - 0.45 * Math.max(0, 1 - Math.abs(v - cuffLow(u) + 0.012) / 0.03);
  sack.add(shade(new THREE.Mesh(wall(() => 0, () => 0.9, 300, 130, 1, underCuff), fabric(cloth.body, { vertexColors: true }))));
  // the mouth, folded outwards
  sack.add(shade(new THREE.Mesh(wall(cuffLow, cuffTop, 300, 18, 1.058), fabric(cloth.cuff, { vertexColors: true, side: THREE.DoubleSide }))));
  const hemCloth = fabric(cloth.cuff);
  [hemCloth.map, hemCloth.normalMap].forEach((t) => { t.wrapS = THREE.RepeatWrapping; t.repeat.set(2, 1); });
  [[cuffTop, 1.035, 0.028], [cuffLow, 1.06, 0.015]].forEach(([at, grow, thick]) => {
    const pts = Array.from({ length: 180 }, (_, i) => pointAt(i / 180, at(i / 180), grow));
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 360, thick, 12, true), p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { const e = noise(p.getX(i) * 22, p.getY(i) * 22, p.getZ(i) * 22) * thick * 0.35; p.setXYZ(i, p.getX(i) + n.getX(i) * e, p.getY(i) + n.getY(i) * e, p.getZ(i) + n.getZ(i) * e); }
    g.computeVertexNormals(); sack.add(shade(new THREE.Mesh(g, hemCloth)));
  });
  // hand stitches round the fold
  const stitch = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.0036, 0.03, 3, 8), new THREE.MeshStandardMaterial({ color: 0x7e262a, roughness: 0.8 }), 70), dummy = new THREE.Object3D();
  for (let i = 0; i < 70; i++) {
    const u = (i + 0.3 * rnd()) / 70, v = cuffLow(u) + 0.027, a = pointAt(u, v - 0.011, 1.068), b = pointAt((u + 0.0055) % 1, v + 0.011, 1.068);
    dummy.position.copy(a).add(b).multiplyScalar(0.5); dummy.quaternion.setFromUnitVectors(V(0, 1, 0), b.sub(a).normalize()); dummy.updateMatrix(); stitch.setMatrixAt(i, dummy.matrix);
  }
  sack.add(shade(stitch));
  // inside of the sack, darker
  sack.add(new THREE.Mesh(wall(() => 0.45, cuffTop, 160, 34, 0.975, (u, v) => mix(0.25, 0.95, smooth((v - 0.55) / 0.45))), fabric(cloth.inner, { vertexColors: true, side: THREE.BackSide, envMapIntensity: 0.12, sheen: 0 })));
  const lid = (v, colour, grow) => {
    const g = new THREE.BufferGeometry(), pos = [0, v * H, 0], idx = [];
    for (let i = 0; i < 96; i++) { const p = pointAt(i / 96, v, grow); pos.push(p.x, p.y, p.z); idx.push(0, 1 + i, 1 + (i + 1) % 96); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    sack.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: colour, roughness: 1, side: THREE.DoubleSide, envMapIntensity: 0.1 })));
  };
  lid(0.6, 0x150d05, 0.96); lid(0.0, 0x3a2912, 1);
  // fibres on the body, a frayed edge on the fold and along the rim
  fibres(sack, 4200, () => { const u = rnd(), v = 0.02 + rnd() * 0.83; return [pointAt(u, v, 1.003), normalAt(u, v)]; }, 0.024, 0.55);
  fibres(sack, 900, () => { const u = rnd(), v = cuffLow(u) + rnd() * 0.006; return [pointAt(u, v, 1.063), normalAt(u, v).add(V(0, -1.4, 0)).normalize()]; }, 0.03, 0.8);
  fibres(sack, 900, () => { const u = rnd(), v = cuffTop(u) + rnd() * 0.006; return [pointAt(u, v, 1.04).add(V(0, 0.022, 0)), normalAt(u, 0.98).add(V(0, 0.9, 0)).normalize()]; }, 0.026, 0.7);
  sack.position.set(-0.22, 0, -0.1);

  // ---------- a tied bundle of folded sacks
  const edgeCloth = fabric(cloth.edge, { vertexColors: true }), faceCloth = fabric(cloth.flat, { vertexColors: true });
  const layers = 8, th = 0.056, BW = 0.88, BD = 0.62;
  let level = 0;
  for (let n = 0; n < layers; n++) {
    const wide = BW * (0.97 + rnd() * 0.05), deep = BD * (0.96 + rnd() * 0.06), ph = rnd() * 40, last = n === layers - 1;
    const g = new THREE.BoxGeometry(wide, th, deep, 48, 4, 32), p = g.attributes.position, col = [];
    const droop = [rnd(), rnd(), rnd(), rnd()];
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const ex = Math.abs(x) / (wide / 2), ez = Math.abs(z) / (deep / 2), fold = z > 0 ? 0.45 : 1;
      // rounded, pinched edges; the front is the soft fold
      const pinch = 1 - 0.55 * Math.pow(ex, 10) - 0.55 * fold * Math.pow(ez, 10);
      const corner = Math.pow(ex * ez, 4) * droop[(x > 0 ? 1 : 0) + (z > 0 ? 2 : 0)];
      y = y * Math.max(0.2, pinch) + 0.009 * noise(x * 7 + ph, z * 7, 1) + 0.004 * noise(x * 23, z * 23 + ph, 2) - corner * 0.022;
      if (last && p.getY(i) > 0) y -= 0.012 * (Math.exp(-Math.pow((x - 0.23) / 0.028, 2)) + Math.exp(-Math.pow((x + 0.23) / 0.028, 2)));
      const nx = x + 0.016 * noise(z * 11 + ph, y * 30, 3) * Math.pow(ex, 6) * Math.sign(x), nz = z + 0.014 * noise(x * 9, ph, 4) * Math.pow(ez, 6) * Math.sign(z);
      const bite = 1 - 0.03 * Math.pow(ex * ez, 6);
      p.setXYZ(i, nx * bite, y, nz * bite);
      const s = p.getY(i) > 0 ? 1 - 0.2 * Math.max(Math.pow(ex, 14), Math.pow(ez, 14)) : 0.7 + 0.3 * clamp(p.getY(i) / th + 0.5);
      col.push(s, s, s);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = shade(new THREE.Mesh(g, [edgeCloth, edgeCloth, faceCloth, edgeCloth, edgeCloth, edgeCloth]));
    m.position.set((rnd() - 0.5) * 0.055, level + th * 0.5, (rnd() - 0.5) * 0.045); m.rotation.y = (rnd() - 0.5) * 0.11; level += th * 0.93; bundle.add(m);
    // loose threads at the cut ends and along the sides
    fibres(m, 320, (i) => {
      const along = rnd() - 0.5, up = (rnd() - 0.5) * th * 0.5, end = i % 5;
      if (end < 3) { const s = i % 2 ? 1 : -1; return [V(s * wide * 0.497, up, along * deep * 0.96), V(s, (rnd() - 0.7) * 0.8, 0).normalize()]; }
      const s = end === 3 ? 1 : -1; return [V(along * wide * 0.96, up, s * deep * 0.497), V(0, (rnd() - 0.6) * 0.6, s).normalize()];
    }, 0.022, 0.7);
  }
  fibres(bundle, 500, () => [V((rnd() - 0.5) * BW * 0.9, level - 0.002, (rnd() - 0.5) * BD * 0.9), V(0, 1, 0)], 0.012, 0.5);
  // twisted twine: two strands wound round each other, with a knot
  const [rope, rc] = canvas(64, 64);
  rc.fillStyle = '#a57c47'; rc.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 260; i++) { rc.strokeStyle = rnd() < 0.5 ? 'rgba(236,206,150,.5)' : 'rgba(70,45,18,.5)'; rc.lineWidth = 0.6 + rnd(); const x = rnd() * 64, y = rnd() * 64; rc.beginPath(); rc.moveTo(x, y); rc.lineTo(x + 10 + rnd() * 14, y + 3 + rnd() * 6); rc.stroke(); }
  const ropeMap = tex(rope); ropeMap.wrapS = ropeMap.wrapT = THREE.RepeatWrapping; ropeMap.repeat.set(14, 1);
  const twine = new THREE.MeshStandardMaterial({ map: ropeMap, roughness: 1, envMapIntensity: 0.35 });
  function cord(points, closed, thick = 0.0085, fuzz = 130) {
    const path = new THREE.CatmullRomCurve3(points, closed, 'catmullrom', 0.18), steps = 260, frames = path.computeFrenetFrames(steps, closed), turns = Math.round(path.getLength() / 0.05);
    [0, Math.PI].forEach((start) => {
      const strand = Array.from({ length: steps + (closed ? 0 : 1) }, (_, i) => { const a = start + (i / steps) * turns * TAU; return path.getPointAt(i / steps).addScaledVector(frames.normals[i], Math.cos(a) * thick * 0.62).addScaledVector(frames.binormals[i], Math.sin(a) * thick * 0.62); });
      bundle.add(shade(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(strand, closed), Math.round(steps * 1.3), thick * 0.78, 6, closed), twine)));
    });
    fibres(bundle, fuzz, () => { const q = path.getPointAt(rnd()), n = V(rnd() - 0.5, rnd() * 0.8, rnd() - 0.5).normalize(); return [q.addScaledVector(n, thick), n]; }, 0.016, 0.75);
  }
  const hi = level + 0.002, zf = BD / 2 + 0.016;
  [-0.23, 0.23].forEach((x) => cord([[x, 0.006, zf - 0.012], [x, hi * 0.28, zf + 0.012], [x, hi * 0.72, zf + 0.012], [x, hi - 0.012, zf - 0.016], [x + 0.006, hi, 0.12], [x - 0.004, hi - 0.002, -0.12], [x, hi - 0.012, -zf + 0.016], [x, hi * 0.5, -zf - 0.008], [x, 0.006, -zf + 0.012], [x, 0.004, 0]].map((q) => V(...q)), true));
  const kx = 0.23, kz = 0.13;
  const knot = shade(new THREE.Mesh(new THREE.TorusKnotGeometry(0.017, 0.0078, 90, 8, 2, 3), twine)); knot.position.set(kx, hi + 0.012, kz); knot.rotation.x = Math.PI / 2; bundle.add(knot);
  [[[0, 0.014, 0], [0.05, 0.034, 0.035], [0.1, 0.008, 0.05], [0.15, 0.006, 0.105]], [[0, 0.014, 0], [-0.035, 0.03, 0.055], [-0.03, 0.007, 0.11], [-0.075, 0.006, 0.15]]].forEach((end) => cord(end.map(([x, y, z]) => V(kx + x, hi + y, kz + z)), false, 0.0062, 16));
  bundle.position.set(0.62, 0, 0.5); bundle.rotation.y = -0.34;

  // ---------- soft shadow where things touch the floor, and a few fibres shed around them
  const [blot, bc] = canvas(256, 256), fade = bc.createRadialGradient(128, 128, 20, 128, 128, 128);
  fade.addColorStop(0, 'rgba(0,0,0,.85)'); fade.addColorStop(0.62, 'rgba(0,0,0,.5)'); fade.addColorStop(1, 'rgba(0,0,0,0)'); bc.fillStyle = fade; bc.fillRect(0, 0, 256, 256);
  const contact = new THREE.MeshBasicMaterial({ map: tex(blot), transparent: true, depthWrite: false });
  [[-0.22, -0.1, 1.75, 1.3, 0], [0.62, 0.5, 1.2, 0.92, -0.34]].forEach(([x, z, w, d, turn], i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), contact); m.rotation.set(-Math.PI / 2, 0, turn); m.position.set(x, 0.002 + i * 0.001, z); group.add(m);
  });
  fibres(group, 260, () => { const a = rnd() * TAU, r = 0.55 + rnd() * 0.55; return [V(-0.1 + Math.cos(a) * r, 0.006, 0.1 + Math.sin(a) * r * 0.75), V(rnd() - 0.5, 0.08, rnd() - 0.5).normalize()]; }, 0.03, 0.6);
  return group;
}
