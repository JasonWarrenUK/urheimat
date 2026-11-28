import type {
	Culture,
	CultureTraits,
	Drive,
	GameMap,
	GameState,
	MapTerrain,
	PartValue,
	Point,
	ReconstructionResult,
	Rng,
	StepInput,
	Terrain
} from '$lib/types';
import { conditionStep, daughterCondition, startingCondition } from './condition';
import { HOME_SHARE, MIN_START, SIGHT_CONTACT, SPLIT_NUMBERS } from './figures';
import { foodReading, homePopulation, makeViable, workReading, type Work } from './food';
import { emit, record } from './history';
import { emptyKnowledge, inheritKnowledge, seedScattering, sightAll, witnessSplit } from './knowledge';
import { ladderStep } from './ladder';
import { addUse, idleTiles, workTiles, type TileUse } from './pools';
import { isActive, isActiveIn, isAvailableIn } from './predicates';
import { advance, ageOf, found, split, yearOf } from './family';
import { pressureStep } from './pressures';
import { answer, fire } from './storylets';
import { AFF_WEIGHT, FEATURE_COUNT, LAND, SLOTS } from './slots';

export function rngFrom(seed: number, state?: number): Rng {
	let a = (state ?? seed) | 0;
	const r = (() => {
		a |= 0;
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		r.state = a;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	}) as Rng;
	r.state = a;
	return r;
}

const pick = <T>(r: () => number, arr: T[]): T => arr[Math.floor(r() * arr.length)];

function weighted<T>(r: () => number, items: T[], w: number[]): T {
	const tot = w.reduce((a, b) => a + b, 0);
	let x = r() * tot;
	for (let i = 0; i < items.length; i++) {
		x -= w[i];
		if (x <= 0) return items[i];
	}
	return items[items.length - 1];
}

const aff = (slot: number, f: number, v: number, terrain: MapTerrain): number => {
	const a = SLOTS[slot].features[f].values[v].aff;
	return a ? AFF_WEIGHT[a[terrain as Terrain] ?? 'allows'] : 1;
};
// The land strains against a value it resists or excludes.
export const strains = (slot: number, f: number, v: number, terrain: MapTerrain): boolean => aff(slot, f, v, terrain) < 1;
const isNeutral = (slot: number, f: number, v: number): boolean => !SLOTS[slot].features[f].values[v].aff;
// A dormant part renders as '' for the slot's render to drop, a lost one as '…'. Dormancy is checked
// first: a lost part in a stage that cannot exist is nothing, not an unknown.
// A set renders its members joined by commas; an empty set renders nothing.
export const render = (slot: number, fv: (PartValue | null)[]): string =>
	SLOTS[slot].render(fv.map((v, f) => (!isActiveIn(SLOTS[slot], fv, f) ? '' : v === null ? '…' : v.map((vi) => SLOTS[slot].features[f].values[vi].name).join(', '))));
export const vname = (slot: number, f: number, v: number): string => SLOTS[slot].features[f].values[v].name;
export const setName = (slot: number, f: number, v: readonly number[]): string => v.map((vi) => vname(slot, f, vi)).join(', ');
export const clone = (traits: CultureTraits): CultureTraits => traits.map((fv) => fv.map((v) => v.slice()));
// Two held sets are the same when they hold the same members, in any order.
export const sameSet = (a: readonly number[], b: readonly number[]): boolean => a.length === b.length && a.every((v) => b.includes(v));
export const sameCustom = (a: readonly PartValue[], b: readonly PartValue[]): boolean => a.every((v, i) => sameSet(v, b[i]));
const setKey = (v: readonly number[]): string => [...v].sort((x, y) => x - y).join(',');
const isSetPart = (slot: number, f: number): boolean => SLOTS[slot].features[f].size !== undefined;

// ---------- names ----------
const CONS = ['k', 't', 'r', 's', 'm', 'n', 'w', 'd', 'g', 'th', 'l', 'v', 'b', 'h'];
const VOW = ['a', 'e', 'i', 'o', 'u', 'ai', 'au', 'ei'];
function genName(r: () => number, syl: number): string {
	let s = '';
	for (let i = 0; i < syl; i++) s += pick(r, CONS) + pick(r, VOW);
	if (r() < 0.5) s += pick(r, ['r', 'n', 's', 'th', 'l']);
	return s[0].toUpperCase() + s.slice(1);
}

// ---------- map ----------
export const W = 9;
export const H = 7;

