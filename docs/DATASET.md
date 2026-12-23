# Recording set: plan

A CC0 set of everyday sound sources for impact design, recorded for Impactify and free for anyone.

## Where it lives

| Place | Holds | Why |
|---|---|---|
| **Zenodo, a dataset record of its own** | the full set, one zip per material, metadata table, notes | permanent, versioned, a DOI to cite; the software record stays separate and links to it |
| **Freesound, a pack** | the same files one by one, linking to the Zenodo DOI | people find and preview sounds there |
| **This repository, `sounds/`** | about ten short clips | the page and the tests need them; large audio does not belong in git |

Zenodo takes up to 50 GB and 100 files a record, so zip by material. Correct mistakes with a new version, never by
replacing files. Link the records: the dataset `isSupplementTo` the software, the software `references` the dataset.

## Recording

- WAV, 24-bit, 96 kHz or higher, mono and close. High rates matter: at quarter speed a 44.1 kHz file has nothing above
  5.5 kHz. Check that the microphone reaches above 20 kHz.
- Peaks around -12 dBFS, never clipped. No noise reduction, EQ or compression.
- One source, one action, one intensity per file. Eight or more takes, with a second of quiet between hits.
- Ten seconds of room tone per session.
- Only sounds you made yourself, with no music or voices.

## What to record

- **Sources:** paper (tear, crumple, slap), cans (crush, dent, tab), foil (tap, shake, crumple), cardboard, tape, plastic
  bottle, cloth snap, zip, wood, glass, ceramic, keys, chain, balloon, vegetables. Soft, medium and hard for each.
- **Real elements as references:** ice cracking and frozen things breaking, snow, fire and matches, water slaps and drips,
  mud, compressed air, steam, sparks if safe. They let the tests compare each element with the real thing.
- **Difficult cases on purpose:** very quiet, very noisy, ringing, long and messy.

## Metadata

`recordings.csv`, one row per file. Kurator or Ballistic's recorder can write most of this into the files as well.

| Column | Example |
|---|---|
| file | paper_tear_hard_01.wav |
| material, object, action, intensity | paper, A4 office sheet, tear, hard |
| takes | 9 |
| sample_rate, bit_depth, channels | 96000, 24, 1 |
| microphone, preamp, distance_cm | |
| place, date | studio, 2027-01-15 |
| peak_dbfs, noise_floor_dbfs | -11.8, -71 |
| notes | |
