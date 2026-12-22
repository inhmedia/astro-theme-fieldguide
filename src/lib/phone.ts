/** Phone numbers, as people write them: "(570) 555-0112", "+1 570 555 0112", "570-555-0112 ext. 12". */
const PHONE = /^(\+?[\d\s().\u2010-\u2015-]+?)(?:[\s,;]*(?:extension|ext|x|#)[\s.:]*(\d{1,7}))?$/i;

/** The start of a number with its country code: +44, 0044, or 011 44 from the US. */
const ABROAD = /^(?:\+|\(?(?:00|011))/;

/** The link that dials a number. Throws an error that says what's wrong when the text isn't one phone number. */
export function dial(phone: string): string {
	let [, number = '', extension] = phone.match(PHONE) ?? [];
	if (ABROAD.test(number)) {
		// The zero in "+44 (0)20 7946 0958" is only dialed inside the country.
		number = number.replace(/\(\s*0\s*\)/, '');
		if (/.\(\s*0/.test(number)) throw new Error(`"${phone}" has a zero in brackets, which some countries drop in calls from abroad and others keep. Write the number as it's dialed from abroad, without the brackets`);
	}
	const digits = number.replace(/[^\d+]/g, '');
	// No number inside a country has more than 13 digits, so more than that is two numbers.
	if (!/^(?:(?:\+|00|011)\d{6,15}|\d{3,13})$/.test(digits)) throw new Error(`"${phone}" isn't one phone number. Write it as 570-555-0112 or 570-555-0112 ext. 12, or leave it empty`);
	return `tel:${digits}${extension ? `;ext=${extension}` : ''}`;
}
