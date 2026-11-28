// Loading screen, built like the Balar Overseas one: dotted world map in the middle, Indian places ticking
// up on the left under the logo, destination countries on the right under the count and its turning ring.
(function () {
  'use strict';
  const root = document.getElementById('loader');
  if (!root) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FROM = ['Surat', 'Ahmedabad', 'Vadodara', 'Rajkot', 'Bharuch', 'Navsari', 'Anand', 'Bhavnagar', 'Jamnagar', 'Gandhidham', 'Mundra', 'Kandla', 'Pipavav', 'Hazira'];
  const TO = ['United Arab Emirates', 'Saudi Arabia', 'Qatar', 'Oman', 'Kuwait', 'Bahrain', 'Netherlands', 'Germany', 'United Kingdom', 'Japan', 'South Korea', 'Singapore', 'Malaysia', 'Taiwan'];
  const ROWS = 9, SPEED = 1.25;

  const el = (s) => root.querySelector(s);
  const lists = [el('#ld-from'), el('#ld-to')];
  [FROM, TO].forEach((names, i) => { lists[i].innerHTML = [...names, ...names].map((n) => '<li>' + n + '</li>').join(''); });
  const rows = lists.map((l) => [...l.children]);
  const rise = [...root.querySelectorAll('.ld-rise')], pct = el('#ld-n'), bar = el('#ld-b'), ring = el('.ld-ic'), map = el('#ld-map');
  const fades = [map, ...root.querySelectorAll('.ld-col'), el('.ld-bar')];

  // eases, and the count that climbs in fits and starts
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const k = (t, from, dur) => clamp((t - from) / dur);
  const out3 = (t) => 1 - Math.pow(1 - t, 3), out = (t) => 1 - Math.pow(1 - t, 2);
  const io2 = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const io3 = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const FAKE = [[0, 0], [0.1, 0.3], [0.35, 0.4], [0.45, 0.65], [0.6, 0.7], [0.8, 0.8], [0.85, 0.95], [1, 1]];
  const fake = (t) => { for (let i = 1; i < FAKE.length; i++) if (t <= FAKE[i][0]) return FAKE[i - 1][1] + (FAKE[i][1] - FAKE[i - 1][1]) * ((t - FAKE[i - 1][0]) / (FAKE[i][0] - FAKE[i - 1][0])); return 1; };

  // ---------- dotted world map with the home port and the destinations pulsing
  const g = map.getContext('2d');
  const MARKS = [[72.83, 21.17, '#E4002B', 1], [55.27, 25.2, '#9CC6E0', 0.8], [39.2, 21.5, '#9CC6E0', 0.6], [4.48, 51.92, '#9CC6E0', 0.6], [103.82, 1.35, '#9CC6E0', 0.6], [139.69, 35.68, '#9CC6E0', 0.6]];
  let isLand = null, dots = [], MW = 0, MH = 0;
  function buildMap() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    MW = map.clientWidth; MH = map.clientHeight;
    if (!MW || !MH) return;
    map.width = MW * dpr; map.height = MH * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    dots = [];
    if (!isLand) return;
    const gap = MW < 460 ? 4.4 : 6;
    for (let y = gap / 2; y < MH; y += gap) for (let x = gap / 2; x < MW; x += gap) {
      const lon = (x / MW) * 360 - 180, lat = 90 - (y / MH) * 180;
      if (lat > -58 && isLand(lon, lat)) dots.push([x, y, Math.random(), gap < 5 ? 1.6 : 2]);
    }
  }
  function drawMap(ms) {
    g.clearRect(0, 0, MW, MH);
    g.fillStyle = '#6F93B2';
    dots.forEach(([x, y, r, s]) => { g.globalAlpha = 0.3 + 0.6 * (0.5 + 0.5 * Math.sin(ms * 0.002 + r * 30)); g.fillRect(x - s / 2, y - s / 2, s, s); });
    MARKS.forEach(([lon, lat, color, size]) => {
      const x = ((lon + 180) / 360) * MW, y = ((90 - lat) / 180) * MH, f = (ms * 0.0008 + lon * 0.01) % 1;
      g.globalAlpha = 1; g.fillStyle = color; g.beginPath(); g.arc(x, y, 3.3 * size, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1 - f; g.strokeStyle = color; g.lineWidth = 1; g.beginPath(); g.arc(x, y, (3.6 + f * 15) * size, 0, Math.PI * 2); g.stroke();
    });
    g.globalAlpha = 1;
  }
  const water = new Image();
  water.crossOrigin = 'anonymous';
  water.onload = () => {
    const c = document.createElement('canvas'); c.width = 360; c.height = 180;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(water, 0, 0, 360, 180);
    const d = x.getImageData(0, 0, 360, 180).data;
    isLand = (lon, lat) => d[(Math.min(179, Math.max(0, Math.floor((90 - lat) / 180 * 180))) * 360 + Math.min(359, Math.max(0, Math.floor((lon + 180) / 360 * 360)))) * 4] < 128;
    buildMap();
  };
  water.src = 'https://cdn.jsdelivr.net/npm/three-globe@2.31.0/example/img/earth-water.png';

  // ---------- where the logo and the count rest at first, and where they rise to
  let rest = [];
  function measure() {
    const phone = innerWidth < 760;
    rest = rise.map((r, i) => {
      if (!phone) return null;
      // phones: start above (logo) and below (count) the map, then travel to their own list
      const col = r.parentElement.getBoundingClientRect(), y = innerHeight * (i ? 0.66 : 0.37);
      return col.bottom - y;
    });
  }
  const place = (u) => rise.forEach((r, i) => {
    if (rest[i] === null) r.style.bottom = (50 + 50 * u) + '%';
    else r.style.bottom = (rest[i] + (r.parentElement.offsetHeight - rest[i]) * u) + 'px';
  });
  const row = (li, show, drop) => { li.style.opacity = show; li.style.transform = 'translateY(' + drop * 100 + '%)'; };

  // ---------- timeline (the reference's own timings)
  const END = 6.3, TICKS = 5.7, COUNT_FROM = 0.6, RUN = 5.3;
  function intro(T) {
    const a = io3(k(T, 0, 1)), m = T - 0.4;
    map.style.opacity = a; rise.forEach((r) => { r.style.opacity = a; });
    place(out3(k(m, 0, 0.6)));
    const rh = rows[0][0].offsetHeight || 19;
    rows.forEach((list) => list.forEach((li, i) => {
      if (i < ROWS) { const u = out(k(m, 0.2 + i * 0.2, 0.3)); row(li, u, 1 - u); } else row(li, m >= 2.1 ? 1 : 0, 0);
    }));
    let y = 0; for (let n = 0; n < ROWS; n++) y += io2(k(m, 2.2 + n * 0.4, 0.3));
    lists.forEach((l) => { l.style.transform = 'translateY(' + (-y * rh) + 'px)'; });
    ring.style.transform = 'rotate(' + (360 * k(T, 0, 1) + 90 * k(m, 0, 0.2) + 1080 * fake(k(m, COUNT_FROM, RUN))) + 'deg)';
    paint(100 * fake(k(m, COUNT_FROM, RUN)));
  }
  let ready = document.readyState === 'complete';
  addEventListener('load', () => { ready = true; });
  function paint(v, done) {
    const n = Math.round(Math.min(done ? 100 : 99, v));      // 100 only once the page really is ready
    pct.textContent = String(n).padStart(3, '0'); bar.style.width = n + '%';
  }
  let opened = false;
  function openPage() { if (opened) return; opened = true; document.body.classList.remove('loading'); document.body.classList.add('go'); }
  function exit(T) {
    paint(100, true);
    place(1 - io3(k(T, 0, 0.8)));
    rows.forEach((list) => list.slice(ROWS, ROWS * 2).forEach((li, i) => { const u = io3(k(T, i * 0.05, 0.4)); row(li, 1 - u, u); }));
    const f = 1 - io3(k(T, 0.8, 0.4)); if (T >= 0.8) fades.forEach((e) => { e.style.opacity = f; });
    if (T >= 0.7) openPage();
    root.style.opacity = 1 - io2(k(T, 1.2, 0.5));
  }

  let start = null, leave = null, gone = false;
  function remove() { if (gone) return; gone = true; openPage(); root.remove(); }
  function frame(ms) {
    if (gone) return;
    if (start === null) { start = ms; buildMap(); measure(); }
    const T = reduce ? END : ((ms - start) / 1000) * SPEED;
    drawMap(ms);
    if (leave === null) {
      intro(Math.min(T, END));
      if (T >= END && (ready || T > END + 4)) leave = ms;
    } else {
      const e = ((ms - leave) / 1000) * SPEED;
      exit(e);
      if (e >= 1.7) { remove(); return; }
    }
    requestAnimationFrame(frame);
  }
  // a click skips straight to the way out
  root.addEventListener('click', () => { if (leave === null) { leave = performance.now(); root.style.pointerEvents = 'none'; } });
  addEventListener('resize', () => { if (!gone) { buildMap(); measure(); } });
  requestAnimationFrame(frame);
  setTimeout(remove, 14000);                                  // never leave the page covered
})();
