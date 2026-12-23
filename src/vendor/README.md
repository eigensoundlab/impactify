# Vendored code

`playhead/playhead-core.mjs` is the core of [Playhead](https://github.com/eigensoundlab/playhead) 0.4.0 as one ES module
(`npm run build:dist` there, file `dist/playhead-core.mjs`, built from commit a0b6dda), Apache-2.0, Copyright 2026 Daniel
Sandner. Used by `src/playhead/character.js` only. SHA-256:
`cf917cb7cf86ed6ac4c6610e491d083cb95ebe8ae235b1eb8c85e8557b4ead53`

`sfxworkbench/` holds `src/dsp` and `src/io` of [SFX Workbench](https://github.com/eigensoundlab/SFXWorkbench), copied
unchanged from version 0.13.0 (commit 90711dd), Apache-2.0. Do not edit it here: change it in SFX Workbench, then copy
both folders again and note the version in this file.
