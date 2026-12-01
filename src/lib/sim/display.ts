import type { MapTerrain } from '$lib/types';

export const TERRAIN_COLOUR: Record<MapTerrain, string> = {
	water: '#2b4a6b',
	coast: '#7d9c86',
	marsh: '#4f6a4a',
	river: '#6f8f5a',
	forest: '#3f5a36',
	steppe: '#a08d52',
	desert: '#c2a069',
	mountain: '#6e6459'
};

export const TERRAIN_LABEL: Record<MapTerrain, string> = {
	water: 'Sea',
	coast: 'Coast',
	marsh: 'Marsh',
	river: 'River valley',
	forest: 'Forest',
	steppe: 'Steppe',
	desert: 'Desert',
	mountain: 'Mountains'
};

export const CULTURE_COLOUR = [
	'#e6dcc6',
	'#c99a47',
	'#6fae95',
	'#c8603f',
	'#9fb3d8',
	'#d69bc4',
	'#8fd0d8',
	'#e0c48a',
	'#b0b0b0',
	'#8fbf6f'
];

// The player's own band takes the first colour; every people it knows of takes one of the rest by
// its record id (4SD.13), so a colour names a belief and never the band behind it.
export const OWN_COLOUR = CULTURE_COLOUR[0];
export const peopleColour = (record: number): string => CULTURE_COLOUR[1 + (record % (CULTURE_COLOUR.length - 1))];

// Canvas fill/stroke colours that can't read CSS custom properties directly.
// Resolved from the live theme tokens at draw time so both variants track the toggle.
export interface CanvasColours {
	ink: string;
	accent: string;
	markerInk: string;
	markerEdge: string;
	markerOwn: string;
}
const CANVAS_FALLBACK: CanvasColours = { ink: '#e0ede7', accent: '#62c2a0', markerInk: '#1a140e', markerEdge: 'rgba(0, 0, 0, 0.6)', markerOwn: '#ffffff' };
export function themeCanvasColours(): CanvasColours {
	if (typeof window === 'undefined') return CANVAS_FALLBACK;
	const styles = getComputedStyle(document.documentElement);
	const read = (name: string, fallback: string): string => styles.getPropertyValue(name).trim() || fallback;
	return {
		ink: read('--ink', CANVAS_FALLBACK.ink),
		accent: read('--accent', CANVAS_FALLBACK.accent),
		markerInk: read('--marker-ink', CANVAS_FALLBACK.markerInk),
		markerEdge: read('--marker-edge', CANVAS_FALLBACK.markerEdge),
		markerOwn: read('--marker-own', CANVAS_FALLBACK.markerOwn)
	};
}
