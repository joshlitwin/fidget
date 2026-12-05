// Koi pond: the spinner floats. Light ripples over the pebbles, the koi cast shadows on the bottom,
// and spinning turns the water into a slow whirlpool: the fish fall in and circle in its wake, and the
// lily pads turn with it. At rest the fish wander off, sometimes nosing the surface.
import { TAU, clamp, rnd, circ, layer, seeded, glow } from '../draw.js';
import { ping } from '../sound.js';

/* ---------- feel (tune here) ---------- */
const ORBIT_RPM = 300;   // above this the fish start circling
const HOP_RPM = 1200;    // the frog jumps pads when you spin faster than this
const PAD_TURN = 0.025;  // how much the whirlpool turns the lily pads
const CAUSTICS = 0.11;   // brightness of the light ripples on the bottom
const DEPTH = 15;        // px between a fish and its shadow on the bottom
const NOSE_RATE = 0.12;  // per second: a resting fish noses the surface and leaves a ring
const CROAK = 6;         // seconds between the frog's croaks at rest
const FREEZE = 5;        // Frozen pond combo: seconds for the ice to spread over the pond at rest (slower while spinning)
const ICE_GLIDE = 0.45;  // friction on the ice, compared with on water

const PATTERNS = [['#f4f1ea', '#f07a28'], ['#f07a28', '#f4f1ea'], ['#f4f1ea', '#222222'], ['#f5b041', '#f4f1ea'], ['#f4f1ea', '#d9481c'], ['#2b2b2b', '#f07a28']];
let fish = null, pads = null, swirl = 0, rings = [], iceR = 0, ice = 0, scuff = 0, frog = { pad: 0, from: 0, t: -1, cool: 0, croak: 2, sac: 0 }, caustic = null;
const fishCount = has => 1 + (has('koi3') ? 2 : 0) + (has('koi6') ? 3 : 0);

function init(W, H) {
  fish = PATTERNS.map((c, i) => ({ x: rnd(0, W), y: rnd(0, H), h: rnd(0, TAU), v: 30, c, len: rnd(42, 56), ph: rnd(0, TAU), lane: i }));
  pads = [[0.12, 0.16, 26], [0.86, 0.12, 22], [0.9, 0.62, 30], [0.08, 0.7, 24], [0.22, 0.9, 20]].map(([x, y, r], i) => ({ x, y, r, rot: rnd(0, TAU), flower: i === 2, bob: rnd(0, TAU), drop: i % 2 === 0 }));
}

