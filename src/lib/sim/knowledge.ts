import type { Culture, CultureTraits, GameState, Knowledge, PeopleRecord, Sighting } from '$lib/types';
import { numbersTier } from './condition';
import { clone, contact } from './engine';
import {
	LIKENESS_MIDPOINT,
	LIKENESS_REGARD,
	PARENT_REGARD,
	RECOGNISE_CLOSE,
	RECOGNISE_PARTIAL,
	SIGHT_CONTACT,
	SIZE_REGARD
} from './figures';
import { bandSimilarity } from './similarity';

// Dated knowledge (4SD.13; 2DS.1 decisions 2k, 2s, 2v, 2w) and the standing derived from it (6SL.20).
//
// Every band keeps records of the peoples it has met, as it believes them to be. Each step a band
// sees every band it is in contact with and files each sighting. Name first: a people giving a name
// the band knows is that people, however its customs have changed. Customs second: a people giving
// an unknown name is judged by resemblance, so a close match is a known people under a new name, a
// partial match a new record of their kin and a poor match a new record of strangers. True identity
// is never consulted, so a band that is renamed and changes a great deal out of sight is not
// recognised when it comes back (2s), and a stranger who resembles an old record is taken for that
// people under a new name until the real one is heard by its old name and the record is corrected
// (2w). Names do not change yet; until they do, a known band is always recognised.
//
// Regard is one band's view of one record, derived on read: the deeds filed against it plus what
// the record's latest sighting says of size, parentage and likeness. A band's standing is every
// other band's regard for it, read from the records whose latest sighting is of it; the aggregate
// prestige needs is the mean, derived on read (history.ts meanStanding).

export const emptyKnowledge = (): Knowledge => ({ next: 0, records: [], refiled: [] });

export const latest = (r: PeopleRecord): Sighting => r.sightings[r.sightings.length - 1];

// What one band sees of another now.
export function sightingOf(st: GameState, y: Culture): Sighting {
	return {
		from: st.era,
		to: st.era,
		traits: clone(y.traits),
		absent: y.absent.slice(),
		name: y.name,
		tier: numbersTier(y.condition.numbers),
		x: y.x,
		y: y.y,
		band: y.id
	};
}

// Likeness is read for every regard and every unknown name, and bandSimilarity is costly, so it is
// cached by the two pictures' contents. A sighting's traits never change; a band's own do, and the
// fingerprint follows them. Each distinct picture is interned once as a small id and the cache is
// keyed by the pair of ids, so a picture's text is stored once however many pairs it is in. Both
// maps are cleared together when the cache grows large.
const fingerprint = (t: CultureTraits): string => t.map((fv) => fv.map((v) => v.join('+')).join(',')).join('|');
const pictureIds = new Map<string, number>();
const likenessCache = new Map<string, number>();
const LIKENESS_CACHE_LIMIT = 20000;
function pictureId(t: CultureTraits): number {
	const f = fingerprint(t);
	let id = pictureIds.get(f);
	if (id === undefined) {
		id = pictureIds.size;
		pictureIds.set(f, id);
	}
	return id;
}
function likeness(a: CultureTraits, b: CultureTraits): number {
	if (likenessCache.size >= LIKENESS_CACHE_LIMIT) {
		likenessCache.clear();
		pictureIds.clear();
	}
	const key = `${pictureId(a)}:${pictureId(b)}`;
	const hit = likenessCache.get(key);
	if (hit !== undefined) return hit;
	const v = bandSimilarity(a, b) ?? 0;
	likenessCache.set(key, v);
	return v;
}

function newRecord(k: Knowledge, s: Sighting, kinOf: number | null, parent = false): PeopleRecord {
	const r: PeopleRecord = { id: k.next++, sightings: [s], kinOf, parent, deeds: [] };
	k.records.push(r);
	return r;
}

