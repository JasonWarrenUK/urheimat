import { describe, expect, it } from 'vitest';
import * as fixtures from '../../../tests/fixtures/engine';
import type { Culture, CultureTraits, GameState } from '$lib/types';
import { numbersTier } from './condition';
import { begin, contact, defaultStep, endEra, newGame, seenByPlayer, startTiles } from './engine';
import { LIKENESS_MIDPOINT, LIKENESS_REGARD, NUMBERS_TIERS, PARENT_REGARD, RECOGNISE_CLOSE, RECOGNISE_PARTIAL, SIZE_REGARD } from './figures';
import { addDeed, inheritKnowledge, knownPeoples, lastSeen, latest, meet, recordOf, regard, reunion, sightAll, standingOf, witnessSplit } from './knowledge';
import { deserialiseState, serialiseState, SCHEMA_VERSION } from './serialise';
import { bandSimilarity } from './similarity';
import { SLOTS } from './slots';
import { apply } from './storylets';

// Dated knowledge (4SD.13) and the standing derived from it (6SL.20): name first, customs second,
// records of peoples as a band believes them to be, and regard derived on read.

function fresh(seed = fixtures.seed): GameState {
	const st = newGame(seed);
	const t = startTiles(st);
	begin(st, t[0].x, t[0].y);
	return st;
}
const player = (st: GameState) => st.cultures[st.playerId as number];

// The traits with the first `n` customs moved one value along in every part: 1 still reads as the
// same people, 6 as kin and all 17 as strangers (asserted where it matters).
const shifted = (traits: CultureTraits, n: number): CultureTraits =>
	traits.map((fv, si) => (si < n ? fv.map((v, fi) => [((v[0] ?? 0) + 1) % SLOTS[si].features[fi].values.length]) : fv.map((v) => v.slice())));
const like = (a: Culture, b: Culture) => bandSimilarity(a.traits, b.traits) ?? 0;

describe('the scattering', () => {
	it('gives every founding band a named record of every other, seen at step 0', () => {
		const st = fresh();
		st.cultures.forEach((x) => {
			expect(x.knowledge.records).toHaveLength(st.cultures.length - 1);
			st.cultures
				.filter((y) => y !== x)
				.forEach((y) => {
					const r = recordOf(x, y.id)!;
					expect(latest(r)).toMatchObject({ name: y.name, from: 0, to: 0 });
				});
		});
	});
});

