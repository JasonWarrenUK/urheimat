# Changelog

All notable changes to Urheimat are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html) while it stays on 0.x.

## [Unreleased]

## [0.11.0] - 2026-12-01

### Breaking

- Runs saved under the previous schema no longer load; start a new game after updating. The save schema is now version 11, because each band now keeps its own dated records of the peoples it has met, and standing is worked out from those records instead of stored.
- A storylet consequence that writes standing can no longer name the answering band itself.

### Added

- Bands remember each other. Each band keeps a record of every people it has seen, with dated sightings of their name, customs, size and seat. A new meeting is judged by name first and customs second: a known name is that people, and an unknown one is taken as the same people renamed, their kin or strangers.
- Bands can mistake one people for another. The daughter of a split nobody saw can be taken for her parent's people until the parent is heard by name again; the band then corrects its records and the notebook logs the refiling.
- A band sees another in full only at close range: two tiles on open land, or next door across a mountain. Farther off it still feels the neighbour's customs, but its picture stays as last seen.
- Standing is each band's regard for another, worked out from its records: size, parentage, likeness and the deeds of storylet answers. A storylet answer now moves the named bands' regard for the band that answered; a band that has never seen the answerer holds no regard for it.

### Changed

- The map draws each people your band knows of where it was last seen, faded when out of sight, instead of every living band at its true seat. Peoples keep one colour across the map and the kin cards.
- Kin cards, trait rows and the peoples counter show what your band believes. The counter reads peoples known and counts only the peoples your band has records of.
- The chronicle tells another band's moves, splits, deaths and custom changes only when your band can see it, so a mistaken identity is not given away. Once your band is gone it tells the world as it is.
- A situation about strangers who were kin now comes up on a reunion after time apart, or on a first meeting with kin of a people long unseen, rather than whenever any distant picture was old.
- A kin card out of sight gives the era it was last seen once, in its heading.
- On a phone, the situations scroll inside the action bar so the panel above keeps most of the screen.

## [0.10.0] - 2026-10-16

### Breaking

- Runs saved under the previous schema no longer load; start a new game after updating. The save schema is now version 10, because every band's history now carries where it stood and what it practised.

### Added

- Band history records places and customs. At the end of each step every band's record holds its seat, the customs it practised and the customs it lacked, beside the condition strands, so the notebook can tell a route and a custom over time rather than the final state only.
- Every change to a custom is a dated event: which part moved, what it held before and what it holds now. A custom lost or regained is dated the same way. Setting a part to what it already holds leaves no event.
- Two readers over the history: the seat a band held at a given step, and the steps at which its customs differed from the step before.
- Integration tests for the save, load, list and delete helpers, run against a real MongoDB started in memory. `compose.yaml` now pins `mongo:8.3.11`, the same version the tests run on; recreate your local container once with `bun run db:up`.

### Changed

- The status bar no longer counts strained ways of life. Strain is shown only per custom, on each custom's own fit line.
- `scripts/evidence/pacing.ts` no longer reports a parts-straining column.

## [0.9.0] - 2026-10-15

### Breaking

- Runs saved under the previous schema no longer load; start a new game after updating. The save schema is now version 9. Prosperity is gone: a band's condition is now several strands (headcount, stores, health, spirits and regard from other bands). A storylet reads and writes those in place of the old prosperity score.

### Added

- Condition strands. A band is its headcount, its stores, its health and its spirits. None is shown as a number; the screen speaks in a line of prose only when something stands out.
- Food from the land. Each way of living feeds a different number of people per square kilometre, and a band works as many tiles as its numbers need. Foragers and herders range afresh each step; hoe and plough farmers hold fields and give them up after several unneeded steps. Neighbours share land and wear it down.
- Tile pools. Soil, pasture, game, fish and wild plants live on each tile, are drawn down by work and regrow when left alone. Game and fish breed, so a near-empty pool recovers slowly. A band that moves leaves its tile to recover.
- Births and deaths counted separately, with chance that matters more the smaller the band is, so small bands can die out by luck. Customs reach both through a short table of sourced effects.
- Ladders. Hunger climbs situations towards a band's end in place of a hidden score reaching zero; famine is the first route. Each answer eases, refuses or resolves the route it names; refusing the last tier ends the band.
- A stored surplus. A band banks what it does not eat, up to a cap set by how well its food keeps and how settled it is, and spends it first in a lean step.
- Bands start from the people before the scattering: they share a fraction of what the home tile could feed with the ancestral customs, so the start follows from the customs.
- An evidence script, `scripts/evidence/condition.ts`, measuring how bands feed and survive, with controlled comparisons.

