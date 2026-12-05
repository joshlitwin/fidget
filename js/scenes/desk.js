// Desk: a wooden desk under a lamp. Everything on it reacts to the spinner: the coffee ripples and its
// steam bends in the draft, the papers flutter, the pencil rolls as the desk buzzes, dust swirls in the
// lamp light, the lamp shade wobbles on its arm, and if you keep it busy long enough the cat swats it.
import { TAU, clamp, rnd, circ, layer, seeded, glow } from '../draw.js';
import { ping } from '../sound.js';

/* ---------- feel (tune here) ---------- */
const CAT_AFTER = 8;      // seconds of busy spinning before the cat swats
const CAT_TAIL = 0.35;    // the tail starts flicking in at this fraction of CAT_AFTER
const CAT_COOLDOWN = 25;  // seconds before it can swat again
const BUSY_RPM = 500;
const BUZZ_RPM = 900;     // above this the desk starts to buzz (things jitter, the pencil rolls)
const BUZZ_PX = 1.6;      // how far things jitter at full buzz
const ROLL = 1.1;         // how fast the pencil creeps at full buzz
const DRAFT = 40;         // px/s of draft around the spinner at 1,500 rpm (steam, dust, papers)
const DUST = 46;          // dust motes in the lamp light
const LAMP_WOBBLE = 3;    // px the lamp shade sways at full buzz
const LEAF_COOL = 1.2;    // Leaf hunter combo: seconds between the cat's swipes at falling leaves
const RAINBOWS = 16;      // Lamp rainbows combo: flecks of colour thrown by the geode

let busy = 0, cool = 6, job = null, chip = null, prevBrk = -1, drift = 0, tail = 0, roll = 0, wob = { x: 0, y: 0, vx: 0, vy: 0 }, dust = null;

const lampAt = (W, H) => ({ x: W * 0.02, y: H * 0.3 });
/** Wind at a point from the spinning spinner: tangential, falling off with distance. */
function draft(s, x, y) {
  const dx = x - s.cx, dy = y - s.cy, d = Math.hypot(dx, dy) || 1, k = DRAFT * clamp(s.rpm / 1500, 0, 1.4) * Math.min(1, (s.R * 2.2) / d) * (Math.sign(s.om) || 1);
  return { x: -dy / d * k, y: dx / d * k };
}

