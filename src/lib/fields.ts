/**
 * The fields of a listing and the rules for them. A row of the spreadsheet and
 * the front matter of a Markdown file go through the same rules, so everything
 * here accepts text ("TRUE", "2026-11-12") as well as YAML's own types.
 */
import { z } from 'astro/zod';
import type { SiteConfig } from '../site.config.ts';
import { parseCsv } from './csv.ts';
import { parseHours } from './hours.ts';
import { dial } from './phone.ts';
import { isYes, otherSlug, slugify } from './text.ts';

/** What a tick box in a spreadsheet leaves in the CSV file. */
const TICK = /^(?:true|false)$/i;

const blank = (value: unknown) => value === undefined || value === null || (typeof value === 'string' && !value.trim());

/** What was written, or "" when the field isn't there. */
const cell = z.unknown().default('');

/** A rule: turns what was written into a value, or throws an error that says what's wrong with it. */
const field = <T>(name: string, read: (text: string, raw: unknown) => T) => {
	const read1 = (raw: unknown, ctx: z.RefinementCtx): T => {
		try {
			return read(String(raw).trim(), raw);
		} catch (error) {
			ctx.addIssue({ code: 'custom', message: `${name} ${(error as Error).message}` });
			return z.NEVER;
		}
	};
	return {
		required: () => cell.transform((raw, ctx) => (blank(raw) ? (ctx.addIssue({ code: 'custom', message: `${name} is missing` }), z.NEVER) : read1(raw, ctx))),
		optional: () => z.unknown().transform((raw, ctx) => (blank(raw) ? undefined : read1(raw, ctx))).optional(),
	};
};

/** One line of text, however it was typed. */
const text = (name: string) => field(name, (value) => value.replace(/\s+/g, ' '));

const number = (name: string, limit = Infinity) =>
	field(name, (value) => {
		// A sheet from a country that writes 40,28 for 40.28.
		const result = Number(value.replace(/^(-?\d+),(\d+)$/, '$1.$2'));
		if (Number.isNaN(result)) throw new Error(`"${value}" isn't a number`);
		if (Math.abs(result) > limit) throw new Error(`"${value}" is out of range`);
		return result;
	});

const toggle = (name: string) =>
	cell.transform((raw, ctx) => {
		if (isYes(raw)) return true;
		if (blank(raw) || ['false', 'no', '0'].includes(String(raw).trim().toLowerCase())) return false;
		ctx.addIssue({ code: 'custom', message: `${name} "${raw}" should be TRUE or FALSE` });
		return z.NEVER;
	});

/** 2026-11-12, or a date the way a spreadsheet program rewrites it: 11/12/2026, 11/12/26 or 12.11.2026. */
const date = (order: SiteConfig['dateOrder']) =>
	field('checked', (value, raw) => {
		if (raw instanceof Date) return raw;
		if (TICK.test(value)) throw new Error(`needs a date, such as 2026-11-12, and has "${value}". Give a column of tick boxes another name, such as Verified`);
		const stop = (problem: string): never => {
			throw new Error(`"${value}" ${problem} 2026-11-12`);
		};
		let [, year = '', month = '', day = ''] = value.match(/^(\d{4})[/.-](\d\d?)[/.-](\d\d?)$/) ?? [];
		if (!year) {
			const [, first = '', second = '', end = ''] = value.match(/^(\d\d?)[/.-](\d\d?)[/.-](\d{4}|\d\d)$/) ?? stop("isn't a date. Write it as");
			if (!order) stop("can be read two ways. Set dateOrder in src/site.config.ts to 'month-first' or 'day-first', or write it as");
			[month, day] = order === 'month-first' ? [first, second] : [second, first];
			year = end.padStart(4, '20');
		}
		const result = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
		// Date turns February 30 into March 2.
		if (result.getUTCMonth() !== Number(month) - 1 || result.getUTCDate() !== Number(day)) stop(`isn't a date${value.startsWith(year) ? '' : ` with the ${order!.replace('-', ' ')}, which is the dateOrder in src/site.config.ts`}. Write it as`);
		return result;
	});

const phone = field('phone', (value) => {
	// A program that takes the column for numbers can write 5705550112.0.
	const number = value.replace(/\.0$/, '');
	dial(number);
	return number;
});