function genMap(r: () => number): GameMap {
	const noise = (): number[][] => {
		const g: number[][] = [];
		for (let y = 0; y < H; y++) {
			g.push([]);
			for (let x = 0; x < W; x++) g[y].push(r());
		}
		return g;
	};
	const smooth = (g: number[][]): number[][] => {
		const o: number[][] = [];
		for (let y = 0; y < H; y++) {
			o.push([]);
			for (let x = 0; x < W; x++) {
				let s = 0,
					n = 0;
				for (let dy = -1; dy <= 1; dy++)
					for (let dx = -1; dx <= 1; dx++) {
						const yy = y + dy,
							xx = x + dx;
						if (yy >= 0 && yy < H && xx >= 0 && xx < W) {
							s += g[yy][xx];
							n++;
						}
					}
				o[y].push(s / n);
			}
		}
		return o;
	};
	const norm = (g: number[][]): number[][] => {
		let mn = Infinity,
			mx = -Infinity;
		g.forEach((row) =>
			row.forEach((v) => {
				mn = Math.min(mn, v);
				mx = Math.max(mx, v);
			})
		);
		return g.map((row) => row.map((v) => (v - mn) / (mx - mn || 1)));
	};
	const h = norm(smooth(smooth(noise())));
	const m = norm(smooth(noise()));
	const cx = 4,
		cy = 3;
	const tiles: MapTerrain[][] = [];
	for (let y = 0; y < H; y++) {
		tiles.push([]);
		for (let x = 0; x < W; x++) {
			const e = Math.min(x, W - 1 - x, y, H - 1 - y);
			let hv = h[y][x] - (e === 0 ? 0.16 : 0);
			if (Math.abs(x - cx) <= 1 && Math.abs(y - cy) <= 1) hv = Math.max(hv, 0.45);
			let t: MapTerrain;
			if (hv < 0.19) t = 'water';
			else if (hv > 0.74) t = 'mountain';
			else {
				const mv = m[y][x];
				t = mv < 0.25 ? 'desert' : mv < 0.48 ? 'steppe' : mv < 0.68 ? 'forest' : mv < 0.84 ? 'river' : 'marsh';
			}
			tiles[y].push(t);
		}
	}
	for (let y = 0; y < H; y++)
		for (let x = 0; x < W; x++) {
			if (tiles[y][x] === 'water' || tiles[y][x] === 'mountain') continue;
			let sea = false;
			[
				[0, 1],
				[0, -1],
				[1, 0],
				[-1, 0]
			].forEach(([dx, dy]) => {
				const yy = y + dy,
					xx = x + dx;
				if (yy >= 0 && yy < H && xx >= 0 && xx < W && tiles[yy][xx] === 'water') sea = true;
			});
			if (sea) tiles[y][x] = 'coast';
		}
	return { tiles, cx, cy, stocks: {} };
}

const inb = (x: number, y: number): boolean => x >= 0 && x < W && y >= 0 && y < H;
export const dist = (a: Point, b: Point): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

// Whether the player's band sees what happens to a band this step, so the chronicle may tell it
// (4SD.13): its own events always, another band's only at contact SIGHT_CONTACT or above while the
// player's band lives. After it is gone the chronicle tells the world as it is.
export function seenByPlayer(st: GameState, c: Culture): boolean {
	if (c.isPlayer || st.playerId === null) return true;
	const p = st.cultures[st.playerId];
	return !p.alive || contact(st, p, c) >= SIGHT_CONTACT;
}

export function contact(st: GameState, a: Culture, b: Culture): number {
	if (!a.alive || !b.alive) return 0;
	const d = dist(a, b);
	let base = d === 1 ? 1 : d === 2 ? 0.5 : d === 3 ? 0.2 : 0;
	const ta = st.map.tiles[a.y][a.x],
		tb = st.map.tiles[b.y][b.x];
	if (ta === 'mountain' || tb === 'mountain') base *= 0.5;
	if (d === 2) {
		const mx = (a.x + b.x) / 2,
			my = (a.y + b.y) / 2;
		if (Number.isInteger(mx) && Number.isInteger(my) && st.map.tiles[my][mx] === 'mountain') base *= 0.4;
	}
	if (ta === 'coast' && tb === 'coast' && d <= 4) base = Math.max(base, 0.35);
	return base;
}

