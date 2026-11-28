import { describe, expect, it } from 'vitest';
import * as fixtures from '../../../tests/fixtures/condition';
import type { GameState } from '$lib/types';
import { conditionStep, daughterCondition, numbersTier, readStrand, trendOf, writeStrand } from './condition';
import { begin, defaultStep, endEra, newGame, startTiles } from './engine';
import { workReading } from './food';
import { record } from './history';
import { addDeed, standingOf } from './knowledge';
import { apply, holds } from './storylets';

// The stud's behaviour is placeholder; these tests pin the contracts that stay: where each strand
// lives, how it is read and written, and how a ladder route reaches a storylet.

function fresh(seed = fixtures.seed): GameState {
	const st = newGame(seed);
	const t = startTiles(st);
	begin(st, t[0].x, t[0].y);
	return st;
}
const player = (st: GameState) => st.cultures[st.playerId as number];

describe('reading and writing strands', () => {
	it('reads stored strands, derives food and derives standing as the mean regard of the bands that know it', () => {
		const st = fresh(),
			c = player(st);
		expect(readStrand(st, c, 'numbers')).toBe(c.condition.numbers);
		const regards = Object.values(standingOf(st, c));
		expect(regards).toHaveLength(st.cultures.length - 1);
		expect(readStrand(st, c, 'standing')).toBeCloseTo(regards.reduce((a, b) => a + b, 0) / regards.length);
		addDeed(st, st.cultures[1], c, 6);
		expect(readStrand(st, c, 'standing')).toBeCloseTo((regards.reduce((a, b) => a + b, 0) + 6) / regards.length);
		expect(readStrand(st, c, 'food')).toBeGreaterThan(0);
	});
	it('writes the factors and clamps what has a range', () => {
		const st = fresh(),
			c = player(st);
		writeStrand(c, 'morale', 100);
		expect(c.condition.morale).toBe(10);
		writeStrand(c, 'numbers', -1000000);
		expect(c.condition.numbers).toBe(0);
	});
	it('applies a strand consequence to the bands it names, and to none for a name nobody meets', () => {
		const st = fresh(),
			c = player(st);
		const before = c.condition.buffer;
		apply(st, c, [{ strand: 'buffer', by: 3 }]);
		expect(c.condition.buffer).toBe(before + 3);
		const deeds = () => st.cultures.flatMap((k) => k.knowledge.records.flatMap((r) => r.deeds));
		apply(st, c, [{ strand: 'standing', by: 1, of: ['parent'] }]);
		expect(deeds()).toEqual([]);
	});
	it('applies the legacy prosperity consequence to morale until the corpus is remapped', () => {
		const st = fresh(),
			c = player(st);
		const before = c.condition.morale;
		apply(st, c, [{ prosperity: -2 }]);
		expect(c.condition.morale).toBe(before - 2);
	});
	it('names daughters and the parent as the bands a consequence acts on', () => {
		const st = fresh(),
			c = player(st);
		const daughter = st.cultures.find((k) => k.id !== c.id)!;
		daughter.parent = c.id;
		const before0 = standingOf(st, c)[daughter.id];
		apply(st, c, [{ strand: 'standing', by: 2, of: ['daughters'] }]);
		expect(standingOf(st, c)[daughter.id]).toBeCloseTo(before0 + 2);
		c.parent = daughter.id;
		const before = daughter.condition.buffer;
		apply(st, c, [{ strand: 'buffer', by: 0.1, of: ['parent'] }]);
		expect(daughter.condition.buffer).toBeCloseTo(before + 0.1);
	});
	it('reads a trend against the last snapshot, steady when there is none', () => {
		const st = fresh(),
			c = player(st);
		expect(trendOf(st, c, 'health')).toBe('steady');
		record(st, c, { yield: 1, need: 1, adequacy: 1 });
		c.condition.health -= 1;
		expect(trendOf(st, c, 'health')).toBe('falling');
		expect(holds(st, c, { strand: { id: 'health', trend: 'falling' } })).toBe(true);
	});
});

describe('numbers and daughters', () => {
	it('places the headcount in a size tier', () => {
		expect(numbersTier(0)).toBe(0);
		expect(numbersTier(60)).toBe(2);
		expect(numbersTier(10000)).toBeGreaterThan(numbersTier(60));
	});
	it('takes a daughter band from the parent, who loses the same heads', () => {
		const c = player(fresh()),
			before = c.condition.numbers;
		const d = daughterCondition(c);
		expect(d.numbers + c.condition.numbers).toBe(before);
		expect(d.history).toEqual([]);
	});
	it('resets the seat counter on a whole-band move and cuts the buffer', () => {
		const st = fresh(),
			c = player(st);
		st.era = 3;
		c.condition.buffer = 8;
		conditionStep(st, c, workReading(st, c));
		const settled = c.condition.seatSteps;
		expect(settled).toBe(1);
		c.migrated = true;
		const held = c.condition.buffer;
		conditionStep(st, c, workReading(st, c));
		expect(c.condition.seatSteps).toBe(0);
		expect(c.condition.buffer).toBeLessThan(held);
	});
});

describe('history', () => {
	it('records a snapshot of a living band each step', () => {
		const st = fresh();
		for (let i = 0; i < 4; i++) endEra(st, defaultStep());
		const c = player(st);
		const steps = c.condition.history.map((h) => h.step);
		expect(steps.length).toBeGreaterThan(0);
		expect(steps).toEqual(steps.map((_, i) => i + 1));
		expect(c.condition.history[0].food.need).toBeGreaterThanOrEqual(0);
	});
});