const url = field('url', (value) => {
	// "n/a", "N.A.", "none" and "-" say that there isn't one.
	if (/^(?:n\.?\/?a\.?|none|[-–—]+)$/i.test(value)) return undefined;
	const address = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
	const { hostname, username, href } = /^https?:\/\/\S+$/i.test(address) && URL.canParse(address) ? new URL(address) : { hostname: '', username: '', href: '' };
	// "@pell" isn't a site, and an email address would be a user name.
	if (!/[^.]\.[^.]/.test(hostname) || username) throw new Error(`"${value}" isn't a web address`);
	return href;
});

const hours = field('hours', (value) => {
	try {
		parseHours(value);
	} catch (error) {
		throw new Error(`can't be read. ${(error as Error).message}`);
	}
	return value;
});

/** One of the slugs in the settings, however it's capitalized. */
function known(value: string, slugs: string[]): string {
	const slug = slugify(value);
	if (!slugs.includes(slug)) throw new Error(`"${value}" isn't in src/site.config.ts, which has ${slugs.join(', ') || 'none'}`);
	return slug;
}

export const listingFields = (site: SiteConfig) => {
	const categories = site.categories.map(({ slug }) => slug);
	const features = site.features.map(({ slug }) => slug);
	return z
		.object({
			name: text('name').required(),
			/** Address of the page, when it shouldn't come from the name. */
			slug: field('slug', (value) => {
				if (slugify(value) !== value) throw new Error(`"${value}" can't be an address. Use "${slugify(value)}"`);
				return value;
			}).optional(),
			/** A category's slug in src/site.config.ts. */
			category: field('category', (value) => known(value, categories)).required(),
			/** The town, or whatever a place is called in this directory. */
			place: field('place', (value) => {
				if (!slugify(value)) throw new Error(`"${value}" has no letters or numbers`);
				return value.replace(/\s+/g, ' ');
			}).required(),
			/** One or two sentences, shown in lists. */
			summary: text('summary').required(),
			price: text('price').optional(),
			address: text('address').optional(),
			/** State, province or region, when it isn't the one in the settings. */
			region: text('region').optional(),
			lat: number('lat', 90).optional(),
			lng: number('lng', 180).optional(),
			phone: phone.optional(),
			url: url.optional(),
			/** One line, such as "Mon-Wed 9:00-17:30; Fri 11:00-14:00, 17:00-22:00". See src/lib/hours.ts. */
			hours: hours.optional(),
			/** Feature slugs: a list, or one text with ";" between them. */
			features: cell.transform((raw, ctx) => {
				const list = (Array.isArray(raw) ? raw.map(String) : String(raw ?? '').split(/[;,]/)).map((item) => item.trim()).filter(Boolean);
				try {
					return [...new Set(list.map((item) => known(item, features)))];
				} catch (error) {
					ctx.addIssue({ code: 'custom', message: `features ${(error as Error).message}` });
					return z.NEVER;
				}
			}),
			/** A file name in src/images/. */
			image: text('image').optional(),
			imageAlt: text('imageAlt').optional(),
			/** The day someone last checked these details. */
			checked: date(site.dateOrder).optional(),
			/** Low numbers come first. Listings without one follow, by name. */
			order: number('order').optional(),
			sponsored: toggle('sponsored'),
			/** Asks search engines not to list this page. */
			noindex: toggle('noindex'),
		})
		.superRefine(({ lat, lng }, ctx) => {
			if ((lat === undefined) !== (lng === undefined)) ctx.addIssue({ code: 'custom', message: 'lat and lng go together: fill in both or neither' });
		});
};

export type ListingFields = z.output<ReturnType<typeof listingFields>>;

const REQUIRED = ['name', 'category', 'place', 'summary'];

/**
 * Other names people give a column, in small letters and without spaces. When a sheet has several of them, the first one here counts.
 * With both a short description and a description, each listing gets the first that has text.
 */
export const ALSO: Partial<Record<keyof ListingFields, string[]>> = {
	name: ['businessname', 'listingname', 'business', 'company'],
	place: ['town', 'city'],
	summary: ['shortdescription', 'description'],
	price: ['prices', 'pricing'],
	address: ['streetaddress', 'street'],
	region: ['state', 'province'],
	lat: ['latitude'],
	lng: ['longitude', 'long', 'lon'],
	phone: ['phonenumber', 'telephone', 'telephonenumber', 'tel'],
	url: ['website', 'websiteurl', 'webaddress', 'web', 'link'],
	hours: ['openinghours', 'openhours', 'businesshours', 'openingtimes'],
	image: ['photo', 'picture', 'imagefile'],
	imageAlt: ['alttext', 'imagedescription', 'photodescription'],
	checked: ['lastchecked', 'datechecked', 'checkedon', 'lastverified'],
	order: ['sortorder'],
};

