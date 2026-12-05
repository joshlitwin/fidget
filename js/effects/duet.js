// Duet: a second spinner. Each one hums at a pitch set by its speed, so two speeds make an
// interval. When they land on a clean one (fifth, octave...) a line links them and names it,
// pulsing at the beat between the two notes.
import { TAU, clamp, circ } from '../draw.js';

const TOLERANCE = 0.012;  // how close (as a fraction) the pitch ratio must be to count as the interval
const MIN_RPM = 150;
const INTERVALS = [[1, 'Unison'], [6 / 5, 'Minor third'], [5 / 4, 'Major third'], [4 / 3, 'Fourth'], [3 / 2, 'Fifth'], [5 / 3, 'Major sixth'], [2, 'Octave'], [3, 'Octave and a fifth'], [4, 'Two octaves']];
const pitch = (v, rpm) => v.base + v.range * Math.min(1, rpm / 2500);
let hold = { name: '', t: 0 };

export default {
  id: 'duet',
  name: 'Duet',
  pair: 'duet',
  preview(g, w, h) {
    g.fillStyle = '#1d2026'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c9ced6'; circ(g, w * 0.36, h * 0.38, 22); circ(g, w * 0.68, h * 0.68, 14);
    g.fillStyle = '#24282e'; circ(g, w * 0.36, h * 0.38, 8); circ(g, w * 0.68, h * 0.68, 5);
    g.strokeStyle = '#f1d48a'; g.lineWidth = 3; g.setLineDash([5, 5]); g.beginPath(); g.moveTo(w * 0.36, h * 0.38); g.lineTo(w * 0.68, h * 0.68); g.stroke(); g.setLineDash([]);
  },
  over(g, s) {
    const p = s.pair; if (!p) return;
    g.font = '600 13px -apple-system, system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(232,234,238,.85)';
    g.fillText(`${(Math.round(p.rpm / 10) * 10).toLocaleString()} rpm`, p.x, p.y + p.R * 1.5 + 18);
    hold.t = Math.max(0, hold.t - s.dt);
    if (s.rpm > MIN_RPM && p.rpm > MIN_RPM) {
      const v = s.skin.voice, fa = pitch(v, s.rpm), fb = pitch(v, p.rpm), hi = Math.max(fa, fb), lo = Math.min(fa, fb), r = hi / lo;
      const hit = INTERVALS.find(([q]) => Math.abs(r / q - 1) < TOLERANCE);
      if (hit) hold = { name: hit[1], t: 0.6, beat: Math.abs(hi - lo * hit[0]) };
    }
    if (hold.t > 0) {
      const pulse = 0.55 + 0.45 * Math.cos(s.t * TAU * Math.min(8, hold.beat || 0)), k = clamp(hold.t / 0.6, 0, 1);
      g.strokeStyle = `rgba(241,212,138,${0.8 * k * pulse})`; g.lineWidth = 3; g.setLineDash([8, 8]); g.lineDashOffset = -s.t * 30;
      g.beginPath(); g.moveTo(s.cx, s.cy); g.lineTo(p.x, p.y); g.stroke(); g.setLineDash([]);
      const d = Math.hypot(p.x - s.cx, p.y - s.cy), gap = s.R * 1.5 + (d - s.R * 1.5 - p.R * 1.5) / 2;
      const mx = s.cx + (p.x - s.cx) / d * gap - 70, my = s.cy + (p.y - s.cy) / d * gap;
      g.font = '600 15px -apple-system, system-ui, sans-serif'; const w = g.measureText(hold.name).width + 20;
      g.fillStyle = `rgba(20,22,26,${0.75 * k})`; g.beginPath(); g.roundRect(mx - w / 2, my - 14, w, 28, 14); g.fill();
      g.fillStyle = `rgba(241,212,138,${k})`; g.fillText(hold.name, mx, my + 5);
    }
  },
};