describe('recognition: name first, customs second', () => {
	it('recognises a known name however far the customs have moved', () => {
		const st = fresh(),
			a = player(st),
			b = st.cultures[1];
		const before = recordOf(a, b.id)!;
		b.traits = shifted(b.traits, 17);
		expect(like(a, b)).toBeLessThan(RECOGNISE_PARTIAL);
		st.era = 2;
		expect(meet(st, a, [b]).get(b.id)).toBe(before);
		expect(before.sightings).toHaveLength(2);
	});

	it('takes an unknown name with close customs for a known people renamed', () => {
		const st = fresh(),
			a = player(st),
			b = st.cultures[1];
		b.name = 'Renamed';
		b.traits = shifted(b.traits, 1);
		expect(bandSimilarity(b.traits, st.ancestral)).toBeGreaterThanOrEqual(RECOGNISE_CLOSE);
		st.era = 2;
		const r = meet(st, a, [b]).get(b.id)!;
		// Every founding record holds the ancestral customs, so which known people it is taken for is
		// a tie; what matters is that it is taken for one, under its new name, and not filed anew.
		expect(r.sightings.map((s) => s.name).at(-1)).toBe('Renamed');
		expect(r.sightings).toHaveLength(2);
		expect(a.knowledge.records).toHaveLength(st.cultures.length - 1);
	});

	it('does not recognise a renamed band that has changed beyond close (2s): kin, or strangers', () => {
		const st = fresh(),
			a = player(st),
			b = st.cultures[1],
			c = st.cultures[2];
		b.name = 'Kinsfolk';
		b.traits = shifted(b.traits, 6);
		c.name = 'Strangers';
		c.traits = shifted(c.traits, 17);
		const kinLike = bandSimilarity(b.traits, st.ancestral)!,
			strangeLike = bandSimilarity(c.traits, st.ancestral)!;
		expect(kinLike).toBeLessThan(RECOGNISE_CLOSE);
		expect(kinLike).toBeGreaterThanOrEqual(RECOGNISE_PARTIAL);
		expect(strangeLike).toBeLessThan(RECOGNISE_PARTIAL);
		st.era = 6;
		const filed = meet(st, a, [b, c]);
		const kin = filed.get(b.id)!,
			strangers = filed.get(c.id)!;
		expect(kin.sightings).toHaveLength(1);
		expect(kin.kinOf).not.toBeNull();
		expect(strangers.sightings).toHaveLength(1);
		expect(strangers.kinOf).toBeNull();
	});

	it('never takes a band for a people recognised by name beside it', () => {
		const st = fresh(),
			a = player(st),
			b = st.cultures[1],
			d = st.cultures[2];
		// d now looks exactly like b and gives a name a has never heard.
		d.traits = b.traits.map((fv) => fv.map((v) => v.slice()));
		d.name = 'Lookalike';
		a.knowledge.records = a.knowledge.records.filter((r) => latest(r).band !== d.id);
		const rb = recordOf(a, b.id)!;
		latest(rb).traits = b.traits.map((fv) => fv.map((v) => v.slice()));
		st.era = 2;
		const filed = meet(st, a, [b, d]);
		expect(filed.get(b.id)).toBe(rb);
		expect(filed.get(d.id)).not.toBe(rb);
	});

	it('stretches the last sighting when nothing has changed, and dates a new one after time apart', () => {
		const st = fresh(),
			a = player(st),
			b = st.cultures[1];
		const r = recordOf(a, b.id)!;
		const picture = latest(r);
		// The scattering's sighting holds the ancestral customs; the band holds them still.
		st.era = 1;
		meet(st, a, [b]);
		expect(r.sightings).toHaveLength(1);
		expect(picture.to).toBe(1);
		st.era = 5;
		meet(st, a, [b]);
		expect(r.sightings).toHaveLength(2);
		expect(lastSeen(st, a, b.id).step).toBe(5);
	});
});

describe('seeing', () => {
	it('sees a band in full only at contact 0.5 or above; farther, its picture stays as last seen', () => {
		const st = fresh(),
			a = player(st),
			b = st.cultures[1];
		// Clear the map around both so no mountain or coast changes the contact.
		st.map.tiles = st.map.tiles.map((row) => row.map(() => 'steppe'));
		st.cultures.forEach((c) => (c.x = c.y = 0));
		a.x = 1;
		a.y = 1;
		b.x = 4;
		b.y = 1;
		expect(contact(st, a, b)).toBe(0.2);
		const r = recordOf(a, b.id)!;
		st.era = 2;
		sightAll(st);
		expect(latest(r).to).toBe(0);
		b.x = 3;
		expect(contact(st, a, b)).toBe(0.5);
		sightAll(st);
		expect(latest(r).to).toBe(2);
	});

	it('shows a band seen as the step ended and then gone that step as out of sight, never as in contact', () => {
		const st = fresh(),
			a = player(st),
			b = st.cultures[1],
			c = st.cultures[2];
		st.map.tiles = st.map.tiles.map((row) => row.map(() => 'steppe'));
		st.cultures.forEach((k) => (k.x = k.y = 0));
		a.x = 1;
		a.y = 1;
		b.x = 2;
		b.y = 1;
		c.x = 1;
		c.y = 2;
		st.era = 3;
		sightAll(st);
		// Sightings run before deaths, so b is seen in its final step and ends as that step closes.
		b.alive = false;
		st.era++;
		const view = (id: number) => knownPeoples(st, a).find((p) => p.record === recordOf(a, id)!.id)!;
		expect(view(b.id)).toMatchObject({ contact: null, step: 3 });
		expect(view(c.id).contact).toBe(1);
	});
});

