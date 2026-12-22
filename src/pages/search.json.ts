/** The search index: one small record per listing, loaded when someone first uses the search. */
import type { APIRoute } from 'astro';
import { getDirectory } from '../lib/content';
import { parseHours } from '../lib/hours';
import { paths } from '../lib/listings';
import { position } from '../lib/pins';
import type { SearchRecord } from '../lib/search';
import { checkedLine } from '../lib/text';
import { href } from '../lib/urls';
import { site } from '../site.config';

export const GET: APIRoute = async () => {
	const { listings } = await getDirectory();
	const records = listings.map((listing): SearchRecord => {
		const category = site.categories.find(({ slug }) => slug === listing.category)!;
		const features = site.features.filter(({ slug }) => listing.features.includes(slug));
		return {
			slug: listing.slug,
			url: href(paths.listing(listing.slug)),
			name: listing.name,
			category: listing.category,
			color: category.color ?? 'var(--cat-all)',
			place: listing.place,
			near: listing.placeSlug,
			summary: listing.summary,
			price: listing.price,
			...Object.fromEntries(features.map(({ slug }) => [`feature-${slug}`, true])),
			hours: listing.hours ? parseHours(listing.hours) : undefined,
			checked: listing.checked && checkedLine(listing.checked, site.locale),
			sponsored: listing.sponsored || undefined,
			at: position(listing.lat, listing.lng, site.map) ?? undefined,
			// "repairer" is in every record, so "shoe repair" finds the shoe repairers.
			text: [listing.name, listing.place, listing.summary, category.name, category.title, ...features.map(({ label }) => label), site.words.one].join(' '),
		};
	});
	return new Response(JSON.stringify(records), { headers: { 'Content-Type': 'application/json' } });
};