const SWITCHES = ['sponsored', 'noindex'];

/** Whether a column called "Photo" or the like is about something else: it has pictures on another site or tick boxes, and not one file name. */
const notFiles = (cells: string[]): boolean => {
	const written = cells.filter(Boolean);
	return written.length > 0 && written.every((cell) => TICK.test(cell) || /^(?:(?:https?:)?\/\/|www\.)/i.test(cell));
};

/**
 * The spreadsheet as entries for Astro's file() loader. Columns can be in any
 * order and written in any case, and go by the names in ALSO as well. `unused`
 * hears which columns aren't read. One error lists every row that needs fixing.
 */
export function readRows(csv: string, site: SiteConfig, unused?: (columns: string[]) => void): ({ id: string } & Record<string, string>)[] {
	if (csv.includes('\uFFFD')) throw new Error('This file isn\'t saved as UTF-8, so some letters are lost. In Excel, save it as "CSV UTF-8 (Comma delimited)".');
	const schema = listingFields(site);
	const plain = (name: string) => name.toLowerCase().replace(/[\s_-]/g, '');
	const parsed = parseCsv(csv);
	const written = Object.keys(parsed[0]?.row ?? {});
	/** The columns each field is in, the first one first. Its own name goes before another one. */
	const columns = new Map(
		(Object.keys(schema.shape) as (keyof ListingFields)[]).flatMap((name) => {
			const own = written.find((head) => plain(head) === plain(name));
			const others = (ALSO[name] ?? [])
				.flatMap((called) => written.find((head) => plain(head) === called) ?? [])
				.filter((head) => name !== 'image' || !notFiles(parsed.map(({ row }) => row[head] ?? '')));
			const found = own ? [own] : name === 'summary' ? others : others.slice(0, 1);
			return found.length ? [[name as string, found] as const] : [];
		}),
	);
	/** The column a row's field comes from: the first with something in it. */
	const from = (heads: string[], row: Record<string, string>) => heads.find((head) => row[head]);
	const read = (row: Record<string, string>): Record<string, string> =>
		Object.fromEntries([...columns].flatMap(([name, heads]) => {
			const head = from(heads, row);
			return head === undefined ? [] : [[name, row[head]]];
		}));
	const missing = REQUIRED.filter((name) => parsed.length && !columns.has(name));
	if (missing.length) throw new Error(`There is no ${missing.map((name) => `"${name}"`).join(' or ')} column. The first line of the file has to hold the column names.`);
	const used = new Set([...columns.values()].flatMap((heads) => [heads[0], ...parsed.map(({ row }) => from(heads, row))]));
	const left = written.filter((column) => column && !used.has(column));
	if (left.length) unused?.(left);

	const rows = parsed
		.map(({ line, row }) => ({ line, fields: read(row) }))
		// A column of tick boxes says FALSE all the way down, so a row with nothing else in it is blank.
		.filter(({ fields }) => Object.entries(fields).some(([name, value]) => !SWITCHES.includes(name) && !TICK.test(value)));

	const problems: string[] = [];
	const seen = new Map<string, string>();
	const entries = rows.map(({ line, fields }) => {
		const where = `line ${line}${fields.name ? ` (${fields.name})` : ''}`;
		const report = (message: string) => problems.push(`${where.replace('l', 'L')}: ${message}`);
		const result = schema.safeParse(fields);
		for (const { message } of result.error?.issues ?? []) report(message);
		const id = fields.slug ?? slugify(fields.name ?? '');
		if (fields.name && !id) report('the name has no letters or numbers to make an address from. Fill in a slug');
		if (id && seen.has(id)) problems.push(`${seen.get(id)!.replace('l', 'L')} and ${where} both have the address "${id}". ${otherSlug(id, fields.place)}`);
		seen.set(id, seen.get(id) ?? where);
		return { ...fields, id };
	});
	if (problems.length) throw new Error(`These rows need fixing:\n${problems.map((problem) => `  ${problem}`).join('\n')}`);
	return entries;
}