describe('the chronicle', () => {
	it('tells another band\'s events only when the player\'s band sees it, and everything once it is gone', () => {
		const st = fresh(),
			a = player(st),
			b = st.cultures[1];
		st.map.tiles = st.map.tiles.map((row) => row.map(() => 'steppe'));
		st.cultures.forEach((c) => (c.x = c.y = 0));
		a.x = 1;
		a.y = 1;
		b.x = 4;
		b.y = 1;
		expect(seenByPlayer(st, a)).toBe(true);
		expect(seenByPlayer(st, b)).toBe(false);
		b.x = 3;
		expect(seenByPlayer(st, b)).toBe(true);
		b.x = 4;
		a.alive = false;
		expect(seenByPlayer(st, b)).toBe(true);
	});
});

describe('correction (2w)', () => {
	it('moves sightings taken for a people to a kin record when that people is heard by its old name', () => {
		const st = fresh(),
			a = player(st),
			b = st.cultures[1],
			c = st.cultures[2];
		// a knows b as it set out. c, under a new name and with b's customs, is taken for b renamed.
		a.knowledge.records = a.knowledge.records.filter((r) => latest(r).band !== c.id);
		const rb = recordOf(a, b.id)!;
		c.traits = b.traits.map((fv) => fv.map((v) => v.slice()));
		c.name = 'Impostors';
		st.era = 2;
		expect(meet(st, a, [c]).get(c.id)).toBe(rb);
		// A step's answers come before its sightings, so the first deed earned under c is a step later.
		st.era = 3;
		addDeed(st, a, c, 3);
		expect(rb.deeds).toHaveLength(1);
		// The real b is met again by its own name.
		st.era = 4;
		const filed = meet(st, a, [b]);
		expect(filed.get(b.id)).toBe(rb);
		expect(rb.sightings.every((s) => s.name === b.name)).toBe(true);
		expect(rb.deeds).toEqual([]);
		const moved = recordOf(a, c.id)!;
		expect(moved).not.toBe(rb);
		expect(moved.kinOf).toBe(rb.id);
		expect(moved.deeds).toEqual([{ step: 3, by: 3 }]);
		expect(a.knowledge.refiled).toEqual([{ step: 4, from: rb.id, to: moved.id, moved: 1 }]);
	});

	it('keeps a deed earned on the step the first misfiled sighting was taken with the real people', () => {
		const st = fresh(),
			a = player(st),
			b = st.cultures[1],
			c = st.cultures[2];
		a.knowledge.records = a.knowledge.records.filter((r) => latest(r).band !== c.id);
		const rb = recordOf(a, b.id)!;
		c.traits = b.traits.map((fv) => fv.map((v) => v.slice()));
		c.name = 'Impostors';
		// Step 2 as endEra runs it: the answer naming a first, then the sightings as the step ends.
		st.era = 2;
		addDeed(st, a, b, 5);
		expect(meet(st, a, [c]).get(c.id)).toBe(rb);
		st.era = 3;
		addDeed(st, a, c, 3);
		st.era = 4;
		meet(st, a, [b]);
		expect(rb.deeds).toEqual([{ step: 2, by: 5 }]);
		expect(recordOf(a, c.id)!.deeds).toEqual([{ step: 3, by: 3 }]);
	});
});

