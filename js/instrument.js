// Duet: the spinner instrument, its own mode. Two spinners, each a voice: how fast it spins sets the pitch,
// snapped to the notes of a key and scale, and it slides down the scale as it spins down. The top spinner
// is a warm pad, the bottom one a bell an octave up. Play over a drone and/or a beat, and record loops
// (two bars, up to three layers) that keep playing while you play over them.
import { TAU, clamp, circ } from './draw.js';
import { audio, noise } from './sound.js';

/* ---------- feel (tune here) ---------- */
const PLAY_MIN_RPM = 150;    // slower than this is silent
const PLAY_MAX_RPM = 1800;   // the top of each spinner's range
const OCTAVES = 2;           // how wide each spinner's range is
const LOW = [48, 60];        // MIDI note at the bottom of the top and bottom spinner's range, in C (C3, C4)
const GLIDE = 0.025;         // seconds to slide into a new note
const SNAP_HOLD = 0.25;      // semitones of give before it moves to the next note, so notes don't flicker
const FRICTION = 0.5;        // spin-down compared with normal play, so notes ring longer
const VOL = [0.17, 0.13];    // the pad and the bell
const DRONE_VOL = 0.06, BEAT_VOL = 0.45, LOOP_VOL = 0.75;
const LOOP_BARS = 2, LOOP_LAYERS = 3, BINS = 512;
const TEMPOS = [72, 90, 108, 120];

export const KEYS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
export const SCALES = [['Minor pentatonic', [0, 3, 5, 7, 10]], ['Major pentatonic', [0, 2, 4, 7, 9]], ['Major', [0, 2, 4, 5, 7, 9, 11]], ['Minor', [0, 2, 3, 5, 7, 8, 10]], ['Dorian', [0, 2, 3, 5, 7, 9, 10]], ['Blues', [0, 3, 5, 6, 7, 10]]];
const BACKINGS = ['Drone', 'Beat', 'Drone + beat', 'No backing'];
const INTERVALS = ['Unison', 'Minor 2nd', 'Major 2nd', 'Minor 3rd', 'Major 3rd', 'Fourth', 'Tritone', 'Fifth', 'Minor 6th', 'Major 6th', 'Minor 7th', 'Major 7th'];
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const nameOf = m => `${KEYS[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`;