/* ---------- the desk itself (cached: grain doesn't move) ---------- */
function planks(g, W, H) {
  const r = seeded(11), n = 4, pw = W / n;
  for (let p = 0; p < n; p++) {
    const x0 = p * pw, tone = r();
    g.fillStyle = `rgb(${118 + tone * 22},${78 + tone * 14},${50 + tone * 8})`; g.fillRect(x0, 0, pw + 1, H);
    for (let b = 0; b < 5; b++) { // broad growth bands
      const bx = x0 + r() * pw, bw = pw * (0.12 + r() * 0.2), ph = r() * 9;
      g.fillStyle = `rgba(70,38,16,${0.06 + r() * 0.07})`; g.beginPath(); g.moveTo(bx, 0);
      for (let y = 0; y <= H; y += 16) g.lineTo(bx + Math.sin(y * 0.006 + ph) * pw * 0.08, y);
      for (let y = H; y >= 0; y -= 16) g.lineTo(bx + bw + Math.sin(y * 0.007 + ph) * pw * 0.08, y);
      g.fill();
    }
    const knots = r() < 0.7 ? [{ y: H * (0.15 + r() * 0.7), x: x0 + pw * (0.25 + r() * 0.5), r: pw * (0.05 + r() * 0.05) }] : [];
    for (let k = 0; k < 22; k++) { // grain lines, bending round any knot
      const gx = x0 + r() * pw, ph = r() * 9, a = 0.08 + r() * 0.16, dark = r() < 0.8;
      g.strokeStyle = dark ? `rgba(55,28,10,${a})` : `rgba(255,220,170,${a * 0.5})`; g.lineWidth = 0.6 + r() * 1.4;
      g.beginPath();
      for (let y = 0; y <= H; y += 8) {
        let x = gx + Math.sin(y * 0.011 + ph) * 3 + Math.sin(y * 0.047 + ph * 2) * 1.2;
        for (const kn of knots) { const d = x - kn.x, f = Math.exp(-(((y - kn.y) / (kn.r * 3)) ** 2)); x += Math.sign(d || 1) * f * kn.r * 1.6 * Math.exp(-Math.abs(d) / (pw * 0.35)); }
        y ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
    }
    for (const kn of knots) for (let i = 4; i > 0; i--) { g.fillStyle = `rgba(${60 - i * 6},${30 - i * 3},10,${0.12 + 0.08 * (4 - i)})`; g.beginPath(); g.ellipse(kn.x, kn.y, kn.r * i * 0.45, kn.r * i * 0.9, 0, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(30,14,4,.55)'; g.fillRect(x0 - 1, 0, 2, H);           // seam
    g.fillStyle = 'rgba(255,220,170,.10)'; g.fillRect(x0 + 1, 0, 1.5, H);     // its lit edge
  }
  for (let i = 0; i < W * H / 30; i++) { g.fillStyle = r() < 0.5 ? 'rgba(40,18,4,.12)' : 'rgba(255,225,180,.05)'; g.fillRect(r() * W, r() * H, 1, 1.5); }
}
function lighting(g, W, H, lampOn) {
  const L = lampAt(W, H);
  if (lampOn) {
    const gr = g.createRadialGradient(L.x + W * 0.12, L.y, 0, L.x + W * 0.12, L.y, Math.max(W, H) * 0.95);
    gr.addColorStop(0, 'rgba(255,205,140,.34)'); gr.addColorStop(0.35, 'rgba(255,190,120,.12)'); gr.addColorStop(1, 'rgba(15,6,0,.62)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const sheen = g.createLinearGradient(0, L.y - H * 0.25, W * 0.6, L.y + H * 0.25); // varnish catching the lamp
    sheen.addColorStop(0, 'rgba(255,240,210,0)'); sheen.addColorStop(0.5, 'rgba(255,240,210,.06)'); sheen.addColorStop(1, 'rgba(255,240,210,0)');
    g.fillStyle = sheen; g.fillRect(0, 0, W, H);
  } else {
    const gr = g.createRadialGradient(W / 2, H * 0.35, 0, W / 2, H * 0.45, Math.max(W, H) * 0.8);
    gr.addColorStop(0, 'rgba(40,50,70,.18)'); gr.addColorStop(1, 'rgba(5,8,15,.62)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
}

/* ---------- things on the desk ---------- */
/** Direction shadows fall: away from the lamp when it's on, mostly down otherwise. */
function shadowDir(W, H, x, y, lampOn) {
  if (!lampOn) return { x: 0.25, y: 0.6 };
  const L = lampAt(W, H), dx = x - L.x, dy = y - L.y, d = Math.hypot(dx, dy) || 1;
  return { x: dx / d, y: dy / d };
}
function softShadow(g, blur, fn) { g.save(); g.fillStyle = 'rgba(25,10,0,.38)'; g.shadowColor = 'rgba(25,10,0,.38)'; g.shadowBlur = blur; fn(); g.restore(); }

function mug(g, x, y, r, a, t, sd, wind, dpr) {
  softShadow(g, r * 0.5 * dpr, () => { circ(g, x + sd.x * r * 0.45, y + sd.y * r * 0.45, r * 1.02); g.beginPath(); g.ellipse(x + r * 1.05 + sd.x * r * 0.4, y + sd.y * r * 0.4, r * 0.42, r * 0.22, 0, 0, TAU); g.fill(); });
  const hg = g.createLinearGradient(x + r, y - r * 0.4, x + r, y + r * 0.4); hg.addColorStop(0, '#fbf7f0'); hg.addColorStop(1, '#bdb3a4');
  g.strokeStyle = hg; g.lineWidth = r * 0.2; g.beginPath(); g.arc(x + r * 1.02, y, r * 0.36, -1.25, 1.25); g.stroke();
  const rim = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.2, x, y, r); rim.addColorStop(0, '#fffdf8'); rim.addColorStop(1, '#c9bfb0');
  g.fillStyle = rim; circ(g, x, y, r);
  const wall = g.createLinearGradient(x - r, y - r, x + r, y + r); wall.addColorStop(0, '#9a8f80'); wall.addColorStop(0.5, '#e6dfd3'); wall.addColorStop(1, '#f6f1e9');
  g.fillStyle = wall; circ(g, x, y, r * 0.86);
  const cf = g.createRadialGradient(x, y, 0, x, y, r * 0.78); cf.addColorStop(0, '#2c160a'); cf.addColorStop(0.75, '#4a2a16'); cf.addColorStop(1, '#8a5a34');
  g.fillStyle = cf; circ(g, x, y, r * 0.78);
  for (let k = 0; k < 3; k++) { // ripples from the buzz
    const f = (t * 1.6 + k / 3) % 1;
    g.strokeStyle = `rgba(255,225,190,${0.4 * a * (1 - f)})`; g.lineWidth = 1.4;
    g.beginPath(); g.arc(x + Math.sin(t * 13) * a * 2, y, r * 0.74 * f, 0, TAU); g.stroke();
  }
  g.fillStyle = 'rgba(255,245,225,.5)'; g.beginPath(); g.ellipse(x - r * 0.3 + Math.sin(t * 9) * a * 2, y - r * 0.3, r * 0.16, r * 0.07, -0.7, 0, TAU); g.fill(); // the lamp reflected in it
  for (let k = 0; k < 4; k++) { // steam, bent by the draft
    const f = (t * 0.35 + k / 4) % 1, rr = r * (0.35 + f * 0.9);
    const sx = x + wind.x * f * 1.6 + Math.sin(t * 1.3 + k * 2) * r * 0.25 * f, sy = y + wind.y * f * 1.6 - f * r * 0.4;
    glow(g, sx, sy, rr, '255,250,240', 0.09 * Math.sin(f * Math.PI));
  }
}
function paper(g, x, y, w, h, rot, lift, sd, dpr, lines) {
  softShadow(g, (3 + lift * 8) * dpr, () => { g.translate(x + sd.x * (3 + lift * 7), y + sd.y * (3 + lift * 7)); g.rotate(rot); g.fillRect(-w / 2, -h / 2, w, h); });
  g.save(); g.translate(x, y); g.rotate(rot);
  const pg = g.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); pg.addColorStop(0, '#fbf9f4'); pg.addColorStop(1, '#ddd7ca');
  g.fillStyle = pg; g.fillRect(-w / 2, -h / 2, w, h);
  if (lines) { g.strokeStyle = 'rgba(80,110,170,.3)'; g.lineWidth = 1; for (let ly = -h / 2 + 14; ly < h / 2 - 6; ly += 9) { g.beginPath(); g.moveTo(-w / 2 + 8, ly); g.lineTo(w / 2 - 8, ly); g.stroke(); } g.strokeStyle = 'rgba(200,80,80,.35)'; g.beginPath(); g.moveTo(-w / 2 + 14, -h / 2); g.lineTo(-w / 2 + 14, h / 2); g.stroke(); }
  else { g.fillStyle = 'rgba(40,40,50,.5)'; g.fillRect(-w / 2 + 10, -h / 2 + 12, w * 0.45, 5); g.fillStyle = 'rgba(40,40,50,.22)'; for (let ly = -h / 2 + 26; ly < h / 2 - 10; ly += 7) g.fillRect(-w / 2 + 10, ly, (w - 20) * (ly % 3 ? 1 : 0.7), 2.5); }
  const c = 10 + lift * 16; // the corner lifting in the draft
  g.fillStyle = 'rgba(0,0,0,.12)'; g.beginPath(); g.moveTo(w / 2, h / 2 - c); g.lineTo(w / 2 - c, h / 2); g.lineTo(w / 2, h / 2); g.fill();
  const cg = g.createLinearGradient(w / 2 - c, h / 2 - c, w / 2, h / 2); cg.addColorStop(0, '#f6f2ea'); cg.addColorStop(1, '#c9c1b1');
  g.fillStyle = cg; g.beginPath(); g.moveTo(w / 2, h / 2 - c); g.lineTo(w / 2 - c, h / 2); g.lineTo(w / 2 - c * 0.85, h / 2 - c * 0.85); g.fill();
  g.restore();
}
/** A hexagonal pencil. `ph` is how far it has rolled: the lit facets shift as it turns. */
function pencil(g, x, y, U, ph, sd, dpr) {
  const L = U * 0.42, r = U * 0.022;
  g.save(); g.translate(x, y); g.rotate(-0.6);
  softShadow(g, 3 * dpr, () => g.fillRect(-L / 2 + sd.x * 3, -r + sd.y * 4, L * 0.95, r * 2));
  for (let k = 0; k < 6; k++) { // facets facing up
    const c = ph + k * TAU / 6; if (Math.cos(c) <= 0.05) continue;
    const y0 = r * Math.sin(c - TAU / 12), y1 = r * Math.sin(c + TAU / 12), lit = 0.55 + 0.45 * Math.cos(c + 0.7);
    g.fillStyle = `rgb(${Math.round(150 + 105 * lit)},${Math.round(105 + 95 * lit)},${Math.round(20 + 40 * lit)})`;
    g.fillRect(-L / 2 + L * 0.1, Math.min(y0, y1), L * 0.72, Math.abs(y1 - y0) + 0.5);
  }
  const fx = -L / 2 + L * 0.03, fw = L * 0.07; // ferrule and eraser
  const fg = g.createLinearGradient(0, -r, 0, r); fg.addColorStop(0, '#e9ecef'); fg.addColorStop(0.5, '#9aa1a8'); fg.addColorStop(1, '#5b6168');
  g.fillStyle = fg; g.fillRect(fx, -r, fw, r * 2);
  g.strokeStyle = 'rgba(60,60,60,.5)'; g.lineWidth = 0.8; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(fx + fw * i / 4, -r); g.lineTo(fx + fw * i / 4, r); g.stroke(); }
  g.fillStyle = '#e8899c'; g.beginPath(); g.roundRect(-L / 2 - L * 0.02, -r * 0.95, L * 0.06, r * 1.9, r * 0.5); g.fill();
  const tx = -L / 2 + L * 0.82, wg = g.createLinearGradient(0, -r, 0, r); wg.addColorStop(0, '#f6dcb8'); wg.addColorStop(1, '#b98d5e');
  g.fillStyle = wg; g.beginPath(); g.moveTo(tx, -r); g.lineTo(tx + L * 0.15, -r * 0.18); g.lineTo(tx + L * 0.15, r * 0.18); g.lineTo(tx, r); g.fill();
  g.fillStyle = '#3a3a40'; g.beginPath(); g.moveTo(tx + L * 0.12, -r * 0.3); g.lineTo(tx + L * 0.18, 0); g.lineTo(tx + L * 0.12, r * 0.3); g.fill();
  g.restore();
}
/** The lamp from above: an enamel dome on a sprung arm, light spilling from under its rim. */
function lamp(g, W, H, t, ox, oy) {
  const L = lampAt(W, H), x = L.x + ox, y = L.y + oy, r = Math.min(W, H) * 0.13;
  g.save(); g.globalCompositeOperation = 'lighter'; glow(g, x + r * 0.2, y + r * 0.2, r * 1.9, '255,200,120', 0.28 + Math.sin(t * 60) * 0.01); g.restore();
  g.strokeStyle = '#2a2a2a'; g.lineWidth = 5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x - r * 0.3, y - r * 0.5); g.lineTo(-20, y - r * 2.1); g.stroke();
  g.strokeStyle = '#555'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - r * 0.2, y - r * 0.35); g.lineTo(-20, y - r * 1.9); g.stroke();
  g.fillStyle = 'rgba(0,0,0,.35)'; circ(g, x + r * 0.25, y + r * 0.3, r);
  const sh = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.05, x, y, r); sh.addColorStop(0, '#6c9a83'); sh.addColorStop(0.5, '#33574a'); sh.addColorStop(1, '#1b2e26');
  g.fillStyle = sh; circ(g, x, y, r);
  g.strokeStyle = 'rgba(255,235,190,.55)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r - 1, -0.2, 1.7); g.stroke(); // lit rim
  g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(x - r * 0.38, y - r * 0.4, r * 0.22, r * 0.1, -0.8, 0, TAU); g.fill();
  const cap = g.createRadialGradient(x - r * 0.05, y - r * 0.05, 0, x, y, r * 0.18); cap.addColorStop(0, '#f2f2f2'); cap.addColorStop(1, '#7d7d7d');
  g.fillStyle = cap; circ(g, x, y, r * 0.16);
}
function motes(g, s, L) {
  if (!dust) dust = Array.from({ length: DUST }, () => ({ x: rnd(0, s.W * 0.75), y: rnd(0, s.H * 0.75), vx: 0, vy: 0, z: rnd(0.4, 1.4), tw: rnd(0, TAU) }));
  const reach = Math.max(s.W, s.H) * 0.7;
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const m of dust) {
    const w = draft(s, m.x, m.y);
    m.vx += ((w.x * 1.4 + Math.sin(s.t * 0.3 + m.tw) * 4) - m.vx) * s.dt * 0.8;
    m.vy += ((w.y * 1.4 + Math.cos(s.t * 0.23 + m.tw) * 4 - 1.5) - m.vy) * s.dt * 0.8;
    m.x += m.vx * s.dt; m.y += m.vy * s.dt;
    if (m.x < -10) m.x = s.W * 0.8; if (m.x > s.W * 0.85) m.x = -5; if (m.y < -10) m.y = s.H * 0.8; if (m.y > s.H * 0.85) m.y = -5;
    const lit = clamp(1 - Math.hypot(m.x - L.x - s.W * 0.12, m.y - L.y) / reach, 0, 1);
    if (lit <= 0) continue;
    g.fillStyle = `rgba(255,226,170,${lit * lit * (0.35 + 0.3 * Math.sin(s.t * 2 + m.tw))})`; circ(g, m.x, m.y, m.z);
  }
  g.restore();
}