describe('splitting', () => {
	it('gives a daughter its parent\'s records and a parent record, and the parent a record of the daughter', () => {
		const st = fresh(),
			p = st.cultures[1],
			d = st.cultures[2];
		d.knowledge.records = [];
		inheritKnowledge(st, p, d);
		expect(d.knowledge.records.filter((r) => r.parent)).toHaveLength(1);
		expect(latest(recordOf(d, p.id)!).band).toBe(p.id);
		expect(recordOf(d, p.id)!.parent).toBe(true);
		expect(recordOf(p, d.id)).not.toBeNull();
		expect(d.knowledge.records).not.toBe(p.knowledge.records);
	});

	// The daughter of the Cor: a founder of the fixture renamed, its customs set to its parent's, and
	// every record of it dropped so it is new to everyone.
	function daughterOf(st: GameState, parent: Culture, d: Culture): void {
		d.name = 'Ulmar';
		d.traits = parent.traits.map((fv) => fv.map((v) => v.slice()));
		st.cultures.forEach((x) => (x.knowledge.records = x.knowledge.records.filter((r) => latest(r).band !== d.id)));
	}

	it('knows a split it sees: the daughter is kin of the parent and recognised by name after', () => {
		const st = fresh(),
			a = player(st),
			cor = st.cultures[1],
			d = st.cultures[2];
		daughterOf(st, cor, d);
		cor.x = a.x + 1;
		cor.y = a.y;
		witnessSplit(st, cor, d);
		const r = recordOf(a, d.id)!;
		expect(r.kinOf).toBe(recordOf(a, cor.id)!.id);
		st.era = 2;
		const filed = meet(st, a, [cor, d]);
		expect(filed.get(d.id)).toBe(r);
		expect(filed.get(cor.id)).toBe(recordOf(a, cor.id));
	});

	it('takes the daughter of an unseen split for its parent\'s people, until the parent comes back by name', () => {
		const st = fresh(),
			a = player(st),
			cor = st.cultures[1],
			d = st.cultures[2];
		const rc = recordOf(a, cor.id)!;
		daughterOf(st, cor, d);
		// Only the daughter comes into contact: a takes the Ulmar for the Cor under a new name.
		st.era = 5;
		expect(meet(st, a, [d]).get(d.id)).toBe(rc);
		expect(recordOf(a, cor.id)).toBeNull();
		expect(lastSeen(st, a, cor.id).step).toBe(0);
		// The kin cards show the belief: one people, the Cor, now calling themselves the Ulmar.
		const corName = rc.sightings[0].name;
		const views = knownPeoples(st, a);
		expect(views.filter((v) => v.name === 'Ulmar')).toEqual([expect.objectContaining({ record: rc.id, formerNames: [corName], kinOf: null })]);
		expect(views.some((v) => v.name === corName)).toBe(false);
		// The Cor come back and give their name: the Ulmar are re-filed as kin of the Cor.
		st.era = 7;
		meet(st, a, [cor]);
		expect(recordOf(a, cor.id)).toBe(rc);
		expect(recordOf(a, d.id)!.kinOf).toBe(rc.id);
	});

	it('counts a first meeting with kin of a people long unseen as a reunion', () => {
		const st = fresh(),
			a = player(st),
			cor = st.cultures[1],
			d = st.cultures[2];
		daughterOf(st, cor, d);
		d.traits = shifted(d.traits, 6);
		st.era = 5;
		meet(st, a, [d]);
		expect(recordOf(a, d.id)!.kinOf).not.toBeNull();
		st.era = 6;
		expect(reunion(st, a, d.id, 3)).toBe(true);
		expect(reunion(st, a, d.id, 6)).toBe(false);
	});
});

describe('splitting in the browser', () => {
	// The game state lives in a Svelte $state proxy, which structuredClone refuses.
	it('copies a parent\'s knowledge held behind a proxy, and never inherits the parent\'s own parent', () => {
		const st = fresh(),
			p = st.cultures[1],
			d = st.cultures[2],
			grand = st.cultures[3];
		recordOf(p, grand.id)!.parent = true;
		p.knowledge = new Proxy(p.knowledge, {});
		expect(() => inheritKnowledge(st, p, d)).not.toThrow();
		expect(d.knowledge.records.filter((r) => r.parent).map((r) => latest(r).band)).toEqual([p.id]);
		expect(recordOf(d, grand.id)!.parent).toBe(false);
	});
});

