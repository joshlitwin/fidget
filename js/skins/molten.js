// Molten: heats with speed (dull red to white-hot), cools slowly and drips embers.
import { clamp, ramp, body, bearings, lobes, LR, circ } from '../draw.js';

const HEAT = [[0, '#3b3734'], [0.3, '#7d1d10'], [0.55, '#d8471a'], [0.8, '#ffa93a'], [1, '#fff5cc']];
let heat = 0;
let embers = [];

export default {
  id: 'molten',
  name: 'Molten',
  get blur() { return ramp(HEAT, heat); },
  get heat() { return heat; }, // 0 cold to 1 white-hot (the Pocket sun combo reads it)
  voice: { wave: 'sawtooth', base: 42, range: 130, noise: 0.85, nmul: 9, q: 0.7, vol: 0.05 },
  update(s) {
    const target = clamp(s.rpm / 1800, 0, 1);
    heat += (target - heat) * (target > heat ? 0.7 : 0.16) * s.dt;
    if (heat > 0.3 && target < heat - 0.05 && Math.random() < heat * s.dt * 14) {
      const l = lobes(s.R, s.a)[(Math.random() * 3) | 0], lr = s.R * LR;
      embers.push({ x: l.x + (Math.random() - 0.5) * lr, y: l.y + lr * 0.8, vy: 20, life: 1.4, h: heat });
    }
    for (const e of embers) { e.vy += 260 * s.dt; e.y += e.vy * s.dt; e.life -= s.dt; }
    embers = embers.filter(e => e.life > 0);
  },
  draw(g, s) {
    const h = s.preview ? 0.62 : heat, R = s.R;
    const gr = g.createRadialGradient(0, 0, R * 0.2, 0, 0, R * 1.5);
    gr.addColorStop(0, ramp(HEAT, h + 0.12)); gr.addColorStop(1, ramp(HEAT, h - 0.1));
    if (!s.ghost && h > 0.25) { g.shadowColor = ramp(HEAT, h); g.shadowBlur = R * 0.7 * h; }
    body(g, R, s.a, gr);
    g.shadowBlur = 0;
    if (!s.ghost) bearings(g, R, s.a, { dark: '#1c1714', ring: ramp(HEAT, h * 0.7), cap: ramp(HEAT, h * 0.85), shine: 'rgba(255,240,200,.25)' });
  },
  fx(g) {
    for (const e of embers) { g.globalAlpha = clamp(e.life, 0, 1); g.fillStyle = ramp(HEAT, e.h * e.life); circ(g, e.x, e.y, 3); }
    g.globalAlpha = 1;
  },
};
