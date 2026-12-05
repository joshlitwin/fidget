// A continuous whirr whose pitch follows rpm. Each skin passes its own voice:
// { wave, wave2, base, range, harm, noise, nmul, q, vol }
let enabled = true;
let ac = null, o1, o2, og, lfo, lfoG, src, bp, ng, master, cur = null;

export function unlock() {
  try {
    if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); build(); }
    if (ac.state === 'suspended') ac.resume();
  } catch (e) { /* no audio available */ }
}

function build() {
  master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
  og = ac.createGain(); og.gain.value = 0.6; og.connect(master);
  o1 = ac.createOscillator(); o2 = ac.createOscillator();
  const g2 = ac.createGain(); g2.gain.value = 0.25;
  o1.connect(og); o2.connect(g2).connect(og); o1.start(); o2.start();
  lfo = ac.createOscillator(); lfoG = ac.createGain(); lfoG.gain.value = 0.3; lfo.connect(lfoG).connect(og.gain); lfo.start();
  const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
  bp = ac.createBiquadFilter(); bp.type = 'bandpass'; ng = ac.createGain(); ng.gain.value = 0;
  src.connect(bp).connect(ng).connect(master); src.start();
}

/** rpm: displayed rpm; om: angular speed in rad/s (drives the lobe-pass flutter). */
export function update(rpm, om, v, on) {
  enabled = on;
  if (!ac) return;
  const t = ac.currentTime, k = Math.min(1, rpm / 2500);
  if (cur !== v) {
    cur = v; o1.type = v.wave; o2.type = v.wave2 || 'sine'; bp.Q.value = v.q || 1;
    ng.gain.setTargetAtTime(v.noise, t, 0.1);
  }
  const f = v.base + v.range * k;
  o1.frequency.setTargetAtTime(f, t, 0.06);
  o2.frequency.setTargetAtTime(f * (v.harm || 2.01), t, 0.06);
  bp.frequency.setTargetAtTime(f * (v.nmul || 4), t, 0.06);
  lfo.frequency.setTargetAtTime(Math.min(60, (Math.abs(om) * 3) / (Math.PI * 2)), t, 0.06);
  const vol = on ? Math.pow(Math.min(1, rpm / 700), 0.8) * v.vol : 0;
  master.gain.setTargetAtTime(vol, t, 0.08);
}

/** A one-off sound for skin events (a crack, a tick, a tinkle). Respects the sound toggle. */
export function ping(f, dur = 0.2, type = 'sine', vol = 0.08, slide = 0) {
  if (!ac || !enabled) return;
  const t = ac.currentTime, o = ac.createOscillator(), n = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t + dur);
  n.gain.setValueAtTime(vol, t); n.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(n).connect(ac.destination); o.start(t); o.stop(t + dur + 0.05);
}
