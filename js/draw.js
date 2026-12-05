// Shared drawing helpers. Every skin draws with the context already translated to the spinner's centre.
export const TAU = Math.PI * 2;
export const LR = 0.44;
export const PAIR_ANGLE = 1.15; // direction from the main spinner to the second one (Duet, Gear train) // lobe radius as a fraction of R (centre-to-lobe distance)
export const rnd = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const circ = (g, x, y, r) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fill(); };
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t))})`; };
/** Colour from a list of [stop, '#hex'] pairs, stops ascending from 0 to 1. */
export function ramp(stops, t) {
  t = clamp(t, 0, 1);
  for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) {
    const [a, ca] = stops[i - 1], [b, cb] = stops[i];
    return mix(ca, cb, (t - a) / (b - a));
  }
  return stops[stops.length - 1][1];
}
export const lobes = (R, a) => [0, 1, 2].map(i => { const b = a + i * TAU / 3; return { x: Math.cos(b) * R, y: Math.sin(b) * R, b }; });

/** One path for the whole silhouette (arms, lobes, hub), all wound clockwise so it fills and clips cleanly. */
export function bodyPath(g, R, a) {
  const lr = R * LR, w = lr * 0.525;
  g.beginPath();
  for (const l of lobes(R, a)) {
    const nx = -Math.sin(l.b) * w, ny = Math.cos(l.b) * w;
    g.moveTo(-nx, -ny); g.lineTo(l.x - nx, l.y - ny); g.lineTo(l.x + nx, l.y + ny); g.lineTo(nx, ny); g.closePath();
    g.moveTo(l.x + lr, l.y); g.arc(l.x, l.y, lr, 0, TAU);
  }
  g.moveTo(R * 0.4, 0); g.arc(0, 0, R * 0.4, 0, TAU);
}
export function body(g, R, a, fill) { bodyPath(g, R, a); g.fillStyle = fill; g.fill(); }

/** The three bearings and the centre cap. */
export function bearings(g, R, a, { dark = '#24282e', ring = '#9aa2ad', cap = '#b9c0c9', shine = 'rgba(255,255,255,.35)' } = {}) {
  const lr = R * LR;
  for (const l of lobes(R, a)) { g.fillStyle = dark; circ(g, l.x, l.y, lr * 0.62); g.fillStyle = ring; circ(g, l.x, l.y, lr * 0.42); g.fillStyle = dark; circ(g, l.x, l.y, lr * 0.18); }
  g.fillStyle = dark; circ(g, 0, 0, R * 0.27); g.fillStyle = cap; circ(g, 0, 0, R * 0.2); g.fillStyle = shine; circ(g, -R * 0.06, -R * 0.06, R * 0.07);
}
