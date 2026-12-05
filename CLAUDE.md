# Fidget — notes for Claude

A phone-first fidget spinner toy. Josh's project, built with Claude. Hosted on GitHub Pages straight from `main` (repo root), so whatever is on `main` is live.

## Ground rules
- No build step and no dependencies. Plain HTML, CSS and ES modules. It has to keep working as static files on GitHub Pages.
- Phone first, portrait. 44px touch targets, safe-area insets. Check at 390×760.
- Feel decisions (spin physics, thresholds, sound) are Josh's to judge in play. Expose a tunable constant rather than arguing in prose.
- Commits use Josh's GitHub noreply email: `312256629+joshlitwin@users.noreply.github.com`.
- Test by serving locally (`python3 -m http.server`) and driving it in headless Chrome. Modules don't load from `file://`. Open with `#debug` to get `window.fidget = { sp, A, B, st, K, EFFECTS }`, so you can set `fidget.A.om` (rad/s; rpm = om × K) and `fidget.st.skin` directly.

## Layout
- `index.html` — page shell: canvas, top bar (Duet mode button, sound toggle), rpm readout, unlock banner, effect buttons bar, next-unlock bar, Skin / Scene / Effects / Progress buttons, picker sheet (a row of options, or the Progress list).
- `css/app.css` — all styles.
- `js/main.js` — spin physics and input, the render loop, saved state (localStorage key `fidget.v1`), readouts, picker sheet.
- `js/draw.js` — shared drawing helpers: `bodyPath`, `body`, `bearings`, `lobes`, `mix`, `ramp`.
- `js/sound.js` — continuous whirr. Pitch follows rpm and a flutter follows lobe passes. Each skin supplies a `voice`.
- `js/skins/` — one file per skin, listed in `js/skins/index.js`.
- `js/scenes/` — one file per scene (background), listed in `js/scenes/index.js`.
- `js/effects/` — one file per effect, listed in `js/effects/index.js`.
- `js/combos.js` — the skin-on-scene combos and their riddles.
- `js/instrument.js` — Duet, the spinner instrument mode: speed to snapped notes, pad and bell voices, drone and beat, loop recording. `main.js` switches modes with `setMode('duet' | 'spin')` (`st.mode`); in Duet the instrument stands in for the effects list and turns the whirr off (`quiet`). Its settings save as `st.duet`. `fidget.INSTRUMENT.level()` in `#debug` reads its output level.
- `js/progress.js` — the unlock path (localStorage `fidget.progress`): milestones on total spins unlock basic skins, scenes and effects; feats (each opening at a spin count) unlock advanced skins; each scene has elements that appear as you spin on it, which scenes check with `s.has(id)`. Every skin, scene and effect gets a `locked` getter (a hint string while locked). All the numbers live at the top of the file. In `#debug`: `fidget.progress.add(n, sceneId)`, `.unlockAll()`, `.reset()`.

## Adding a skin
Make `js/skins/<id>.js` exporting an object, add it to `js/skins/index.js`, and give it a milestone or feat in `js/progress.js`:
- `id`, `name`
- `draw(g, s)` — the context is already translated to the spinner's centre. `s` holds `R` (centre-to-lobe distance), `a` (angle), `om` (rad/s), `rpm`, `dt`, `t`, plus `ghost: true` for motion-blur copies (skip detail) and `preview: true` for the picker thumbnail (draw a representative still).
- optional `update(s)` once per frame (for state like heat), `fx(g, s)` drawn after the body in the same frame (centre-translated, not rotated), `blur` (colour of the speed disc, can be a getter), `steady` (truthy turns off motion blur, as Zoetrope does when its strobe locks), `voice` (see `sound.js`).
- one-off event sounds: `import { ping } from '../sound.js'`. It respects the sound toggle.
- a skin that keeps its own history (like Kintsugi's seams) uses its own localStorage key, `fidget.<id>`.

## Combos
`js/combos.js` lists each combo: a skin on a scene that does something different, with a riddle shown in Progress from the start. `s.combo` is the active combo id (or null) in every hook; the scene or skin that does it checks `s.combo === '<id>'` and calls `s.found('<id>')` when it happens (the first time shows a banner). Skins expose state combos need as getters: Molten `heat`, Bonsai `leaves`, Kintsugi `breaking`, Pocket watch `time`, Glow `charge` and `lights(s)`. A scene can set `friction` (number or getter) too, as the frozen pond does. `fidget.progress.forgetCombos()` in `#debug`.

## Adding a scene
Make `js/scenes/<id>.js` exporting `{ id, name, preview(g, w, h), draw(g, s) }`, add it to `js/scenes/index.js`, and give it a milestone and its element steps in `js/progress.js`. Draw each unlockable element only when `s.has('<element id>')` (fall back to showing everything when `s.has` is missing, as in previews). `draw` paints the full screen behind the spinner. `s` also has `W`, `H`, `cx`, `cy`, and `nudge(dOm)` to push the spinner. Optional `fx(g, s)` draws in screen coordinates on top of the spinner (the cat's paw, the astronauts). Optional `shadow(s)` returns `{ dx, dy, blur, color }` (offsets and blur as fractions of R) and the spinner casts a soft shadow that blurs into a disc as it speeds up. `s.dpr` is the pixel ratio for cached layers.
- Realism without the frame cost: anything that doesn't move goes in a cached layer, `layer(key, W, H, s.dpr, paint)` from `draw.js` (rebuilt only when the key or size changes). Use `seeded(n)` for random textures so they come out the same each rebuild, and `glow()` for soft lights. Feel numbers sit at the top of each scene file.

## Adding an effect
Make `js/effects/<id>.js` and add it to `js/effects/index.js`. Effects are toggles and can be combined. Every hook is optional:
- `id`, `name`, `preview(g, w, h)`
- `update(s)` each frame; `under(g, s)` draws after the scene, before the spinners; `over(g, s)` draws on top in screen coordinates (`s.shownA` is the angle the main spinner was drawn at)
- `angle(s, a, i)` returns the angle to draw spinner `i` at; `steady` turns off motion blur; `offset` ({x, y}, can be a getter) shakes the spinner; `friction` (number, can be a getter) multiplies spin-down; `tilt(g, s, main)` can transform the canvas before a spinner is drawn
- `paint(g, s)` replaces the skin's drawing of the main spinner, with optional `blur`
- `tap(point, s)` gets taps on the canvas (return true to stop other effects seeing it); `controls(s)` returns buttons `[{ label, run, kind }]` shown above the next-unlock bar (`kind`: `chip` for a quiet setting, `rec` for red)
- `pair: 'duet' | 'gear'` puts a second spinner `B` on screen; only one pair effect at a time; optional `layout(A, B, W, H, U)` places both. `enable(s)` / `disable()` run when toggled (inside the tap, so permission prompts work)
- `s.nudge(dOm)` pushes the main spinner; `s.pair` describes B when it's there

## Roadmap
`docs/design/progression.md` is the current plan and what's built (unlock path, per-scene unlocks, scene realism, new spinners and combos, the Duet instrument). `docs/ideas.md` has the earlier batches.
