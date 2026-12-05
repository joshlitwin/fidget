// Zoetrope: a paper disc printed with twelve frames of a bird in flight.
// Near the sweet speed the strobe locks: the disc seems to stand still and the birds fly.
import { TAU, clamp, circ } from '../draw.js';

const N = 12;
const SWEET = 900;   // rpm where the strobe locks
const WIDTH = 140;   // how close (in rpm) counts as locked
const FPS = 12;      // animation speed when locked
let lock = 0, drift = 0, phase = 0;

function bird(g, p, sz) {
  const flap = Math.sin(p * TAU), bob = -Math.cos(p * TAU) * sz * 0.18;
  g.save(); g.translate(0, bob);
  g.strokeStyle = '#2b2118'; g.fillStyle = '#2b2118'; g.lineWidth = sz * 0.14; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.ellipse(0, 0, sz * 0.32, sz * 0.16, 0, 0, TAU); g.fill();
  circ(g, sz * 0.36, -sz * 0.08, sz * 0.12);
  const wy = flap * sz * 0.55;
  g.beginPath(); g.moveTo(-sz * 0.1, 0); g.quadraticCurveTo(-sz * 0.3, wy * 0.5 - sz * 0.1, -sz * 0.55, wy); g.stroke();
  g.beginPath(); g.moveTo(sz * 0.05, 0); g.quadraticCurveTo(sz * 0.1, wy * 0.5 - sz * 0.1, sz * 0.05, wy * 1.05); g.stroke();
  g.restore();
}

export default {
  id: 'zoetrope',
  name: 'Zoetrope',
  blur: '#e8dcc0',
  symmetry: 12,
  get steady() { return lock > 0.5; },
  voice: { wave: 'square', base: 90, range: 200, noise: 0.3, nmul: 3, q: 2, vol: 0.03 },
  update(s) {
    const l = clamp(1 - Math.abs(s.rpm - SWEET) / WIDTH, 0, 1);
    lock += (l - lock) * Math.min(1, s.dt * 8);
    drift += (s.rpm - SWEET) * 0.0005 * s.dt * Math.sign(s.om || 1);
    phase += s.dt * FPS;
  },
  draw(g, s) {
    const R = s.R, D = R * 1.42, locked = !s.preview && !s.ghost && lock > 0.5;
    g.save(); g.rotate(locked ? drift : s.a);
    g.fillStyle = '#efe3c6'; circ(g, 0, 0, D);
    if (s.ghost) { g.restore(); return; }
    g.strokeStyle = '#3a2c1f'; g.lineWidth = R * 0.04; g.beginPath(); g.arc(0, 0, D - R * 0.02, 0, TAU); g.stroke();
    g.fillStyle = '#3a2c1f';
    for (let i = 0; i < N; i++) { g.save(); g.rotate((i + 0.5) * TAU / N); g.fillRect(D * 0.86, -R * 0.025, D * 0.1, R * 0.05); g.restore(); }
    for (let i = 0; i < N; i++) {
      const fr = locked ? (i + Math.floor(phase)) % N : i;
      g.save(); g.rotate(i * TAU / N); g.translate(D * 0.6, 0); g.rotate(Math.PI / 2); bird(g, fr / N, R * 0.36); g.restore();
    }
    g.fillStyle = '#3a2c1f'; circ(g, 0, 0, R * 0.27); g.fillStyle = '#c9a24e'; circ(g, 0, 0, R * 0.19);
    g.restore();
    if (!s.preview && lock > 0.15) { g.strokeStyle = `rgba(255,211,106,${clamp((lock - 0.15) * 1.2, 0, 0.9)})`; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, D + 6, 0, TAU); g.stroke(); }
  },
};