// ---------- setup ----------
function genAncestral(r: () => number, terrain: MapTerrain): CultureTraits {
	// A homeland culture rarely carries what strains against its own land: excluded values never arise,
	// resisted ones are rare, strongly favoured ones are four times as likely as mildly favoured ones,
	// neutral parts are uniform.
	// Parts are chosen in order, so a staged act only takes what the earlier stages left in hand.
	return SLOTS.map((s, si) => {
		const fv: (PartValue | null)[] = s.features.map(() => null);
		s.features.forEach((f, fi) => {
			const open = f.values.map((_, vi) => isAvailableIn(s, fv, fi, vi));
			let w = f.values.map((_, vi) => {
				const a = aff(si, fi, vi, terrain);
				return open[vi] && a > 0 ? a * a : 0;
			});
			if (!w.some((x) => x > 0)) w = open.some(Boolean) ? open.map((o) => (o ? 1 : 0)) : w.map(() => 1);
			// A later member of a distinct sequence (s2.source after s1.source) never repeats an earlier one.
			if (f.stage !== undefined && f.distinct) {
				const axis = f.id.replace(/^s\d+\./, '');
				s.features.forEach((g, gi) => {
					if (gi < fi && g.stage !== undefined && g.id.replace(/^s\d+\./, '') === axis) (fv[gi] ?? []).forEach((vi) => (w[vi] = 0));
				});
			}
			// A set part draws its size from its range, then that many distinct members. Only set parts
			// spend the extra draw, so ordinary parts keep their old random sequence.
			let n = 1;
			if (f.size) {
				const [min, max] = f.size;
				n = min + Math.floor(r() * (max - min + 1));
			}
			const held: number[] = [];
			const idx = f.values.map((_, vi) => vi);
			for (let k = 0; k < n && w.some((x) => x > 0); k++) {
				const vi = weighted(r, idx, w);
				held.push(vi);
				w = w.map((x, i) => (i === vi ? 0 : x));
			}
			fv[fi] = held;
		});
		return fv as PartValue[];
	});
}

function makeCulture(
	st: GameState,
	name: string,
	x: number,
	y: number,
	traits: CultureTraits,
	isPlayer: boolean
): Culture {
	const r = st.rng;
	const drive: Drive = { dx: pick(r, [-1, 0, 1]), dy: pick(r, [-1, 0, 1]), pref: pick(r, LAND) };
	return {
		id: st.cultures.length,
		name,
		x,
		y,
		traits: clone(traits),
		alive: true,
		isPlayer,
		condition: startingCondition(),
		conserv: 0.7 + r() * 0.7,
		drive,
		knowledge: emptyKnowledge(),
		migrated: false,
		bornEra: st.era,
		diedEra: null,
		parent: null,
		family: [],
		leader: -1,
		absent: [],
		pulls: [],
		lost: [],
		lands: {}
	};
}

export function freeLand(st: GameState, x: number, y: number): boolean {
	return inb(x, y) && st.map.tiles[y][x] !== 'water' && !st.cultures.some((c) => c.alive && c.x === x && c.y === y);
}

export function newGame(seed: number): GameState {
	const r = rngFrom(seed);
	const st: GameState = {
		seed,
		rng: r,
		era: 0,
		maxEra: 15,
		cultures: [],
		log: [],
		playerId: null,
		over: false,
		playerDead: false,
		map: genMap(r),
		peopleName: '',
		homeTerrain: 'steppe',
		ancestral: [],
		situations: [],
		events: [],
		bandEvents: [],
		story: [],
		raised: []
	};
	st.peopleName = genName(r, 2);
	st.homeTerrain = st.map.tiles[st.map.cy][st.map.cx];
	st.ancestral = genAncestral(r, st.homeTerrain);
	makeViable(st);
	return st;
}

export function startTiles(st: GameState): Point[] {
	const out: Point[] = [];
	for (let y = 0; y < H; y++)
		for (let x = 0; x < W; x++) {
			const d = Math.max(Math.abs(x - st.map.cx), Math.abs(y - st.map.cy));
			if (d >= 1 && d <= 2 && st.map.tiles[y][x] !== 'water') out.push({ x, y });
		}
	return out;
}