/* ---------- the bottom (cached) and the light on it ---------- */
function bottom(g, W, H, cx = W / 2, cy = H / 2) {
  const gr = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.75);
  gr.addColorStop(0, '#5f8f7e'); gr.addColorStop(1, '#2a4a45'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const r = seeded(23), cols = [[150, 140, 120], [120, 115, 105], [170, 150, 115], [95, 100, 95], [185, 175, 155]];
  for (let i = 0; i < W * H / 420; i++) {
    const x = r() * W, y = r() * H, s = 3 + r() * r() * 14, c = cols[(r() * cols.length) | 0], rot = r() * TAU;
    g.fillStyle = 'rgba(10,30,30,.35)'; g.beginPath(); g.ellipse(x + 1.5, y + 2, s, s * 0.7, rot, 0, TAU); g.fill();
    const pg = g.createRadialGradient(x - s * 0.3, y - s * 0.3, 0, x, y, s); pg.addColorStop(0, `rgb(${c.map(v => Math.min(255, v + 40))})`); pg.addColorStop(1, `rgb(${c})`);
    g.fillStyle = pg; g.beginPath(); g.ellipse(x, y, s, s * 0.7, rot, 0, TAU); g.fill();
  }
  for (let i = 0; i < 5; i++) { // a few sunken leaves
    const x = r() * W, y = r() * H, s = 10 + r() * 8;
    g.save(); g.translate(x, y); g.rotate(r() * TAU); g.fillStyle = 'rgba(110,80,40,.6)'; g.beginPath(); g.ellipse(0, 0, s, s * 0.45, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(60,40,20,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.stroke(); g.restore();
  }
  g.fillStyle = "rgba(18,96,104,.62)"; g.fillRect(0, 0, W, H); // the water over them
  const deep = g.createRadialGradient(cx, cy, Math.min(W, H) * 0.2, cx, cy, Math.max(W, H) * 0.8);
  deep.addColorStop(0, 'rgba(8,40,48,0)'); deep.addColorStop(1, 'rgba(8,40,48,.6)'); g.fillStyle = deep; g.fillRect(0, 0, W, H);
}
/** A tile of caustics: bright where the edges of random cells meet, like light focused by ripples. */
function makeCaustic() {
  const S = 160, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'), img = x.createImageData(S, S), r = seeded(5), pts = Array.from({ length: 14 }, () => [r() * S, r() * S]);
  for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
    let d1 = 1e9, d2 = 1e9;
    for (const [qx, qy] of pts) { let dx = Math.abs(px - qx), dy = Math.abs(py - qy); dx = Math.min(dx, S - dx); dy = Math.min(dy, S - dy); const d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    const e = clamp(1 - (Math.sqrt(d2) - Math.sqrt(d1)) / 7, 0, 1), v = e * e * e, i = (py * S + px) * 4;
    img.data[i] = 220; img.data[i + 1] = 255; img.data[i + 2] = 245; img.data[i + 3] = v * 255;
  }
  x.putImageData(img, 0, 0); return c;
}
/** The ice for the Frozen pond combo: milky, cracked, with trapped bubbles. Cached. */
function iceLayer(g, W, H) {
  const gr = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.7); gr.addColorStop(0, 'rgba(215,238,250,.5)'); gr.addColorStop(1, 'rgba(235,247,255,.72)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const r = seeded(13);
  for (let i = 0; i < 10; i++) glow(g, r() * W, r() * H, 40 + r() * 90, '255,255,255', 0.18);
  g.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    let x = r() * W, y = r() * H, a = r() * TAU; const n = 6 + (r() * 10) | 0, pts = [[x, y]];
    for (let k = 0; k < n; k++) { a += (r() - 0.5) * 1.2; x += Math.cos(a) * 14; y += Math.sin(a) * 14; pts.push([x, y]); }
    for (const [col, w, o] of [['rgba(40,90,110,.25)', 1.4, 1], ['rgba(255,255,255,.7)', 1, 0]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); pts.forEach(([px, py], k) => (k ? g.lineTo(px + o, py + o) : g.moveTo(px + o, py + o))); g.stroke(); }
  }
  for (let i = 0; i < W * H / 1800; i++) { const x = r() * W, y = r() * H, b = 1 + r() * 3; g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 0.8; g.beginPath(); g.arc(x, y, b, 0, TAU); g.stroke(); g.fillStyle = 'rgba(255,255,255,.5)'; circ(g, x - b * 0.3, y - b * 0.3, b * 0.3); }
}
function caustics(g, W, H, t, k = 1) {
  if (!caustic) caustic = makeCaustic();
  const pat = g.createPattern(caustic, 'repeat'), S = 160;
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const [sc, vx, vy, al] of [[1, 9, 5, CAUSTICS * k], [1.45, -6, 7, CAUSTICS * 0.7 * k]]) {
    g.save(); g.globalAlpha = al; g.scale(sc, sc);
    const ox = (t * vx) % S, oy = (t * vy) % S; g.translate(ox, oy);
    g.fillStyle = pat; g.fillRect(-ox - S, -oy - S, W / sc + S * 2, H / sc + S * 2); g.restore();
  }
  g.restore();
}

