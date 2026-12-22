/**
 * JSON-LD. Every node has an @id, so the graph on a page links up:
 * WebSite and WebPage point at the Organization, and the WebPage points at its
 * list or its business.
 */
import { site } from '../site.config';
import { parseHours, specification } from './hours.ts';
import { type Listing, paths } from './listings.ts';
import { absolute } from './urls.ts';

type Node = Record<string, unknown>;

export interface Crumb {
	name: string;
	path: string;
}

export const ids = {
	website: (origin: URL) => `${absolute('/', origin)}#website`,
	organization: (origin: URL) => `${absolute('/', origin)}#organization`,
	webpage: (page: string) => `${page}#webpage`,
	breadcrumb: (page: string) => `${page}#breadcrumb`,
	list: (page: string) => `${page}#list`,
	business: (page: string) => `${page}#business`,
};

export const websiteNode = (origin: URL): Node => ({
	'@type': 'WebSite',
	'@id': ids.website(origin),
	url: absolute('/', origin),
	name: site.title,
	description: site.description,
	inLanguage: site.locale,
	publisher: { '@id': ids.organization(origin) },
});

/** `logo` is the full address of the copy of the logo. */
export const organizationNode = (origin: URL, logo: string): Node => ({
	'@type': 'Organization',
	'@id': ids.organization(origin),
	name: site.organization.name,
	url: site.organization.url ?? absolute('/', origin),
	logo: { '@type': 'ImageObject', url: logo },
	...(site.social.length > 0 && { sameAs: site.social }),
});

export const breadcrumbNode = (page: string, crumbs: Crumb[], origin: URL): Node => ({
	'@type': 'BreadcrumbList',
	'@id': ids.breadcrumb(page),
	itemListElement: crumbs.map(({ name, path }, i) => ({ '@type': 'ListItem', position: i + 1, name, item: absolute(path, origin) })),
});

export const listNode = (page: string, { listings, start, total }: { listings: Listing[]; start: number; total: number }, origin: URL): Node => ({
	'@type': 'ItemList',
	'@id': ids.list(page),
	numberOfItems: total,
	itemListElement: listings.map(({ slug, name }, i) => ({ '@type': 'ListItem', position: start + i, name, url: absolute(paths.listing(slug), origin) })),
});

/** Only what the owner filled in: the name of the area isn't a state. */
function stateAndCountry({ region = site.region }: Listing): Node {
	return { ...(region && { addressRegion: region }), ...(site.country && { addressCountry: site.country }) };
}

export const businessNode = (page: string, listing: Listing, image: string | undefined): Node => ({
	'@type': site.categories.find(({ slug }) => slug === listing.category)?.type ?? 'LocalBusiness',
	'@id': ids.business(page),
	name: listing.name,
	description: listing.summary,
	url: listing.url ?? page,
	...(image && { image }),
	...(listing.phone && { telephone: listing.phone }),
	address: { '@type': 'PostalAddress', ...(listing.address && { streetAddress: listing.address }), addressLocality: listing.place, ...stateAndCountry(listing) },
	...(listing.lat !== undefined && { geo: { '@type': 'GeoCoordinates', latitude: listing.lat, longitude: listing.lng } }),
	...(listing.hours && { openingHoursSpecification: specification(parseHours(listing.hours)) }),
	mainEntityOfPage: { '@id': ids.webpage(page) },
});
