// Sparks and wear: past redline the bearings throw sparks and slowly wear. Worn bearings
// spin down faster, wobble and grind, until you oil them. Wear is kept between visits.
import { TAU, LR, clamp, rnd, circ, lobes } from '../draw.js';
import { ping } from '../sound.js';

const SPARK_RPM = 1300;      // sparks and wear above this
const WEAR_RATE = 1 / 9000;  // wear per second per rpm over SPARK_RPM (1,700 rpm wears out in about 20 s)
const WORN_FRICTION = 1.6;   // a fully worn spinner spins down this much faster (on top of 1x)
const KEY = 'fidget.wear';

let wear = (() => { try { return +localStorage.getItem(KEY) || 0; } catch (e) { return 0; } })();
let sparks = [], oiling = -1, rpm = 0, t = 0, saveT = 0;
const save = () => { try { localStorage.setItem(KEY, wear.toFixed(3)); } catch (e) { /* ignore */ } };

export default {
  id: 'sparks',
  name: 'Sparks and wear',
  get friction() { return 1 + wear * WORN_FRICTION; },
  get offset() {
    const k = clamp((wear - 0.35) * 6, 0, 4) * clamp(rpm / 600, 0, 1);
    return { x: Math.sin(t * 47) * k, y: Math.cos(t * 53) * k };
  },
  preview(g, w, h) {
    g.fillStyle = '#1d2026'; g.fillRect(0, 0, w, h); g.lineCap = 'round';
    for (let i = 0; i < 14; i++) { const a = -0.4 - i * 0.18, r = 20 + (i % 4) * 9; g.strokeStyle = i % 2 ? '#ffd36a' : '#ff8a2a'; g.lineWidth = 3; g.beginPath(); g.moveTo(w * 0.35 + Math.cos(a) * 8, h * 0.62 + Math.sin(a) * 8); g.lineTo(w * 0.35 + Math.cos(a) * r * 1.6, h * 0.62 + Math.sin(a) * r); g.stroke(); }
    g.fillStyle = '#9aa2ad'; circ(g, w * 0.35, h * 0.62, 14); g.fillStyle = '#24282e'; circ(g, w * 0.35, h * 0.62, 6);
  },
  update(s) {
    rpm = s.rpm; t = s.t;
    if (s.rpm > SPARK_RPM) {
      wear = Math.min(1, wear + s.dt * (s.rpm - SPARK_RPM) * WEAR_RATE);
      let n = s.dt * (s.rpm - SPARK_RPM) / 6;
      while (n-- > Math.random()) {
        const l = lobes(s.R, s.shownA ?? s.a)[(Math.random() * 3) | 0], e = rnd(0, TAU), r = s.R * LR * 0.62;
        const x = s.cx + l.x + Math.cos(e) * r, y = s.cy + l.y + Math.sin(e) * r, d = Math.hypot(x - s.cx, y - s.cy), v = clamp(s.om * d, -900, 900) * rnd(0.5, 1);
        sparks.push({ x, y, vx: -(y - s.cy) / d * v, vy: (x - s.cx) / d * v, life: rnd(0.25, 0.6), c: Math.random() < 0.5 ? '#ffd36a' : '#ff8a2a' });
      }
      if (Math.random() < s.dt * 5) ping(rnd(3000, 5000), 0.05, 'square', 0.015);
    }
    if (wear > 0.5 && s.rpm > 200 && Math.random() < s.dt * 3) ping(rnd(70, 110), 0.12, 'sawtooth', 0.04 * wear);
    if (oiling >= 0) { oiling += s.dt; wear = Math.max(0, wear - s.dt * 0.8); if (oiling > 1.4) { oiling = -1; save(); } }
    for (const p of sparks) { p.vy += 900 * s.dt; p.x += p.vx * s.dt; p.y += p.vy * s.dt; p.life -= s.dt; }
    sparks = sparks.filter(p => p.life > 0);
    saveT += s.dt; if (saveT > 3) { saveT = 0; save(); }
  },
  over(g, s) {
    if (wear > 0.05) {
      const a = s.shownA ?? s.a;
      for (const l of lobes(s.R, a)) { g.fillStyle = `rgba(150,70,25,${wear * 0.6})`; circ(g, s.cx + l.x, s.cy + l.y, s.R * LR * 0.42); }
      g.fillStyle = `rgba(150,70,25,${wear * 0.5})`; circ(g, s.cx, s.cy, s.R * 0.2);
    }
    g.lineCap = 'round';
    for (const p of sparks) { g.strokeStyle = p.c; g.globalAlpha = clamp(p.life * 3, 0, 1); g.lineWidth = 2; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.02, p.y - p.vy * 0.02); g.stroke(); }
    g.globalAlpha = 1;
    if (oiling >= 0) {
      g.fillStyle = '#c8a24a';
      for (let i = 0; i < 4; i++) { const k = clamp((oiling - i * 0.2) / 0.5, 0, 1); if (k > 0 && k < 1) { const y = s.cy - s.R * 2.2 + k * s.R * 2.2; g.beginPath(); g.ellipse(s.cx + (i - 1.5) * 6, y, 4, 6, 0, 0, TAU); g.fill(); } }
      g.fillStyle = `rgba(200,162,74,${0.5 * clamp(1.4 - oiling, 0, 1)})`; circ(g, s.cx, s.cy, s.R * 0.32);
    }
  },
  controls() {
    return wear > 0.2 && oiling < 0 ? [{ label: `Oil the bearings (${Math.round(wear * 100)}% worn)`, run() { oiling = 0; ping(220, 0.4, 'sine', 0.06, 0.5); } }] : [];
  },
};
