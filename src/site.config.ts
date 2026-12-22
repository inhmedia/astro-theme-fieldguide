/**
 * Fieldguide: site settings.
 *
 * Everything the owner of a directory changes is here: its name, the
 * categories, the map, the words on the search form and the footer. The
 * listings are in src/data/listings.csv and src/content/listings/.
 */

export interface Category {
	/** The address of its page, "/bikes/", and what listings write in their `category` field. */
	slug: string;
	/** Short name for the tab. Up to about nine letters fits on a phone. */
	name: string;
	/** Heading of its page. */
	title: string;
	/** A file name in src/icons/, without ".svg". */
	icon?: string;
	/** Color of its tab and pins, with white text on it. Any CSS color, or a token from tokens.css. */
	color?: string;
	/** A type of LocalBusiness from schema.org, such as "BikeStore". */
	type?: string;
}

export interface Feature {
	/** What listings write in their `features` field. */
	slug: string;
	label: string;
	/** A file name in src/icons/, without ".svg". */
	icon: string;
}

export interface MapSettings {
	/** An SVG in public/, a picture in src/images/, or a full address. */
	src: string;
	alt: string;
	/** Size of the picture in pixels, or in the units of an SVG's viewBox. */
	width: number;
	height: number;
	/** The degrees at its four edges. South and west of zero are negative. */
	north: number;
	south: number;
	east: number;
	west: number;
}

export interface NavLink {
	label: string;
	href: string;
}

export interface SiteConfig {
	/** Name of the directory. */
	title: string;
	/** The line next to the name on the home page. */
	tagline: string;
	/** Title tag of the home page, before the site's name. */
	homeTitle: string;
	/** Meta description of the home page, and of pages with none of their own. */
	description: string;
	/** Address of the site, with no slash at the end. */
	url: string;
	/** Language and country for dates and sorting, such as "en-US". */
	locale: string;
	/** The area the directory covers, as you'd say it in a title. */
	area: string;
	/** State, province or region of every listing, such as "PA", for structured data. A listing can have its own. */
	region?: string;
	/** Country of every listing in two letters, such as "US", for structured data. */
	country?: string;
	/** How the spreadsheet writes dates with slashes: 'month-first' when 11/12/2026 is November 12, 'day-first' when it's December 11. */
	dateOrder?: 'month-first' | 'day-first';
	/** Time zone of the opening hours, such as "America/New_York". */
	timeZone: string;
	/** 12 for "5:30 pm", 24 for "17:30". */
	clock: 12 | 24;
	author: { name: string; url?: string };
	/** The publisher, for structured data. `logo` is a picture in src/images/. */
	organization: { name: string; logo: string; url?: string };
	/** What you call a listing and a place, and the words on the search form. */
	words: {
		one: string;
		many: string;
		place: string;
		search: string;
		placeholder: string;
		anywhere: string;
		find: string;
	};
	/** In the order of the tabs. The first ten get a tab; more are listed under "All categories". */
	categories: Category[];
	/** The symbols beside a listing. */
	features: Feature[];
	/** Set to null for a directory without a map. */
	map: MapSettings | null;
	/** Listings on one page of a list. */
	perPage: number;
	/** How many listings a page needs. */
	minListings: {
		/** Category and place pages with fewer ask search engines not to list them. */
		index: number;
		/** Pages for a category in one place, such as /bikes/in/old-quay/, exist from this many. 0 turns them off. */
		combined: number;
	};
	/** The `rel` of links to a listing's own site, such as "nofollow". Sponsored listings also get "sponsored". */
	linkRel: string;
	/** The strip at the bottom that asks for new listings. Set to null to leave it out. */
	add: { title: string; text: string; button: string; href: string } | null;
	/** Links at the top of every page. */
	nav: NavLink[];
	footer: { text: string; links: NavLink[] };
	/** Your own profiles elsewhere, for structured data. */
	social: string[];
	/** Picture for links shared on social sites, in src/images/. The theme cuts a copy of 1200 by 630 pixels from it. */
	defaultImage: { src: string; alt: string };
	/** The footer line "Theme: Fieldguide by PixelRaider". */
	credit: boolean;
}

export const site: SiteConfig = {
	title: 'The Mending List',
	tagline: 'Local repairers, with prices and opening hours.',
	homeTitle: 'Local repairers in Tansy County',
	description: 'Repairers in Tansy County for shoes, clocks, lamps, instruments, books, bicycles and chairs, with prices and opening hours.',
	url: 'https://mendinglist.example',
	locale: 'en-US',
	area: 'Tansy County',
	dateOrder: 'month-first',
	timeZone: 'America/New_York',
	clock: 12,
	author: { name: 'The Mending List' },
	organization: { name: 'The Mending List', logo: 'logo.png' },
	words: {
		one: 'repairer',
		many: 'repairers',
		place: 'town',
		search: 'What’s broken?',
		placeholder: 'Try mantel clock or banjo',
		anywhere: 'Anywhere in the county',
		find: 'Find a repairer',
	},
	categories: [
		{ slug: 'shoes', name: 'Shoes', title: 'Shoes and boots', icon: 'shoes', color: 'var(--cat-shoes)' },
		{ slug: 'clocks', name: 'Clocks', title: 'Clocks and watches', icon: 'clocks', color: 'var(--cat-clocks)' },
		{ slug: 'lamps', name: 'Lamps', title: 'Lamps and small electrics', icon: 'lamps', color: 'var(--cat-lamps)' },
		{ slug: 'music', name: 'Music', title: 'Musical instruments', icon: 'music', color: 'var(--cat-music)' },
		{ slug: 'books', name: 'Books', title: 'Books and paper', icon: 'books', color: 'var(--cat-books)' },
		{ slug: 'bikes', name: 'Bikes', title: 'Bicycles', icon: 'bikes', color: 'var(--cat-bikes)', type: 'BikeStore' },
		{ slug: 'chairs', name: 'Chairs', title: 'Chairs and upholstery', icon: 'chairs', color: 'var(--cat-chairs)' },
	],
	features: [
		{ slug: 'walk', label: 'Walk in', icon: 'walk' },
		{ slug: 'mail', label: 'Takes mail', icon: 'mail' },
		{ slug: 'free', label: 'Free estimate', icon: 'free' },
		{ slug: 'access', label: 'Step-free door', icon: 'access' },
	],
	map: { src: '/map.svg', alt: 'Map of Tansy County', width: 440, height: 540, north: 40.36, south: 40, east: -40, west: -40.44 },
	perPage: 20,
	minListings: { index: 2, combined: 3 },
	linkRel: 'nofollow',
	add: {
		title: 'Add a repairer',
		text: 'Send us a name and a phone number. We call every shop before it goes on the list, and again every six months.',
		button: 'Send details',
		href: '/add/',
	},
	nav: [
		{ label: 'Index', href: '/#index' },
		{ label: 'How we check listings', href: '/how-we-check/' },
		{ label: 'Add a repairer', href: '/add/' },
	],
	footer: {
		text: 'The Mending List is run by volunteers at the Fernhill Library. Listings are free and nobody can pay to move up.',
		links: [
			{ label: 'About', href: '/about/' },
			{ label: 'privacy', href: '/privacy/' },
			{ label: 'corrections', href: '/contact/#corrections' },
			{ label: 'contact', href: '/contact/' },
		],
	},
	social: [],
	defaultImage: { src: 'og-default.png', alt: 'Map of a river valley with roads, and a pin for each kind of repair' },
	credit: true,
};
