// Space station: the spinner is the station. Astronauts drift around it at rest;
// spin it up and artificial gravity pins them to the rims. Slow down and they float free.
import { TAU, LR, clamp, rnd, circ, layer, seeded, glow } from '../draw.js';

/* ---------- feel (tune here) ---------- */
const PIN_RPM = 600;      // spin faster than this and they get pinned
const RELEASE_RPM = 420;  // slower than this and they float free
const ORBIT = 7;          // px/s the planet's surface slides past below
const CLOUDS = 11;        // px/s the clouds slide past
const SUN_HEAT = 0.55;    // Pocket sun combo: Molten heat where it starts to shine like a star
let sunK = 0;             // how much of a star the spinner is right now (0 to 1)
let stars = null, crew = null, planetTex = null;
const SUN = { x: -0.08, y: -0.04 }; // off the top-left corner, as fractions of the screen

function init(W, H) {
  stars = Array.from({ length: 45 }, () => ({ x: rnd(0, W), y: rnd(0, H), r: rnd(0.6, 1.5), tw: rnd(0, TAU) }));
  crew = Array.from({ length: 5 }, (_, i) => ({ mode: 'float', x: W / 2 + Math.cos(i * 1.3) * rnd(110, 170), y: H / 2 + Math.sin(i * 1.3) * rnd(110, 170), vx: rnd(-10, 10), vy: rnd(-10, 10), rot: rnd(0, TAU), vr: rnd(-0.6, 0.6), lobe: i % 3, off: (i - 2) * 0.45, p: 0, puff: [] }));
}
export const planetAt = (W, H) => ({ x: W * 0.25, y: H * 1.32, r: H * 0.6 });

