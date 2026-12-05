// Long exposure: a night sky photographed with the shutter open. The stars turn around the spinner and
// leave trails, and anything else that moves leaves light trails too: cars on the hill road, sparks
// from the campfire. Spin harder and the fire is fanned, the meteors come faster and the aurora stirs.
import { TAU, rnd, clamp, layer, seeded, glow } from '../draw.js';

/* ---------- feel (tune here) ---------- */
const TRAIL_FADE = 3;      // how fast trails fade (per second); lower = longer exposure
const METEOR_RATE = 0.12;  // per second at rest; spinning adds more
const CAR_RATE = 0.08;     // cars per second on the hill road
const CAR_SPEED = 0.05;    // fraction of the screen width per second
const SPARKS = 2;          // campfire sparks per second at rest
const SPARKS_SPIN = 10;    // extra sparks per second at 1,500 rpm (you're fanning it)
const AURORA_SPIN = 0.6;   // how much spinning brightens and stirs the aurora
const PAINT_FADE = 0.35;   // Light painting combo: how fast the painted light fades (per second)
const DAWN = [5, 7.5], DUSK = [17.5, 20]; // Time-lapse combo: hours of the watch's day when the sky lightens and darkens

let buf = null, bg = null, gnd = null, gg = null, pnt = null, pg = null, prevA = null, dayK = 0, hour = 0, stars = [], w = 0, h = 0, sky = 0, meteors = [], cars = [], sparks = [], smoke = [], auroraT = 0;
function canvas(W, H) { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }
function init(s) {
  w = s.W; h = s.H; buf = canvas(w, h); bg = buf.getContext('2d'); gnd = canvas(w, h); gg = gnd.getContext('2d'); pnt = canvas(w, h); pg = pnt.getContext('2d');
  const far = Math.hypot(w, h);
  stars = Array.from({ length: 240 }, () => {
    const r = Math.sqrt(Math.random()) * far;
    return { r, th: Math.random() * TAU, c: ['#ffffff', '#cfe0ff', '#ffe9c4', '#bcd2ff', '#ffd2a8'][(Math.random() * 5) | 0], wgt: 0.3 + Math.random() * Math.random() * 2, px: null, py: null };
  });
}
const ridge = (x, H) => H * 0.86 - Math.sin(x * 0.012) * H * 0.03 - Math.sin(x * 0.031 + 1) * H * 0.015;
const farRidge = (x, H) => H * 0.8 - Math.sin(x * 0.008 + 2) * H * 0.04 - Math.sin(x * 0.023) * H * 0.012;
const road = (x, H) => ridge(x, H) + H * 0.035 + Math.sin(x * 0.02) * H * 0.006;
const fireAt = (W, H) => ({ x: W * 0.6, y: ridge(W * 0.6, H) + 10 });

