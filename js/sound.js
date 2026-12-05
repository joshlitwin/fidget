// A continuous whirr whose pitch follows rpm, one voice per spinner on screen.
// Each skin passes its own voice: { wave, wave2, base, range, harm, noise, nmul, q, vol }
let ac = null, enabled = true;

class Voice {
  build() {
    this.master = ac.createGain(); this.master.gain.value = 0; this.master.connect(ac.destination);
    this.og = ac.createGain(); this.og.gain.value = 0.6; this.og.connect(this.master);
    this.o1 = ac.createOscillator(); this.o2 = ac.createOscillator();
    const g2 = ac.createGain(); g2.gain.value = 0.25;
    this.o1.connect(this.og); this.o2.connect(g2).connect(this.og); this.o1.start(); this.o2.start();
    this.lfo = ac.createOscillator(); const lg = ac.createGain(); lg.gain.value = 0.3; this.lfo.connect(lg).connect(this.og.gain); this.lfo.start();
    const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
    this.bp = ac.createBiquadFilter(); this.bp.type = 'bandpass'; this.ng = ac.createGain(); this.ng.gain.value = 0;
    src.connect(this.bp).connect(this.ng).connect(this.master); src.start();
    this.cur = null;
  }
  update(rpm, om, v, on) {
    if (!this.master) return;
    const t = ac.currentTime, k = Math.min(1, rpm / 2500);
    if (this.cur !== v) {
      this.cur = v; this.o1.type = v.wave; this.o2.type = v.wave2 || 'sine'; this.bp.Q.value = v.q || 1;
      this.ng.gain.setTargetAtTime(v.noise, t, 0.1);
    }
    const f = v.base + v.range * k;
    this.o1.frequency.setTargetAtTime(f, t, 0.06);
    this.o2.frequency.setTargetAtTime(f * (v.harm || 2.01), t, 0.06);
    this.bp.frequency.setTargetAtTime(f * (v.nmul || 4), t, 0.06);
    this.lfo.frequency.setTargetAtTime(Math.min(60, (Math.abs(om) * 3) / (Math.PI * 2)), t, 0.06);
    const vol = on ? Math.pow(Math.min(1, rpm / 700), 0.8) * v.vol : 0;
    this.master.gain.setTargetAtTime(vol, t, 0.08);
  }
}
const voices = [new Voice(), new Voice()];

export function unlock() {
  try {
    if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); voices.forEach(v => v.build()); }
    if (ac.state === 'suspended') ac.resume();
  } catch (e) { /* no audio available */ }
}

/** rpm: displayed rpm; om: angular speed in rad/s (drives the lobe-pass flutter); i: which spinner (0 or 1). */
export function update(rpm, om, v, on, i = 0) {
  enabled = on;
  if (ac) voices[i].update(rpm, om, v, on);
}

/** A one-off sound for skin and effect events (a crack, a tick, a tinkle). Respects the sound toggle. */
export function ping(f, dur = 0.2, type = 'sine', vol = 0.08, slide = 0) {
  if (!ac || !enabled) return;
  const t = ac.currentTime, o = ac.createOscillator(), n = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t + dur);
  n.gain.setValueAtTime(vol, t); n.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(n).connect(ac.destination); o.start(t); o.stop(t + dur + 0.05);
}

/** The shared audio context, once a tap has unlocked it (null before). */
export const audio = () => ac;
let noiseBuf = null;
/** A second of white noise, made once, for drum hits. */
export function noise() {
  if (!noiseBuf && ac) { noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  return noiseBuf;
}