describe('regard and standing (6SL.20)', () => {
	it('derives regard from deeds, size beside the regarder, parentage and likeness', () => {
		const st = fresh(),
			a = player(st),
			b = st.cultures[1];
		const r = recordOf(a, b.id)!;
		const base = (like(a, b) - LIKENESS_MIDPOINT) * LIKENESS_REGARD + (latest(r).tier - numbersTier(a.condition.numbers)) * SIZE_REGARD;
		expect(regard(a, r)).toBeCloseTo(base);
		r.deeds.push({ step: 1, by: 2 });
		r.parent = true;
		expect(regard(a, r)).toBeCloseTo(base + 2 + PARENT_REGARD);
		latest(r).tier += 1;
		expect(regard(a, r)).toBeCloseTo(base + 2 + PARENT_REGARD + SIZE_REGARD);
		// The regarder's own size counts against: the same people regarded from the smallest tier.
		const from = numbersTier(a.condition.numbers);
		a.condition.numbers = NUMBERS_TIERS[0].from;
		expect(regard(a, r)).toBeCloseTo(base + 2 + PARENT_REGARD + SIZE_REGARD + from * SIZE_REGARD);
	});

	it('reads standing from the bands that have seen a band, and leaves the rest out', () => {
		const st = fresh(),
			c = player(st),
			stranger = st.cultures[1];
		stranger.knowledge.records = stranger.knowledge.records.filter((r) => latest(r).band !== c.id);
		const standing = standingOf(st, c);
		expect(Object.keys(standing).map(Number)).not.toContain(stranger.id);
		expect(Object.keys(standing)).toHaveLength(st.cultures.length - 2);
	});

	it('moves the named bands\' regard for the band that answered', () => {
		const st = fresh(),
			c = player(st),
			d = st.cultures[1];
		d.parent = c.id;
		const before = standingOf(st, c)[d.id];
		const theirsBefore = standingOf(st, d)[c.id];
		apply(st, c, [{ strand: 'standing', by: 2, of: ['daughters'] }]);
		expect(standingOf(st, c)[d.id]).toBeCloseTo(before + 2);
		expect(standingOf(st, d)[c.id]).toBeCloseTo(theirsBefore);
	});

	it('files no deed with a band that has never seen the answerer, and grants it no sighting', () => {
		const st = fresh(),
			c = player(st),
			d = st.cultures[1];
		d.knowledge.records = [];
		addDeed(st, d, c, 1);
		expect(d.knowledge.records).toEqual([]);
		expect(standingOf(st, c)[d.id]).toBeUndefined();
	});
});

describe('over a run', () => {
	it('keeps every living band\'s knowledge coherent and survives a save', () => {
		const st = fresh();
		for (let i = 0; i < fixtures.eraCount; i++) endEra(st, defaultStep());
		st.cultures
			.filter((x) => x.alive)
			.forEach((x) => {
				const ids = x.knowledge.records.map((r) => r.id);
				expect(new Set(ids).size).toBe(ids.length);
				expect(Math.max(-1, ...ids)).toBeLessThan(x.knowledge.next);
				x.knowledge.records.forEach((r) => {
					expect(r.sightings.length).toBeGreaterThan(0);
					r.sightings.forEach((s, i) => {
						expect(s.to).toBeGreaterThanOrEqual(s.from);
						if (i) expect(s.from).toBeGreaterThanOrEqual(r.sightings[i - 1].to);
					});
				});
			});
		const back = deserialiseState(JSON.parse(JSON.stringify(serialiseState(st))), SCHEMA_VERSION)!;
		expect(back.cultures.map((c) => c.knowledge)).toEqual(st.cultures.map((c) => c.knowledge));
		expect(standingOf(back, player(back))).toEqual(standingOf(st, player(st)));
	});
});