/* ---------- cached: deep space, and the planet's surface strips ---------- */
function deepSpace(g, W, H) {
  const gr = g.createLinearGradient(0, 0, W * 0.4, H); gr.addColorStop(0, '#04050c'); gr.addColorStop(1, '#0a1230'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const r = seeded(41);
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 14; i++) glow(g, W * (0.3 + r() * 0.8), H * (r() * 0.6), Math.min(W, H) * (0.12 + r() * 0.25), ['120,80,200', '60,120,220', '200,90,140'][i % 3], 0.035 + r() * 0.03); // faint nebula
  g.restore();
  for (let i = 0; i < W * H / 500; i++) { const b = r(); g.fillStyle = `rgba(${['255,255,255', '200,220,255', '255,230,200'][(r() * 3) | 0]},${0.25 + b * 0.6})`; circ(g, r() * W, r() * H, 0.3 + b * b * 1.1); }
  for (let i = 0; i < 4; i++) { // a few bright stars with spikes
    const x = r() * W, y = r() * H * 0.65, L = 6 + r() * 8;
    glow(g, x, y, L * 0.9, '220,230,255', 0.5);
    g.strokeStyle = 'rgba(220,230,255,.5)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x - L, y); g.lineTo(x + L, y); g.moveTo(x, y - L); g.lineTo(x, y + L); g.stroke();
  }
}
/** A strip of the planet's surface, twice as wide as it needs to be so it can wrap as it slides. */
function surface(pr, kind) {
  const Wd = Math.ceil(pr * 2.6), Hd = Math.ceil(pr * 0.7), c = document.createElement('canvas'); c.width = Wd; c.height = Hd;
  const g = c.getContext('2d'), r = seeded(kind === 'land' ? 3 : kind === 'cloud' ? 17 : 3);
  if (kind === 'land') { const o = g.createLinearGradient(0, 0, 0, Hd); o.addColorStop(0, '#2a6fbf'); o.addColorStop(1, '#173f7a'); g.fillStyle = o; g.fillRect(0, 0, Wd, Hd); }
  const blob = (x, y, s, col) => { for (const dx of [0, -Wd, Wd]) { g.fillStyle = col; g.beginPath(); g.ellipse(x + dx, y, s, s * 0.6, r() * 3, 0, TAU); g.fill(); } };
  if (kind === 'cloud') { for (let i = 0; i < 70; i++) { const x = r() * Wd, y = r() * Hd, s = 4 + r() * 16; g.globalAlpha = 0.15 + r() * 0.3; blob(x, y, s * 1.8, '#ffffff'); } return c; }
  const r2 = seeded(3);
  for (let m = 0; m < 7; m++) { // landmasses: clusters of blobs; cities are lights on the same spots
    const cx = r2() * Wd, cy = r2() * Hd, n = 10 + (r2() * 18) | 0;
    for (let i = 0; i < n; i++) {
      const x = cx + (r2() - 0.5) * pr * 0.5, y = cy + (r2() - 0.5) * pr * 0.18, s = 10 + r2() * pr * 0.085, ci = (r2() * 4) | 0;
      if (kind === 'land') blob(x, y, s, ['#3f7a3a', '#5b8c45', '#a48a5a', '#7a8f4a'][ci]);
      else for (let k = 0; k < 3; k++) for (const dx of [0, -Wd, Wd]) { g.fillStyle = `rgba(255,${190 + r() * 50},120,${0.5 + r() * 0.5})`; g.fillRect(x + dx + (r() - 0.5) * s, y + (r() - 0.5) * s * 0.6, 1.4, 1.4); }
    }
  }
  return c;
}
function slide(g, tex, x0, y0, off) { const w = tex.width, o = ((off % w) + w) % w; g.drawImage(tex, x0 - o, y0); g.drawImage(tex, x0 - o + w, y0); }
let night = null;
function planet(g, W, H, t) {
  const P = planetAt(W, H), top = P.y - P.r, x0 = P.x - P.r * 1.3;
  if (!planetTex || planetTex.r !== P.r) planetTex = { r: P.r, land: surface(P.r, 'land'), city: surface(P.r, 'city'), cloud: surface(P.r, 'cloud') };
  const halo = g.createRadialGradient(P.x, P.y, P.r * 0.97, P.x, P.y, P.r * 1.1); halo.addColorStop(0, 'rgba(120,190,255,.55)'); halo.addColorStop(1, 'rgba(120,190,255,0)');
  g.fillStyle = halo; circ(g, P.x, P.y, P.r * 1.1);
  g.save(); g.beginPath(); g.arc(P.x, P.y, P.r, 0, TAU); g.clip();
  slide(g, planetTex.land, x0, top, t * ORBIT);
  g.globalAlpha = 0.7; slide(g, planetTex.cloud, x0, top, t * CLOUDS); g.globalAlpha = 1;
  const sx = W * SUN.x, sy = H * SUN.y, lit = g.createLinearGradient(sx, sy, W * 1.1, top + P.r * 0.25); // day to night across the cap
  lit.addColorStop(0, 'rgba(255,250,235,.12)'); lit.addColorStop(0.55, 'rgba(0,5,20,0)'); lit.addColorStop(0.78, 'rgba(0,5,20,.78)'); lit.addColorStop(1, 'rgba(0,5,20,.92)');
  g.fillStyle = lit; g.fillRect(0, top, W, H - top);
  // city lights, only on the night side
  const vw = Math.ceil(W), vh = Math.ceil(H - top);
  if (!night || night.width !== vw || night.height !== vh) night = Object.assign(document.createElement('canvas'), { width: vw, height: vh });
  const n = night.getContext('2d'); n.globalCompositeOperation = 'source-over'; n.clearRect(0, 0, vw, vh);
  slide(n, planetTex.city, x0, 0, t * ORBIT);
  n.globalCompositeOperation = 'destination-in'; const m = n.createLinearGradient(sx, sy - top, W * 1.1, P.r * 0.25); m.addColorStop(0.6, 'rgba(0,0,0,0)'); m.addColorStop(0.8, 'rgba(0,0,0,1)'); n.fillStyle = m; n.fillRect(0, 0, vw, vh);
  g.globalCompositeOperation = 'lighter'; g.drawImage(night, 0, top); g.globalCompositeOperation = 'source-over';
  g.restore();
  g.strokeStyle = 'rgba(190,225,255,.7)'; g.lineWidth = 1.5; g.beginPath(); g.arc(P.x, P.y, P.r, -Math.PI * 0.62, -Math.PI * 0.18); g.stroke(); // sunlit limb
}
function sun(g, W, H, k = 1) {
  const sx = W * SUN.x, sy = H * SUN.y;
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = k;
  glow(g, sx, sy, Math.max(W, H) * 0.6, '255,240,210', 0.3); glow(g, sx, sy, Math.min(W, H) * 0.28, '255,250,235', 0.75);
  for (const [f, r, c, a] of [[0.35, 14, '160,200,255', 0.1], [0.55, 26, '200,160,255', 0.06], [0.8, 9, '255,220,160', 0.12], [1.1, 40, '140,200,255', 0.04]]) glow(g, sx + (W * 0.5 - sx) * f, sy + (H * 0.5 - sy) * f, r, c, a); // lens flare toward the middle
  g.restore();
}
let sat = -1, glint = 0; // satellite progress across the screen, -1 when waiting
function satellite(g, W, H, t, dt) {
  if (sat < 0) { if (Math.random() < dt / 9) sat = 0; return; }
  sat += dt / 14; if (sat > 1) { sat = -1; return; }
  const x = -40 + sat * (W + 80), y = H * 0.18 + sat * H * 0.12, rot = 0.3 + t * 0.2;
  glint = Math.max(0, Math.cos(rot * 2 - 1.2)) ** 40; // the panels catch the sun at one angle
  g.save(); g.translate(x, y); g.rotate(rot);
  for (const ox of [-28, 8]) { const pg = g.createLinearGradient(ox, -6, ox + 20, 6); pg.addColorStop(0, '#2b4f92'); pg.addColorStop(1, '#13264d'); g.fillStyle = pg; g.fillRect(ox, -6, 20, 12); }
  g.strokeStyle = 'rgba(160,190,240,.5)'; g.lineWidth = 0.7; for (const ox of [-28, 8]) for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(ox + k * 5, -6); g.lineTo(ox + k * 5, 6); g.stroke(); }
  g.strokeStyle = '#999'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-8, 0); g.lineTo(8, 0); g.stroke();
  const fg = g.createLinearGradient(-7, -7, 7, 7); fg.addColorStop(0, '#f5dc8a'); fg.addColorStop(0.5, '#c79a36'); fg.addColorStop(1, '#8a6420'); // gold foil
  g.fillStyle = fg; g.fillRect(-7, -7, 14, 14);
  g.fillStyle = Math.sin(t * 6) > 0.6 ? '#ff4040' : '#5a1a1a'; g.beginPath(); g.arc(0, -9, 2, 0, TAU); g.fill();
  g.restore();
  if (glint > 0.02) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, x, y, 30, '255,255,255', glint * 0.8); g.restore(); }
}
function moon(g, W, H) {
  const x = W * 0.8, y = H * 0.24, r = Math.min(W, H) * 0.08;
  g.fillStyle = 'rgba(70,80,100,.9)'; circ(g, x, y, r); // earthshine on the dark side
  g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip();
  const gr = g.createRadialGradient(x - r * 0.9, y - r * 0.6, r * 0.2, x - r * 0.4, y - r * 0.3, r * 1.6); gr.addColorStop(0, '#f3f1ea'); gr.addColorStop(0.55, '#b9b5aa'); gr.addColorStop(0.75, 'rgba(120,118,112,.6)'); gr.addColorStop(1, 'rgba(60,62,70,0)');
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  g.fillStyle = 'rgba(80,78,72,.28)'; for (const [dx, dy, cr] of [[-0.3, -0.1, 0.22], [0.25, 0.3, 0.15], [0.2, -0.35, 0.12], [-0.1, 0.45, 0.1], [-0.5, 0.25, 0.08]]) circ(g, x + dx * r, y + dy * r, cr * r);
  g.restore();
}
function sky(g, W, H, t, dpr, has = () => true) {
  g.drawImage(layer('space.deep', W, H, dpr, deepSpace), 0, 0, W, H);
  for (const s of stars) { g.fillStyle = `rgba(255,255,255,${0.35 + 0.65 * Math.max(0, Math.sin(t * 1.5 + s.tw))})`; circ(g, s.x, s.y, s.r); }
  sun(g, W, H, 1 - sunK * 0.85);
  if (has('moon')) moon(g, W, H);
  if (has('planet')) planet(g, W, H, t);
}
/** Pocket sun: the white-hot spinner as a small star, with a corona, and its light on the planet. */
function star(g, s, k) {
  const { cx, cy, R, W, H } = s, P = planetAt(W, H);
  g.save(); g.globalCompositeOperation = 'lighter';
  g.save(); g.beginPath(); g.arc(P.x, P.y, P.r, 0, TAU); g.clip(); glow(g, cx, cy, H * 0.85, '255,190,110', 0.35 * k); g.restore();
  glow(g, cx, cy, R * 5, '255,150,60', 0.4 * k); glow(g, cx, cy, R * 2.3, '255,225,160', 0.55 * k);
  g.translate(cx, cy); g.rotate(s.t * 0.15);
  for (let i = 0; i < 14; i++) {
    const a = i * TAU / 14, L = R * (2.4 + 0.8 * Math.sin(s.t * 1.7 + i * 2.3)), w = 0.05;
    const gr = g.createLinearGradient(0, 0, Math.cos(a) * L, Math.sin(a) * L); gr.addColorStop(0, `rgba(255,220,150,${0.22 * k})`); gr.addColorStop(1, 'rgba(255,160,80,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(Math.cos(a - w) * R * 1.2, Math.sin(a - w) * R * 1.2); g.lineTo(Math.cos(a) * L, Math.sin(a) * L); g.lineTo(Math.cos(a + w) * R * 1.2, Math.sin(a + w) * R * 1.2); g.fill();
  }
  g.restore();
}
function astronaut(g, x, y, rot, z, wave, puff, shade = 0) {
  g.save(); g.translate(x, y); g.rotate(rot);
  if (puff) { g.fillStyle = `rgba(230,235,245,${puff * 0.5})`; circ(g, 0, z * (1.4 + (1 - puff) * 0.8), z * (0.2 + (1 - puff) * 0.4)); } // a puff from the jet pack
  g.strokeStyle = '#d8dce4'; g.lineWidth = z * 0.38; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-z * 0.2, z * 0.5); g.lineTo(-z * 0.3, z * 1.15); g.moveTo(z * 0.2, z * 0.5); g.lineTo(z * 0.3, z * 1.15); g.stroke();
  g.beginPath(); g.moveTo(-z * 0.4, 0); g.lineTo(-z * 0.85, wave ? -z * 0.6 : z * 0.35); g.moveTo(z * 0.4, 0); g.lineTo(z * 0.8, z * 0.35); g.stroke();
  g.fillStyle = '#8d96a6'; g.fillRect(-z * 0.48, -z * 0.38, z * 0.96, z * 0.8); // pack
  const suit = g.createLinearGradient(-z * 0.4, -z * 0.4, z * 0.4, z * 0.6); suit.addColorStop(0, '#ffffff'); suit.addColorStop(1, '#b7bfcc');
  g.fillStyle = suit; g.beginPath(); g.roundRect(-z * 0.4, -z * 0.3, z * 0.8, z * 0.9, z * 0.25); g.fill();
  g.fillStyle = '#d33'; g.fillRect(-z * 0.32, -z * 0.18, z * 0.18, z * 0.1);
  g.fillStyle = suit; circ(g, 0, -z * 0.6, z * 0.48);
  const vis = g.createLinearGradient(-z * 0.3, -z * 0.85, z * 0.3, -z * 0.35); vis.addColorStop(0, '#f8d77a'); vis.addColorStop(0.5, '#b07a22'); vis.addColorStop(1, '#3a2a12'); // gold visor
  g.fillStyle = vis; g.beginPath(); g.ellipse(0, -z * 0.6, z * 0.34, z * 0.26, 0, 0, TAU); g.fill();
  if (shade > 0) { // visor down: a mirrored shield over the whole face, the star in it
    g.globalAlpha = shade; const m = g.createLinearGradient(0, -z * 1.05, 0, -z * 0.2); m.addColorStop(0, '#fff3c4'); m.addColorStop(0.45, '#d9a640'); m.addColorStop(1, '#5a3c10');
    g.fillStyle = m; g.beginPath(); g.ellipse(0, -z * 0.6, z * 0.42, z * 0.4, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
  }
  g.fillStyle = `rgba(255,255,255,${0.7 + shade * 0.3})`; circ(g, -z * 0.14, -z * 0.7, z * (0.07 + shade * 0.05));
  g.restore();
}
function pinSpot(c, s) {
  const b = s.a + c.lobe * TAU / 3, lx = s.cx + Math.cos(b) * s.R, ly = s.cy + Math.sin(b) * s.R, e = b + c.off, r = s.R * LR * 0.72;
  return { x: lx + Math.cos(e) * r, y: ly + Math.sin(e) * r, rot: e - Math.PI / 2, ang: e }; // feet toward the rim
}

export default {
  id: 'space',
  name: 'Space station',
  preview(g, W, H) { init(W, H); deepSpace(g, W, H); sun(g, W, H); g.fillStyle = '#2a6fbf'; circ(g, W * 0.2, H * 1.25, H * 0.55); astronaut(g, W * 0.68, H * 0.32, 0.5, 9, true); stars = null; crew = null; },
  draw(g, s) {
    const has = s.has || (() => true);
    const hot = s.combo === 'sun' ? clamp(((s.skin.heat || 0) - SUN_HEAT) / (1 - SUN_HEAT), 0, 1) : 0;
    sunK += (hot - sunK) * Math.min(1, s.dt * 2); if (sunK > 0.85) s.found?.('sun');
    if (!stars) init(s.W, s.H); sky(g, s.W, s.H, s.t, s.dpr || 1, has);
    if (sunK > 0.01) star(g, s, sunK);
    if (has('satellite')) satellite(g, s.W, s.H, s.t, s.dt);
  },
  fx(g, s) {
    const has = s.has || (() => true), n = has('crew5') ? 5 : has('crew3') ? 3 : has('crew1') ? 1 : 0;
    for (const c of crew.slice(0, n)) {
      if (c.mode === 'float' && s.rpm > PIN_RPM) { c.mode = 'land'; c.p = 0; c.fx = c.x; c.fy = c.y; c.fr = c.rot; }
      if (c.mode !== 'float' && s.rpm < RELEASE_RPM) {
        const t = pinSpot(c, s), r = Math.hypot(t.x - s.cx, t.y - s.cy), v = clamp(s.om * r, -260, 260);
        Object.assign(c, { mode: 'float', x: t.x, y: t.y, rot: t.rot, vx: -Math.sin(t.ang) * v * 0.6 + Math.cos(t.ang) * 20, vy: Math.cos(t.ang) * v * 0.6 + Math.sin(t.ang) * 20, vr: rnd(-2, 2) });
      }
      if (c.mode === 'float') {
        c.vx *= 0.995; c.vy *= 0.995; c.x += c.vx * s.dt; c.y += c.vy * s.dt; c.rot += c.vr * s.dt;
        if (c.x < 20 || c.x > s.W - 20) { c.vx *= -1; c.x = clamp(c.x, 20, s.W - 20); }
        if (c.y < 80 || c.y > s.H - 120) { c.vy *= -1; c.y = clamp(c.y, 80, s.H - 120); }
        c.jet = (c.jet ?? rnd(2, 6)) - s.dt; if (c.jet <= 0) { c.jet = rnd(3, 7); c.pf = 1; c.vr += rnd(-0.4, 0.4); }
        c.pf = Math.max(0, (c.pf || 0) - s.dt * 1.5);
        astronaut(g, c.x, c.y, c.rot, 9, Math.sin(s.t * 3 + c.off * 5) > 0.6, c.pf, clamp(sunK * 2.5, 0, 1));
      } else {
        const t = pinSpot(c, s);
        if (c.mode === 'land') { c.p = Math.min(1, c.p + s.dt / 0.8); if (c.p >= 1) c.mode = 'pinned'; }
        const k = c.mode === 'land' ? c.p * c.p * (3 - 2 * c.p) : 1;
        astronaut(g, c.fx + (t.x - c.fx) * k, c.fy + (t.y - c.fy) * k, c.fr + (t.rot - c.fr) * k, 9, false, 0, clamp(sunK * 2.5, 0, 1));
        if (c.mode === 'pinned') { c.x = t.x; c.y = t.y; }
      }
    }
  },
};