/* ---------- fish, pads, frog ---------- */
function spine(f, t) { const L = f.len, seg = 10, pts = []; for (let k = 0; k < seg; k++) { const u = k / (seg - 1); pts.push([-u * L, Math.sin(t * 7 + f.ph - u * 3) * L * 0.1 * u]); } return pts; }
function koi(g, f, t, shadow) {
  const L = f.len, pts = spine(f, t), seg = pts.length, wid = k => L * 0.17 * (1 - (k / (seg - 1)) * 0.8);
  g.save(); g.translate(f.x + (shadow ? DEPTH * 0.6 : 0), f.y + (shadow ? DEPTH : 0)); g.rotate(f.h);
  const [tx, ty] = pts[seg - 1], body = shadow ? 'rgba(5,30,32,.28)' : f.c[0];
  g.fillStyle = shadow ? body : f.c[0];
  g.globalAlpha = shadow ? 1 : 0.85; g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx - L * 0.28, ty - L * 0.18 + Math.sin(t * 7) * 2); g.lineTo(tx - L * 0.22, ty); g.lineTo(tx - L * 0.28, ty + L * 0.18 + Math.sin(t * 7) * 2); g.fill(); g.globalAlpha = 1;
  const fin = Math.sin(t * 5 + f.ph) * 0.3; // pectoral fins sculling
  g.fillStyle = shadow ? body : 'rgba(255,255,255,.45)';
  g.beginPath(); g.ellipse(-L * 0.17, -L * 0.17, L * 0.13, L * 0.05, -0.5 - fin, 0, TAU); g.ellipse(-L * 0.17, L * 0.17, L * 0.13, L * 0.05, 0.5 + fin, 0, TAU); g.fill();
  g.fillStyle = body; g.beginPath(); g.moveTo(L * 0.12, 0);
  pts.forEach(([x, y], k) => g.lineTo(x, y - wid(k)));
  for (let k = seg - 1; k >= 0; k--) g.lineTo(pts[k][0], pts[k][1] + wid(k));
  g.closePath(); g.fill(); circ(g, 0, 0, wid(0));
  if (!shadow) {
    g.fillStyle = f.c[1]; circ(g, pts[1][0], pts[1][1] - L * 0.03, L * 0.1); circ(g, pts[3][0], pts[3][1] + L * 0.04, L * 0.08); circ(g, pts[5][0], pts[5][1] - L * 0.02, L * 0.05);
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = L * 0.04; g.lineCap = 'round'; g.beginPath(); pts.slice(0, 6).forEach(([x, y], k) => (k ? g.lineTo(x, y - wid(k) * 0.35) : g.moveTo(x + L * 0.05, y - wid(0) * 0.35))); g.stroke(); // sheen along the back
    g.fillStyle = '#1a1a1a'; circ(g, L * 0.04, -wid(0) * 0.55, 1.3); circ(g, L * 0.04, wid(0) * 0.55, 1.3);
  }
  g.restore();
}
function lotus(g, x, y, t, shake) {
  for (const [n, len, rot, c0, c1] of [[8, 13, 0, '#fbe3ec', '#e98bb0'], [6, 9, 0.4, '#fff3f7', '#f2a6c4']]) for (let k = 0; k < n; k++) {
    const a = rot + k * TAU / n + Math.sin(t * 0.8 + k) * 0.05 + Math.sin(t * 40 + k) * shake * 0.08;
    g.save(); g.translate(x, y); g.rotate(a);
    const pg = g.createLinearGradient(0, 0, len, 0); pg.addColorStop(0, c0); pg.addColorStop(1, c1);
    g.fillStyle = pg; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.6, -len * 0.45, len, 0); g.quadraticCurveTo(len * 0.6, len * 0.45, 0, 0); g.fill(); g.restore();
  }
  g.fillStyle = '#f4cf4a'; circ(g, x, y, 4); g.fillStyle = '#c9a224'; for (let k = 0; k < 6; k++) circ(g, x + Math.cos(k) * 2, y + Math.sin(k) * 2, 0.8);
}
function lilies(g, list, W, H, t, flower, shake) {
  for (const p of list) {
    const x = p.x * W, y = p.y * H, r = p.r * (1 + Math.sin(t * 0.9 + p.bob) * 0.015);
    g.fillStyle = 'rgba(5,35,35,.35)'; g.beginPath(); g.moveTo(x + 5, y + 7); g.arc(x + 5, y + 7, r, p.rot + 0.35, p.rot + TAU - 0.05); g.closePath(); g.fill();
    const lg = g.createRadialGradient(x - r * 0.2, y - r * 0.2, 0, x, y, r); lg.addColorStop(0, '#6fb05a'); lg.addColorStop(0.8, '#3f8a3a'); lg.addColorStop(1, '#2f6e2e');
    g.fillStyle = lg; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, p.rot + 0.35, p.rot + TAU - 0.05); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(200,235,150,.35)'; g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, r - 0.8, p.rot + 0.4, p.rot + TAU - 0.1); g.stroke();
    g.strokeStyle = 'rgba(25,70,25,.4)'; g.lineWidth = 1; for (let k = 0; k < 8; k++) { const a = p.rot + 0.55 + k * 0.72; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + 0.1) * r * 0.5, y + Math.sin(a + 0.1) * r * 0.5, x + Math.cos(a) * r * 0.88, y + Math.sin(a) * r * 0.88); g.stroke(); }
    if (p.drop) { const dx = x + Math.cos(p.rot + 2) * r * 0.45, dy = y + Math.sin(p.rot + 2) * r * 0.45; g.fillStyle = 'rgba(20,60,20,.35)'; circ(g, dx + 0.8, dy + 0.8, 2.6); g.fillStyle = 'rgba(220,255,230,.55)'; circ(g, dx, dy, 2.4); g.fillStyle = '#fff'; circ(g, dx - 0.8, dy - 0.8, 0.8); }
    if (p.flower && flower) lotus(g, x, y, t, shake);
  }
}
function drawFrog(g, x, y, z, rot, sac, blink) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(z, z);
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(3, 4, 12, 10, 0, 0, TAU); g.fill();
  g.fillStyle = '#3f9a3a'; for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(sx * 10, 6, 7, 4, sx * 0.6, 0, TAU); g.fill(); g.beginPath(); g.ellipse(sx * 8, -6, 5, 3, -sx * 0.6, 0, TAU); g.fill(); }
  if (sac > 0) { g.fillStyle = 'rgba(235,240,190,.9)'; circ(g, 0, -12, 3 + sac * 5); }
  const bg = g.createRadialGradient(-3, -4, 0, 0, 0, 12); bg.addColorStop(0, '#7fd06a'); bg.addColorStop(1, '#3f9a3a');
  g.fillStyle = bg; g.beginPath(); g.ellipse(0, 0, 10, 12, 0, 0, TAU); g.fill();
  g.fillStyle = 'rgba(40,90,30,.5)'; circ(g, -3, 3, 1.6); circ(g, 3, 5, 1.3); circ(g, 1, -1, 1.1);
  g.fillStyle = '#7fd86a'; g.beginPath(); g.arc(-5, -9, 4, 0, TAU); g.arc(5, -9, 4, 0, TAU); g.fill();
  g.fillStyle = '#1b1b1b'; if (blink) { g.fillRect(-7, -10, 4, 1); g.fillRect(3, -10, 4, 1); } else { g.beginPath(); g.arc(-5, -10, 1.8, 0, TAU); g.arc(5, -10, 1.8, 0, TAU); g.fill(); g.fillStyle = '#fff'; circ(g, -5.6, -10.6, 0.6); circ(g, 4.4, -10.6, 0.6); }
  g.restore();
}

