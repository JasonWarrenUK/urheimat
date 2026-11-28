<script lang="ts">
	import type { GameState } from '$lib/types';
	import { SLOTS } from '$lib/sim/slots';
	import { sameCustom, sameSet, setName } from '$lib/sim/engine';
	import { activeParts } from '$lib/sim/predicates';
	import { CULTURE_COLOUR, TERRAIN_LABEL } from '$lib/sim/display';
	import type { PeopleView } from '$lib/sim/knowledge';

	// One people as the player's band believes it to be (4SD.13): the name last heard, how it was
	// filed and its customs as last seen. A mistaken identity shows as the band believes it.
	interface Props {
		gameState: GameState;
		people: PeopleView;
	}

	let { gameState, people }: Props = $props();

	const w = $derived(people.contact);
	const rel = $derived(
		w === null ? `not seen since era ${people.step}` : w >= 1 ? 'close neighbours' : w >= 0.5 ? 'in touch' : w > 0 ? 'distant' : 'out of touch'
	);
	const terrain = $derived(gameState.map.tiles[people.y][people.x]);
	const diffs = $derived(
		SLOTS.map((slot, si) => {
			if (sameCustom(people.traits[si], gameState.ancestral[si])) return null;
			const parts = slot.features
				.map((_f, fi) => (sameSet(people.traits[si][fi], gameState.ancestral[si][fi]) ? null : setName(si, fi, people.traits[si][fi])))
				.filter((x): x is string => x !== null);
			return `${slot.name.toLowerCase()}: ${parts.join(', ')}`;
		}).filter((x): x is string => x !== null)
	);
	// Only parts live in the ancestral culture count; a dormant part was never there to keep.
	const ancestralParts = $derived(activeParts(gameState.ancestral));
	const keptParts = $derived(ancestralParts.filter(([si, fi]) => sameSet(people.traits[si][fi], gameState.ancestral[si][fi])).length);
</script>

<div class="kin" class:dead={w === null}>
	<div class="head">
		<b><span style:color={CULTURE_COLOUR[people.colour % CULTURE_COLOUR.length]}>●</span> the {people.name}</b>
		<span class="small muted">{w === null ? 'last seen on the ' : ''}{TERRAIN_LABEL[terrain]}, {rel}</span>
	</div>
	<div class="small faint">
		{#if people.parent}the people you came from; {:else if people.kinOf}kin of the {people.kinOf}; {/if}
		{#if people.formerNames.length}once called the {people.formerNames.join(', the ')}; {/if}
		as last known (era {people.step}), keeps {keptParts} of {ancestralParts.length} ancestral parts
	</div>
	<div class="diff">
		{#if diffs.length}
			{diffs.join(' · ')}
		{:else}
			Nothing known to have changed.
		{/if}
	</div>
</div>