### Changed

- The status bar no longer shows a prosperity bar; it shows a prose line only when food, health, spirits or numbers stand out. A move no longer claims to cost prosperity; it leaves the stores behind.
- Plough crops pull a band towards large herds, since a plough needs animals to draw it.
- Every seeded result changes, so the drift baseline is re-captured.

### Fixed

- A band that has ended no longer shows condition prose beside "Your people are gone."

## [0.8.0] - 2026-10-11

### Breaking

- Runs saved under the previous schema no longer load; start a new game after updating. The save schema is now version 6: a band carries the pulls building on its customs, the values it has lost and the lands it has lived on, and a situation may surface a pressure instead of a storylet.

### Added

- Pressures. Random drift is gone for every band: every change to a custom now comes from a pull that was put to someone. The land under the seat, each band in contact, the band's memory of a value it lost, lands it lived on before, what feeds it and the land's preference for a part being empty each pull on the customs; pulls build over steps and surface as situations when they reach the band's hold, at most three a step beside the storylets.
- Answers written per kind of pull. Letting it lie does what the fiction makes likely: the land and a neighbour win, a memory fades. Holding fast delays the pull, which returns at half strength while its source persists. Where a close compromise exists, a third course keeps the meaning and changes the means under the land's pull, or takes a neighbour's way for your own reason.
- Set-valued customs change by adding, dropping or swapping a member; a full set swaps out the member the land likes least.
- Bands you are not playing feel the same pulls and let every one lie; their changes appear in your chronicle while you are in contact, with the cause named.
- Descent follows livelihood: large herds and the plough pull towards the father's line, the husband's kin and the eldest or youngest heir, hoe crops and women's labour towards the mother's line and the wife's kin. The desert pulls the greatest power towards being unwed, and the desert, steppe and marsh a holy place towards having no image.
- A storylet can read a live pressure on a custom.
- An evidence script, `scripts/evidence/pressures.ts`, measuring pressures per step by source and the rate of change per band.

### Changed

- Descent's parts no longer carry terrain affinities; the land reaches them through livelihood.
- A band changes about two parts a step, each one seen, where it changed about five silently before.

## [0.7.0] - 2026-10-11

### Added

