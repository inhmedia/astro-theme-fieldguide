/** Reads the content through Astro. The rules for it are in listings.ts. */
import { type CollectionEntry, getCollection } from 'astro:content';
import { type Listing, checkSettings, getListings, places } from './listings.ts';
import { slugify } from './text.ts';
import { site } from '../site.config';

async function load() {
	const [rows, files, pages] = await Promise.all([getCollection('sheet'), getCollection('listings'), getCollection('pages')]);
	checkSettings(site, pages.map(({ id }) => id));
	const sources = [
		...rows.map(({ id, data, filePath = '' }) => ({ id, data, source: filePath })),
		// A file without a slug goes by its own name: "pell-bindery.md" is at /listings/pell-bindery/.
		...files.map(({ id, data, filePath = '' }) => ({ id: data.slug ?? slugify(id.replace(/^.*\/|\.md$/g, '')), data, source: filePath })),
	];
	const listings = getListings(sources, site);
	return { listings, places: places(listings, site.locale) };
}

let directory: ReturnType<typeof load> | undefined;
/** Every listing in the site's order, and the places that have a page. A build reads them once; the dev server looks for changes. */
export const getDirectory = () => (import.meta.env.PROD ? (directory ??= load()) : load());

/** The Markdown file behind a listing, if it has one. */
export async function getFile({ source }: Listing): Promise<CollectionEntry<'listings'> | undefined> {
	return (await getCollection('listings', ({ filePath }) => filePath === source))[0];
}

export const getPages = () => getCollection('pages');