export function begin(st: GameState, px: number, py: number): GameState {
	const r = st.rng;
	const p = makeCulture(st, genName(r, 2), px, py, st.ancestral, true);
	st.cultures.push(p);
	st.playerId = p.id;
	const cands = startTiles(st).filter((t) => !(t.x === px && t.y === py));
	for (let i = 0; i < 5 && cands.length; i++) {
		const t = cands.splice(Math.floor(r() * cands.length), 1)[0];
		st.cultures.push(makeCulture(st, genName(r, 2), t.x, t.y, st.ancestral, false));
	}
	st.era = 1;
	// The people before the scattering are a share of what their home tile could feed with the customs
	// they carry, and the bands that set out share them evenly. How well each band's new tile suits
	// those customs then decides how it starts.
	const heads = Math.max(MIN_START, Math.round((HOME_SHARE * homePopulation(st)) / st.cultures.length));
	st.cultures.forEach((c) => (c.condition.numbers = heads));
	seedScattering(st);
	// Every band sets out under a leader of its own, with the family they already have.
	st.cultures.forEach((c) => found(r, c, 0));
	st.log.push({
		era: 0,
		text: `The ${st.peopleName} of the ${st.homeTerrain} scatter. Six bands set out; yours, the ${p.name}, go to the ${st.map.tiles[py][px]}.`
	});
	return st;
}

// ---------- the era ----------
// Strain is per custom only (spike 5b): each part's fit against the land is read where it is shown
// (strains, in TraitRow) and pressures are the situations of the turn. There is no aggregate count.

function tryMove(st: GameState, c: Culture, x: number, y: number): boolean {
	if (!freeLand(st, x, y) || dist(c, { x, y }) !== 1) return false;
	c.x = x;
	c.y = y;
	c.migrated = true;
	// STUD: the reason is 6SL.11's (forced or chosen), which the move's morale and head costs read.
	emit(st, 'move', c.id, 'unspecified');
	return true;
}

function aiMove(st: GameState, c: Culture): void {
	const r = st.rng,
		p = st.era <= 4 ? 0.5 : 0.2;
	if (r() > p) return;
	let best: Point | null = null,
		bs = 0.5;
	for (let dy = -1; dy <= 1; dy++)
		for (let dx = -1; dx <= 1; dx++) {
			if (!dx && !dy) continue;
			const x = c.x + dx,
				y = c.y + dy;
			if (!freeLand(st, x, y)) continue;
			let s = (st.map.tiles[y][x] === c.drive.pref ? 2 : 0) + (dx * c.drive.dx + dy * c.drive.dy) * 0.8 + r() * 0.5;
			if (st.map.tiles[c.y][c.x] === c.drive.pref) s -= 1.5;
			if (s > bs) {
				bs = s;
				best = { x, y };
			}
		}
	if (best && tryMove(st, c, best.x, best.y) && seenByPlayer(st, c))
		st.log.push({ era: st.era, text: `The ${c.name} move to the ${st.map.tiles[best.y][best.x]}.` });
}

function trySplit(st: GameState, c: Culture, forced: boolean): Culture | null {
	const r = st.rng;
	// INTERIM (deleted by 6SL.10): today's AI split roll, translated from prosperity to the numbers and
	// food adequacy. The split ladders replace it.
	if (!forced && !(c.condition.numbers >= SPLIT_NUMBERS && foodReading(st, c).adequacy >= 1 && st.era <= 6 && r() < 0.25)) return null;
	if (st.cultures.filter((k) => k.alive).length >= 10) return null;
	const opts: Point[] = [];
	for (let dy = -1; dy <= 1; dy++)
		for (let dx = -1; dx <= 1; dx++) {
			if (!dx && !dy) continue;
			if (freeLand(st, c.x + dx, c.y + dy)) opts.push({ x: c.x + dx, y: c.y + dy });
		}
	if (!opts.length) return null;
	const t = pick(r, opts);
	const d = makeCulture(st, genName(r, 2), t.x, t.y, c.traits, false);
	d.parent = c.id;
	const founder = split(r, c, d, yearOf(st.era));
	d.condition = daughterCondition(c);
	d.migrated = true;
	if (c.isPlayer) d.conserv = 1.2 + r() * 0.3;
	inheritKnowledge(st, c, d);
	witnessSplit(st, c, d);
	// The daughter carries what the parent remembers: the values it lost and the lands it lived on.
	d.lost = c.lost.map((l) => ({ ...l }));
	d.lands = { ...c.lands };
	st.cultures.push(d);
	emit(st, 'split', c.id, `${d.id}: unspecified`);
	if (seenByPlayer(st, c)) st.log.push({ era: st.era, text: `A daughter band leaves the ${c.name}: the ${d.name}, on the ${st.map.tiles[t.y][t.x]}, led by ${founder.name}.` });
	return d;
}

