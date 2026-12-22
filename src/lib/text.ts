/** Small text helpers. No Astro imports, so the tests can use this file directly. */

import letters from './letters.json' with { type: 'json' };

/** What each letter in letters.json turns into. */
const PLAIN = new Map(Object.entries(letters).flatMap(([plain, accented]) => [...accented].map((letter) => [letter, plain])));

/**
 * The part of an address made from a name: "Bram & Daughter" is
 * "bram-and-daughter" and "Łódź" is "lodz". Letters that aren't in letters.json
 * stay, so "東京" is "東京".
 */
export function slugify(name: string): string {
	return name
		.toLowerCase()
		.replace(/[^\0-~]/g, (letter) => PLAIN.get(letter) ?? letter)
		// Some programs save an accent as a character of its own, after its letter.
		.replace(/([a-z])[\u0300-\u036f]+/g, '$1')
		.replace(/['’]/g, '')
		.replace(/&/g, ' and ')
		.replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
		.replace(/^-|-$/g, '');
}

/** What to do when two listings want one address, as the shops of a chain do. */
export const otherSlug = (slug: string, place = ''): string => `Give one of them a slug of its own, such as "${slugify(`${slug} ${place}`)}"`;

/** Cuts text at a word, to at most `max` characters. */
export function cut(text: string, max = 155): string {
	const letters = [...text];
	if (letters.length <= max) return text;
	const short = letters.slice(0, max - 1).join('');
	const end = short.lastIndexOf(' ');
	return `${short.slice(0, end > 0 ? end : undefined).replace(/[,;:.\s]+$/, '')}…`;
}

/** "A", "A and B", "A, B and C". Names with a comma in them get semicolons: "Vera Lindqvist, Caning; Dale End Chairs". */
export function joinNames(names: string[]): string {
	if (names.some((name) => name.includes(','))) return names.join('; ');
	return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : (names[0] ?? '');
}

/** Whether a switch is on: TRUE from a spreadsheet, true or yes from a Markdown file. */
export const isYes = (value: unknown): boolean => ['true', 'yes', '1'].includes(String(value).trim().toLowerCase());

/** The text with a period, unless it ends like a sentence already. */
export const sentence = (text: string): string => (/[.!?…。！？]["'”’)]*$/.test(text) ? text : `${text}.`);

/** The first letter as a capital. */
export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** The first paragraph of a Markdown text, without its marks. */
export function excerpt(body: string | undefined): string | undefined {
	const first = (body ?? '')
		.split(/\n\s*\n/)
		.map((block) => block.trim())
		.find((block) => block && !/^(?:[<#>|-]|\*\s|\d+\.\s|!\[|```)/.test(block));
	return first && cut(first.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_`]/g, '').replace(/\s+/g, ' '));
}

/**
 * Dates without a time are midnight UTC, so they're printed in UTC too, or
 * readers west of Greenwich would see the day before.
 */
export const formatDate = (date: Date, locale: string, options: Intl.DateTimeFormatOptions = { dateStyle: 'long' }): string => new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(date);

/** "Checked in Nov". A date more than eleven months back gets its year. */
export function checkedLine(date: Date, locale: string, now = new Date()): string {
	const old = new Date(now);
	old.setUTCMonth(old.getUTCMonth() - 11);
	return `Checked in ${formatDate(date, locale, { month: 'short', ...(date < old && { year: 'numeric' }) })}`;
}
