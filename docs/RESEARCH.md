# Research background

Working notes from December 2026, before the first version was built. They compare how designers make impacts, existing
tools, processing methods and listening studies. Evidence levels are marked. Papers were read through a tool that
summarises pages, so **check exact figures against the originals before citing them**. Where the notes call Impactify a
planned SFX Workbench module, it has since become this repository.

## Turn one recording into impact sets

Impactify should take one recording, find its best hit, and return a small finished set (attack and defense versions, light to heavy, a few takes each) in which every layer is derived from that recording or tuned to it. None of the tool pages read for this report describes a product that does this. The core method is to split the source into crack, ring and noise, then rebuild it as a timed impact: the original attack at normal speed, octave-down copies for size, a low second hit 33 to 125 ms later, and a tail grown from the source's own noise. The first screen needs two choices (Style and Role) and four knobs: Size, Force, Tail and Original. Size and Force rest on controlled listening studies. Attack and defense do not: no study or practitioner recipe comparing the two was found, so those presets are proposals that you must test by ear. Build the picker, layering and finishing on existing DSP first, add the three-way split second, defense third and spell elements fourth, with a listening check before each step.

*Evidence labels:* **[Study]** controlled listening test or measurement; **[Practitioner]** named designer; **[Technical author]** named writer explaining a method; **[Hobbyist]** hobbyist or student write-up; **[Vendor]** maker's own claim; **[Standard]** published guideline or platform documentation; **[Measured]** timing or level test run for this project in Node, not in a browser; **[Proposal]** the researchers' or this report's own design. Studies were read through a tool that summarises pages, so check exact figures against the paper before publishing them.

### The open space is one source in, a finished set out