/* ---------- voices ---------- */
class Voice {
  constructor(kind) { this.kind = kind; this.acc = -1; }
  build(ac, dest) {
    this.ac = ac; this.osc = []; this.out = ac.createGain(); this.out.gain.value = 0; this.out.connect(dest);
    if (this.kind === 'pad') { // two detuned saws and a sub, through a filter that opens on each new note
      this.f = ac.createBiquadFilter(); this.f.type = 'lowpass'; this.f.Q.value = 3; this.f.frequency.value = 800; this.f.connect(this.out);
      this.o = [[-8, 'sawtooth', 0.3], [8, 'sawtooth', 0.3], [-1200, 'triangle', 0.5]].map(([dt, type, v]) => { const o = ac.createOscillator(); o.type = type; o.detune.value = dt; const gn = ac.createGain(); gn.gain.value = v; o.connect(gn).connect(this.f); o.start(); this.osc.push(o); return o; });
    } else { // a struck FM bell with a soft sub
      this.car = ac.createOscillator(); this.mod = ac.createOscillator(); this.idx = ac.createGain(); this.idx.gain.value = 0;
      this.mod.connect(this.idx).connect(this.car.frequency); this.car.connect(this.out); this.car.start(); this.mod.start(); this.osc.push(this.car, this.mod);
      this.sub = ac.createOscillator(); this.sub.type = 'triangle'; const sg = ac.createGain(); sg.gain.value = 0.2; this.sub.connect(sg).connect(this.out); this.sub.start(); this.osc.push(this.sub);
    }
    return this;
  }
  /** Fade out and free the nodes (a loop layer being replaced or cleared). */
  kill() {
    if (!this.ac) return; this.out.gain.setTargetAtTime(0, this.ac.currentTime, 0.05);
    setTimeout(() => { try { this.osc.forEach(o => o.stop()); this.out.disconnect(); } catch (e) { /* already gone */ } }, 500);
  }
  /** Every frame: where the note is, how loud, and whether it just changed (strike it). */
  set(f, vol, strike) {
    if (!this.ac || !f) { if (this.out) this.out.gain.setTargetAtTime(0, this.ac.currentTime, 0.08); return; }
    const t = this.ac.currentTime, fresh = t - this.acc < 0.18, k = clamp(vol / 0.17, 0, 1);
    if (this.kind === 'pad') for (const o of this.o) o.frequency.setTargetAtTime(f, t, GLIDE);
    else { this.car.frequency.setTargetAtTime(f, t, GLIDE); this.mod.frequency.setTargetAtTime(f * 3.5, t, GLIDE); this.sub.frequency.setTargetAtTime(f / 2, t, GLIDE); }
    if (strike && vol > 0.002) {
      this.acc = t;
      this.out.gain.cancelScheduledValues(t); this.out.gain.setValueAtTime(vol * 1.9, t); this.out.gain.setTargetAtTime(vol, t + 0.02, 0.22);
      if (this.kind === 'pad') { this.f.frequency.cancelScheduledValues(t); this.f.frequency.setValueAtTime(5200, t); this.f.frequency.setTargetAtTime(600 + 2400 * k, t + 0.01, 0.18); }
      else { this.idx.gain.cancelScheduledValues(t); this.idx.gain.setValueAtTime(f * 2.8, t); this.idx.gain.setTargetAtTime(f * 0.25 * k, t + 0.01, 0.3); }
    } else if (!fresh) {
      this.out.gain.setTargetAtTime(vol, t, 0.06);
      if (this.kind === 'pad') this.f.frequency.setTargetAtTime(600 + 2400 * k, t, 0.08); else this.idx.gain.setTargetAtTime(f * 0.25 * k, t, 0.1);
    }
  }
}

/* ---------- state ---------- */
let ac = null, master = null, meter = null, drone = null, live = null, layers = [], rec = null, clock = 0, nextEighth = 0, on = false;
const play = [{ c: null, n: null, f: 0, v: 0 }, { c: null, n: null, f: 0, v: 0 }];
const cfg = { key: 0, scale: 0, backing: 0, tempo: 1 };
const bpm = () => TEMPOS[cfg.tempo] || 90;
const loopLen = () => LOOP_BARS * 4 * 60 / bpm();
const phase = t => (((t - clock) / loopLen()) % 1 + 1) % 1;

