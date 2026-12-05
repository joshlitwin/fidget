// Combos: a particular spinner on a particular scene does something different. Each one has a riddle
// that's visible from the start in Progress; the name shows once you've found it. The behaviour lives in
// the scene or skin file, which checks `s.combo === '<id>'` and calls `s.found('<id>')` when it happens.
export const COMBOS = [
  { id: 'icepond', skin: 'frost', scene: 'koi', name: 'Frozen pond', clue: 'Cold hands still the water.' },
  { id: 'sun', skin: 'molten', scene: 'space', name: 'Pocket sun', clue: 'Bring your own star.' },
  { id: 'leaves', skin: 'bonsai', scene: 'desk', name: 'Leaf hunter', clue: 'Something on the desk likes falling things.' },
  { id: 'timelapse', skin: 'watch', scene: 'trails', name: 'Time-lapse', clue: 'Time-lapse means what it says.' },
  { id: 'shard', skin: 'kintsugi', scene: 'desk', name: "The cat's share", clue: "Whatever breaks near the cat is the cat's." },
  { id: 'rainbow', skin: 'geode', scene: 'desk', name: 'Lamp rainbows', clue: 'There are colours hiding in the stone. Show it the light.' },
  { id: 'paint', skin: 'glow', scene: 'trails', name: 'Light painting', clue: 'Draw on the night with what the day left you.' },
  { id: 'north', skin: 'compass', scene: 'space', name: 'Down is north', clue: 'Up here, which way is north?' },
];
export const comboFor = (skin, scene) => COMBOS.find(c => c.skin === skin && c.scene === scene)?.id || null;