The premise has real precedents. **Oscar Coen built nearly a whole plasma gun from one beer can**, giving each noise the can makes a separate job: fizz became steam, a tonal flick became the "pew", and the opening, a smack and a flick became the shot layers ([Designing Sound](https://designingsound.org/2018/08/21/making-a-plasma-gun-from-a-beer-can/)) [Practitioner]. Overwatch's hit marker is a can opening played backwards ([Kotaku](https://kotaku.com/the-sound-of-a-hit-in-overwatch-is-made-by-beer-1778482754)) [Practitioner], and God of War Ragnarok's lightning started as cellophane, duct tape and a plasma ball ([A Sound Effect](https://www.asoundeffect.com/god-of-war-ragnarok-game-audio/)) [Practitioner]. Your other examples are less well covered: crumpled paper appears only in a hobbyist's Baldur's Gate 3 redesign ([GameDev.net](https://gamedev.net/blogs/entry/2298212-bg3-lightning-bolt-sound-redesign)) [Hobbyist], and no named practitioner was found using metal foil.

Existing tools stop short of this workflow. Weaponiser offers Onset, Body, Thump and Tail slots for up to 80 files ([Krotos](https://www.krotosaudio.com/Weaponiser/)) [Vendor], but each slot is filled from a library or the user's files, not derived from one recording. Audiokinetic's Impacter comes closest: it separates a recording's resonances from its residual, so one file's strike can excite another's body. It is limited to impact-type sounds, and mismatched pairs can ring ([Audiokinetic](https://blog.audiokinetic.com/impacter-launch-blog/)) [Vendor]. A long paper crumple falls outside that scope until something picks a hit out of it, and no page read describes a tool doing that automatically. This is absence of evidence: the manuals for Weaponiser, Krotos Studio and GameSynth were not read in full.

SFX Workbench already owns most of the ingredients: accents, modal resynthesis, morphs, onset and low-end alignment, and seeded variations. **What it lacks is packaging, plus a few DSP blocks.** Impactify should not become another layer sampler, effects rack or synth. AI audio-to-audio is also out, because it conflicts with the app's no-network, no-dependency rules.

The output should be a set. RPG spell packs are already sold in parts such as Cast, Shoot, Target Hit and Buffs ([Fab](https://www.fab.com/listings/946d81b2-cc43-4354-81ef-b14cda74690f)) [Vendor], and weapons are split into body, mechanics, tail and an optional low layer so that tails can change with the environment ([Splice](https://splice.com/blog/design-weapon-sound-video-games/)) [Practitioner]. A default export of three intensities with four takes each, as a mix plus stems, fits both habits [Proposal].

### Keep the crack at full speed and derive the rest

#### The impact skeleton

Designers agree on the parts of an impact and rarely publish numbers. The most useful timing comes from Randy Thom: a bright first attack, then **a second, lower attack one to three film frames later**, with the first faded out just before the second begins ([Sound Ideas](https://sound-ideas.com/blogs/sound-ideas/enhancing-sound-effects-by-slightly-offsetting-diverse-sound-elements)) [Practitioner]. Others offset layers by only a few milliseconds to avoid an oversized summed peak ([Splice](https://splice.com/blog/design-weapon-sound-video-games/)) [Practitioner]. The two views fit together if layers sharing a role align within about 5 ms while the low "second syllable" arrives late [Proposal].

| Part | Start | Band | Made from | Basis for timing and band |
|---|---|---|---|---|
| Suck or reverse swell (optional) | -700 to -150 ms | 300 Hz to 8 kHz | Reversed noise or tail | Structure [Practitioner], numbers [Proposal] |
| Silence gap (optional) | -60 to -20 ms | all | none | Structure [Practitioner], numbers [Proposal] |
| Crack | 0 | above 2 kHz | Source attack at 1x | Split points [Practitioner] |
| Body | 0 to 5 ms | 200 Hz to 2 kHz | Half-speed copy, resonator | Split points [Practitioner] |
| Low second hit | 33 to 125 ms | 40 to 120 Hz | Quarter-speed copy, tuned sub | Offset and band [Practitioner] |
| Debris | 80 to 300 ms | above 1 kHz | The source's own crackles | [Proposal] |
| Tail | from body decay | about 120 Hz up, darkening | The source's noise, extended | [Proposal] |

The split points come from Reuben Cornell ([Native Instruments](https://blog.native-instruments.com/5-quick-tips-for-epic-movie-trailer-impacts/)) and the low band from a gun-design chat log ([Game Audio Wikia](https://gameaudio.fandom.com/wiki/Gun_design_chatlog)). The suck-then-silence shape is documented in a Harry Potter duel ([Designing Sound](https://designingsound.org/2007/07/harry-potter-and-the-order-of-the-phoenix-exclusive-interview-with-sound-designer-andy-kennedy/)). No controlled test of the pre-hit silence was found.

#### The approaches, in signal order

**Pick the moment.** Score each onset by rise, early energy, crest factor, clean decay and clipping, then offer the top three to five as "Try another moment" [Proposal]. No published method exists for this, so the user must be able to overrule it. The current `analyzeStructure` merges transients closer than 50 ms, too coarse for paper, so the picker needs a finer detector.

**Split into three parts.** A two-stage median-filter split yields sines, transients and noise that add back up to the input. In its authors' listening test it matched or beat the older harmonic/percussive/residual method on every excerpt ([Fierro and Välimäki](https://arxiv.org/pdf/2210.14041v2)) [Study]. It costs **about 90 ms per second of audio** [Measured]. This is the most valuable new block, because every later step can then treat crack, ring and air differently.

**Make it big by varispeed.** Chuck Russom played 192 kHz recordings at half, quarter and eighth speed ([Designing Sound](https://designingsound.org/2010/04/15/chuck-russom-special-recording-dry-ice/)) [Practitioner]. The catch is bandwidth: a 44.1 kHz file slowed four times holds nothing above 5.5 kHz, so the top must be rebuilt with a parallel, high-passed, saturated copy ([Sound on Sound](https://www.soundonsound.com/sound-advice/q-how-can-restore-high-frequencies-when-pitch-shifting-samples-down)) [Technical author]. Slowed attacks also get longer, which is why the crack stays at 1x.

**Make it hit, within limits.** Punch has a tested definition: a model based on band-weighted transient loudness tracked listeners' scores at **r = .849** ([Fenton and Lee](https://pure.hud.ac.uk/en/publications/a-perceptual-model-of-punch-based-on-weighted-transient-loudness/)) [Study, abstract only]. That supports lifting the first 30 to 100 ms per band over saturating the whole file. A minimum-phase click made from the source's smoothed attack spectrum can sharpen dull sources, but use little of it: adding one at a quarter of the energy raised the peak by about 14 dB [Measured]. Finish with antialiased saturation (about 4 ms per second of audio [Measured]) and a true-peak ceiling.

**Grow the tail from the source.** Noise morphing holds the noise part's spectral shape and refills it with fresh noise. It scored best in nearly all cases at 2x to 8x stretch with 13 listeners ([Moliner et al.](https://arxiv.org/html/2312.14586v1)) [Study]. One function then covers freeze, blur and long tails, and a new seed gives a new take. A feedback delay network adds large spaces and metallic shells; it took 20 ms for a 3 s tail [Measured].

**Hide the source by changing its timing.** Listeners identify an action (scrape, roll, hit) more reliably than its material ([Lemaitre and Heller](https://kilthub.cmu.edu/articles/journal_contribution/Auditory_perception_of_material_is_fragile_while_action_is_strikingly_robust_/6613628)) [Study, abstract only]. A torn sheet will therefore go on sounding torn through any filter until its envelope changes [Proposal].

Guard rails matter as much as methods. Thom warns that many simultaneous sounds mask each other and that stacking the subwoofer channel defeats it ([Sound Ideas](https://sound-ideas.com/blogs/sound-ideas/avoiding-spectral-logjams)) [Practitioner]. The engine should let one layer own the band below 120 Hz, let one own the first 20 ms above 2 kHz, and cap audible parts at about six [Proposal].

### Attack and defense are a hypothesis, not a finding

**No study comparing attack with defense sounds was found, nor any study of block, parry or shield sounds.** Named designers gave no recipes for shield break, absorb, heal or critical hits, and no pitch or duration values separating a block from a parry. Among the tools read, none offers the pair. That makes this Impactify's clearest difference and its least supported part.

Three neighbouring results give the design a footing. Threat is well studied: amplitude modulation at 30 to 150 Hz ("roughness") tracks how frightening screams are, and adding it made instrument sounds more alarming ([Arnal et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC4562283)) [Study]. Structure is documented: Ghost of Yotei plays an attacker sound and a receiver sound together ([A Sound Effect](https://www.asoundeffect.com/ghost-of-yotei-game-audio/)), and For Honor adds layers that signal a full or weak block ([A Sound Effect](https://www.asoundeffect.com/for-honor-sound)) [Practitioner]. Players also learn meaning by pairing: after ten one-minute rounds, sounds tied to failure were rated more negative, though sounds tied to success did not gain ([Lieck and Eerola](https://escholarship.org/content/qt3np0w5p3/qt3np0w5p3.pdf)) [Study]. Consistency across a set may therefore count for more than any single cue.

So treat Role as an outcome on a shared skeleton, built from the same moment and seed. Everything in this table is a **[Proposal]**.

| Role | Attack edge | Body | Low end | Tail |
|---|---|---|---|---|
| **Attack: hit** | Full crack | Short, broadband, optional roughness near 70 Hz | Late second hit | Debris, wide |
| **Attack: critical** | Doubled crack after a short gap | One size step larger | Stronger second hit | Longer, bright ring 20 to 40 ms late |
| **Defense: block** | Dulled, low-pass 4 to 8 kHz | Dominant, dense, damped | Tight, no late second hit | Very short |
| **Defense: parry** | Sharp and thin | High-passed near 300 Hz | Little | Clear ring 0.4 to 1 s, gliding up |
| **Defense: absorb** | Swallowed, 5 to 20 ms fade-in | Low-pass closing over 200 ms | Soft pulse | Reversed noise, almost no debris |
| **Defense: shield hit** | Softened | Resonator on the shield's note | Light | Slow ripple, 6 to 14 Hz |
| **Defense: shield break** | Double crack | Same resonator, pitch falling | Strong | Source-made shards, 0.5 to 1.5 s |

The notes conflict on blocks. One recipe gives them a tuned 0.3 to 0.8 s ring; another makes them dense and damped. This report picks damped, because a ringing block would sit too close to a parry, and the late low hit goes because force should appear to stop. Shield hit and break share one resonant pitch so they read as one object.

The gate is a blind test with five to ten real recordings: play the variants and ask "which one is the block?" If listeners cannot tell, the labels should not ship.

### Two choices and four knobs carry the first screen

There is no standard vocabulary to copy. Physical words explain themselves best: Impacter uses Mass, Velocity, Position and Roughness ([Audiokinetic](https://blog.audiokinetic.com/impacter-launch-blog/)) [Vendor]. The warning case is AudioTexture, where one reviewer heard no clear link between its Energy, Noisiness and Brightness controls and the result ([KVR](https://kvraudio.com/product/audiotexture-by-le-sound)), a single opinion but a useful test. Each knob should move several parameters and stay audible across its range.

| Control | What it moves | Support |
|---|---|---|
| **Style** (Weapon, Blunt, Fire, Ice, Lightning, Arcane...) | Texture, tonality, tail; never the timing | [Practitioner] for fire, ice and lightning sources; [Proposal] for the rest |
| **Role** (the table above) | Several features at once | [Proposal] |
| **Size** | Speed layers, spectral balance, low end, slightly longer decay | [Study] for level and brightness |
| **Force** | Attack lift, brightness, drive, amount of debris; material decay unchanged | Partly [Study] |
| **Tail** | Game (cut near 300 to 600 ms) to Cinematic (1 to 3 s) | [Proposal] |
| **Original** | How much of the untouched recording stays audible | [Proposal], indirect [Study] |

Size needs care. Listeners judged dropped balls very accurately, and level was the best acoustic predictor, followed by spectral centroid ([Grassi](https://doi.org/10.3758/bf03206491)) [Study]. **Loudness matching removes that level cue**, so Size must also work through spectrum and decay, and exports should keep relative levels within a set by default. Force is not one acoustic feature: people seem to infer the material first, then the force ([Traer and McDermott](https://cbmm.mit.edu/node/3576)) [Study, abstract only]. Leaving the material's decay alone keeps it the same object hit harder.

Original is the way back when processing goes too far. In a preprint with 18 raters, library recordings beat designs that included procedural sounds ([arXiv](https://arxiv.org/html/2605.31082)) [Study], a reason to keep real material in the mix.

Four more belong under "More": Distance, Danger (30 to 150 Hz roughness), Weight delay (tight to wide) and Magic (natural to rule-breaking decay). Distance has strong study support, but engines often handle it at runtime, so it serves better as a near/far export; that is a judgement call. Danger needs a small addition, since the app's tremolo stops at 60 Hz. No listening study of what makes a sound "magical" was found, so Magic is craft opinion.

Around the knobs, the user needs Try another moment, New take, a lock per control and undo. Two sliders are easier to label and to use at 400 px than an XY pad. Do not promise fine material control: listeners separate metal and glass from wood and plastic almost perfectly, then confuse materials within each pair ([Giordano and McAdams](https://doi.org/10.1121/1.2149839)) [Study].

### Build the simple version first, then earn each addition

| Step | Build | Reuses | New | Check before moving on |
|---|---|---|---|---|
| **1. Instant hit** | Moment picker, speed stack, late low hit, Size, Force, Tail, Original, finishing | `varispeed`, `alignHits`, `layerMix`, accents, `transient` | Finer onset scoring, band ownership, antialiased saturation, true peak | On real paper, can and foil recordings, does it beat the best existing Weapons preset? |
| **2. Split and tail** | Sines/transients/noise split, source-coloured tail, per-part shaping | STFT, random-phase smear | Split, noise morphing | Does the split version win blind against step 1? |
| **3. Defense set** | Role variants, light/medium/heavy, takes, stems, ZIP | `resonateMono`, `soundKey`, naming pattern | Sines glide, swallowed attack, short delay network | "Which one is the block?" |
| **4. Spells** | Elements; Cast, Impact and Tail files | Textures, morphs, dispersion | Frequency shifter, group-delay chirps | Do listeners name the element? |

Step 1 ships something useful without the riskiest DSP and provides the baseline for judging the rest. True peak, spectral freeze, attack/tail export and Web Worker processing are already on your roadmap, so this work pays for itself outside the module. A worker becomes worthwhile at step 2: one split stage takes about 0.45 s for a 10 s recording [Measured], and the app has none today. Modules may import `src/dsp` directly, but the host will need small additions, such as sending stems to the layer stack.

Takes should differ by more than pitch. The Variations tab randomises pitch, length, level, tone, offset and reversal; Impactify can also change the picked moment and the tail seed. A random velvet-noise filter clearly beat repeating one sample but **was not significantly better than a random ten-band EQ** ([Fagerström et al.](https://acris.aalto.fi/ws/portalfiles/portal/67780224/DAFx20in21_paper_22.pdf)) [Study], so use the EQ.

For delivery, keep the source's rate and depth, hold true peak at or below -1 dBTP ([Sony ASWG-R001, third-party copy](http://gameaudiopodcast.com/ASWG-R001.pdf)) [Standard], and offer Momentary Max matching, which Audiokinetic recommends for explosions, weapons and spells ([Audiokinetic](https://www.audiokinetic.com/en/blog/wwise-hdr-overview-and-best-practices-for-game-mixing)) [Vendor]. Do not label a one-shot "-24 LUFS": that figure applies to a whole game mix. Export any swell separately, because baking it in delays the hit. Show one status line per file, "Ready" or the single worst problem.

#### Three experiments worth running beside the main path

These are the best candidates for an approach of your own; all are [Proposal]. **Fused crumple:** align the 8 to 30 strongest crackles within 0 to 6 ms and scatter the rest as debris, which should keep paper's identity better than slowing one crackle. **Self-impulse:** use 10 to 30 ms of the source as the convolution body for the sub and noise layers. **Mosaicing:** rebuild a fire or ice texture from grains of the user's recording; a banded version took 0.3 s for a 2 s target and a 10 s source [Measured]. The first two are cheap enough to try during step 1.

#### What remains unknown

No study tests designed game impacts directly; the size and material evidence comes from balls, plates and bars. No practitioner published level relations between layers, so those defaults need tuning, ideally by measuring reference impacts. No standard exists for effect length or variation count: four takes rests on one practitioner's worked example. All timings come from Node on synthetic sounds, and nobody has yet listened to any of these recipes.

The patent check was a technical reading, not legal advice. Avoid the allpass peak-minimising search in [US 11,881,829](https://patents.google.com/patent/US11881829B2/en) and machine-learned variation as in [US 12,420,192](https://patents.google.com/patent/US12420192). No targeted search covered the split, noise morphing or mosaicing. The FDN Toolbox is GPL-3.0, so work from the paper and copy none of its code.

### Conclusion

The hard part of Impactify is choosing, not processing. The app can already make most of these sounds in the hands of someone who knows which moment to cut, which copy to slow and which layer to delay. Encoding those decisions is the product, and it is also where published evidence runs out, so your ear and a few blind tests will decide more than another round of reading.

That points to an unusual first task: before writing DSP, record ten short sources (paper, can, foil and a few controls) and build three impacts by hand in the current app. If the skeleton above works by hand, step 1 is mostly automation. If it fails, you will know which assumption broke before any code depends on it.
