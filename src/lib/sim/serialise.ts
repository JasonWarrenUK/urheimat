import type { GameState, SerializedGameState } from '$lib/types';
import { rngFrom } from './engine';

// 2: Treatment of the dead rebuilt as three stages of six parts (was three parts).
// 3: Every part holds a set of value indices (was one index), so a saved run's traits gain a level;
//    where the dead go is no longer a custom (it lives on the funeral acts as readings).
// 4: Every band has a leading family and a leader; a run is 15 steps of 25 years; the order menu
//    is gone, so a culture no longer carries a held set and the state carries its situations.
// 5: Storylets: a culture may lack customs (absent), and the state carries events, story and raised.
// 6: Pressures: a culture carries its pulls, the values it lost and the lands it has lived on; a
//    situation may surface a pressure instead of a storylet.
// 7: Condition strands: a culture carries its condition (headcount, buffer, health, morale, standing,
//    seat counter, ladders, history) instead of prosperity, and the state carries band events.
// 8: Resource pools: the map carries each tile's stocks of soil, pasture, game, fish and wild plants.
// 9: Range: a band carries the fields it cultivates and how long they have gone unneeded.
// 10: History: each snapshot carries the band's seat, traits and absent customs, and a custom change
//     is a band event.
// 11: Dated knowledge: a culture carries its records of the peoples it has met (known and knownEra
//     are gone), and standing is derived from those records instead of stored on the condition.
export const SCHEMA_VERSION = 11;

export function serialiseState(st: GameState): SerializedGameState {
	const { rng, ...rest } = st;
	return { ...rest, rngState: rng.state };
}

export function deserialiseState(
	s: SerializedGameState,
	schemaVersion: number
): GameState | null {
	if (schemaVersion !== SCHEMA_VERSION) return null;
	const { rngState, ...rest } = s;
	return { ...rest, rng: rngFrom(s.seed, rngState) };
}
