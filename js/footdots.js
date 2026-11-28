// Footer wordmark made of dots, the same effect as the Balar Overseas site: the dots fly in, the pointer
// scatters the ones close to it and they settle back. While the pointer is on the name it turns red.
(function () {
  'use strict';
  const host = document.querySelector('.mark');
  if (!host) return;
  const canvas = host.querySelector('canvas'), g = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const BASE = [111, 139, 166], RED = [228, 0, 43];
  const R2 = 3000, R = Math.sqrt(R2), TAU = Math.PI * 2;
  let parts = [], W = 0, CW = 0, CH = 0, size = 2;
  const mouse = { x: -1e4, y: -1e4, on: false, timer: 0 };
  let hv = 0, hvTarget = 0, hvTimer = 0, visible = false;
  Object.assign(canvas.style, { position: 'absolute', pointerEvents: 'none' });

  // The letters are drawn for the dot grid itself, so every stroke is the same number of dots, tops and
  // bottoms share one row and the slanted corners step evenly.
  // Large set: 20 rows, strokes 4 dots wide. Each letter is [width, outline, holes...] in grid units.
  const bowl = '4,4 9,4 10,5 10,7 9,8 4,8';
  const LARGE = {
    B: [14, '0,0 11,0 14,3 14,8 12,10 14,12 14,17 11,20 0,20', bowl, '4,12 9,12 10,13 10,15 9,16 4,16'],
    A: [14, '0,20 0,4 4,0 10,0 14,4 14,20 10,20 10,14 4,14 4,20', '4,5 5,4 9,4 10,5 10,10 4,10'],
    L: [12, '0,0 4,0 4,16 12,16 12,20 0,20'],
    R: [14, '0,0 11,0 14,3 14,9 11,12 10,12 14,16 14,20 10,20 10,17 5,12 4,12 4,20 0,20', bowl],
    C: [14, '4,0 14,0 14,4 5,4 4,5 4,15 5,16 14,16 14,20 4,20 0,16 0,4'],
    O: [14, '4,0 10,0 14,4 14,16 10,20 4,20 0,16 0,4', '5,4 9,4 10,5 10,15 9,16 5,16 4,15 4,5'],
    P: [14, '0,0 11,0 14,3 14,9 11,12 4,12 4,20 0,20', bowl],
    T: [14, '0,0 14,0 14,4 9,4 9,20 5,20 5,4 0,4'],
    I: [4, '0,0 4,0 4,20 0,20'],
    N: [14, '0,0 4,0 10,12 10,0 14,0 14,20 10,20 4,8 4,20 0,20'],
  };
  // Small set for narrow screens: 10 rows, strokes 2 dots wide.
  const SMALL = {
    B: '######.|#######|##...##|##...##|######.|######.|##...##|##...##|#######|######.',
    A: '..###..|.#####.|##...##|##...##|##...##|#######|#######|##...##|##...##|##...##',
    L: '##....|##....|##....|##....|##....|##....|##....|##....|######|######',
    R: '######.|#######|##...##|##...##|#######|######.|##.##..|##..##.|##...##|##...##',
    C: '.######|#######|##.....|##.....|##.....|##.....|##.....|##.....|#######|.######',
    O: '.#####.|#######|##...##|##...##|##...##|##...##|##...##|##...##|#######|.#####.',
    P: '######.|#######|##...##|##...##|#######|######.|##.....|##.....|##.....|##.....',
    T: '######|######|..##..|..##..|..##..|..##..|..##..|..##..|..##..|..##..',
    I: '##|##|##|##|##|##|##|##|##|##',
    N: '##...##|###..##|###..##|####.##|##.#.##|##.#.##|##.####|##..###|##..###|##...##',
  };
  // is the middle of a grid cell inside the letter (outline minus holes)?
  const inside = (polys, x, y) => polys.reduce((odd, p) => {
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [xi, yi] = p[i], [xj, yj] = p[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) odd = !odd;
    }
    return odd;
  }, false);
  function glyph(ch, large) {
    if (!large) { const rows = SMALL[ch].split('|'), dots = []; rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') dots.push([x, y]); })); return { w: rows[0].length, dots }; }
    const [w, ...shapes] = LARGE[ch], polys = shapes.map((s) => s.split(' ').map((q) => q.split(',').map(Number))), dots = [];
    for (let y = 0; y < 20; y++) for (let x = 0; x < w; x++) if (inside(polys, x + 0.5, y + 0.52)) dots.push([x, y]);
    return { w, dots };
  }
  // lay a line out in grid columns
  function line(text, large) {
    const track = large ? 3 : 2, space = large ? 8 : 4, dots = [];
    let x = 0;
    [...text].forEach((ch, i) => {
      if (ch === ' ') { x += space - track; return; }
      const q = glyph(ch, large); q.dots.forEach(([dx, dy]) => dots.push([x + dx, dy])); x += q.w + (i < text.length - 1 ? track : 0);
    });
    return { w: x, dots };
  }

  function build() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = host.clientWidth;
    if (!w) return;
    const settled = parts.length > 0 || reduce;          // on a resize the dots stay put instead of flying in again
    // the dot spacing is a whole number of screen pixels, so no column ever blurs or drifts
    const pitchFor = (cols) => Math.floor(w * dpr / cols) / dpr;
    const NAME = 'BALAR CORPORATION';
    let large = true, rows = [line(NAME, true)], pitch = pitchFor(rows[0].w);
    if (pitch < 3.5) { large = false; rows = [line(NAME, false)]; pitch = pitchFor(rows[0].w); }
    if (pitch < 3.5) { rows = [line('BALAR', false), line('CORPORATION', false)]; pitch = pitchFor(Math.max(...rows.map((r) => r.w))); }
    pitch = Math.min(pitch, 6);
    const tall = large ? 20 : 10, between = 4, gridH = (rows.length * tall + (rows.length - 1) * between) * pitch;
    const H = Math.ceil(gridH + 8 * pitch);
    host.style.height = H + 'px';
    W = w; size = pitch * 0.68;
    const left = Math.round(W * 0.25), top = H;
    CW = W + left * 2; CH = H * 3;
    const frac = host.getBoundingClientRect().left % 1;
    Object.assign(canvas.style, { left: -left - frac + 'px', top: -top + 'px', width: CW + 'px', height: CH + 'px' });
    canvas.width = Math.round(CW * dpr); canvas.height = Math.round(CH * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const snap = (v) => Math.round(v * dpr) / dpr;
    parts = [];
    rows.forEach((r, n) => {
      const x0 = snap(left + (W - r.w * pitch) / 2), y0 = snap(top + (H - gridH) / 2 + n * (tall + between) * pitch);
      r.dots.forEach(([cx, cy]) => {
        const hx = x0 + (cx + 0.5) * pitch, hy = y0 + (cy + 0.5) * pitch;
        parts.push({ hx, hy, x: settled ? hx : Math.random() * CW, y: settled ? hy : Math.random() * CH, vx: 0, vy: 0,
          ease: 0.04 + 0.04 * Math.random(), kick: 0.2 + 0.2 * Math.random(), fr: 0.8 + 0.15 * Math.random() });
      });
    });
  }

  const overWord = (x, y) => { const r = host.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
  function point(x, y) {
    const r = canvas.getBoundingClientRect();
    mouse.x = x - r.left; mouse.y = y - r.top; mouse.on = !reduce;
    clearTimeout(mouse.timer); mouse.timer = setTimeout(() => { mouse.on = false; }, 100);
    hvTarget = overWord(x, y) ? 1 : 0;
  }
  addEventListener('mousemove', (e) => point(e.clientX, e.clientY));
  addEventListener('scroll', () => { if (hvTarget && !hvTimer) hvTarget = 0; }, { passive: true });
  document.documentElement.addEventListener('mouseleave', () => { hvTarget = 0; });
  const touch = (e) => { const t = e.touches && e.touches[0]; if (!t) return; clearTimeout(hvTimer); hvTimer = 0; point(t.clientX, t.clientY); };
  addEventListener('touchstart', touch, { passive: true });
  addEventListener('touchmove', touch, { passive: true });
  // a finger lifted: the red stays a moment, then goes back
  const lift = () => { clearTimeout(hvTimer); hvTimer = setTimeout(() => { hvTarget = 0; hvTimer = 0; }, 700); };
  addEventListener('touchend', lift, { passive: true });
  addEventListener('touchcancel', lift, { passive: true });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(host);

  function frame() {
    requestAnimationFrame(frame);
    if (!visible || !parts.length) return;
    g.clearRect(0, 0, CW, CH);
    hv += (hvTarget - hv) * 0.14;
    if (Math.abs(hv - hvTarget) < 0.004) hv = hvTarget;
    g.fillStyle = `rgb(${BASE.map((v, i) => Math.round(v + (RED[i] - v) * hv)).join(',')})`;
    g.beginPath();
    const r = size / 2;
    for (const p of parts) {
      if (mouse.on) {
        const dx = mouse.x - p.x, dy = mouse.y - p.y, d2 = dx * dx + dy * dy;
        if (d2 < R2) {
          p.ease = p.kick;
          const d = Math.sqrt(d2) || 1, f = -(R - d) / R * 150 * (0.5 + Math.random());
          p.vx += dx / d * f + (Math.random() - 0.5);
          p.vy += dy / d * f + (Math.random() - 0.5);
        }
      }
      p.x += (p.vx *= p.fr) + (p.hx - p.x) * p.ease;
      p.y += (p.vy *= p.fr) + (p.hy - p.y) * p.ease;
      // close enough and still: sit exactly on the grid
      if (!mouse.on && Math.abs(p.hx - p.x) < 0.15 && Math.abs(p.hy - p.y) < 0.15 && Math.abs(p.vx) + Math.abs(p.vy) < 0.1) { p.x = p.hx; p.y = p.hy; p.vx = p.vy = 0; }
      g.moveTo(p.x + r, p.y);
      g.arc(p.x, p.y, r, 0, TAU);
    }
    g.fill();
  }

  build();
  new ResizeObserver(() => { if (host.clientWidth !== W) build(); }).observe(host);
  requestAnimationFrame(frame);
})();