function build() {
  ac = audio(); if (!ac || master) return;
  master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
  meter = ac.createAnalyser(); meter.fftSize = 512; master.connect(meter);
  live = [new Voice('pad').build(ac, master), new Voice('bell').build(ac, master)];
  const dg = ac.createGain(); dg.gain.value = 0; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.connect(dg).connect(master);
  const os = [['triangle', 0, 0.6], ['sine', 7, 0.4], ['sine', 12, 0.25]].map(([type, semis, v]) => { const o = ac.createOscillator(); o.type = type; const gn = ac.createGain(); gn.gain.value = v; o.connect(gn).connect(lp); o.start(); return { o, semis }; });
  const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 0.12; lg.gain.value = 300; lfo.connect(lg).connect(lp.frequency); lfo.start();
  drone = { gain: dg, os };
  clock = ac.currentTime; nextEighth = 0;
}
/** Drum hits, scheduled a little ahead on the audio clock. */
function hit(kind, t, v) {
  const gn = ac.createGain(); gn.connect(master);
  if (kind === 'kick') { const o = ac.createOscillator(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.14); gn.gain.setValueAtTime(v, t); gn.gain.exponentialRampToValueAtTime(0.001, t + 0.3); o.connect(gn); o.start(t); o.stop(t + 0.32); return; }
  const src = ac.createBufferSource(); src.buffer = noise(); const fl = ac.createBiquadFilter();
  fl.type = kind === 'hat' ? 'highpass' : 'bandpass'; fl.frequency.value = kind === 'hat' ? 7000 : 1800; src.connect(fl).connect(gn);
  const len = kind === 'hat' ? 0.045 : 0.16; gn.gain.setValueAtTime(v, t); gn.gain.exponentialRampToValueAtTime(0.001, t + len); src.start(t); src.stop(t + len + 0.02);
  if (kind === 'snare') { const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = 190; const og = ac.createGain(); og.gain.setValueAtTime(v * 0.5, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.1); o.connect(og).connect(master); o.start(t); o.stop(t + 0.12); }
}
function beats(now) {
  const e = 30 / bpm(), beat = cfg.backing === 1 || cfg.backing === 2;
  let i = Math.ceil((now - clock) / e - 1e-6); if (nextEighth < i) nextEighth = i;
  while (clock + nextEighth * e < now + 0.12) {
    const t = clock + nextEighth * e, k = ((nextEighth % 8) + 8) % 8;
    if (beat) {
      if (k === 0 || k === 3 || k === 4) hit('kick', t, BEAT_VOL);
      if (k === 2 || k === 6) hit('snare', t, BEAT_VOL * 0.55);
      hit('hat', t, BEAT_VOL * (k % 2 ? 0.12 : 0.22));
    }
    nextEighth++;
  }
}
/** Speed to note for spinner i. Returns the continuous position (semitones up its range) and the snapped one. */
function note(i, rpm) {
  const p = play[i], top = OCTAVES * 12, sc = SCALES[cfg.scale][1];
  if (rpm < PLAY_MIN_RPM) { p.c = null; p.n = null; p.v = 0; return; }
  const c = clamp(top * Math.log(rpm / PLAY_MIN_RPM) / Math.log(PLAY_MAX_RPM / PLAY_MIN_RPM), 0, top);
  let best = null;
  for (let n = 0; n <= top; n++) if (sc.includes(n % 12) && (best === null || Math.abs(n - c) < Math.abs(best - c))) best = n;
  if (p.n !== null && Math.abs(p.n - c) < Math.abs(best - c) + SNAP_HOLD) best = p.n;
  p.c = c; p.n = best; p.f = hz(LOW[i] + cfg.key + best); p.v = VOL[i] * clamp((rpm - PLAY_MIN_RPM) / 120, 0, 1);
}