const samePicture = (a: Sighting, b: Sighting): boolean =>
	a.name === b.name &&
	a.tier === b.tier &&
	a.absent.length === b.absent.length &&
	a.absent.every((id) => b.absent.includes(id)) &&
	a.traits.every((fv, si) => fv.every((v, fi) => v.length === b.traits[si][fi].length && v.every((x) => b.traits[si][fi].includes(x))));

// A sighting joins a record. The same picture seen again on the next step only stretches the last
// sighting; a changed picture, or a meeting after time apart, is a new dated sighting.
function file(r: PeopleRecord, s: Sighting): void {
	const last = latest(r);
	if (last.to >= s.from - 1 && samePicture(last, s)) {
		last.to = s.to;
		last.x = s.x;
		last.y = s.y;
		last.band = s.band;
	} else r.sightings.push(s);
}

// 2w: a people is heard by a name a record holds, and the record has sightings under other names
// filed since that name was last heard. Those were someone else, taken for this people by
// resemblance: they move (with the deeds earned under them) to a new record, filed as kin of the old
// one, and the move is kept for the notebook. A step's answers come before its sightings, so a deed
// dated the step the first of those sightings was taken was earned by this people and stays.
function correct(st: GameState, k: Knowledge, seen: Sighting[]): void {
	k.records.slice().forEach((r) => {
		const heard = seen.filter((s) => r.sightings.some((o) => o.name === s.name));
		if (!heard.length) return;
		const at = Math.min(...heard.map((s) => r.sightings.findLastIndex((o) => o.name === s.name))) + 1;
		if (at >= r.sightings.length) return;
		const moved = r.sightings.splice(at);
		const cut = moved[0].from;
		const kin = newRecord(k, moved[0], r.id);
		kin.sightings.push(...moved.slice(1));
		kin.deeds = r.deeds.filter((d) => d.step > cut);
		r.deeds = r.deeds.filter((d) => d.step <= cut);
		k.refiled.push({ step: st.era, from: r.id, to: kin.id, moved: moved.length });
	});
}

// How well a sighting matches a record: its best resemblance to any of the record's dated sightings.
const fit = (r: PeopleRecord, s: Sighting): number => Math.max(...r.sightings.map((o) => likeness(s.traits, o.traits)));

// One band's meeting with the bands it sees this step; returns the record each was filed under, by
// band id. A people giving a known name is filed on the record that holds it (the one seen most
// recently, should two). The rest are judged by resemblance, strongest first, against the records
// no name claimed: a record recognised by name this step is that people, so no other band seen
// beside it can be taken for it. A band left without a close record is a new people: kin of its
// best partial match, or strangers.
export function meet(st: GameState, x: Culture, ys: Culture[]): Map<number, PeopleRecord> {
	const k = x.knowledge,
		seen = ys.map((y) => sightingOf(st, y));
	correct(st, k, seen);
	const filed = new Map<number, PeopleRecord>(),
		taken = new Set<PeopleRecord>();
	const claim = (s: Sighting, r: PeopleRecord) => {
		filed.set(s.band, r);
		taken.add(r);
	};
	seen.forEach((s) => {
		const named = k.records.filter((r) => !taken.has(r) && r.sightings.some((o) => o.name === s.name));
		if (named.length) claim(s, named.reduce((a, b) => (latest(b).to > latest(a).to ? b : a)));
	});
	const unnamed = seen.filter((s) => !filed.has(s.band));
	const pairs = unnamed.flatMap((s) => k.records.map((r) => ({ s, r, score: fit(r, s) })));
	pairs.sort((a, b) => b.score - a.score || a.r.id - b.r.id);
	pairs.forEach(({ s, r, score }) => {
		if (score >= RECOGNISE_CLOSE && !filed.has(s.band) && !taken.has(r)) claim(s, r);
	});
	unnamed.forEach((s) => {
		if (filed.has(s.band)) return;
		const partial = pairs.find((p) => p.s === s && p.score >= RECOGNISE_PARTIAL);
		filed.set(s.band, newRecord(k, s, partial ? partial.r.id : null));
	});
	seen.forEach((s) => {
		const r = filed.get(s.band) as PeopleRecord;
		if (latest(r) !== s) file(r, s);
	});
	return filed;
}