/** Lamp rainbows: light through the geode's crystals lands on the desk as spectral flecks that turn with it. */
function rainbows(g, s) {
  const spd = Math.abs(s.om), smear = 0.05 + Math.min(1.2, spd * 0.012);
  g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  for (let i = 0; i < RAINBOWS; i++) {
    const d = s.R * (1.7 + (i % 5) * 0.48 + (i % 3) * 0.13), th = s.a * (i % 2 ? 1 : -0.5) + i * 2.399, w = 7 + (i % 4) * 2;
    const gr = g.createRadialGradient(s.cx, s.cy, d - w / 2, s.cx, s.cy, d + w / 2);
    ['rgba(150,60,255,0)', 'rgba(110,90,255,.5)', 'rgba(60,170,255,.55)', 'rgba(80,255,120,.5)', 'rgba(255,240,80,.55)', 'rgba(255,140,40,.5)', 'rgba(255,40,40,0)'].forEach((c, k, a) => gr.addColorStop(k / (a.length - 1), c));
    g.strokeStyle = gr; g.lineWidth = w; g.beginPath(); g.arc(s.cx, s.cy, d, th, th + smear * (Math.sign(s.om) || 1) * (0.6 + (i % 3) * 0.3), s.om < 0); g.stroke();
  }
  g.restore();
}
/** The cat's share: a chip of the broken kintsugi lying on the desk. */
function drawChip(g, c, sd, dpr) {
  g.save(); g.translate(c.x, c.y); g.rotate(c.rot); g.globalAlpha = c.alpha;
  softShadow(g, 3 * dpr, () => { g.beginPath(); g.moveTo(-9 + sd.x * 3, -6 + sd.y * 3); g.lineTo(10 + sd.x * 3, -3 + sd.y * 3); g.lineTo(-2 + sd.x * 3, 9 + sd.y * 3); g.fill(); });
  g.fillStyle = '#f4f0e6'; g.beginPath(); g.moveTo(-9, -6); g.lineTo(10, -3); g.lineTo(-2, 9); g.closePath(); g.fill();
  g.strokeStyle = '#2f5fa7'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-6, -4); g.quadraticCurveTo(2, 0, 4, -2); g.stroke();
  g.strokeStyle = 'rgba(120,110,95,.6)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-9, -6); g.lineTo(10, -3); g.lineTo(-2, 9); g.closePath(); g.stroke();
  g.restore();
}
/** The cat's paw reaching in from the right edge to (tx, ty). ext: 0 out of sight to 1 fully in. */
function drawPaw(g, s, tx, ty, ext) {
  const y = ty, x0 = s.W + 30, x = x0 + (tx - x0) * Math.sin(clamp(ext, 0, 1) * Math.PI / 2), w = s.R * 0.46;
  g.fillStyle = 'rgba(30,12,0,.3)'; g.beginPath(); g.roundRect(x + 8, y - w / 2 + 10, s.W, w, w / 2); g.fill();
  const fur = g.createLinearGradient(0, y - w / 2, 0, y + w / 2); fur.addColorStop(0, '#f2ac63'); fur.addColorStop(1, '#c97a35');
  g.fillStyle = fur; g.beginPath(); g.roundRect(x, y - w / 2, s.W, w, w / 2); g.fill();
  g.strokeStyle = '#b0612a'; g.lineWidth = w * 0.14; for (let k = 1; k < 6; k++) { g.beginPath(); g.moveTo(x + k * w * 0.7, y - w * 0.45); g.lineTo(x + k * w * 0.7 - w * 0.15, y + w * 0.45); g.stroke(); }
  const pg = g.createRadialGradient(x + w * 0.05, y - w * 0.2, 0, x + w * 0.2, y, w * 0.62); pg.addColorStop(0, '#f8c48c'); pg.addColorStop(1, '#e0954d');
  g.fillStyle = pg; circ(g, x + w * 0.2, y, w * 0.62);
  g.fillStyle = '#f9cfa0'; for (let k = -1; k <= 1; k++) circ(g, x - w * 0.28, y + k * w * 0.3, w * 0.17);
  g.fillStyle = '#d98d8d'; for (let k = -1; k <= 1; k++) circ(g, x - w * 0.3, y + k * w * 0.3, w * 0.07);
}
/** Send the paw for something. target() gives its current spot; hit() runs once at full reach; done() when it's back. */
const swat = (target, hit, done) => { job = { t: 0, target, hit, done, struck: false }; };