export default {
  id: 'koi',
  name: 'Koi pond',
  // on the bottom, so far and soft; on the ice it's close and sharper
  shadow: () => ({ dx: 0.1 - ice * 0.05, dy: 0.22 - ice * 0.12, blur: 0.28 - ice * 0.14, color: `rgba(4,30,34,${0.42 - ice * 0.1})` }),
  get friction() { return 1 - (1 - ICE_GLIDE) * ice; },
  preview(g, W, H) { bottom(g, W, H); init(W, H); lilies(g, pads.slice(0, 3), W, H, 0, true, 0); fish.slice(0, 3).forEach((f, i) => { f.x = W * (0.3 + i * 0.22); f.y = H * (0.35 + i * 0.15); f.h = i; f.len = 30; koi(g, f, 0, false); }); fish = null; },
  draw(g, s) {
    const { W, H, cx, cy, R } = s, dpr = s.dpr || 1;
    if (!fish) init(W, H);
    const maxR = Math.hypot(W, H);
    iceR = s.combo === 'icepond' ? Math.min(maxR, iceR + s.dt * maxR / FREEZE * (s.rpm < ORBIT_RPM ? 1 : 0.4)) : Math.max(0, iceR - s.dt * maxR / 2);
    ice = iceR / maxR; if (ice >= 1) s.found?.('icepond');
    const a = clamp((s.rpm - ORBIT_RPM) / 900, 0, 1) * (1 - ice), dir = Math.sign(s.om) || 1, has = s.has || (() => true), nFish = fishCount(has);
    swirl += s.om * s.dt * 0.15 * (1 - ice);
    g.drawImage(layer(`koi.bottom${cx},${cy}`, W, H, dpr, (x, w, h) => bottom(x, w, h, cx, cy)), 0, 0, W, H);
    caustics(g, W, H, s.t, 1 - ice * 0.7);

    for (const f of fish.slice(0, nFish)) {
      let want;
      if (a > 0) {
        const dx = f.x - cx, dy = f.y - cy, d = Math.hypot(dx, dy) || 1, ring = R * (1.55 + f.lane * 0.08);
        want = Math.atan2(dy, dx) + dir * Math.PI / 2 + clamp((d - ring) / ring, -1, 1) * dir * 0.9;
        f.v += ((45 + s.rpm * 0.06) - f.v) * s.dt;
      } else {
        want = f.h + Math.sin(s.t * 0.7 + f.ph) * 0.8;
        if (f.x < 30 || f.x > W - 30 || f.y < 60 || f.y > H - 60) want = Math.atan2(cy - f.y, cx - f.x);
        f.v += (28 * (1 - ice * 0.5) - f.v) * s.dt; // slower under ice
        if (ice < 0.5 && Math.random() < s.dt * NOSE_RATE / nFish) rings.push({ x: f.x + Math.cos(f.h) * f.len * 0.15, y: f.y + Math.sin(f.h) * f.len * 0.15, t: 0 });
      }
      let dh = want - f.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      f.h += clamp(dh, -2.5 * s.dt, 2.5 * s.dt);
      f.x += Math.cos(f.h) * f.v * s.dt; f.y += Math.sin(f.h) * f.v * s.dt;
    }
    const shown = fish.slice(0, nFish);
    for (const f of shown) koi(g, f, s.t * (1 + f.v / 60), true);
    for (const f of shown) koi(g, f, s.t * (1 + f.v / 60), false);

    // the surface: drifting sky glints, the whirlpool, rings (gone once it's frozen)
    g.save(); g.globalAlpha = 1 - ice;
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 7; k++) { const x = ((k * 97 + s.t * (6 + k)) % (W + 80)) - 40, y = H * ((k * 0.137 + 0.08) % 1) + Math.sin(s.t * 0.6 + k) * 10; g.fillStyle = 'rgba(200,235,255,.06)'; g.beginPath(); g.ellipse(x, y, 34 + k * 3, 3, 0.1, 0, TAU); g.fill(); }
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 2;
    for (let k = 0; k < 6; k++) { g.beginPath(); for (let x = 0; x <= W; x += 20) g.lineTo(x, (k + 0.5) * H / 6 + Math.sin(x * 0.02 + s.t * 0.7 + k) * 8); g.stroke(); }
    if (a > 0) for (let k = 0; k < 7; k++) { const r = R * (1.6 + k * 0.32), st = swirl + k * 0.9; g.strokeStyle = `rgba(255,255,255,${0.16 * a})`; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, r, st, st + 1.7); g.stroke(); }
    for (const r of rings) { r.t += s.dt; const k = r.t / 2; g.strokeStyle = `rgba(255,255,255,${0.35 * (1 - k)})`; g.lineWidth = 1.5; g.beginPath(); g.arc(r.x, r.y, 4 + k * 34, 0, TAU); g.stroke(); }
    rings = rings.filter(r => r.t < 2);
    for (let k = 0; k < 3; k++) { const f = (s.t * 0.25 + k / 3) % 1; g.strokeStyle = `rgba(255,255,255,${0.22 * (1 - f)})`; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, R * 1.5 + f * R * 1.4, 0, TAU); g.stroke(); }
    g.restore();

    if (has('pads')) {
      for (const p of pads) { const d = Math.hypot(p.x * W - cx, p.y * H - cy); p.rot += s.om * s.dt * PAD_TURN * (1 - ice) * Math.min(1, (R * 2.5) / d); }
      lilies(g, pads, W, H, s.t, has('lotus'), a);
    }
    if (has('frog') && has('pads')) {
      frog.cool -= s.dt; frog.croak -= s.dt;
      if (frog.t < 0 && s.rpm > HOP_RPM && frog.cool <= 0 && ice < 0.3) { frog.from = frog.pad; frog.pad = (frog.pad + 1 + ((Math.random() * (pads.length - 1)) | 0)) % pads.length; frog.t = 0; frog.cool = 1.5; ping(140, 0.18, 'square', 0.04, 1.8); }
      if (frog.croak <= 0 && s.rpm < ORBIT_RPM && frog.t < 0 && ice < 0.3) { frog.croak = CROAK + rnd(0, 3); frog.sac = 1; ping(95, 0.25, 'sawtooth', 0.03, 0.8); }
      frog.sac = Math.max(0, frog.sac - s.dt * 2.5);
      const sac = Math.sin(frog.sac * Math.PI), blink = (s.t % 4.3) < 0.12;
      const P = i => ({ x: pads[i].x * W, y: pads[i].y * H });
      if (frog.t >= 0) {
        frog.t += s.dt / 0.7; const k = Math.min(1, frog.t), a0 = P(frog.from), a1 = P(frog.pad);
        drawFrog(g, a0.x + (a1.x - a0.x) * k, a0.y + (a1.y - a0.y) * k, 1 + Math.sin(k * Math.PI) * 0.6, Math.atan2(a1.y - a0.y, a1.x - a0.x) + Math.PI / 2, 0, false);
        if (frog.t >= 1) { frog.t = -1; const q = P(frog.pad); rings.push({ x: q.x, y: q.y, t: 0.4 }); }
      } else { const q = P(frog.pad); drawFrog(g, q.x, q.y, 1, Math.sin(s.t * 0.5) * 0.3 * (1 - ice), sac, blink && ice < 0.3); }
    }
    if (iceR > 0) { // Frozen pond: ice spreading out from the spinner, scuffed where it spins
      g.save(); g.beginPath(); g.arc(cx, cy, iceR, 0, TAU); g.clip();
      g.drawImage(layer('koi.ice', W, H, dpr, iceLayer), 0, 0, W, H); g.restore();
      if (ice < 1) { g.strokeStyle = 'rgba(240,250,255,.7)'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, iceR, 0, TAU); g.stroke(); }
      scuff = Math.min(1, scuff + s.dt * s.rpm / 1500 * 0.15);
      g.strokeStyle = `rgba(255,255,255,${0.3 * scuff * ice})`; g.lineWidth = 1;
      for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(cx, cy, R * (1.2 + k * 0.05), 0, TAU); g.stroke(); }
    } else scuff = 0;
  },
};