// A band ends: it is dead, and what it kept is lost. `reason` names the route that ended it.
function endBand(st: GameState, c: Culture, reason: string): void {
	const seen = seenByPlayer(st, c);
	c.alive = false;
	c.diedEra = st.era;
	if (seen)
		st.log.push({
			era: st.era,
			text: `The ${c.name} are no more; what they kept is lost.${c.isPlayer ? ' Your testimony ends here.' : ''}`
		});
	emit(st, 'death', c.id, reason);
	if (c.isPlayer) st.playerDead = true;
}

export function defaultStep(): StepInput {
	return { move: null, answers: {} };
}

// One step of 25 years. The player brings a move and their answers (spike 3l, 3o: no menu, no
// budget); nothing else can be started. Every change to a band's customs is a pressure answered or a
// storylet consequence (4e, 4m): there is no random drift.
export function endEra(st: GameState, step: StepInput): GameState {
	step = step || defaultStep();
	const p = st.cultures[st.playerId as number];
	st.cultures.forEach((c) => {
		c.migrated = false;
	});
	// Last step's situations are answered (or let lie) before the world moves.
	if (p.alive) answer(st, p, step);
	st.situations = [];
	st.events = [];
	if (p.alive && step.move && tryMove(st, p, step.move.x, step.move.y)) {
		st.log.push({ era: st.era, text: `You lead the ${p.name} to the ${st.map.tiles[p.y][p.x]}.` });
		st.events.push('move');
	}
	st.cultures.filter((c) => c.alive && !c.isPlayer && c.bornEra < st.era).forEach((c) => aiMove(st, c));
	st.cultures.filter((c) => c.alive && !c.isPlayer && c.bornEra < st.era).forEach((c) => trySplit(st, c, false));
	if (st.cultures.some((c) => c.parent === p.id && c.bornEra === st.era)) st.events.push('split');
	// The world moves 25 years: every band's family ages, and a leader who dies is succeeded.
	const stepStart = yearOf(st.era),
		stepEnd = yearOf(st.era + 1);
	st.cultures
		.filter((c) => c.alive)
		.forEach((c) => {
			const events = advance(st.rng, c, stepStart, stepEnd);
			if (c.isPlayer) events.forEach((e) => st.events.push(e.kind));
			if (c.isPlayer)
				events.forEach((e) =>
					st.log.push({
						era: st.era,
						text:
							e.kind === 'death'
								? `${e.person.name} dies in year ${e.year}, aged ${ageOf(e.person, e.year)}.`
								: `${e.person.name}, ${ageOf(e.person, e.year)}, leads the ${c.name}${e.person.parent === null ? ', a kinsman of no tracked line' : ''}.`
					})
				);
		});
	// The pulls on every band build; an AI band's surfaced pulls resolve now, the player's become the
	// coming step's situations, read before the storylets fire so a storylet can see them.
	const pressures = st.cultures.filter((c) => c.alive).flatMap((c) => pressureStep(st, c));
	// Every band says how it works the land, from the pools as the step found them, then the tiles are
	// worked once for all of them (a shared commons: loads sum), and a tile no band worked regrows with
	// nothing drawn. Nothing depends on which band is asked first.
	const live = st.cultures.filter((c) => c.alive);
	const works = new Map(live.map((c) => [c.id, workReading(st, c)]));
	const uses = new Map<string, TileUse>();
	works.forEach((w) => w.uses.forEach((use, key) => addUse(uses, key, use)));
	workTiles(st, uses);
	idleTiles(st, new Set(uses.keys()));
	const fed = new Map(
		live.map((c) => {
			const food = conditionStep(st, c, works.get(c.id) as Work);
			return [c.id, { food, forced: ladderStep(st, c) }];
		})
	);
	// Every band sees the bands it is in contact with where the step left them, and files what it
	// sees (4SD.13), so the snapshot's standing reads this step's sightings.
	sightAll(st);
	live.forEach((c) => {
		const { food, forced } = fed.get(c.id)!;
		record(st, c, food);
		// INTERIM (deleted by 6SL.19): a band with no heads left is gone. The death ladders replace it.
		if (c.condition.numbers <= 0) endBand(st, c, 'no one left');
		else {
			// Split routes' forced outcomes belong to 6SL.10; the stud carries out deaths only.
			const ending = forced.find((r) => 'death' in r.forced);
			if (ending) endBand(st, c, ending.id);
		}
	});
	// The coming step's situations: the pressures that surfaced, then storylets whose conditions hold
	// as that step begins, so the era advances first and the conditions read the new year and leader.
	st.era++;
	st.situations = p.alive ? pressures : [];
	if (p.alive) st.situations.push(...fire(st, p));
	if (st.era > st.maxEra) st.over = true;
	return st;
}