// Every living band sees every band it is in close enough contact with to see it in full.
export function sightAll(st: GameState): void {
	const live = st.cultures.filter((c) => c.alive);
	live.forEach((x) => {
		const ys = live.filter((y) => y !== x && contact(st, x, y) >= SIGHT_CONTACT);
		if (ys.length) meet(st, x, ys);
	});
}

// The bands that scatter together know one another as they set out: each holds a record of every
// other, seen on its starting tile with the ancestral customs.
export function seedScattering(st: GameState): void {
	st.cultures.forEach((x) => {
		st.cultures.forEach((y) => {
			if (y !== x) newRecord(x.knowledge, { ...sightingOf(st, y), from: 0, to: 0 }, null);
		});
	});
}

// A field-by-field copy: the game state lives in a Svelte $state proxy in the browser, which
// structuredClone refuses. The refilings stay with the parent; they are its own history.
const copyKnowledge = (k: Knowledge): Knowledge => ({
	next: k.next,
	refiled: [],
	records: k.records.map((r) => ({
		id: r.id,
		kinOf: r.kinOf,
		parent: false, // the parent's parent is not the daughter's; its own parent record is added after
		deeds: r.deeds.map((d) => ({ ...d })),
		sightings: r.sightings.map((s) => ({ ...s, traits: clone(s.traits), absent: s.absent.slice() }))
	}))
});

// A daughter carries what its parent knows, and a record of the parent itself; the parent takes a
// record of the daughter. Neither has to recognise the other by resemblance at the next meeting.
export function inheritKnowledge(st: GameState, parent: Culture, d: Culture): void {
	d.knowledge = copyKnowledge(parent.knowledge);
	newRecord(d.knowledge, sightingOf(st, parent), null, true);
	newRecord(parent.knowledge, sightingOf(st, d), null);
}

// A split seen happen is known (4SD.13): every other band that sees the parent as it splits
// takes a record of the daughter, as kin of the record it holds of the parent. A split no one sees
// is learnt only by meeting the daughter, and resemblance may take it for its parent's people.
export function witnessSplit(st: GameState, parent: Culture, d: Culture): void {
	st.cultures.forEach((w) => {
		if (w === parent || w === d || !w.alive || contact(st, w, parent) < SIGHT_CONTACT) return;
		const known = recordOf(w, parent.id);
		newRecord(w.knowledge, sightingOf(st, d), known ? known.id : null);
	});
}

// Where a band filed its last sighting of another: the record it now takes that band to be. This
// reads the band's own filing, so it can be wrong; it is null when the band has never seen it.
export function recordOf(x: Culture, bandId: number): PeopleRecord | null {
	let best: PeopleRecord | null = null;
	x.knowledge.records.forEach((r) => {
		const s = latest(r);
		if (s.band === bandId && (!best || s.to > latest(best).to)) best = r;
	});
	return best;
}

// One band's regard for one record, derived: the deeds filed against it, plus size, parentage and
// likeness as the record's latest sighting shows them.
export function regard(x: Culture, r: PeopleRecord): number {
	const s = latest(r);
	const deeds = r.deeds.reduce((a, d) => a + d.by, 0);
	const size = (s.tier - numbersTier(x.condition.numbers)) * SIZE_REGARD;
	const parent = r.parent ? PARENT_REGARD : 0;
	const like = (likeness(x.traits, s.traits) - LIKENESS_MIDPOINT) * LIKENESS_REGARD;
	return deeds + size + parent + like;
}

// A band's standing: each living band's regard for it, by regarding band id, from the record that
// band takes it to be. A band that has never seen it holds no regard and is left out.
export function standingOf(st: GameState, c: Culture): Record<number, number> {
	const out: Record<number, number> = {};
	st.cultures.forEach((x) => {
		if (x === c || !x.alive) return;
		const r = recordOf(x, c.id);
		if (r) out[x.id] = regard(x, r);
	});
	return out;
}

