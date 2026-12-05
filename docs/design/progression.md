# Progression and what's next

Josh's direction, 5 Dec 2026, after playing batches 1–4:
- Everything is unlocked by spinning. You start with a basic spinner, a basic background and no effects.
- Basic unlocks come first; advanced ones need trickier unlock sequences.
- Each scene has its own unlocks: more of the scene appears the more you spin on it.
- Keep Duet, Gear train and Sparks and wear; drop the other effects.
- Scenes should push on realism and moving elements.
- More spinners, and clever combinations: a particular spinner in a particular scene does something different.
- Duet has potential as its own music mode.

His picks from the follow-up questions:
- **Unlocks:** milestones plus feats. Basics unlock by themselves at total-spin milestones; advanced items need feats or sequences.
- **Combos:** hinted riddles. Each combo has a short cryptic clue, visible from the start.
- **Duet mode:** a spinner instrument. Free play where speeds snap to notes in a key, over a backing drone or beat, with looping.
- **Order:** unlock path and scene unlocks first.

## Built: the unlock path (step 1)
The numbers live in `js/progress.js`, which is the source of truth. "Spins" are revolutions at the displayed rpm. At about 600 rpm, that's around 600 spins a minute.

Start: Classic spinner, Desk mat, no effects.

| Total spins | Unlocks |
|---|---|
| 500 | Desk (scene) |
| 1,500 | Sparks and wear (effect) |
| 3,000 | Frost (skin) |
| 4,000 | Glow (skin) |
| 5,000 | Koi pond (scene) |
| 7,500 | Bonsai (skin) |
| 10,000 | Long exposure (scene) |
| 12,000 | Compass (skin) |
| 14,000 | Gear train (effect) |
| 20,000 | Space station (scene) |
| 28,000 | Duet (instrument mode, button in the top bar) |

Feats unlock the advanced skins. Each one only opens after enough total spins:

| Feat | Opens at | Challenge | Skin |
|---|---|---|---|
| Redline | 1,500 | Reach 1,700 rpm | Molten |
| Backspin | 3,000 | Spin counterclockwise past 800 rpm | Newton's disc |
| Steady hand | 5,000 | Hold 1,000 rpm (±120) for 10 s | Zoetrope |
| Long spin-down | 7,500 | One flick that keeps spinning 12 s | Pocket watch |
| Triple redline | 10,000 | Hit redline 3 times within 60 s | Kintsugi |
| Switchback | 12,000 | Pass 1,000 rpm one way, then the other way, within 10 s | Geode |

Scene elements, counted in spins done on that scene:

| Scene | Elements, in order (spins on that scene) |
|---|---|
| Desk | mug 150 · papers 500 · pencil 1,000 · desk lamp (warm light) 1,800 · the cat 3,000 |
| Koi pond | lily pads 200 · 2 more koi 600 · lotus 1,200 · 3 more koi 2,000 · a frog that hops pads when you spin fast 3,200 |
| Long exposure | hills 200 · meteors (more when you spin fast) 700 · a campsite 1,500 · aurora 2,800 |
| Space station | planet 150 · 1 astronaut 500 · 2 more 1,100 · a satellite 2,000 · 2 more astronauts 3,000 · the moon 4,500 |

The Progress button lists everything, with what's done and what's next. The bar above the buttons always shows the nearest next unlock.

## Built: scene realism (step 2)
Each scene caches what doesn't move (`layer()` in `draw.js`) and spends the frame on what does. Spinners cast soft shadows on every scene but space. Every unlocked element moves or reacts:
- **Desk:** the lamp's light pool with dust swirling in the spinner's draft; the shade wobbles when the desk buzzes (over 900 rpm); mug steam bends in the draft; the pencil rolls; the papers' corners lift; the cat's tail flicks in before it swats.
- **Koi pond:** moving caustics on a pebbled bottom, fish shadows and sculling fins, pads that turn with the whirlpool, a frog that croaks and blinks, rings where fish nose the surface.
- **Long exposure:** pine ridges and a far town's glow; cars on the hill road leave light trails; the campfire's sparks streak, and spinning fans the fire; the aurora stirs with speed.
- **Space station:** sun glare, a planet whose surface and clouds slide past with city lights on the night side, a moon with earthshine, a satellite that glints, gold visors and jet-pack puffs.

## Built: new spinners and riddle combos (step 3)
New skins: **Glow** (charges at rest, fades as it spins), **Compass** (the needle seeks north and is dragged by the spinning housing), **Geode** (agate and amethyst, with glints).

Combos live in `js/combos.js`. The riddles show in Progress from the start, and the name appears once found:

| Combo | Spinner + scene | Riddle | What happens |
|---|---|---|---|
| Frozen pond | Frost + Koi pond | Cold hands still the water. | Ice spreads out from the spinner; fish slow under it, the whirlpool stops, the spinner glides (less friction) |
| Pocket sun | Molten + Space station | Bring your own star. | White-hot, it becomes a small star with a corona, lights the planet, and the crew put their visors down |
| Leaf hunter | Bonsai + Desk | Something on the desk likes falling things. | The cat ignores the spinner and swats the falling leaves |
| Time-lapse | Pocket watch + Long exposure | Time-lapse means what it says. | The sky follows the watch's time: dawn, a sun crossing, dusk, night |
| The cat's share | Kintsugi + Desk | Whatever breaks near the cat is the cat's. | When it shatters, a chip skids onto the desk and the cat pushes it off the edge |
| Lamp rainbows | Geode + Desk (with the lamp) | There are colours hiding in the stone. Show it the light. | Rainbow flecks turn across the desk |
| Light painting | Glow + Long exposure | Draw on the night with what the day left you. | Its glowing dots paint slow-fading light trails |
| Down is north | Compass + Space station | Up here, which way is north? | The needle settles pointing at the planet |

## Built: Duet, the spinner instrument (step 4)
Its own mode (`js/instrument.js`), from the button in the top bar once unlocked. It replaces the old Duet effect and turns the effects off while you play.
- Two equal spinners. Speed sets pitch across two octaves, snapped to the notes of the key and scale, so a spin-down walks down the scale. The top one is a pad, the bottom one a bell an octave up. Notes are struck as they change.
- A ladder beside each spinner shows the scale notes, where you are and the note you're on; the interval between the two is named.
- Chips: key (12), scale (minor and major pentatonic, major, minor, Dorian, blues), backing (drone, beat, both, none), tempo (72, 90, 108, 120).
- Loops: Rec counts in to the next bar, then records two bars of both spinners and plays them back. Up to three layers; a fourth replaces the oldest. Clear loops removes them.
- Spin-down is halved in this mode so notes ring. Feel numbers (rpm range, octaves, glide, snap give, volumes, loop length) are at the top of the file.

## Next steps (not built yet)
Nothing queued. Possible follow-ons: combos for the other spinners (Newton's disc, Zoetrope, Classic), recording a Duet performance to share, more scenes.
