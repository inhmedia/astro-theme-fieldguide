/**
 * The rules of the directory: how listings are ordered, which pages exist, what
 * they're called and which of them search engines should skip. Nothing here
 * reads files or knows about Astro. src/lib/content.ts does that part.
 */
import type { SiteConfig } from '../site.config.ts';
import type { ListingFields } from './fields.ts';
import { position } from './pins.ts';
import { capital, cut, joinNames, otherSlug, sentence, slugify } from './text.ts';

export interface Listing extends ListingFields {
	slug: string;
	placeSlug: string;
	/** The file it's written in. */
	source: string;
}

/** What each source hands over. */
export interface Source {
	id: string;
	source: string;
	data: ListingFields;
}

type Settings = Pick<SiteConfig, 'title' | 'homeTitle' | 'description' | 'locale' | 'area' | 'words' | 'categories' | 'map' | 'perPage' | 'minListings'>;

/**
 * Every listing, from both sources, by `order` and then by name. Names of
 * places that make the same address are one place, under the first spelling.
 */
export function getListings(sources: Source[], { locale }: Pick<Settings, 'locale'>): Listing[] {
	const seen = new Map<string, Source>();
	for (const item of sources) {
		const other = seen.get(item.id);
		if (other) throw new Error(`Two listings have the address "${item.id}": ${other.data.name} (${other.source}) and ${item.data.name} (${item.source}). ${otherSlug(item.id, item.data.place)}.`);
		seen.set(item.id, item);
	}
	const names = new Intl.Collator(locale);
	const spelling = new Map<string, string>();
	return sources
		.map(({ id, source, data }) => ({ ...data, slug: id, source, placeSlug: slugify(data.place) }))
		.sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity) || names.compare(a.name, b.name) || (a.slug < b.slug ? -1 : 1))
		.map((listing) => {
			if (!spelling.has(listing.placeSlug)) spelling.set(listing.placeSlug, listing.place);
			return { ...listing, place: spelling.get(listing.placeSlug)! };
		});
}

export const byCategory = (listings: Listing[], slug: string): Listing[] => listings.filter(({ category }) => category === slug);
export const byPlace = (listings: Listing[], slug: string): Listing[] => listings.filter(({ placeSlug }) => placeSlug === slug);

export interface Place {
	slug: string;
	name: string;
	count: number;
}

/** The places that have a page: every one with a listing, by name. With a single one there are none, because its page would repeat the home page. */
export function places(listings: Listing[], locale: string): Place[] {
	const found = new Map<string, Place>();
	for (const { placeSlug, place } of listings) {
		const known = found.get(placeSlug);
		if (known) known.count++;
		else found.set(placeSlug, { slug: placeSlug, name: place, count: 1 });
	}
	const names = new Intl.Collator(locale);
	return found.size > 1 ? [...found.values()].sort((a, b) => names.compare(a.name, b.name)) : [];
}

/** Whether lists end with an index. It has the places, and the categories when there are more than fit in the tabs. */
export const hasIndex = (places: Place[], { categories }: Pick<Settings, 'categories'>): boolean => places.length > 0 || categories.length > 10;

/** The categories that have a page and a tab. With a single one there are none, because its page would repeat the home page. */
export const categoryPages = ({ categories }: Pick<Settings, 'categories'>): Settings['categories'] => (categories.length > 1 ? categories : []);

/**
 * The listings of a category in one place, or none when they get no page of
 * their own. That takes `minListings.combined` of them (0 turns these pages
 * off), and both the place and the category need others as well, or the page
 * would repeat theirs.
 */
export function combinedList(listings: Listing[], category: string, place: string, { minListings }: Pick<Settings, 'minListings'>): Listing[] {
	const [here, alike] = [byPlace(listings, place), byCategory(listings, category)];
	const both = byCategory(here, category);
	return minListings.combined > 0 && both.length >= minListings.combined && both.length < Math.min(here.length, alike.length) ? both : [];
}

export const paths = {
	home: '/',
	category: (category: string) => `/${category}/`,
	place: (place: string) => `/in/${place}/`,
	combined: (category: string, place: string) => `/${category}/in/${place}/`,
	listing: (slug: string) => `/listings/${slug}/`,
	page: (slug: string) => `/${slug}/`,
};

export interface ListPage {
	path: string;
	/** The page's first part: "/bikes/" for "/bikes/2/". */
	root: string;
	category?: string;
	place?: string;
	/** Title tag. */
	title: string;
	heading: string;
	description: string;
	/** 1 for the first page of a list. */
	number: number;
	/** How many pages the list has. */
	pages: number;
	/** How many listings the whole list has. */
	total: number;
	/** The number of the first listing on this page. */
	start: number;
	/** The listings on this page. */
	listings: Listing[];
	noindex: boolean;
}

/** "Bicycles", "Repairers in Fernhill", "Bicycles in Fernhill" or "All repairers". */
export function headingFor(words: Settings['words'], category?: { title: string }, place?: string): string {
	const what = category?.title ?? (place ? capital(words.many) : `All ${words.many}`);
	return place ? `${what} in ${place}` : what;
}

/**
 * Every page that lists listings, in this order:
 *   /                      all of them
 *   /<category>/           one for each category in the settings, even an empty one (see categoryPages)
 *   /in/<place>/           one for each place that has a listing (see places)
 *   /<category>/in/<place>/   see combinedList
 * A list longer than `perPage` goes on at <path>2/, <path>3/. A category or
 * place with fewer than `minListings.index` listings gets `noindex`.
 */