// ---------- the comparative method, feature by feature ----------
export function reconstruct(st: GameState): ReconstructionResult {
	const alive = st.cultures.filter((c) => c.alive);
	const terrainOf = (c: Culture) => st.map.tiles[c.y][c.x];
	const names = (cs: Culture[]) => cs.map((c) => 'the ' + c.name).join(', ');
	// Only parts live in the ancestral culture are scored; a band witnesses only the parts live in it.
	const entries = SLOTS.map((slot, si) => {
		const feats = slot.features.flatMap((f, fi) => {
			if (!isActive(st.ancestral, si, fi)) return [];
			// A part is recovered as a whole: bands agree when they hold the same set.
			const byVal = new Map<string, { v: PartValue; cs: Culture[] }>();
			alive.forEach((c) => {
				if (!isActive(c.traits, si, fi)) return;
				const v = c.traits[si][fi],
					key = setKey(v);
				if (!byVal.has(key)) byVal.set(key, { v, cs: [] });
				byVal.get(key)!.cs.push(c);
			});
			const cands = [...byVal.entries()]
				.map(([, { v, cs }]) => {
					const seen = new Set<number>();
					let comps = 0;
					cs.forEach((c) => {
						if (seen.has(c.id)) return;
						comps++;
						const stack = [c];
						seen.add(c.id);
						while (stack.length) {
							const a = stack.pop()!;
							cs.forEach((b) => {
								if (!seen.has(b.id) && contact(st, a, b) >= 0.75) {
									seen.add(b.id);
									stack.push(b);
								}
							});
						}
					});
					return { v, cs, witnesses: comps, terrains: new Set(cs.map(terrainOf)).size };
				})
				.sort((a, b) => b.witnesses - a.witnesses || b.terrains - a.terrains || b.cs.length - a.cs.length);
			const best = cands[0],
				truth = st.ancestral[si][fi];
			let rec: PartValue | null = null,
				conf: 'secure' | 'suspect' | null = null;
			if (best && best.witnesses >= 2 && best.terrains >= 2) {
				rec = best.v;
				conf = 'secure';
			} else if (best && best.witnesses >= 3) {
				rec = best.v;
				conf = 'suspect';
			}
			const verdict: 'lost' | 'correct' | 'wrong' = rec === null ? 'lost' : sameSet(rec, truth) ? 'correct' : 'wrong';
			const pts = verdict === 'correct' ? (conf === 'secure' ? 2 : 1) : verdict === 'wrong' ? -1 : 0;
			const survivors = byVal.get(setKey(truth))?.cs;
			let note: string;
			if (rec === null) {
				note = !alive.length
					? 'no descendant survived to be asked'
					: best && best.witnesses === 2
						? `${names(best.cs)} agree on <em>${setName(si, fi, best.v)}</em>, but on the same kind of land; left blank as possible convergence${sameSet(best.v, truth) ? ', though it was right' : ''}`
						: survivors
							? `only ${names(survivors)} kept it; one witness proves nothing`
							: 'no agreement, and nobody kept the old way';
			} else if (verdict === 'correct') {
				note = conf === 'secure' ? `${names(best.cs)}: different land, never met` : `${names(best.cs)}: same land, so marked doubtful`;
			} else {
				note = `${names(best.cs)} all hold it${best.terrains < 2 ? ', all on the same land' : ''}; the truth ${survivors ? 'survived only among ' + names(survivors) : 'died out'}`;
			}
			return [{ f: fi, label: f.label, rec, conf, truth, verdict, pts, note }];
		});
		const recFv = slot.features.map((_, fi) => feats.find((x) => x.f === fi)?.rec ?? null);
		return { slot: si, feats, pts: feats.reduce((a, x) => a + x.pts, 0), recFv };
	});
	const all = entries.flatMap((e) => e.feats);
	const total = all.reduce((a, e) => a + e.pts, 0);
	const counts = {
		correct: all.filter((e) => e.verdict === 'correct').length,
		wrong: all.filter((e) => e.verdict === 'wrong').length,
		lost: all.filter((e) => e.verdict === 'lost').length
	};
	return { entries, total, max: all.length * 2, counts, survivors: alive.length };
}

export { SLOTS, FEATURE_COUNT, LAND };
export { aff, isNeutral, isSetPart };
