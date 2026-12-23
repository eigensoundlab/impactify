# Impactify

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25555464.svg)](https://doi.org/10.5281/zenodo.25555464)

Turn any recording into weapon and spell impacts. Drop in a crushed can, a torn sheet of paper or a tap on foil; get a
hit, a deflect, a heavy block, an absorb and a guard break that belong together, in thirteen styles from fire and frost
to implosion.

An [eigensound lab](https://eigensound.com) research project, and a sibling of
[SFX Workbench](https://github.com/eigensoundlab/SFXWorkbench). It runs entirely in the browser; no audio is uploaded.

**Use it:** https://eigensoundlab.github.io/impactify/, or run it locally (below).

## The idea

Attack and defense are not separate presets here. They are outcomes of one collision, set by **Force** against **Guard**:

| Situation | Outcome | What you hear |
|---|---|---|
| No guard | Hit | everything lands: crack, body, sub, tail |
| Strong, hard guard | Deflect | a shell made of the recording's own resonances rings and bends up; the blow leaves sideways |
| Guard near its limit | Heavy block | a short, dense knock that cannot ring |
| Strong, soft guard | Absorb | the blow is dulled, drawn inward and shut |
| Force beats the guard | Guard break | the shell holds for a moment, then shatters |

**Elements are processes, not filters.** Frost is a freeze front that runs down through the spectrum while micro-cracks
branch outward; lightning is leader steps, several return strokes and rolling thunder. Each event is voiced with a grain
of your recording.

What is synthetic: the sub, the bubbles in water and mud, the implosion's thumps and the charging tones. The rest comes
from the recording, including the reverb and width of a Character, which are processed from the same sound.

## What is in it

- **Force and Guard map,** thirteen styles, and settings for element, guard, size, tail, lead-in and original sound.
- **Matched set:** five outcomes from one recording, levels kept relative, saved as 24-bit WAV at 48 kHz.
- **Character,** made with [Playhead](https://github.com/eigensoundlab/playhead): Punchy, Wide, Epic, or Performed, where the
  recording's own rhythm strikes again and steers the element. **Compare** plays it after the plain version, equally loud.
- **Send to SFX Workbench:** the sound with its layers, or the whole set, into its library (on the website, where both apps
  share one site; the offline file saves instead).
- **New take:** other moments of the recording and other grains, not the same sound at another pitch.
- **Film:** short vertical videos of the scenes (4:5 and 9:16), played and recorded in the page or rendered with a script.
- **In context:** judge a sound against a scene and a battle background. Half the scenes play the wrong outcome on
  purpose, so you can see whether the sound or the picture does the work.
- **Listening test:** can outcomes and styles be told apart by ear?

## State of the research

This is version 0.1.0 and a working hypothesis. No study comparing attack with defense sounds was found, so the outcomes
rest on physical reasoning and the listening tests here, not on published evidence. The background is in
[docs/RESEARCH.md](docs/RESEARCH.md); how the elements work is in [docs/ENGINE.md](docs/ENGINE.md).

## Run it

```sh
npm ci
npm start        # http://localhost:8080
npm run check    # lint, tests and the offline file dist/impactify.html
```

## Make a video

In the page: **Film**, choose an idea or your own rows, then **Record video**. It records in real time, as H.264 MP4 where
the browser can and as WebM otherwise; the page says when a file needs converting. For an exact, frame by frame H.264 file (needs ffmpeg):

```sh
npm i --no-save playwright && npx playwright install chromium
npm run film -- elements can 9:16
```

The 9:16 version keeps everything that matters in the middle 4:5, which feeds and profile grids crop to.

## Sounds

The test sounds in [sounds/](sounds/README.md) are CC0. A dedicated CC0 recording set is planned; see
[docs/DATASET.md](docs/DATASET.md).

## Citation

If you use Impactify in research or teaching, please cite it with the DOI
[10.5281/zenodo.25555464](https://doi.org/10.5281/zenodo.25555464), which stands for all versions (each release also has a
DOI of its own on Zenodo), or using [CITATION.cff](CITATION.cff). Author: Daniel Sandner
([ORCID 0000-0002-1041-814X](https://orcid.org/0000-0002-1041-814X)).

## Licence

Apache-2.0. Copyright 2026 Daniel Sandner. See [LICENSE](LICENSE) and [NOTICE](NOTICE). The eigensound lab logo is not
covered by the licence.
