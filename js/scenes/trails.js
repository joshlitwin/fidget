// Long exposure: a night sky whose stars turn around the spinner and leave trails, like a time-lapse photo.
import { TAU, rnd, clamp } from '../draw.js';

let buf = null, bg = null, stars = [], w = 0, h = 0, sky = 0, meteors = [];
const METEOR_RATE = 0.12; // per second at rest; spinning adds more
function init(s) {
  w = s.W; h = s.H; buf = document.createElement('canvas'); buf.width = w; buf.height = h; bg = buf.getContext('2d');
  const far = Math.hypot(w, h);
  stars = Array.from({ length: 220 }, () => {
    const r = Math.sqrt(Math.random()) * far;
    return { r, th: Math.random() * TAU, c: ['#ffffff', '#cfe0ff', '#ffe9c4', '#bcd2ff'][(Math.random() * 4) | 0], wgt: 0.4 + Math.random() * 1.4, px: null, py: null };
  });
}
const ridge = (x, H) => H * 0.86 - Math.sin(x * 0.012) * H * 0.03 - Math.sin(x * 0.031 + 1) * H * 0.015;
function aurora(g, W, H, t) {
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let b = 0; b < 3; b++) {
    const base = H * (0.12 + b * 0.07), col = ['80,255,170', '120,200,255', '200,120,255'][b];
    for (let x = -20; x < W + 20; x += 6) {
      const y = base + Math.sin(x * 0.012 + t * 0.4 + b) * H * 0.05 + Math.sin(x * 0.031 - t * 0.7) * H * 0.015;
      const a = 0.05 + 0.05 * Math.sin(x * 0.05 + t * 1.3 + b * 2);
      const gr = g.createLinearGradient(0, y - H * 0.16, 0, y); gr.addColorStop(0, `rgba(${col},0)`); gr.addColorStop(1, `rgba(${col},${a})`);
      g.fillStyle = gr; g.fillRect(x, y - H * 0.16, 7, H * 0.16);
    }
  }
  g.restore();
}
function tent(g, W, H, t) {
  const x = W * 0.72, y = ridge(W * 0.72, H) + 6, s = Math.min(W, H) * 0.06;
  const glow = g.createRadialGradient(x, y - s * 0.3, 0, x, y - s * 0.3, s * 3); glow.addColorStop(0, `rgba(255,190,90,${0.35 + Math.sin(t * 7) * 0.04})`); glow.addColorStop(1, 'rgba(255,190,90,0)');
  g.fillStyle = glow; g.fillRect(x - s * 3, y - s * 3.3, s * 6, s * 6);
  g.fillStyle = '#e0a04a'; g.beginPath(); g.moveTo(x - s, y); g.lineTo(x, y - s * 1.1); g.lineTo(x + s, y); g.fill();
  g.fillStyle = '#ffd98a'; g.beginPath(); g.moveTo(x - s * 0.25, y); g.lineTo(x, y - s * 0.6); g.lineTo(x + s * 0.25, y); g.fill();
}
function hills(g, W, H) {
  g.fillStyle = '#05070f'; g.beginPath(); g.moveTo(0, H);
  for (let x = 0; x <= W; x += 8) g.lineTo(x, ridge(x, H));
  g.lineTo(W, H); g.fill();
}

export default {
  id: 'trails',
  name: 'Long exposure',
  preview(g, W, H) {
    g.fillStyle = '#081030'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(220,230,255,.8)'; g.lineWidth = 1.2;
    for (let i = 1; i < 9; i++) { g.beginPath(); g.arc(W / 2, H * 0.55, i * 9, -2.6 + i * 0.3, -1.4 + i * 0.3); g.stroke(); }
    hills(g, W, H);
  },
  draw(g, s) {
    if (!buf || w !== s.W || h !== s.H) init(s);
    sky += s.om * s.dt * 0.12;
    bg.globalCompositeOperation = 'destination-out';
    bg.fillStyle = "rgba(0,0,0,.05)"; bg.fillRect(0, 0, w, h);
    bg.globalCompositeOperation = 'source-over'; bg.lineCap = 'round';
    for (const st of stars) {
      const x = s.cx + Math.cos(st.th + sky) * st.r, y = s.cy + Math.sin(st.th + sky) * st.r;
      bg.strokeStyle = st.c; bg.lineWidth = st.wgt;
      bg.beginPath(); bg.moveTo(st.px ?? x, st.py ?? y); bg.lineTo(x + 0.01, y); bg.stroke();
      st.px = x; st.py = y;
    }
    const gr = g.createLinearGradient(0, 0, 0, s.H);
    gr.addColorStop(0, '#050816'); gr.addColorStop(0.7, '#0b1640'); gr.addColorStop(1, '#1b2a55');
    g.fillStyle = gr; g.fillRect(0, 0, s.W, s.H);
    const has = s.has || (() => true);
    if (has('aurora')) aurora(g, s.W, s.H, s.t);
    g.drawImage(buf, 0, 0, s.W, s.H);
    if (has('meteors')) {
      if (Math.random() < s.dt * (METEOR_RATE + s.rpm / 1500)) { const a = rnd(0.35, 0.8); meteors.push({ x: rnd(-0.1, 0.9) * s.W, y: rnd(0, 0.35) * s.H, vx: Math.cos(a) * 700, vy: Math.sin(a) * 700, life: rnd(0.4, 0.8), max: 0 }); meteors[meteors.length - 1].max = meteors[meteors.length - 1].life; }
      g.lineCap = 'round';
      for (const m of meteors) { m.x += m.vx * s.dt; m.y += m.vy * s.dt; m.life -= s.dt; const k = clamp(m.life / m.max, 0, 1); const gr2 = g.createLinearGradient(m.x, m.y, m.x - m.vx * 0.12, m.y - m.vy * 0.12); gr2.addColorStop(0, `rgba(255,255,255,${k})`); gr2.addColorStop(1, 'rgba(255,255,255,0)'); g.strokeStyle = gr2; g.lineWidth = 2; g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(m.x - m.vx * 0.12, m.y - m.vy * 0.12); g.stroke(); }
      meteors = meteors.filter(m => m.life > 0);
    }
    if (has('hills')) { hills(g, s.W, s.H); if (has('tent')) tent(g, s.W, s.H, s.t); }
  },
};
