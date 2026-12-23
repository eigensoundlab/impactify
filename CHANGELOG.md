# Changelog

## [Unreleased]

- DOI for all versions, 10.5281/zenodo.25555464, in `CITATION.cff` and the README.
- **Send to SFX Workbench:** a sound with its layers (hit, body, shell, element and tail) or a whole matched set goes into
  SFX Workbench's library. The layers include their share of the saturation, so they add up to the sound.
- **Character,** made with Playhead 0.4.0: Punchy (layers moved to strike together), Wide (what follows the hit spreads out),
  Epic (size, long reverb, width) and Performed (the recording's rhythm strikes again and steers the element). Compare plays
  the plain version first at the same loudness.
- Settings changed while a sound is being made no longer mix up the result, and moving the map point clears an old set.

## [0.1.0] - 2026-12-23

First version, grown out of the Impactify lab prototype for SFX Workbench.

- **Engine:** any recording is split into tonal, sharp and noise parts, its moments get roles (crack, body, grit, shell), and
  Force against Guard decides the outcome: hit, deflect, heavy block, absorb or guard break.
- **Styles:** weapon; fire, frost, water, mud, air, lightning, electricity; overcharge, overheat, implosion; crystal, arcane.
- **Matched sets,** takes from other moments of the recording, and checks for peak, start, mono and low end.
- **Film:** vertical videos in 4:5 and 9:16, recorded in the page or rendered with `npm run film`.
- **Listening tests:** naming outcomes and styles, and judging sounds in a scene with swapped sounds as a control.

[Unreleased]: https://github.com/eigensoundlab/impactify/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/eigensoundlab/impactify/releases/tag/v0.1.0