/* ---------- cached: the sky behind everything, and the hills ---------- */
function skyLayer(g, W, H) {
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#03050f'); gr.addColorStop(0.55, '#0a1438'); gr.addColorStop(0.8, '#1a2654'); gr.addColorStop(1, '#3a3350');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const town = g.createRadialGradient(W * 0.15, H * 0.86, 0, W * 0.15, H * 0.86, W * 0.7); // a far town's glow on the horizon
  town.addColorStop(0, 'rgba(255,160,90,.18)'); town.addColorStop(1, 'rgba(255,160,90,0)'); g.fillStyle = town; g.fillRect(0, 0, W, H);
  const r = seeded(31); for (let i = 0; i < W * H / 25; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},.035)`; g.fillRect(r() * W, r() * H, 1, 1); } // film grain
}
function hillsLayer(g, W, H, day = false) {
  const hz = g.createLinearGradient(0, H * 0.7, 0, H); hz.addColorStop(0, day ? '#8aa6bd' : '#1a2140'); hz.addColorStop(1, day ? '#58738a' : '#0d1226');
  g.fillStyle = hz; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 6) g.lineTo(x, farRidge(x, H)); g.lineTo(W, H); g.fill();
  const r = seeded(9);
  g.fillStyle = day ? '#2c4a2a' : '#04060d'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 6) g.lineTo(x, ridge(x, H)); g.lineTo(W, H); g.fill();
  for (let x = -4; x < W; x += 5 + r() * 16) { // pines along the ridge
    if (Math.abs(x - W * 0.6) < W * 0.08) continue; // a clearing for the camp
    const y = ridge(x, H) + 2, t = 10 + r() * r() * 26, b = t * 0.32;
    g.beginPath(); g.moveTo(x, y - t);
    for (let k = 1; k <= 4; k++) { const yy = y - t + (t * k) / 4; g.lineTo(x + b * k / 4 + 1.5, yy); g.lineTo(x + b * k / 8, yy - 1); }
    for (let k = 4; k >= 1; k--) { const yy = y - t + (t * k) / 4; g.lineTo(x - b * k / 8, yy - 1); g.lineTo(x - b * k / 4 - 1.5, yy); }
    g.closePath(); g.fill();
  }
  g.strokeStyle = day ? 'rgba(150,140,120,.6)' : 'rgba(80,90,110,.12)'; g.lineWidth = 2; g.beginPath(); for (let x = 0; x <= W; x += 8) g.lineTo(x, road(x, H) + 2); g.stroke(); // the road, barely there
}
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Time-lapse: the daytime sky and a sun crossing it, by the watch's hour. */
function daySky(g, W, H, k, hr) {
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#3f7fcf'); gr.addColorStop(0.7, '#9cc8ec'); gr.addColorStop(1, '#d8ecf7');
  g.save(); g.globalAlpha = k; g.fillStyle = gr; g.fillRect(0, 0, W, H); g.restore();
  const tw = Math.max(smooth(DAWN[0] - 0.5, DAWN[1], hr) * (1 - smooth(DAWN[1], DAWN[1] + 1.5, hr)), smooth(DUSK[0] - 1.5, DUSK[0], hr) * (1 - smooth(DUSK[0], DUSK[1] + 0.5, hr)));
  if (tw > 0) { const hz = g.createLinearGradient(0, H * 0.45, 0, H * 0.88); hz.addColorStop(0, 'rgba(255,140,80,0)'); hz.addColorStop(1, `rgba(255,140,80,${0.7 * tw})`); g.fillStyle = hz; g.fillRect(0, 0, W, H); }
  const f = (hr - 6) / 12;
  if (f > -0.1 && f < 1.1) { const x = W * (0.08 + 0.84 * f), y = ridge(x, H) - Math.sin(clamp(f, 0, 1) * Math.PI) * H * 0.62 + H * 0.02, warm = 1 - Math.sin(clamp(f, 0, 1) * Math.PI);
    g.save(); g.globalCompositeOperation = 'lighter'; glow(g, x, y, H * 0.22, warm > 0.6 ? '255,170,90' : '255,240,200', 0.5); g.restore();
    g.fillStyle = warm > 0.6 ? '#ffd08a' : '#fffbe8'; g.beginPath(); g.arc(x, y, Math.min(W, H) * 0.05, 0, TAU); g.fill(); }
}
/** Light painting: the Glow spinner's dots drawn into a slow-fading exposure, as arcs so fast spins stay round. */
function paint(s) {
  const dA = prevA === null ? 0 : s.a - prevA; prevA = s.a;
  if (!s.skin.lights || Math.abs(dA) > Math.PI) return;
  pg.globalCompositeOperation = 'lighter'; pg.lineCap = 'round';
  for (const L of s.skin.lights(s)) {
    const d = Math.hypot(L.x, L.y), th = Math.atan2(L.y, L.x);
    if (L.b < 0.03) continue;
    pg.strokeStyle = L.c; pg.globalAlpha = clamp(L.b, 0, 1) * 0.55; pg.lineWidth = L.r * 0.9;
    pg.beginPath(); pg.arc(s.cx, s.cy, d, th - dA, th + 0.001 * Math.sign(dA || 1), dA < 0); pg.stroke();
  }
  pg.globalAlpha = 1; pg.globalCompositeOperation = 'source-over';
  if ((s.skin.charge || 0) > 0.15 && s.rpm > 300) s.found?.('paint');
}

/* ---------- moving parts ---------- */
function aurora(g, W, H, t, k) {
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let b = 0; b < 3; b++) {
    const base = H * (0.12 + b * 0.07), col = ['80,255,170', '120,200,255', '200,120,255'][b];
    for (let x = -20; x < W + 20; x += 6) {
      const y = base + Math.sin(x * 0.012 + t * 0.4 + b) * H * 0.05 + Math.sin(x * 0.031 - t * 0.7) * H * 0.015;
      const a = (0.05 + 0.05 * Math.sin(x * 0.05 + t * 1.3 + b * 2)) * k;
      const gr = g.createLinearGradient(0, y - H * 0.16, 0, y); gr.addColorStop(0, `rgba(${col},0)`); gr.addColorStop(1, `rgba(${col},${a})`);
      g.fillStyle = gr; g.fillRect(x, y - H * 0.16, 6, H * 0.16);
    }
  }
  g.restore();
}
function camp(g, W, H, t, s) {
  const F = fireAt(W, H), tx = W * 0.68, ty = ridge(tx, H) + 6, sz = Math.min(W, H) * 0.06, fl = 0.75 + 0.25 * Math.sin(t * 11) * Math.sin(t * 7.3) + 0.1 * Math.sin(t * 23);
  const fan = clamp(s.rpm / 1500, 0, 1.5);
  g.save(); g.globalCompositeOperation = 'lighter';
  glow(g, F.x, F.y - 4, sz * (3 + fan) * fl, '255,150,60', 0.22 + fan * 0.08);
  glow(g, tx, ty - sz * 0.4, sz * 2.6, '255,190,90', 0.18 + Math.sin(t * 5) * 0.02);
  g.restore();
  g.fillStyle = '#c9893c'; g.beginPath(); g.moveTo(tx - sz, ty); g.lineTo(tx, ty - sz * 1.1); g.lineTo(tx + sz, ty); g.fill(); // tent, lit from inside
  const lt = g.createLinearGradient(tx - sz, ty, tx + sz, ty); lt.addColorStop(0, 'rgba(255,220,150,.5)'); lt.addColorStop(1, 'rgba(60,30,10,.4)');
  g.fillStyle = lt; g.beginPath(); g.moveTo(tx - sz, ty); g.lineTo(tx, ty - sz * 1.1); g.lineTo(tx + sz, ty); g.fill();
  g.fillStyle = `rgba(255,220,140,${0.8 + Math.sin(t * 9) * 0.1})`; g.beginPath(); g.moveTo(tx - sz * 0.25, ty); g.lineTo(tx, ty - sz * 0.6); g.lineTo(tx + sz * 0.25, ty); g.fill();
  g.strokeStyle = '#1b120a'; g.lineWidth = 2; g.beginPath(); g.moveTo(F.x - 6, F.y + 2); g.lineTo(F.x + 6, F.y - 1); g.moveTo(F.x - 6, F.y - 1); g.lineTo(F.x + 6, F.y + 2); g.stroke(); // logs
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 4; k++) { // flames
    const fh = sz * (0.45 + fan * 0.2) * (0.6 + 0.4 * Math.sin(t * (9 + k * 3) + k)) * fl, fx = F.x + (k - 1.5) * 2.5, lean = (s.om || 0) * 0.02;
    const gr = g.createLinearGradient(0, F.y, 0, F.y - fh); gr.addColorStop(0, 'rgba(255,230,140,.9)'); gr.addColorStop(0.6, 'rgba(255,120,30,.6)'); gr.addColorStop(1, 'rgba(255,60,0,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(fx - 3.5, F.y); g.quadraticCurveTo(fx - 3 + lean * fh * 0.3, F.y - fh * 0.6, fx + lean * fh, F.y - fh); g.quadraticCurveTo(fx + 3 + lean * fh * 0.3, F.y - fh * 0.6, fx + 3.5, F.y); g.fill();
  }
  g.restore();
  for (const p of smoke) { p.t += s.dt; p.x += ((s.om || 0) * 0.6 + 4) * s.dt; p.y -= 9 * s.dt; glow(g, p.x, p.y, 5 + p.t * 5, '150,150,170', 0.08 * Math.max(0, 1 - p.t / 5)); }
  smoke = smoke.filter(p => p.t < 5);
  if (Math.random() < s.dt * 1.5) smoke.push({ x: F.x, y: F.y - sz * 0.5, t: 0 });
}

export default {
  id: 'trails',
  name: 'Long exposure',
  preview(g, W, H) {
    g.fillStyle = '#081030'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(220,230,255,.8)'; g.lineWidth = 1.2;
    for (let i = 1; i < 9; i++) { g.beginPath(); g.arc(W / 2, H * 0.55, i * 9, -2.6 + i * 0.3, -1.4 + i * 0.3); g.stroke(); }
    g.fillStyle = '#04060d'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 4) g.lineTo(x, ridge(x * 3, H)); g.lineTo(W, H); g.fill();
  },
  draw(g, s) {
    if (!buf || w !== s.W || h !== s.H) init(s);
    const has = s.has || (() => true), dpr = s.dpr || 1, fade = 1 - Math.exp(-TRAIL_FADE * s.dt);
    sky += s.om * s.dt * 0.12;
    if (s.combo === 'timelapse' && s.skin.time) { const d = s.skin.time; hour = d.getHours() + d.getMinutes() / 60; }
    const light = s.combo === 'timelapse' ? smooth(DAWN[0], DAWN[1], hour) * (1 - smooth(DUSK[0], DUSK[1], hour)) : 0;
    dayK += (light - dayK) * Math.min(1, s.dt * 3); if (dayK > 0.9) s.found?.('timelapse');
    const pf = 1 - Math.exp(-PAINT_FADE * s.dt);
    pg.globalCompositeOperation = 'destination-out'; pg.fillStyle = `rgba(0,0,0,${pf})`; pg.fillRect(0, 0, w, h); pg.globalCompositeOperation = 'source-over';
    if (s.combo === 'paint') paint(s); else prevA = null;
    for (const c of [bg, gg]) { c.globalCompositeOperation = 'destination-out'; c.fillStyle = `rgba(0,0,0,${fade})`; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over'; c.lineCap = 'round'; }
    for (const st of stars) {
      const x = s.cx + Math.cos(st.th + sky) * st.r, y = s.cy + Math.sin(st.th + sky) * st.r;
      bg.strokeStyle = st.c; bg.lineWidth = st.wgt;
      bg.beginPath(); bg.moveTo(st.px ?? x, st.py ?? y); bg.lineTo(x + 0.01, y); bg.stroke();
      st.px = x; st.py = y;
    }
    g.drawImage(layer('trails.sky', s.W, s.H, dpr, skyLayer), 0, 0, s.W, s.H);
    if (dayK > 0.005) daySky(g, s.W, s.H, dayK, hour);
    const night = 1 - dayK;
    if (has('aurora')) { auroraT += s.dt * (1 + clamp(s.rpm / 1500, 0, 1.5) * AURORA_SPIN); aurora(g, s.W, s.H, auroraT, (1 + clamp(s.rpm / 2000, 0, 1) * AURORA_SPIN) * night); }
    g.globalAlpha = night; g.drawImage(buf, 0, 0, s.W, s.H); g.globalAlpha = 1;
    g.save(); g.globalCompositeOperation = 'lighter'; g.drawImage(pnt, 0, 0, s.W, s.H); g.restore();
    if (has('meteors') && dayK < 0.5) {
      if (Math.random() < s.dt * (METEOR_RATE + s.rpm / 1500)) { const a = rnd(0.35, 0.8), life = rnd(0.4, 0.8); meteors.push({ x: rnd(-0.1, 0.9) * s.W, y: rnd(0, 0.35) * s.H, vx: Math.cos(a) * 700, vy: Math.sin(a) * 700, life, max: life }); }
      g.lineCap = 'round';
      for (const m of meteors) { m.x += m.vx * s.dt; m.y += m.vy * s.dt; m.life -= s.dt; const k = clamp(m.life / m.max, 0, 1); const gr2 = g.createLinearGradient(m.x, m.y, m.x - m.vx * 0.12, m.y - m.vy * 0.12); gr2.addColorStop(0, `rgba(255,255,255,${k})`); gr2.addColorStop(1, 'rgba(255,255,255,0)'); g.strokeStyle = gr2; g.lineWidth = 2; g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(m.x - m.vx * 0.12, m.y - m.vy * 0.12); g.stroke(); }
      meteors = meteors.filter(m => m.life > 0);
    }
    if (!has('hills')) return;
    g.drawImage(layer('trails.hills', s.W, s.H, dpr, hillsLayer), 0, 0, s.W, s.H);
    if (dayK > 0.005) { g.globalAlpha = dayK; g.drawImage(layer('trails.hillsDay', s.W, s.H, dpr, (x, W, H) => hillsLayer(x, W, H, true)), 0, 0, s.W, s.H); g.globalAlpha = 1; }
    // cars on the road, drawn into the ground exposure so their lights streak
    if (Math.random() < s.dt * CAR_RATE) { const dir = Math.random() < 0.5 ? 1 : -1; cars.push({ x: dir > 0 ? -10 : s.W + 10, dir, px: null }); }
    for (const c of cars) {
      c.x += c.dir * CAR_SPEED * s.W * s.dt; const y = road(c.x, s.H);
      gg.lineWidth = 2.2; gg.strokeStyle = 'rgba(255,245,220,.9)'; gg.beginPath(); gg.moveTo(c.px ?? c.x, road(c.px ?? c.x, s.H) - 1); gg.lineTo(c.x + 0.01, y - 1); gg.stroke();
      gg.strokeStyle = 'rgba(255,50,40,.8)'; gg.beginPath(); gg.moveTo((c.px ?? c.x) - c.dir * 4, road(c.px ?? c.x, s.H) + 1.5); gg.lineTo(c.x - c.dir * 4 + 0.01, y + 1.5); gg.stroke();
      c.px = c.x;
    }
    cars = cars.filter(c => c.x > -20 && c.x < s.W + 20);
    if (has('tent')) {
      const F = fireAt(s.W, s.H), rate = SPARKS + SPARKS_SPIN * clamp(s.rpm / 1500, 0, 1.5);
      if (Math.random() < s.dt * rate) sparks.push({ x: F.x + rnd(-3, 3), y: F.y - 4, vx: rnd(-8, 8), vy: rnd(-70, -40), life: rnd(0.8, 2), px: null, py: null });
      for (const p of sparks) {
        p.vx += ((s.om || 0) * 0.8 - p.vx) * s.dt + rnd(-30, 30) * s.dt; p.vy *= 0.99; p.x += p.vx * s.dt; p.y += p.vy * s.dt; p.life -= s.dt;
        gg.strokeStyle = `rgba(255,${150 + (p.life * 50) | 0},60,${clamp(p.life, 0, 1)})`; gg.lineWidth = 1.2;
        gg.beginPath(); gg.moveTo(p.px ?? p.x, p.py ?? p.y); gg.lineTo(p.x + 0.01, p.y); gg.stroke(); p.px = p.x; p.py = p.y;
      }
      sparks = sparks.filter(p => p.life > 0);
      camp(g, s.W, s.H, s.t, s);
    }
    g.drawImage(gnd, 0, 0, s.W, s.H);
  },
};
