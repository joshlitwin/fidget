// Long exposure: a night sky whose stars turn around the spinner and leave trails, like a time-lapse photo.
import { TAU } from '../draw.js';

let buf = null, bg = null, stars = [], w = 0, h = 0, sky = 0;
function init(s) {
  w = s.W; h = s.H; buf = document.createElement('canvas'); buf.width = w; buf.height = h; bg = buf.getContext('2d');
  const far = Math.hypot(w, h);
  stars = Array.from({ length: 220 }, () => {
    const r = Math.sqrt(Math.random()) * far;
    return { r, th: Math.random() * TAU, c: ['#ffffff', '#cfe0ff', '#ffe9c4', '#bcd2ff'][(Math.random() * 4) | 0], wgt: 0.4 + Math.random() * 1.4, px: null, py: null };
  });
}
function hills(g, W, H) {
  g.fillStyle = '#05070f'; g.beginPath(); g.moveTo(0, H);
  for (let x = 0; x <= W; x += 8) g.lineTo(x, H * 0.86 - Math.sin(x * 0.012) * H * 0.03 - Math.sin(x * 0.031 + 1) * H * 0.015);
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
    g.drawImage(buf, 0, 0, s.W, s.H);
    hills(g, s.W, s.H);
  },
};
