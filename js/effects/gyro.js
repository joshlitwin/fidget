// Gyroscope wobble: tilt the phone and the spinner leans and precesses like a real one.
// A fast spinner stays flat and turns its lean slowly; a slow one flops over and drags.
// iOS asks for motion permission the first time you switch it on.
import { TAU, clamp, circ } from '../draw.js';

const MAX_TILT = 40;     // degrees of phone tilt for a full lean
const STIFFNESS = 45;    // rad/s at which the spinner mostly resists leaning
const PRECESSION = 1.6;  // how fast the lean direction circles
const DRAG = 0.6;        // extra spin-down at full tilt
let beta = null, gamma = null, b0 = null, g0 = null, tx = 0, ty = 0, phi = 0, state = 'off', since = 0;

function onTilt(e) {
  if (e.beta == null) return;
  beta = e.beta; gamma = e.gamma;
  if (b0 === null) { b0 = beta; g0 = gamma; }
  state = 'on';
}
const tilt = () => Math.min(1, Math.hypot(tx, ty));

export default {
  id: 'gyro',
  name: 'Gyroscope wobble',
  get friction() { return 1 + DRAG * tilt(); },
  preview(g, w, h) {
    g.fillStyle = '#1d2026'; g.fillRect(0, 0, w, h);
    g.save(); g.translate(w / 2, h / 2); g.rotate(-0.5); g.scale(1, 0.45);
    g.fillStyle = '#c9ced6'; circ(g, 0, 0, w * 0.3); g.fillStyle = '#24282e'; circ(g, 0, 0, w * 0.1); g.restore();
    g.strokeStyle = '#f1d48a'; g.lineWidth = 3; g.setLineDash([4, 5]); g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.4, h * 0.2, -0.5, 0, TAU); g.stroke(); g.setLineDash([]);
  },
  enable() {
    b0 = g0 = null; state = 'waiting'; since = 0;
    const D = window.DeviceOrientationEvent;
    if (D && typeof D.requestPermission === 'function') {
      D.requestPermission().then(r => { if (r === 'granted') addEventListener('deviceorientation', onTilt); else state = 'denied'; }).catch(() => { state = 'denied'; });
    } else addEventListener('deviceorientation', onTilt);
  },
  disable() { removeEventListener('deviceorientation', onTilt); state = 'off'; tx = ty = 0; },
  update(s) {
    if (state === 'waiting') since += s.dt;
    if (beta !== null) {
      tx += (clamp((gamma - g0) / MAX_TILT, -1, 1) - tx) * Math.min(1, s.dt * 6);
      ty += (clamp((beta - b0) / MAX_TILT, -1, 1) - ty) * Math.min(1, s.dt * 6);
    }
    phi += s.dt * PRECESSION * tilt() * Math.sign(s.om || 1) / (0.4 + Math.abs(s.om) / 20);
  },
  tilt(g, s) {
    const m = tilt(); if (m < 0.01) return;
    const lean = m * clamp(1 - Math.abs(s.om) / STIFFNESS, 0.2, 1), psi = Math.atan2(ty, tx) + phi;
    g.translate(Math.cos(psi) * lean * s.R * 0.35, Math.sin(psi) * lean * s.R * 0.35);
    g.rotate(psi); g.scale(1 - 0.5 * lean, 1); g.rotate(-psi);
  },
  controls() {
    if (state === 'denied') return [{ note: true, label: 'Motion access was declined. Turn it off and on to ask again.' }];
    if (state === 'waiting' && since > 2) return [{ note: true, label: 'No motion sensor here. Try it on your phone.' }];
    if (state === 'on') return [{ label: 'Set level', run() { b0 = beta; g0 = gamma; } }];
    return [];
  },
};
