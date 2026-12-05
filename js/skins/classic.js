import { body, bearings } from '../draw.js';

export default {
  id: 'classic',
  name: 'Classic',
  blur: '#59606a',
  voice: { wave: 'triangle', base: 70, range: 260, noise: 0.45, nmul: 5, q: 1.2, vol: 0.08 },
  draw(g, s) {
    const gr = g.createLinearGradient(-s.R, -s.R, s.R, s.R);
    gr.addColorStop(0, '#dfe3e9'); gr.addColorStop(1, '#59606a');
    body(g, s.R, s.a, gr);
    if (!s.ghost) bearings(g, s.R, s.a);
  },
};
