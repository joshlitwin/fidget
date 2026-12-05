# Fidget — notes for Claude

A phone-first fidget spinner toy. Josh's project, built with Claude. Hosted on GitHub Pages straight from `main` (repo root), so whatever is on `main` is live.

## Ground rules
- No build step and no dependencies. Plain HTML, CSS and ES modules. It has to keep working as static files on GitHub Pages.
- Phone first, portrait. 44px touch targets, safe-area insets. Check at 390×760.
- Feel decisions (spin physics, thresholds, sound) are Josh's to judge in play. Expose a tunable constant rather than arguing in prose.
- Commits use Josh's GitHub noreply email: `312256629+joshlitwin@users.noreply.github.com`.
- Test by serving locally (`python3 -m http.server`) and driving it in headless Chrome. Modules don't load from `file://`. Open with `#debug` to get `window.fidget = { sp, A, B, st, K, EFFECTS }`, so you can set `fidget.A.om` (rad/s; rpm = om × K) and `fidget.st.skin` directly.

## Layout
- `index.html` — page shell: canvas, top bar (sound toggle), rpm readout, effect buttons bar, odometer, Skin / Scene / Effects buttons, picker sheet.
- `css/app.css` — all styles.
- `js/main.js` — spin physics and input, the render loop, saved state (localStorage key `fidget.v1`), readouts, picker sheet.
- `js/draw.js` — shared drawing helpers: `bodyPath`, `body`, `bearings`, `lobes`, `mix`, `ramp`.
- `js/sound.js` — continuous whirr. Pitch follows rpm and a flutter follows lobe passes. Each skin supplies a `voice`.
- `js/skins/` — one file per skin, listed in `js/skins/index.js`.
- `js/scenes/` — one file per scene (background), listed in `js/scenes/index.js`.
- `js/effects/` — one file per effect, listed in `js/effects/index.js`.
- `js/feats.js` — feats that unlock skins (localStorage `fidget.feats`). A locked skin has a `locked` hint string; the picker greys it out. In `#debug`, `fidget.feats.unlockAll()` unlocks everything.

## Adding a skin
Make `js/skins/<id>.js` exporting an object, then add it to `js/skins/index.js`:
- `id`, `name`
- `draw(g, s)` — the context is already translated to the spinner's centre. `s` holds `R` (centre-to-lobe distance), `a` (angle), `om` (rad/s), `rpm`, `dt`, `t`, plus `ghost: true` for motion-blur copies (skip detail) and `preview: true` for the picker thumbnail (draw a representative still).
- optional `update(s)` once per frame (for state like heat), `fx(g, s)` drawn after the body in the same frame (centre-translated, not rotated), `blur` (colour of the speed disc, can be a getter), `steady` (truthy turns off motion blur, as Zoetrope does when its strobe locks), `voice` (see `sound.js`).
- one-off event sounds: `import { ping } from '../sound.js'`. It respects the sound toggle.
- a skin that keeps its own history (like Kintsugi's seams) uses its own localStorage key, `fidget.<id>`.

## Adding a scene
Make `js/scenes/<id>.js` exporting `{ id, name, preview(g, w, h), draw(g, s) }` and add it to `js/scenes/index.js`. `draw` paints the full screen behind the spinner. `s` also has `W`, `H`, `cx`, `cy`, and `nudge(dOm)` to push the spinner. Optional `fx(g, s)` draws in screen coordinates on top of the spinner (the cat's paw, the astronauts).

## Adding an effect
Make `js/effects/<id>.js` and add it to `js/effects/index.js`. Effects are toggles and can be combined. Every hook is optional:
- `id`, `name`, `preview(g, w, h)`
- `update(s)` each frame; `under(g, s)` draws after the scene, before the spinners; `over(g, s)` draws on top in screen coordinates (`s.shownA` is the angle the main spinner was drawn at)
- `angle(s, a, i)` returns the angle to draw spinner `i` at (Wagon-wheel); `steady` turns off motion blur; `offset` ({x, y}, can be a getter) shakes the spinner; `friction` (number, can be a getter) multiplies spin-down; `tilt(g, s, main)` can transform the canvas before a spinner is drawn
- `paint(g, s)` replaces the skin's drawing of the main spinner (Spin art's card), with optional `blur`
- `tap(point, s)` gets taps on the canvas (return true to stop other effects seeing it); `controls(s)` returns buttons `[{ label, run }]` shown above the odometer
- `pair: 'duet' | 'gear'` puts a second spinner `B` on screen; only one pair effect at a time. `enable(s)` / `disable()` run when toggled (inside the tap, so permission prompts work)
- `s.nudge(dOm)` pushes the main spinner; `s.pair` describes B when it's there

## Roadmap
See `docs/ideas.md`. It's built in batches. All four batches are done. New ideas go in `docs/ideas.md` first.
