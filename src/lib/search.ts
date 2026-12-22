/** One listing in /search.json, and what the search box matches. */
import type { Week } from './hours.ts';
import type { Point } from './pins.ts';

export interface SearchRecord {
	slug: string;
	/** Address of its page, with the site's subfolder if it has one. */
	url: string;
	name: string;
	category: string;
	color: string;
	place: string;
	/** The place's slug, which "Near" goes by. */
	near: string;
	summary: string;
	price?: string;
	/** The symbols beside it: "feature-walk" is the name Entry.astro gives the one for `walk`. */
	[feature: `feature-${string}`]: true;
	hours?: Week;
	/** "Checked in Nov". */
	checked?: string;
	sponsored?: boolean;
	/** Where its pin goes, in the units of the map. */
	at?: Point;
	/** Everything the search box matches, as it's written. The browser folds it. */
	text: string;
}

/** Letters that aren't an a to z with an accent on it. The rest of letters.json is what `normalize` does. */
const LETTERS: Record<string, string> = { đ: 'd', ð: 'd', ħ: 'h', ı: 'i', ł: 'l', ø: 'o', æ: 'ae', œ: 'oe', ß: 'ss', þ: 'th' };

/** Small letters without accents, and a space for everything between words. Listings and searches both go through this. */
export const fold = (text: string): string =>
	text
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\p{M}'’]/gu, '')
		.replace(/[^\0-~]/g, (letter) => LETTERS[letter] ?? letter)
		.replace(/[^\p{L}\p{N}]+/gu, ' ');

/**
 * A test for one search: every word typed has to be somewhere in the text.
 * An "s" at the end of a word is dropped, so "clocks" finds "clock".
 */
export function finder(query: string): (text: string) => boolean {
	const words = fold(query).replace(/\Bs(?!\S)/g, '').split(' ');
	return (text) => {
		const folded = fold(text);
		return words.every((word) => folded.includes(word));
	};
}