export function pageList(listings: Listing[], settings: Settings): ListPage[] {
	const { words, area, perPage, minListings } = settings;
	const categories = categoryPages(settings);
	const towns = places(listings, settings.locale);

	const list = (root: string, all: Listing[], category?: Settings['categories'][number], place?: Place): ListPage[] => {
		const heading = headingFor(words, category, place?.name);
		const home = root === paths.home;
		// A place's name says where it is, so only a category needs the area added.
		const topic = category && !place ? `${heading} in ${area}` : heading;
		const pages = Math.max(1, Math.ceil(all.length / perPage));
		return Array.from({ length: pages }, (_, i) => {
			const suffix = i ? `, page ${i + 1}` : '';
			const here = all.slice(i * perPage, (i + 1) * perPage);
			return {
				path: i ? `${root}${i + 1}/` : root,
				root,
				...(category && { category: category.slug }),
				...(place && { place: place.slug }),
				title: home && !i ? settings.homeTitle : topic + suffix,
				heading: heading + suffix,
				description: home && !i ? settings.description : describe(topic + suffix, all.length, here, words),
				number: i + 1,
				pages,
				total: all.length,
				start: i * perPage + 1,
				listings: here,
				noindex: !home && all.length < minListings.index,
			};
		});
	};

	return [
		...list(paths.home, listings),
		...categories.flatMap((category) => list(paths.category(category.slug), byCategory(listings, category.slug), category)),
		...towns.flatMap((place) => list(paths.place(place.slug), byPlace(listings, place.slug), undefined, place)),
		...categories.flatMap((category) =>
			towns.flatMap((place) => {
				const both = combinedList(listings, category.slug, place.slug, settings);
				return both.length ? list(paths.combined(category.slug, place.slug), both, category, place) : [];
			}),
		),
	];
}

/** A page's meta description: how many listings the list has, and the first three on this page. */
function describe(topic: string, total: number, listings: Listing[], { one, many }: Settings['words']): string {
	if (!total) return cut(`${topic}: no ${many} listed yet.`);
	const named = listings.slice(0, 3).map(({ name }) => name);
	return cut(`${topic}: ${total} ${total === 1 ? one : many}, ${total > named.length ? 'including ' : ''}${joinNames(named)}.`);
}

/** The summary and the price as sentences: "Resoles and stitched welts. Heels from $18." */
export const summaryLine = ({ summary, price }: Pick<Listing, 'summary' | 'price'>): string => [summary, price].flatMap((text) => (text ? sentence(text) : [])).join(' ');

/** Title tag of a listing's page: "Pell Bindery, Fernhill". Without the place when that passes 60 characters, and cut if the name alone does. */
export function listingTitle({ name, place }: Listing): string {
	const full = `${name}, ${place}`;
	return [...full].length > 60 ? cut(name, 60) : full;
}

/**
 * Others in the same category: those in the same place first, then the closest
 * on the map, then those without coordinates. Equal ones keep the list's order.
 */
export function nearby(listing: Listing, listings: Listing[], count: number, map: Settings['map']): Listing[] {
	const here = position(listing.lat, listing.lng, map);
	const distance = (other: Listing) => {
		if (other.placeSlug === listing.placeSlug) return -1;
		const there = position(other.lat, other.lng, map);
		return here && there ? Math.hypot(here.x - there.x, here.y - there.y) : Infinity;
	};
	return byCategory(listings, listing.category)
		.filter(({ slug }) => slug !== listing.slug)
		.map((other) => ({ other, away: distance(other) }))
		.sort((a, b) => (a.away === b.away ? 0 : a.away - b.away))
		.slice(0, count)
		.map(({ other }) => other);
}

/** Stops the build when settings and pages would want the same address, or a setting can't work. `pages` holds the names of the files in src/content/pages/. */
export function checkSettings({ categories, locale, timeZone, map, perPage }: Pick<SiteConfig, 'categories' | 'locale' | 'timeZone' | 'map' | 'perPage'>, pages: string[]): void {
	const stop = (message: string): never => {
		throw new Error(`${message} (src/site.config.ts)`);
	};
	// "/2/" is the second page of the home page's list.
	const taken = (slug: string) => ['in', 'listings', '404'].includes(slug) || /^\d+$/.test(slug);
	const seen = new Set<string>();
	for (const { slug, type } of categories) {
		if (taken(slug)) stop(`A category can't have the slug "${slug}": the site uses /${slug}/ itself.`);
		if (slug !== slugify(slug)) stop(`The category slug "${slug}" can't be an address. Use "${slugify(slug)}".`);
		if (seen.has(slug)) stop(`Two categories have the slug "${slug}".`);
		if (pages.includes(slug)) stop(`The category "${slug}" and the page src/content/pages/${slug}.md would both be at /${slug}/. Rename one of them.`);
		if (type !== undefined && !/^[A-Z][A-Za-z]+$/.test(type)) stop(`The category "${slug}" has the type "${type}", and types are written like "BikeStore". The list is at https://schema.org/LocalBusiness`);
		seen.add(slug);
	}
	for (const page of pages) {
		if (page.includes('/')) throw new Error(`The page src/content/pages/${page}.md is in a folder. Move it to src/content/pages/, where the site looks for pages.`);
		if (taken(page)) throw new Error(`The page src/content/pages/${page}.md needs another name: the site uses /${page}/ itself.`);
	}
	try {
		new Intl.Locale(locale);
	} catch {
		stop(`locale "${locale}" isn't a language. Write it like "en-US", with a hyphen`);
	}
	try {
		new Intl.DateTimeFormat('en', { timeZone });
	} catch {
		stop(`timeZone "${timeZone}" isn't a time zone. Use a name such as "America/New_York".`);
	}
	if (map && (map.north <= map.south || map.east === map.west)) stop('The map needs its north edge above its south edge, and different east and west edges.');
	if (!(perPage >= 1)) stop('perPage has to be 1 or more.');
}
