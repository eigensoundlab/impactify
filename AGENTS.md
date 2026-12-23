# Instructions for coding agents

For AI coding agents and for humans who want the short version. Read it before changing anything.

## What this is

Impactify turns any recording into weapon and spell impacts. A static browser app without a backend, deployed to GitHub
Pages and shipped as one offline HTML file. A research project of eigensound lab, separate from SFX Workbench but sharing
its signal processing and its look. The engine may later run inside SFX Workbench as a module.

## Commands

| Task | Command |
|---|---|
| Install dev tools | `npm ci` |
| Run locally | `npm start`, then http://localhost:8080 |
| Everything CI runs | `npm run check` (lint, tests, `dist/impactify.html`) |
| Render a video | `npm run film -- <idea> <sound> [4:5\|9:16] [title]` (needs ffmpeg and Playwright, see scripts/film.mjs) |

## Layout

```
src/engine/    pure: kit.js (helpers), impactify.js (cast, outcome, strike, finish, family), elements.js (the styles)
src/video/     scene.js (the crash-test scene), film.js (layout, timing, soundtrack), make.js (plan to film), logo.js
src/main.js    the page
src/vendor/    SFX Workbench's dsp and io, copied unchanged; see src/vendor/README.md
film.html      the page scripts/film.mjs drives
sounds/        CC0 test sounds
docs/          ENGINE.md, RESEARCH.md, DATASET.md
```

## Rules

1. **The engine stays pure:** no page, no Web Audio, no imports from `src/video` or `src/main.js`. ESLint enforces it.
2. **Never edit `src/vendor`.** Change SFX Workbench, then copy again.
3. **Scenes and films are functions of time.** No state between frames and no `Math.random()`, so the page and the renderer
   draw the same thing. Use `rnd(k, j)`.
4. **Say what is synthetic.** If a layer does not come from the recording, name it in the README and the page footer.
5. **Separate measured from heard.** Do not claim a sound works because a measurement says it differs.
6. **No runtime dependencies.** Keep the exact stylesheet and script tags in `index.html` that `scripts/build.mjs` replaces.
7. **UI copy:** plain words, no emoji, errors say what to do. Colours only through the CSS tokens. Check light and dark
   themes and a 400 px wide window.
8. **Every change has a test,** and a line in `CHANGELOG.md` under Unreleased.
9. **Sounds must be CC0** and listed in `sounds/README.md`.
10. **Commits:** author `Eigensound <eigensoundlab@gmail.com>`.

## Add a style

Add an entry to `ELEMENTS` (`crack`, `body`, `sub`, `tail` say how much of the plain hit stays) and a function of the same
name to `PLAY` in `src/engine/elements.js`. Give it a colour in `TINT` and a case in `effect()` in `src/video/scene.js`.
The tests render every style in every outcome and draw every scene.

## Release

Bump `package.json`, `src/version.js` and `CITATION.cff` together (a test checks), move the changelog entries, merge, then
publish a GitHub release `vX.Y.Z`. The workflow attaches the offline file and Zenodo archives the source.
