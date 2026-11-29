// Draws the jute sack into any element marked data-jute: "hero" (product page) or "card" (home product card).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildJute } from './jute3d.js?v=10';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

document.querySelectorAll('[data-jute]').forEach((host) => {
  const hero = host.dataset.jute === 'hero';
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);
  Object.assign(renderer.domElement.style, { position: 'absolute', inset: '0', width: '100%', height: '100%' });
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 60);
  const LOOK = V(0, 0.68, 0);
  camera.position.set(0, 3.0, 8.4); camera.lookAt(LOOK);
  scene.add(new THREE.HemisphereLight(0xaec8ee, 0x241a10, 0.55));
  const key = new THREE.DirectionalLight(0xfff0d8, 2.5); key.position.set(3.5, 5, 4); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5, near: 1, far: 14 }); key.shadow.normalBias = 0.02; scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fc2ff, 2.0); rim.position.set(-4, 2.5, -3); scene.add(rim);

  const table = new THREE.Group(); scene.add(table);
  const disc = (geo, color, y, glow) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, metalness: 0.55, roughness: 0.38, envMapIntensity: 0.5, ...(glow ? { emissive: color, emissiveIntensity: 0.7 } : {}) })); m.position.y = y; m.receiveShadow = true; table.add(m); return m; };
  disc(new THREE.CylinderGeometry(1.45, 1.53, 0.18, 90), 0x12283d, -0.095);
  disc(new THREE.TorusGeometry(1.455, 0.017, 10, 120), 0xe4002b, -0.004, true).rotation.x = Math.PI / 2;
  const jute = buildJute(renderer.capabilities.getMaxAnisotropy()); scene.add(jute);

  let W0 = 0, H0 = 0, seen = true, raf = 0;
  function draw(now) {
    const t = reduce ? 0 : now / 1000, W = host.clientWidth, H = host.clientHeight;
    if (!W || !H) return;
    const d = Math.min(devicePixelRatio || 1, 1.5);
    if (W !== W0 || H !== H0) { W0 = W; H0 = H; renderer.setPixelRatio(d); renderer.setSize(W, H, false); }
    const mob = innerWidth <= 900;
    const cx = hero ? (mob ? W * 0.5 : W * 0.72) : W * 0.5, cy = hero ? (mob ? H * 0.31 : H * 0.54) : H * 0.52;
    const bw = hero ? (mob ? W * 0.94 : W * 0.46) : W * 0.94, bh = hero ? (mob ? H * 0.38 : H * 0.66) : H * 0.94;
    jute.rotation.y = Math.sin(t * 0.45) * 0.38 - 0.08;
    const perPx = Math.max((hero ? 2.9 : 3.15) / bw, (hero ? 2.02 : 2.2) / bh);
    camera.aspect = W / H;
    camera.fov = 2 * Math.atan((H * perPx / 2) / camera.position.distanceTo(LOOK)) * 180 / Math.PI;
    camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
    renderer.render(scene, camera);
  }
  const loop = (now) => { draw(now); raf = seen && !reduce ? requestAnimationFrame(loop) : 0; };
  new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; if (seen && !raf) raf = requestAnimationFrame(loop); }).observe(host);
  addEventListener('resize', () => { if (!raf) raf = requestAnimationFrame(loop); });
  draw(0);
});
