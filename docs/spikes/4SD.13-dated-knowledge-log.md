# 4SD.13 and 6SL.20 log

Decisions made with Jason on 2026-11-28 while building dated knowledge between every pair of bands (4SD.13) and the standing read from it (6SL.20). Spike sources: 2DS.1 decisions 2k, 2s, 2v and 2w; the Standing section of the 6SL.6 log.

## Records

- A band keeps records of peoples as it believes them to be, each with its own id, and never of bands as they are. Dated sightings join a record; its regard is filed against it. So when A takes the Ulmar for the Cor, a gift from the Ulmar lands on A's Cor record. Chosen over keying records and regard by true band id, which would leave regard impossible to misdirect and so overrule 2v in practice.
- A sighting holds the step range it was seen over, a copy of the customs, the name heard, the size tier, the seat and the true band id. The true id is provenance only: the scholars and the truth toggle (M5) will read it, and so does finding where a band filed its last sighting of someone. Recognition never reads it.
- The six founding bands start with a record of each other, seen at step 0 on their starting tiles with the ancestral customs.

## Sightings

- Every band sees in full every band at contact 0.5 or above (distance 2 on open land, or adjacent across a mountain) and files what it sees as each step ends. Nearer than that a band keeps truthful knowledge. Farther, a band is still a neighbour (its customs pull, storylets see it) but its picture stays as last seen. Any contact at all was tried first and dropped: a band three tiles off learnt all seventeen customs every step, so belief always equalled truth for every neighbour. Partial sightings below 0.5 are a later task.
- The same picture seen on the next step stretches the last sighting. A changed picture, or a meeting after time apart, is a new dated sighting.
- Sightings run after every band's food and ladders and before snapshots and deaths. A band's outcome no longer depends on its place in the list; a band dying this step is seen in its final step; a snapshot's standing reads this step's sightings.

## Recognition

- Name first, customs second. A people giving a name the band knows is that people, whatever its customs. A people giving an unknown name is judged by resemblance (bandSimilarity): close is a known people under a new name, partial is a new record of their kin, poor is a new record of strangers. Chosen over adding name and customs into one score.
- A record recognised by name this step cannot also be claimed by resemblance: two peoples standing side by side are visibly not one.
- Inside the resemblance pass, matching is one to one, strongest match first. Two peoples with unknown names that both resemble the Cor record cannot both be filed as the Cor in the same step; the weaker falls to its next close record, or to a new record.
- A split seen is known: every band that sees the parent (contact 0.5 or above) as it splits takes a record of the daughter, as kin of its record of the parent. A daughter of a split nobody saw is learnt only by meeting it. If only the daughter comes into contact, it can be taken for its parent's people under a new name. This is the mistaken identity that happens before names drift: about 42 runs in 100 on 100 passive seeded runs.
- Names never change yet (genName sets one at birth), so splits nobody saw are the only source of mistaken identity. Name drift by sound change is 4SD.21 (bring in the-tongue's engine) and 4SD.22 (names drift).

## Correction

- A record is corrected when a people is heard by an older name it holds: the sightings filed since under other names were someone else, so they move, with the deeds earned under them, to a new record filed as kin of the old one. The move is logged for the notebook. Chosen over a resemblance margin, which split a band's own record when it drifted away and back.
- Hearing an old name again is the only correction built. Others are open: a third band's report, seeing a split happen, a storylet answer such as sending for their tale.

## Splits

- A daughter inherits its parent's records and deeds, and so its parent's regard for other bands. It takes a record of its parent marked as such, and the parent takes a record of the daughter.
- A split over a philosophical difference (a schism or a quarrel) may break that inheritance and the parent bonus. The reason for the split decides, so it belongs to the split ladders (6SL.10, noted there).

## Standing

- Regard is derived on read from one record: the deeds filed against it, plus size beside the regarder, parentage and likeness, all as the record's latest sighting shows them. Nothing passive is stored. Chosen over drifting a stored value each step and over seeding it once at first contact.
- A band's standing is the regard of every living band whose latest sighting of it is filed under one of its records. A band that has never seen it is left out. The aggregate is the mean, derived on read.
- A storylet answer moves the named bands' regard for the band that answered: each named band files a deed against the record it takes the answerer to be. A band that has never seen the answerer holds no regard for it and files nothing, because `contacts` reaches bands below `SIGHT_CONTACT` (0.5) and a deed never grants a sighting. A deed dated the step a misfiled sighting was first taken stays with the real people on correction, since a step's answers come before its sightings. Chosen over the first implementation, which moved the answerer's regard for the bands it named. A band cannot name itself.
- The figures are TUNING: 1 per size tier, 2 for the parent, 4 per unit of likeness around a midpoint of 0.5. Zero reads as indifference, so peoples who scattered together start at about +2 and strangers slightly below zero. Chosen over a midpoint of 1, which would count every difference against regard and put nearly every band below zero after the first drift. The midpoint is a constant offset, so comparisons between bands (the prestige gradient, 4SD.5) do not depend on it; fixed thresholds such as a shunned line do.
- Nothing reads or writes standing in play yet. The figures set what 4SD.5, 6SL.17 and 6SL.19 will find.

## Readers

- The kin cards follow the player's band's beliefs: one card per record, with the name last heard, older names, kin of whom, the customs as last seen and where. A mistaken identity shows as the band believes it. Chosen over cards for the real bands, which gave the player the truth their band does not know. The trait rows count kin from the same records.
- `stale` holds on the step a recognised neighbour is met again after more than so many steps apart, or a people is first met and filed as kin of a people last seen longer ago than that. `strangers-who-were-kin` fires in about 32 runs in 100. On main it fired in 91, because the player's picture of a band never seen from 0.5 or closer stayed at the ancestral customs from step 0.
- A storylet's `known` reads the player's last sighting of a neighbour. With sightings at 0.5 and above, a neighbour at 0.2 can be believed to keep what it gave up: `kin-keep-the-old-way` fires in about 40 runs in 100 (36 on main).
- The map follows the player's band's knowledge: each people it knows of is drawn where it was last seen, by its record's colour and its last-heard initial, faded when out of sight. Chosen over the map as truth, which drew every living band at any range and gave mistaken identities away. A colour names a record, never the band behind it.

## Schema

- SCHEMA_VERSION 11: a culture carries its knowledge, and `known`, `knownEra` and the condition's stored standing are gone. Older saves are discarded.
