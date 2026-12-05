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
| 5,000 | Koi pond (scene) |
| 7,500 | Bonsai (skin) |
| 10,000 | Long exposure (scene) |
| 14,000 | Gear train (effect) |
| 20,000 | Space station (scene) |
| 28,000 | Duet (effect, until it becomes its own mode) |

Feats unlock the advanced skins. Each one only opens after enough total spins:

| Feat | Opens at | Challenge | Skin |
|---|---|---|---|
| Redline | 1,500 | Reach 1,700 rpm | Molten |
| Backspin | 3,000 | Spin counterclockwise past 800 rpm | Newton's disc |
| Steady hand | 5,000 | Hold 1,000 rpm (±120) for 10 s | Zoetrope |
| Long spin-down | 7,500 | One flick that keeps spinning 12 s | Pocket watch |
| Triple redline | 10,000 | Hit redline 3 times within 60 s | Kintsugi |

Scene elements, counted in spins done on that scene:

| Scene | Elements, in order (spins on that scene) |
|---|---|
| Desk | mug 150 · papers 500 · pencil 1,000 · desk lamp (warm light) 1,800 · the cat 3,000 |
| Koi pond | lily pads 200 · 2 more koi 600 · lotus 1,200 · 3 more koi 2,000 · a frog that hops pads when you spin fast 3,200 |
| Long exposure | hills 200 · meteors (more when you spin fast) 700 · a campsite 1,500 · aurora 2,800 |
| Space station | planet 150 · 1 astronaut 500 · 2 more 1,100 · a satellite 2,000 · 2 more astronauts 3,000 · the moon 4,500 |

The Progress button lists everything, with what's done and what's next. The bar above the buttons always shows the nearest next unlock.

## Next steps (not built yet)
1. **Scene realism and moving elements.** Push each scene: light, depth, texture, small ambient motion. Every unlocked element should move or react to the spinner.
2. **More spinners and the combos.** New spinners, plus combinations with a riddle each. Some first ideas to react to:
   - Frost on the Koi pond freezes the pond, and the fish swim under the ice. *"Cold hands still the water."*
   - Molten in Space becomes a small sun, and the astronauts put their visors down. *"Bring your own star."*
   - Bonsai on the Desk: the cat goes for the falling leaves instead of the spinner. *"Something on the desk likes falling things."*
   - Pocket watch under Long exposure: the clock runs the star trails. *"Time-lapse means what it says."*
   - Kintsugi on the Desk: if it shatters, the cat pushes a piece off the edge. *"Whatever breaks near the cat is the cat's."*
3. **Duet as a spinner instrument.** Its own mode: two spinners whose speeds snap to notes in a key, over a drone or beat. Choose a key and scale, a richer sound per spinner, and loop recording.
