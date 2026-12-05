# Fidget — notes for Claude

A phone-first fidget spinner toy. Josh's project, built with Claude. Hosted on GitHub Pages straight from `main` (repo root), so whatever is on `main` is live.

## Ground rules
- No build step and no dependencies. Plain HTML, CSS and ES modules. It has to keep working as static files on GitHub Pages.
- Phone first, portrait. 44px touch targets, safe-area insets. Check at 390×760.
- Feel decisions (spin physics, thresholds, sound) are Josh's to judge in play. Expose a tunable constant rather than arguing in prose.
- Commits use Josh's GitHub noreply email: `312256629+joshlitwin@users.noreply.github.com`.
- Test by serving locally (`python3 -m http.server`) and driving it in headless Chrome. Modules don't load from `file://`.

## Layout
- `index.html` — page shell: canvas, top bar (sound toggle), rpm readout, odometer, Skin and Scene buttons, picker sheet.
- `css/app.css` — all styles.
- `js/main.js` — spin physics and input, the render loop, saved state (localStorage key `fidget.v1`), readouts, picker sheet.
- `js/draw.js` — shared drawing helpers: `bodyPath`, `body`, `bearings`, `lobes`, `mix`, `ramp`.
- `js/sound.js` — continuous whirr. Pitch follows rpm and a flutter follows lobe passes. Each skin supplies a `voice`.
- `js/skins/` — one file per skin, listed in `js/skins/index.js`.
- `js/scenes/` — one file per scene (background), listed in `js/scenes/index.js`.

## Adding a skin
Make `js/skins/<id>.js` exporting an object, then add it to `js/skins/index.js`:
- `id`, `name`
- `draw(g, s)` — the context is already translated to the spinner's centre. `s` holds `R` (centre-to-lobe distance), `a` (angle), `om` (rad/s), `rpm`, `dt`, `t`, plus `ghost: true` for motion-blur copies (skip detail) and `preview: true` for the picker thumbnail (draw a representative still).
- optional `update(s)` once per frame (for state like heat), `fx(g, s)` drawn after the body in the same frame, `blur` (colour of the speed disc, can be a getter), `voice` (see `sound.js`).

## Adding a scene
Make `js/scenes/<id>.js` exporting `{ id, name, preview(g, w, h), draw(g, s) }` and add it to `js/scenes/index.js`. `draw` paints the full screen. `s` also has `W`, `H`, `cx`, `cy`.

## Roadmap
See `docs/ideas.md`. It's built in batches, and the foundation batch is done.
