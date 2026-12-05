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

/** A repeatable random sequence, so textures come out the same every time they're rebuilt. */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Pixel ratio of the canvas a context draws into (scenes are drawn at device resolution). */
export const dprOf = g => Math.min(2, g.getTransform().a || 1);

/**
 * A cached offscreen layer for the parts of a scene that don't move (wood grain, pebbles, the planet's
 * continents). `paint(x, w, h)` draws it once in CSS pixels; it's rebuilt only when key, size or ratio change.
 */
const layers = new Map();
export function layer(key, w, h, dpr, paint) {
  let L = layers.get(key);
  if (!L || L.w !== w || L.h !== h || L.dpr !== dpr) {
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * dpr)); c.height = Math.max(1, Math.ceil(h * dpr));
    const x = c.getContext('2d'); x.scale(dpr, dpr); paint(x, w, h);
    L = { c, w, h, dpr }; layers.set(key, L);
  }
  return L.c;
}
/** Soft round glow: a radial gradient from colour `rgb` ('r,g,b') at alpha a to clear. */
export function glow(g, x, y, r, rgb, a) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
}