- Thirty storylets, the first batch: successions (an old leader lingering, a kinsman taking over, the old families, a sister's child inheriting, heirs contesting the seat), the customs themselves (an unpaid blood-price, wives quarrelling over heirs, an ordeal drowning the innocent, a feud, an oath-breaker), contact and arrivals (kin who kept the old way, strangers who were kin, the marsh taking the dead, no wood for the pyre, the river taking the fields) and wider dilemmas (a sea god far from the sea, no wine on this land, a rite without a priest, raiders coming home, a generation that never saw the first homeland, strangers eating the band out, a kind of person without a name, brothers sharing a wife, a poet dying half-taught, two powers at one hearth). Every answer changes something: prosperity, a custom, the reign or what comes next; letting a situation lie has consequences of its own.
- At most two situations a step, drawn at random from the storylets whose conditions hold; a follow-up that an answer raised always fires.
- A storylet can read what a neighbour practises, either as your band believes it to be from its dated knowledge or as it now is, so a band can be wrong about its kin; it can also test how old that knowledge is, and whether the leader is a kinsman of no tracked line.
- An answer can end the current reign and let the band's descent rule choose the next leader.
- An evidence script, `scripts/evidence/storylet-density.ts`, measuring situations per step over passive runs; the batch is sized against it.

### Changed

- Storylets are evaluated for the step about to begin, so a situation's text names the leader who will face it.
- The roadmap splits the storylet corpus into this batch and a second behind the pressure system.

## [0.6.0] - 2026-10-10

### Breaking

- Runs saved under the previous schema no longer load; start a new game after updating. The save schema is now version 5: a band may lack customs, and the run carries its events, its story and the storylets raised for the next step.

### Added

- Storylets. A storylet is data: when it may fire, what it says, the answers it offers and what each answer does. At the end of a step the answers you gave to the last step's situations take effect before the world moves; then every storylet is checked against your band and the ones whose conditions hold become the coming step's situations. Letting a situation lie can have consequences of its own. A storylet may fire once per run, cool down for a number of steps or fire only when another storylet raises it.
- One condition language, which will also gate writing and territory: a custom holding a value about a tag or carrying a reading, whether the band still keeps a custom, the year, the land, prosperity, the leader's age and generation, contact with neighbours, what happened this step (a succession, a move, a split, a death) and what the engine itself has already raised and been told.
- Consequences an answer can carry: a chronicle line, a change in prosperity, setting a part of a custom to a value, losing or regaining a custom and raising a storylet next step.
- A band can lack a custom. Its values stay as a dormant memory, so regaining it restores what the band had; the customs tab shows "No longer kept".
- Three storylets to begin with: a young leader whose elders mutter, elders who keep the daily rite from the leader, and strangers at the ford for a band that bars them. The corpus proper is a later task.
- A decisions log for the engine, `docs/spikes/6SL.5-storylet-engine-log.md`.

## [0.5.0] - 2026-10-10

### Breaking

- Runs saved under the previous schema no longer load; start a new game after updating. The save schema is now version 4: every band carries its leading family and leader, and a run is fifteen steps.
- The order menu and the action budget are gone. A step takes a move and an answer per situation; hold, reform, teach, consolidate and the daughter-band order no longer exist, and the reform picker and teach picker with them.

### Added

- The world moves in fixed 25-year steps, and a run is fifteen of them. The header shows the year and the step; the chronicle is dated by year.
- Every band is led by a person from a family whose lives are drawn at birth: a child at 18, more with halving odds while under 45, death between 36 and 75. When a leader dies the band's own descent custom decides who follows (the leader's children or a sibling's; eldest or youngest first), with a kinsman of no tracked line as the fallback. A daughter band is founded by a child of the leader who is not the heir. The header names your leader with their age and generation since the scattering, and the chronicle records your band's deaths and successions.
- The step screen: one button lets twenty-five years pass, migrate is the one act you can start yourself, and a place for situations and their answers stands ready with "let it lie" always offered. Nothing raises a situation yet; that is the pressure and storylet work on the roadmap.
- A log of the decisions behind the step and the leaders, `docs/spikes/6SL.1-2-world-step-log.md`.

### Changed

- The README is in two halves, what the game is today and what it is going to be, with the redesign marked as intent; the first half describes the step, the leaders and the missing menu.
- The intro states the facts of the run (fifteen steps, no actions); its rewrite is still to come.
- The site has a favicon.

## [0.4.0] - 2026-10-10

### Breaking

- Runs saved under the previous schema no longer load; start a new game after updating. The save schema is now version 3: a culture's traits hold a list of values per part rather than one.
- Where the dead go is no longer a custom of its own; its destinations, judgement and rebirth live as readings on the funeral acts. The sacred drink is now the sacred substance. Every custom after the founding tale sits at a new position, so anything that addressed a custom by number must address it by id.
- Only strain in how a band is fed moves prosperity now; strain in belief customs is recorded and costs nothing until the situation system carries it.

### Added

- Every custom in the corpus is described: ids, land affinities in named levels, what each value is about and a full grid of what a people may believe it does. Sixteen customs joined the funeral; 94 parts in all.
- A part can hold a set of values: a rite names who takes part round by round, the greatest power may have two consorts or none, and a killer may be cleansed by fire and water or never at all. An empty set is how a custom says nothing, so there are no "none" values left.
- A custom can shadow another: sacrifice hides behind the sacred substance when the feast is the meal, and the daily cult hides behind the greatest power while its figure is read as that power. Either custom moving away from the match brings the hidden one back.
- Two new customs: how a band is fed (up to three sources, each worked by someone) and the kinds of people a band recognises. Descent, residence and the rites of passage draw on them.
- The greatest power gains five domains (moon, master of beasts, river, wind, death); the sacred substance gains fungus and meat; sacrifice gains a share axis and the first harvest; the founding tale, who rules, the oath, the stranger at the door, marriage and justice are each split where a value bundled two ideas.
- A reading can depend on who else takes part: binding the takers to the chief means nothing if the chief drinks alone.
- The default lens is chosen rather than guessed: `corpus-fit --web` measures each part's values as a web, and the near-neighbour rule is the part's spanning tree plus every pair scoring at least 600, which gives one connected web in every part.
- A tagging log, `docs/spikes/4SD.16-tagging-log.md`, recording every decision and the historical sources consulted.

### Fixed

- The game header shows strain in how the band is fed (the number that moves prosperity) and says how many customs strain too.
- The stranger at the door no longer needs a special case in its rendering: nothing passes and no span runs for a stranger turned away.
- Custom retention bonuses are read from tags rather than display names, so renaming a value cannot silently drop them.

## [0.3.0] - 2026-10-07

### Breaking

- Runs saved under the previous schema no longer load; start a new game after updating. The save schema is now version 2.
- Treatment of the dead is now 18 parts rather than 3, so the part count across the corpus is 62 and the reconstruction score's maximum is no longer twice that count: only parts the ancestral people had are scored.
- Terrain affinity on a value is written in five named levels (strong, favours, allows, resists, excludes) instead of numbers.

### Added

- Customs carry meaning: every value can hold tags for what it is about, what a people believes it does and what physically happens to the remains, written in a shared vocabulary of nouns and verbs with families (`beyond/sky`, `homeland/split`) and an opposites list.
- Similarity between values of the same part, scored through a lens per cause of change and stored as integer tables, so seeded runs stay deterministic. One default lens ships; the land's pull in drift now favours values near the current one.
- Customs can run in stages with material flowing through them: a funeral may burn, then bury the ash in an urn, then keep nothing. Parts that cannot apply lie dormant (ash has no posture) and values that cannot be held are never offered (an urn takes ash or dust, never a body).
- Treatment of the dead rebuilt as three stages of six axes (act, place, vessel, goods, orientation, posture) and fully described: twelve acts from burning to defleshing, ten places, seven vessels, four rules for grave goods, twelve orientations and seven postures.
- An evidence script, `scripts/evidence/corpus-fit.ts`, measuring whether the corpus is big enough: unique runs, density, spread and whether kin feel alike, with a `--sweep` mode for comparing lens settings.
- Design spike reports for the gameplay loop (2DS.1) and the scholars' notebook (2DS.3), and the roadmap rebuilt around their decisions.

### Fixed

- The scholars' notebook no longer shows phantom stages for parts of a funeral the ancestral people never had.
- The reform picker no longer offers values the land resists as if a neighbour practised them.
- The strain line and the kin cards count only the parts a band actually has.

## [0.2.0] - 2026-09-18

### Added

- Sign in with GitHub, with sign-in and sign-out in the interface.
- Saved runs and scores belong to the signed-in player; the server routes refuse access to anyone else's.

### Fixed

- A failed session lookup falls back to an anonymous session instead of erroring.
- The Vercel functions run on Node rather than Bun.

## [0.1.0] - 2026-09-17

### Breaking

- The random number generator exposes its counter state, so a saved run can resume exactly where it left off. Earlier saves carry no such state.

### Added

- The game, scaffolded from the original single-file prototype, with the project theme applied.
- A MongoDB data layer for runs and scores, with helpers to serialise and restore a game state.
- A local MongoDB via Docker Compose for development.

### Fixed

- Listing runs degrades gracefully on a malformed document instead of failing the whole list.
- Index setup retries after a transient database failure.
- The local Mongo container binds to loopback only.

[Unreleased]: https://github.com/JasonWarrenUK/urheimat/compare/v0.11.0...HEAD
[0.11.0]: https://github.com/JasonWarrenUK/urheimat/compare/v0.10.0...v0.11.0
[0.10.0]: https://github.com/JasonWarrenUK/urheimat/compare/v0.9.0...v0.10.0
[0.9.0]: https://github.com/JasonWarrenUK/urheimat/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/JasonWarrenUK/urheimat/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/JasonWarrenUK/urheimat/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/JasonWarrenUK/urheimat/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/JasonWarrenUK/urheimat/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/JasonWarrenUK/urheimat/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/JasonWarrenUK/urheimat/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/JasonWarrenUK/urheimat/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/JasonWarrenUK/urheimat/releases/tag/v0.1.0