export default {
  id: 'duet',
  name: 'Duet',
  pair: 'duet',
  quiet: true,          // the instrument makes the sound, so the whirr is off
  friction: FRICTION,
  cfg,
  /** Equal spinners, one above the other, with room on the right for the note ladders. */
  layout(A, B, W, H, U) {
    A.R = B.R = U * 0.17; A.x = B.x = W * 0.44;
    A.y = H * 0.31; B.y = H * 0.6;
  },
  enable() { build(); on = true; },
  /** Output level (RMS), for testing in #debug. */
  level() { if (!meter) return 0; const d = new Float32Array(meter.fftSize); meter.getFloatTimeDomainData(d); return Math.sqrt(d.reduce((a, v) => a + v * v, 0) / d.length); },
  disable() { on = false; if (master) master.gain.setTargetAtTime(0, ac.currentTime, 0.1); },
  update(s) {
    if (!ac) build(); if (!ac || !on) return;
    const t = ac.currentTime;
    master.gain.setTargetAtTime(s.soundOn ? 1 : 0, t, 0.08);
    beats(t);
    const was = play.map(p => p.n);
    note(0, s.rpm); note(1, s.pair ? s.pair.rpm : 0);
    live.forEach((v, i) => v.set(play[i].n === null ? 0 : play[i].f, play[i].v, play[i].n !== null && play[i].n !== was[i]));
    const dOn = cfg.backing === 0 || cfg.backing === 2;
    drone.gain.gain.setTargetAtTime(dOn ? DRONE_VOL : 0, t, 0.3);
    for (const d of drone.os) d.o.frequency.setTargetAtTime(hz(36 + cfg.key + d.semis), t, 0.2);
    // loops: record into bins by loop phase, play every layer back by the same phase
    const u = phase(t), bin = Math.min(BINS - 1, (u * BINS) | 0);
    if (rec?.armed && t >= rec.at) rec = { from: t, bins: new Array(BINS), last: (bin + BINS - 1) % BINS };
    if (rec && !rec.armed) {
      for (let i = (rec.last + 1) % BINS, n = 0; n < BINS; i = (i + 1) % BINS, n++) { rec.bins[i] = play.map(p => ({ f: p.f, v: p.n === null ? 0 : p.v, n: p.n })); if (i === bin) break; }
      rec.last = bin;
      if (t - rec.from >= loopLen()) {
        for (let i = 0; i < BINS; i++) if (!rec.bins[i]) rec.bins[i] = rec.bins[(i + BINS - 1) % BINS] || [{ f: 0, v: 0, n: null }, { f: 0, v: 0, n: null }];
        if (layers.length >= LOOP_LAYERS) layers.shift().voices.forEach(v => v.kill());
        layers.push({ bins: rec.bins, voices: [new Voice('pad').build(ac, master), new Voice('bell').build(ac, master)], prev: [null, null] });
        rec = null;
      }
    }
    for (const L of layers) {
      const b = L.bins[bin];
      L.voices.forEach((v, i) => { v.set(b[i].n === null ? 0 : b[i].f, b[i].v * LOOP_VOL, b[i].n !== null && b[i].n !== L.prev[i]); L.prev[i] = b[i].n; });
    }
  },
  controls() {
    const r = !rec ? (layers.length ? `● Rec ${layers.length + 1 > LOOP_LAYERS ? '(replaces 1st)' : `layer ${layers.length + 1}`}` : '● Rec loop') : rec.armed ? 'Count-in…' : 'Recording…';
    const out = [
      { label: `Key: ${KEYS[cfg.key]}`, kind: 'chip', run: () => { cfg.key = (cfg.key + 1) % 12; } },
      { label: SCALES[cfg.scale][0], kind: 'chip', run: () => { cfg.scale = (cfg.scale + 1) % SCALES.length; for (const p of play) p.n = null; } },
      { label: BACKINGS[cfg.backing], kind: 'chip', run: () => { cfg.backing = (cfg.backing + 1) % BACKINGS.length; } },
      { label: `${bpm()} bpm`, kind: 'chip', run: () => { if (ac) { const t = ac.currentTime, ph = phase(t), old = loopLen(); cfg.tempo = (cfg.tempo + 1) % TEMPOS.length; clock = t - ph * loopLen(); nextEighth = 0; if (rec?.armed) rec.at = t + (rec.at - t) * loopLen() / old; } else cfg.tempo = (cfg.tempo + 1) % TEMPOS.length; } },
      { label: r, kind: 'rec', run: () => { build(); if (!ac || rec) return; const t = ac.currentTime, bar = 4 * 60 / bpm(); rec = { armed: true, at: clock + Math.ceil((t - clock) / bar + 0.001) * bar }; } },
    ];
    if (layers.length && !rec) out.push({ label: 'Clear loops', kind: 'chip', run: () => { for (const L of layers) L.voices.forEach(v => v.kill()); layers = []; } });
    return out;
  },
  /** The beat and loop strip at the top, note names, the note ladders, and the interval between the two. */
  over(g, s) {
    const t = ac ? ac.currentTime : 0, e = 60 / bpm(), beat = ac ? Math.floor((t - clock) / e) % 4 : -1, y0 = 76;
    g.textAlign = 'center'; g.font = '600 13px -apple-system, system-ui, sans-serif'; g.fillStyle = 'rgba(232,234,238,.8)';
    g.fillText(`${KEYS[cfg.key]} ${SCALES[cfg.scale][0].toLowerCase()}`, s.W / 2, y0 - 12);
    for (let i = 0; i < 4; i++) { g.fillStyle = i === beat ? '#f1d48a' : 'rgba(255,255,255,.25)'; circ(g, s.W / 2 - 27 + i * 18, y0 + 4, i === beat ? 5 : 4); }
    if (layers.length || rec) { // loop strip: phase, layers, recording
      const w = 150, x = s.W / 2 - w / 2, y = y0 + 18, u = phase(t);
      g.fillStyle = 'rgba(255,255,255,.15)'; g.beginPath(); g.roundRect(x, y, w, 6, 3); g.fill();
      g.fillStyle = rec && !rec.armed ? '#ff5a4e' : '#f1d48a'; g.beginPath(); g.roundRect(x, y, w * u, 6, 3); g.fill();
      g.font = '12px -apple-system, system-ui, sans-serif'; g.fillStyle = rec ? (rec.armed ? `rgba(255,190,90,${0.6 + 0.4 * Math.sin(t * 12)})` : '#ff8a80') : 'rgba(232,234,238,.75)';
      g.fillText(rec ? (rec.armed ? 'Count-in' : 'Recording') : `${layers.length} loop${layers.length > 1 ? 's' : ''} playing`, s.W / 2, y + 22);
    }
    const sp = [{ cx: s.cx, cy: s.cy, R: s.R }, s.pair ? { cx: s.pair.x, cy: s.pair.y, R: s.pair.R } : null];
    sp.forEach((q, i) => {
      if (!q) return; const p = play[i], top = OCTAVES * 12, sc = SCALES[cfg.scale][1], x = s.W - 30, y1 = q.cy + q.R * 1.35, y2 = q.cy - q.R * 1.35, Y = n => y1 + (y2 - y1) * n / top;
      g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y1); g.lineTo(x, y2); g.stroke();
      for (let n = 0; n <= top; n++) if (sc.includes(n % 12)) { const root = n % 12 === 0, hot = n === p.n; g.strokeStyle = hot ? '#f1d48a' : root ? 'rgba(255,255,255,.7)' : 'rgba(255,255,255,.35)'; g.lineWidth = hot ? 3 : 1.5; g.beginPath(); g.moveTo(x - (root || hot ? 10 : 6), Y(n)); g.lineTo(x + (root || hot ? 10 : 6), Y(n)); g.stroke(); }
      if (p.c !== null) { g.fillStyle = '#fff'; circ(g, x - 16, Y(p.c), 3.5); }
      g.textAlign = 'left'; g.font = '600 22px -apple-system, system-ui, sans-serif'; g.fillStyle = p.n === null ? 'rgba(232,234,238,.35)' : '#f1d48a';
      g.fillText(p.n === null ? '–' : nameOf(LOW[i] + cfg.key + p.n), 14, q.cy + 8);
      g.font = '12px -apple-system, system-ui, sans-serif'; g.fillStyle = 'rgba(232,234,238,.6)'; g.fillText(i ? 'Bell' : 'Pad', 14, q.cy - 18);
    });
    if (play[0].n !== null && play[1].n !== null && s.pair) {
      const d = Math.abs(LOW[1] + play[1].n - (LOW[0] + play[0].n)), name = d && d % 12 === 0 ? (d === 12 ? 'Octave' : `${d / 12} octaves`) : INTERVALS[d % 12] + (d > 12 ? ' (+8ve)' : '');
      const my = (s.cy + s.pair.y) / 2; g.font = '600 14px -apple-system, system-ui, sans-serif'; g.textAlign = 'left';
      const w = g.measureText(name).width + 20; g.fillStyle = 'rgba(20,22,26,.7)'; g.beginPath(); g.roundRect(14, my - 14, w, 28, 14); g.fill();
      g.fillStyle = '#f1d48a'; g.fillText(name, 24, my + 5);
    }
    g.textAlign = 'start';
  },
};