// A storylet answer moves the named band's regard for the band that answered (6SL.20). The deed is
// filed against the record the named band takes the answerer to be. A band that has never seen the
// answerer holds no regard for it and files nothing: `contacts` reaches every neighbour in any
// contact at all, below what a band sees in full (SIGHT_CONTACT), and a deed never grants a sighting.
export function addDeed(st: GameState, named: Culture, answerer: Culture, by: number): void {
	recordOf(named, answerer.id)?.deeds.push({ step: st.era, by });
}

// What a band last saw of another, for the player-facing readers that still speak of bands as they
// are (the kin cards, the trait rows, a storylet's `known`). A band never seen is known
// only as the ancestral people at the scattering.
export function lastSeen(st: GameState, x: Culture, bandId: number): { traits: CultureTraits; step: number } {
	const r = recordOf(x, bandId);
	// With no record now taking it to be this band (its last sighting was filed under a record that
	// has since seen someone else), the last sighting of it anywhere is still what the band last saw.
	const s = r ? latest(r) : x.knowledge.records.flatMap((k) => k.sightings).filter((o) => o.band === bandId).reduce<Sighting | null>((a, o) => (!a || o.to > a.to ? o : a), null);
	return s ? { traits: s.traits, step: s.to } : { traits: st.ancestral, step: 0 };
}

// A reunion this step after more than `apart` steps (the `stale` condition, 2s): a people met again
// and recognised after time apart, or a people met for the first time and taken for kin of a people
// last seen longer ago than that ("whom your elders call kin, but their ways are not what the elders
// remember"). The sightings are taken as a step ends and the storylets fire after the era advances.
export function reunion(st: GameState, x: Culture, bandId: number, apart: number): boolean {
	const r = recordOf(x, bandId);
	if (!r) return false;
	const s = latest(r);
	if (s.from < st.era - 1) return false;
	if (r.sightings.length > 1) return s.from - r.sightings[r.sightings.length - 2].to > apart;
	const elder = r.kinOf === null ? undefined : x.knowledge.records.find((k) => k.id === r.kinOf);
	return !!elder && s.from - latest(elder).to > apart;
}

// One people as a band believes it to be, for the kin cards (4SD.13): the name last heard and any
// older names, how it was filed, where and when it was last seen, and its customs as seen then.
// Built from the record alone, so a mistaken identity shows as the band believes it. `contact` is
// how near it stands now when it was seen as the last step ended, and null when it is out of sight.
// The kin cards and the map colour a people by its record id, never by the band behind it.
export interface PeopleView {
	record: number;
	name: string;
	formerNames: string[];
	parent: boolean;
	kinOf: string | null;
	step: number;
	x: number;
	y: number;
	contact: number | null;
	traits: CultureTraits;
}

export function peopleView(st: GameState, x: Culture, r: PeopleRecord): PeopleView {
	const s = latest(r);
	const names = r.sightings.map((o) => o.name).filter((n, i, all) => n !== s.name && all.indexOf(n) === i);
	const elder = r.kinOf === null ? undefined : x.knowledge.records.find((k) => k.id === r.kinOf);
	// A band seen as the last step ended may have ended with it (sightings run before deaths).
	const seenNow = s.to >= st.era - 1 && st.cultures[s.band].alive;
	return {
		record: r.id,
		name: s.name,
		formerNames: names,
		parent: r.parent,
		kinOf: elder ? latest(elder).name : null,
		step: s.to,
		x: s.x,
		y: s.y,
		contact: seenNow ? contact(st, x, st.cultures[s.band]) : null,
		traits: s.traits
	};
}

// Every people a band knows of, most recently seen first.
export const knownPeoples = (st: GameState, x: Culture): PeopleView[] =>
	x.knowledge.records.map((r) => peopleView(st, x, r)).sort((a, b) => b.step - a.step || a.record - b.record);
