// Black hole: spin past the max and the spinner collapses into a black hole. The screen's
// controls get pulled into it, then it spits them back out and the spinner loses most of its speed.
import { TAU, clamp, rnd, circ } from '../draw.js';
import { ping } from '../sound.js';

const BH_RPM = 1900;  // collapse above this
const REARM = 1200;   // must drop below this before it can happen again
const SPIT_AT = 1.5;  // seconds from collapse to spit
let t = -1, armed = true, spat = false;
const els = () => [...document.querySelectorAll('.bar b, #snd, #rpm, #odo, nav button, #fxbar button')];

function suck(cx, cy) {
  for (const el of els()) {
    const r = el.getBoundingClientRect(), dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
    el.style.transition = 'transform 1.1s cubic-bezier(.55,0,.9,.4), opacity 1.1s';
    el.style.transform = `translate(${dx}px,${dy}px) rotate(${rnd(360, 720) | 0}deg) scale(0)`;
  }
}
function spit() {
  for (const el of els()) { el.style.transition = 'transform .9s cubic-bezier(.2,1.6,.4,1)'; el.style.transform = ''; }
  setTimeout(() => els().forEach(el => { el.style.transition = ''; }), 1000);
}

export default {
  id: 'blackhole',
  name: 'Black hole',
  preview(g, w, h) {
    g.fillStyle = '#05060c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5; i++) { g.strokeStyle = ['#ff8a2a', '#ffd36a', '#c94fd8', '#ff5a6e', '#ffffff'][i]; g.lineWidth = 3; g.beginPath(); g.ellipse(w / 2, h / 2, w * (0.28 + i * 0.04), h * (0.1 + i * 0.015), -0.3, 0, TAU); g.stroke(); }
    g.fillStyle = '#000'; circ(g, w / 2, h / 2, w * 0.18);
  },
  update(s) {
    if (armed && s.rpm > BH_RPM) { armed = false; t = 0; spat = false; suck(s.cx, s.cy); ping(90, 1.4, 'sine', 0.12, 0.4); ping(60, 1.4, 'sawtooth', 0.04, 0.5); }
    if (!armed && t < 0 && s.rpm < REARM) armed = true;
    if (t >= 0) {
      t += s.dt;
      if (t > SPIT_AT && !spat) { spat = true; spit(); s.nudge(-s.om * 0.55); ping(70, 0.5, 'triangle', 0.12, 6); }
      if (t > SPIT_AT + 1.2) t = -1;
    }
  },
  over(g, s) {
    if (t < 0) return;
    const k = t < SPIT_AT ? clamp(t / 1.1, 0, 1) : clamp(1 - (t - SPIT_AT) / 0.35, 0, 1);
    const gr = g.createRadialGradient(s.cx, s.cy, s.R * 0.4, s.cx, s.cy, Math.max(s.W, s.H));
    gr.addColorStop(0, `rgba(0,0,0,${0.2 * k})`); gr.addColorStop(1, `rgba(0,0,0,${0.75 * k})`); g.fillStyle = gr; g.fillRect(0, 0, s.W, s.H);
    if (k > 0) {
      g.save(); g.translate(s.cx, s.cy); g.rotate(t * 5);
      const cols = ['#ff8a2a', '#ffd36a', '#c94fd8', '#ff5a6e'];
      for (let i = 0; i < 16; i++) { g.strokeStyle = cols[i % 4]; g.globalAlpha = 0.7 * k; g.lineWidth = 3; const r = s.R * (0.7 + (i % 5) * 0.22) * (1.5 - 0.5 * k); g.beginPath(); g.ellipse(0, 0, r, r * 0.42, 0, i * 0.4, i * 0.4 + 2.2); g.stroke(); }
      g.globalAlpha = 1; g.fillStyle = '#000'; circ(g, 0, 0, s.R * 0.6 * k);
      g.strokeStyle = `rgba(255,220,160,${0.8 * k})`; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, s.R * 0.6 * k, 0, TAU); g.stroke();
      g.restore();
    }
    if (t > SPIT_AT) { const f = (t - SPIT_AT) / 1.2; g.strokeStyle = `rgba(255,255,255,${0.9 * (1 - f)})`; g.lineWidth = 6 * (1 - f) + 1; g.beginPath(); g.arc(s.cx, s.cy, s.R * (0.5 + f * 4), 0, TAU); g.stroke(); }
  },
};
