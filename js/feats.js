// Feats: some skins are earned. Each feat unlocks one skin; until then it shows in the picker
// greyed out with what to do and your best so far. Progress is kept between visits.
const KEY = 'fidget.feats';
const STEADY_RPM = 1000, STEADY_BAND = 120, STEADY_SECS = 10; // hold 1,000 rpm +/- 120 for 10 s (was +/-60 for 20 s: too hard)
const SPINDOWN_SECS = 12;                                     // one flick that spins for 12 s
const REDLINE_RPM = 1700;
const BACKSPIN_RPM = 800;

const st = (() => { try { return Object.assign({ done: {}, best: { steady: 0, spindown: 0 } }, JSON.parse(localStorage.getItem(KEY))); } catch (e) { return { done: {}, best: { steady: 0, spindown: 0 } }; } })();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* ignore */ } };
const secs = n => `${Math.floor(n)} s`;

export const FEATS = [
  { id: 'redline', skin: 'molten', hint: () => `Reach ${REDLINE_RPM.toLocaleString()} rpm` },
  { id: 'backspin', skin: 'newton', hint: () => `Spin it counterclockwise past ${BACKSPIN_RPM} rpm` },
  { id: 'steady', skin: 'zoetrope', hint: () => `Hold ${STEADY_RPM.toLocaleString()} rpm for ${STEADY_SECS} s${st.best.steady >= 1 ? ` (best ${secs(st.best.steady)})` : ''}` },
  { id: 'spindown', skin: 'watch', hint: () => `One flick that spins for ${SPINDOWN_SECS} s${st.best.spindown >= 1 ? ` (best ${secs(st.best.spindown)})` : ''}` },
];

let skinsRef = [], toastT = 0;
/** Gives each earnable skin a `locked` getter: a hint string while locked, '' once earned. */
export function attach(skins) {
  skinsRef = skins;
  for (const f of FEATS) {
    const sk = skins.find(s => s.id === f.skin); if (!sk) continue;
    Object.defineProperty(sk, 'locked', { configurable: true, get: () => (st.done[f.id] ? '' : f.hint()) });
  }
}
function complete(id) {
  if (st.done[id]) return; st.done[id] = true; save();
  const f = FEATS.find(x => x.id === id), sk = skinsRef.find(s => s.id === f.skin);
  const el = document.getElementById('toast'); el.textContent = `Unlocked: ${sk ? sk.name : f.skin} skin`; el.classList.add('on'); toastT = 3.5;
}

let steadyT = 0, steadyGap = 0, wasTouching = false, flick = -1, saveT = 0;
/** Called every frame with the main spinner's state. */
export function update({ rpm, om, dt, touching }) {
  if (rpm >= REDLINE_RPM) complete('redline');
  if (om < 0 && rpm >= BACKSPIN_RPM) complete('backspin');
  if (Math.abs(rpm - STEADY_RPM) <= STEADY_BAND) { steadyT += dt; steadyGap = 0; if (steadyT > st.best.steady) st.best.steady = steadyT; if (steadyT >= STEADY_SECS) complete('steady'); } else if ((steadyGap += dt) > 0.4) steadyT = 0; // brief slips while re-flicking don't reset it
  if (touching) flick = -1;
  else if (wasTouching && rpm > 300) flick = 0;
  if (flick >= 0) {
    if (rpm > 30) { flick += dt; if (flick > st.best.spindown) st.best.spindown = flick; if (flick >= SPINDOWN_SECS) complete('spindown'); }
    else flick = -1;
  }
  wasTouching = touching;
  if (toastT > 0 && (toastT -= dt) <= 0) document.getElementById('toast').classList.remove('on');
  saveT += dt; if (saveT > 3) { saveT = 0; save(); }
}
/** For testing (#debug): unlock or relock everything. */
export function unlockAll(v = true) { for (const f of FEATS) st.done[f.id] = v; save(); }
