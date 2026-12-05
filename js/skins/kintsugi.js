// Kintsugi: glazed ceramic. Past redline it shatters, flies apart and mends with a gold seam.
// Seams are kept between visits, so the spinner carries a record of every time you overdid it.
import { TAU, LR, rnd, bodyPath, body, bearings } from '../draw.js';
import { ping } from '../sound.js';

const SHATTER = 1600;  // rpm that breaks it
const REARM = 1100;    // must drop below this before it can break again
const MAX_SEAMS = 40;
const KEY = 'fidget.kintsugi';

const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(seams)); } catch (e) { /* ignore */ } };
let seams = load(), armed = true, brk = -1;

/** A crack in local units (R = 1, unrotated): from a lobe's rim inward, jittered. */
function crack() {
  const b = ((Math.random() * 3) | 0) * TAU / 3, e = rnd(-1.3, 1.3);
  let x = Math.cos(b) + Math.cos(b + e) * LR * 0.98, y = Math.sin(b) + Math.sin(b + e) * LR * 0.98;
  const tx = Math.cos(b) * rnd(0, 0.55), ty = Math.sin(b) * rnd(0, 0.55), n = 5 + ((Math.random() * 4) | 0), pts = [[x, y]];
  for (let i = 0; i < n; i++) { x += (tx - x) / (n - i) + rnd(-0.07, 0.07); y += (ty - y) / (n - i) + rnd(-0.07, 0.07); pts.push([+x.toFixed(3), +y.toFixed(3)]); }
  return pts;
}
const DEMO = [crack(), crack(), crack()];

function ceramic(g, R, list) {
  const gr = g.createLinearGradient(-R, -R, R, R);
  gr.addColorStop(0, '#fbf8f1'); gr.addColorStop(1, '#cfc8b8');
  body(g, R, 0, gr);
  g.strokeStyle = '#2f5fa7'; g.lineWidth = R * 0.03;
  for (let i = 0; i < 3; i++) { const b = i * TAU / 3; g.beginPath(); g.arc(Math.cos(b) * R, Math.sin(b) * R, R * LR * 0.8, 0, TAU); g.stroke(); }
  g.beginPath(); g.arc(0, 0, R * 0.33, 0, TAU); g.stroke();
  g.save(); bodyPath(g, R, 0); g.clip(); g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [w, c] of [[0.04, '#b8862a'], [0.014, '#f6dc86']]) {
    g.strokeStyle = c; g.lineWidth = R * w;
    for (const p of list) { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x * R, y * R) : g.moveTo(x * R, y * R))); g.stroke(); }
  }
  g.restore();
  bearings(g, R, 0, { dark: '#2b2b30', ring: '#e9e4da', cap: '#f5f1e8' });
}

export default {
  id: 'kintsugi',
  name: 'Kintsugi',
  blur: '#e7e1d5',
  get breaking() { return brk; }, // -1 when whole, else seconds since it shattered (the desk cat steals a piece)
  voice: { wave: 'sine', base: 300, range: 520, harm: 2.76, noise: 0.15, nmul: 5, q: 3, vol: 0.05 },
  update(s) {
    if (armed && s.rpm > SHATTER) {
      armed = false; brk = 0;
      seams.push(crack()); if (seams.length > MAX_SEAMS) seams.shift(); save();
      ping(1900, 0.5, 'triangle', 0.08, 0.45); ping(2700, 0.35, 'sine', 0.05);
    }
    if (!armed && s.rpm < REARM) armed = true;
    if (brk >= 0) { brk += s.dt; if (brk > 1) { brk = -1; ping(1320, 0.6, 'sine', 0.05); } }
  },
  draw(g, s) {
    if (s.ghost) { body(g, s.R, s.a, '#e9e4da'); return; }
    const list = s.preview ? DEMO : seams;
    g.save(); g.rotate(s.a);
    if (brk < 0 || s.preview) ceramic(g, s.R, list);
    else {
      const d = Math.sin(Math.min(1, brk) * Math.PI) * s.R * 0.32;
      for (let i = 0; i < 3; i++) {
        const b = i * TAU / 3;
        g.save(); g.translate(Math.cos(b) * d, Math.sin(b) * d); g.rotate(Math.sin(brk * 9 + i) * 0.08 * (d / s.R) * 3);
        g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, s.R * 2, b - Math.PI / 3, b + Math.PI / 3); g.closePath(); g.clip();
        ceramic(g, s.R, list); g.restore();
      }
    }
    g.restore();
  },
};
