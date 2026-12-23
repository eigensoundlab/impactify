# How the engine works

`src/engine` is pure: arrays in, arrays out, 48 kHz, no page and no Web Audio, so it runs in Node and can move into SFX
Workbench as a module.

## 1. Casting (`cast`)

The recording is split into tonal, sharp and noise parts with two median-filter passes and soft masks; the parts add back
to the input. Events are scored for sharpness and weight, which gives the recording's moments their roles:

- **Spark:** the sharpest moments. The crack fuses several of them; more Force fuses more.
- **Body:** the heaviest moments, stacked at several speeds, each copy owning a band.
- **Grit:** noisy stretches, the material for lead-in, tail and elements.
- **Shell:** the recording's resonances, the guard's voice. A sound that does not ring lends its spectral peaks.

For wind, fire and thunder the recording's pitch is levelled out. A sound that only rings is refilled with noise that
follows its spectrum over time, otherwise a foil tap would turn fire into a drone.

## 2. The energy balance (`outcome`)

Force is met by Guard. What is stopped is given back (a hard guard) or swallowed (a soft one); what is left passes. A guard
close to its limit strains: it knocks and cannot ring. A beaten guard breaks after a short hold.

## 3. The collision (`strike`) and elements (`play`)

The crack sits at contact, the low end arrives later as a second hit, and one layer owns the bass. The element follows the
energy: into the target, thinly back off a hard guard, or smothered by a soft one.

| Style | Process |
|---|---|
| Fire | ignition, turbulent roar, licks, heavy-tailed pops |
| Frost | a front falls through the spectrum and holds what it passes as cold air; cracks branch in avalanches and spread in stereo; creaks stick and slip; large cracks are dispersed like bending waves in a plate, high frequencies first |
| Water | slap, cavity gulp, ballistic spray, drops (bubbles with rising Minnaert pitch) |
| Mud | dull splat, squelch through a moving cavity, slow large bubbles |
| Air | pressure front, swept gust, vortex rotation, whistle |
| Lightning | leader steps before contact, two to four return strokes, branches, delayed thunder |
| Electricity | alternating pulses at 78 to 150 Hz tuned to the recording, unstable gate, sparks |
| Overcharge | accelerating charge, burst, power sagging away |
| Overheat | growing drive and roughness, steam with a rising whistle, cooling ticks that slow down |
| Implosion | rising, narrowing collapse, vacuum gap, thump and shrinking rebounds |
| Crystal, Arcane | resonances as glass splinters, or pulled onto a chord |

## 4. Finishing (`finish`)

One gain and one antialiased saturation for a whole set, so levels stay relative; true peak at or below -1 dBTP. `checks`
reports start delay, loudest 400 ms, true peak, mono loss and the share of sub.

Measured on the nine test sounds, a nearest-centroid classifier that never saw the sound recognised 41 of 45 outcomes and
104 of 117 styles from band levels over time. That shows the results differ measurably. It says nothing about how they
sound; the listening tests are for that.

## 5. Character (`src/playhead/character.js`)

Optional, made with Playhead. The engine renders the layers apart, then:

| Character | What happens |
|---|---|
| Punchy | Playhead's `arrange` searches moves of up to 60 ms and -4 to +2 dB for its goal "punch"; the crack and the element stay |
| Wide | its "Widen the tails", from 25 ms after the peak and above 150 Hz; less for sounds that are wide already |
| Epic | `arrange` for "big", its "Reverb on the tails" (1.4 to 2.8 s, attack dry), then width |
| Performed | the recording's onsets after its heaviest moment strike the crack again; its activity curve steers element, tail and shards |

What a tool adds is kept as the layer Space, so the layers still add up. An absorbed blow gets less reverb and width.

Measured on the nine test sounds with the classifier above, outcomes recognised of 45: as made 41, Punchy 40, Wide 41, Epic 36,
Performed 35. Long reverb and repeated strikes make the outcomes more alike. A plain weapon hit is nearly mono after its attack
(channel correlation 0.91 to 0.99 on can, paper and gravel from 0.2 to 1 s); Wide brings that to 0.60 to 0.89. The attack
starts no later in any character. None of this says which one sounds better.