export default {
  id: 'desk',
  name: 'Desk',
  shadow(s) {
    const lampOn = !s.has || s.has('lamp'), d = shadowDir(s.W, s.H, s.cx, s.cy, lampOn);
    return { dx: d.x * (lampOn ? 0.2 : 0.1), dy: d.y * (lampOn ? 0.2 : 0.1), blur: lampOn ? 0.1 : 0.2, color: 'rgba(30,12,0,.55)' };
  },
  preview(g, W, H) {
    planks(g, W, H); lighting(g, W, H, true);
    const sd = { x: 0.6, y: 0.6 };
    mug(g, W * 0.62, H * 0.36, W * 0.2, 0, 0, sd, { x: 0, y: 0 }, 1);
    paper(g, W * 0.3, H * 0.72, W * 0.36, W * 0.46, -0.3, 0, sd, 1, true);
  },
  draw(g, s) {
    const { W, H } = s, a = clamp((s.rpm - 300) / 1200, 0, 1), U = Math.min(W, H * 0.62), dpr = s.dpr || 1;
    const has = s.has || (() => true), lampOn = has('lamp'), buzz = clamp((s.rpm - BUZZ_RPM) / 1200, 0, 1);
    if (s.rpm > BUSY_RPM) busy += s.dt; else busy = Math.max(0, busy - s.dt * 0.5);
    cool -= s.dt;
    drift = s.rpm > 1400 ? Math.min(40, drift + s.dt * 12) : Math.max(0, drift - s.dt * 4);
    const jit = k => Math.sin(s.t * 57 + k * 3.1) * BUZZ_PX * buzz;

    g.drawImage(layer('desk.wood', W, H, dpr, planks), 0, 0, W, H);
    g.drawImage(layer(`desk.light${lampOn}`, W, H, dpr, (x, w, h) => lighting(x, w, h, lampOn)), 0, 0, W, H);

    const fl = Math.sin(s.t * 22) * 0.04 * a;
    if (has('papers')) {
      const sd = shadowDir(W, H, W * 0.25, H * 0.8, lampOn);
      paper(g, W * 0.2 - drift * 0.6 + jit(1), H * 0.8 + drift * 0.3, U * 0.34, U * 0.44, -0.25 + fl, a, sd, dpr, false);
      paper(g, W * 0.3 - drift + jit(2), H * 0.84 + drift * 0.5, U * 0.34, U * 0.44, 0.12 - fl * 1.3, a * 1.2, sd, dpr, true);
    }
    if (has('pencil')) {
      roll += buzz * ROLL * s.dt;
      const off = Math.sin(roll * 0.5) * U * 0.05, px = W * 0.78 + Math.cos(-0.6 + Math.PI / 2) * off, py = H * 0.78 + Math.sin(-0.6 + Math.PI / 2) * off;
      pencil(g, px + jit(3), py + jit(4), U, off / (U * 0.022), shadowDir(W, H, px, py, lampOn), dpr);
    }
    // The cat's share: when the kintsugi shatters here, a chip skids off onto the desk
    const brk = s.combo === 'shard' ? s.skin.breaking : -1;
    if (brk >= 0 && prevBrk < 0) { const b = s.a + ((Math.random() * 3) | 0) * TAU / 3, v = 260; chip = { x: s.cx + Math.cos(b) * s.R * 1.3, y: s.cy + Math.sin(b) * s.R * 1.3, vx: Math.cos(b) * v - Math.sin(b) * s.om * 4, vy: Math.sin(b) * v + Math.cos(b) * s.om * 4, rot: rnd(0, TAU), vr: rnd(-8, 8), t: 0, alpha: 1, pushed: false }; ping(2400, 0.08, 'triangle', 0.05); }
    prevBrk = brk;
    if (chip) {
      chip.t += s.dt; const fr = Math.exp(-(chip.pushed ? 0.6 : 3.2) * s.dt); chip.vx *= fr; chip.vy *= fr; chip.vr *= fr;
      chip.x += chip.vx * s.dt; chip.y += chip.vy * s.dt; chip.rot += chip.vr * s.dt;
      if (!chip.pushed && (chip.x < 10 || chip.x > W - 10)) { chip.x = clamp(chip.x, 10, W - 10); chip.vx *= -0.4; }
      if (!chip.pushed && (chip.y < 60 || chip.y > H - 120)) { chip.y = clamp(chip.y, 60, H - 120); chip.vy *= -0.4; }
      if (chip.pushed && chip.x > W + 20) { ping(2900, 0.25, 'sine', 0.05); ping(2100, 0.3, 'triangle', 0.03); chip = null; } // over the edge, tink
      else if (!has('cat') && chip.t > 6) { chip.alpha -= s.dt; if (chip.alpha <= 0) chip = null; }
      if (chip) drawChip(g, chip, shadowDir(W, H, chip.x, chip.y, lampOn), dpr);
    }
    if (has('mug')) { const mx = W * 0.8, my = H * 0.2; mug(g, mx + jit(5), my + jit(6), U * 0.11, a, s.t, shadowDir(W, H, mx, my, lampOn), draft(s, mx, my), dpr); }
    if (lampOn) {
      const k = 30, c = 5; // the shade on its spring: driven by the buzz, damped
      wob.vx += (-k * wob.x - c * wob.vx + Math.sin(s.t * 31) * buzz * LAMP_WOBBLE * k) * s.dt; wob.vy += (-k * wob.y - c * wob.vy + Math.cos(s.t * 23) * buzz * LAMP_WOBBLE * k) * s.dt;
      wob.x += wob.vx * s.dt; wob.y += wob.vy * s.dt;
      if (s.combo === 'rainbow') { rainbows(g, s); s.found?.('rainbow'); }
      motes(g, s, lampAt(W, H));
      lamp(g, W, H, s.t, wob.x, wob.y);
    }
  },
  fx(g, s) {
    if (s.has && !s.has('cat')) return;
    const leaves = s.combo === 'leaves' ? s.skin.leaves || [] : null, waiting = chip && !chip.pushed && chip.t > 0.9 && Math.hypot(chip.vx, chip.vy) < 8;
    if (!job && cool <= 0) {
      if (waiting) { // the chip is the cat's now
        const c = chip; swat(() => ({ x: c.x, y: c.y }), () => { c.pushed = true; c.vx = 560; c.vy = rnd(-40, 40); c.vr = rnd(-10, 10); ping(180, 0.15, 'triangle', 0.08, 0.6); s.found?.('shard'); }, () => { cool = 3; });
      } else if (leaves) { // Leaf hunter: it ignores the spinner and goes for the leaves
        const L = leaves.filter(p => p.life > 0.7 && s.cx + p.x > s.W * 0.45 && s.cx + p.x < s.W - 10).sort((a, b) => b.x - a.x)[0];
        if (L) swat(() => ({ x: s.cx + L.x, y: s.cy + L.y }), () => { L.vx = -rnd(300, 480); L.vy = -rnd(60, 160); L.vr = rnd(-25, 25); L.life = Math.max(L.life, 1.5); ping(260, 0.1, 'triangle', 0.06, 0.7); s.found?.('leaves'); }, () => { cool = LEAF_COOL; });
      } else if (busy > CAT_AFTER) {
        swat(() => ({ x: s.cx + s.R * 1.35, y: s.cy + s.R * 0.35 }), () => { s.nudge(rnd(8, 14) * (Math.random() < 0.5 ? -1 : 1)); ping(180, 0.15, 'triangle', 0.08, 0.6); }, () => { busy = 0; cool = CAT_COOLDOWN; });
      }
    }
    const want = job ? 0 : leaves?.length || waiting ? 1 : cool <= 0 && !leaves && busy > CAT_AFTER * CAT_TAIL ? clamp((busy - CAT_AFTER * CAT_TAIL) / (CAT_AFTER * (1 - CAT_TAIL)), 0, 1) : 0;
    tail += (want - tail) * Math.min(1, s.dt * 3);
    if (tail > 0.01) { // the tail flicks in from the edge: the cat has noticed
      const ty = s.H * 0.6, x0 = s.W + 12, sw = Math.sin(s.t * (2 + tail * 3)) * 0.5;
      g.lineCap = 'round';
      for (const [col, wd] of [['rgba(0,0,0,.25)', 0], ['#e3954a', 1]]) {
        g.strokeStyle = col; g.lineWidth = s.R * 0.22; g.beginPath(); const o = wd ? 0 : 6;
        g.moveTo(x0 + o, ty + o); g.quadraticCurveTo(x0 - s.R * 0.9 * tail + o, ty - s.R * (0.2 + sw) + o, x0 - s.R * 0.7 * tail + o, ty - s.R * (0.9 + sw * 0.6) * tail + o); g.stroke();
      }
      g.strokeStyle = '#b8682a'; g.lineWidth = s.R * 0.05; g.setLineDash([s.R * 0.06, s.R * 0.12]);
      g.beginPath(); g.moveTo(x0, ty); g.quadraticCurveTo(x0 - s.R * 0.9 * tail, ty - s.R * (0.2 + sw), x0 - s.R * 0.7 * tail, ty - s.R * (0.9 + sw * 0.6) * tail); g.stroke(); g.setLineDash([]);
    }
    if (!job) return;
    job.t += s.dt;
    const ext = job.t < 0.5 ? job.t / 0.5 : job.t < 0.75 ? 1 : 1 - (job.t - 0.75) / 0.5, p = job.at || job.target();
    if (job.t > 0.5 && !job.struck) { job.struck = true; job.at = p; job.hit(); } // after the hit the paw stays where it struck
    if (job.t > 1.25) { const d = job.done; job = null; d(); return; }
    drawPaw(g, s, p.x, p.y, ext);
  },
};
