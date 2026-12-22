import { existsSync, readdirSync, statSync } from 'node:fs';
import { defineCollection } from 'astro:content';
import { file, glob, type Loader } from 'astro/loaders';
import { z } from 'astro/zod';
import { listingFields, readRows } from './lib/fields.ts';
import { site } from './site.config';

const SHEET = 'src/data/listings.csv';
const FOLDER = 'src/content/listings';

/** Lets a directory do without one of its two sources. Astro would warn about it on every page. */
const optional = (path: string, loader: Loader): Loader => ({
	name: loader.name,
	async load(context) {
		const { config, store } = context;
		const source = new URL(path, config.root);
		if (existsSync(source) && (statSync(source).isFile() || readdirSync(source, { recursive: true }).some((name) => String(name).endsWith('.md')))) await loader.load(context);
		else store.clear();
		// To Astro, a collection that never had an entry is a mistake. One that lost its last entry is only empty.
		if (!store.keys().length) {
			store.set({ id: 'none', data: {} });
			store.delete('none');
		}
	},
});

/** Someone who calls a column by a name we don't know should hear about it. */
const unused = (columns: string[]) => console.log(`Columns in ${SHEET} that aren't used: ${columns.join(', ')}`);

/** The spreadsheet: one row per listing. Fields and rules are in src/lib/fields.ts. */
const sheet = defineCollection({
	loader: optional(SHEET, file(SHEET, { parser: (text) => Object.fromEntries(readRows(text, site, unused).map(({ id, ...fields }) => [id, fields])) })),
	schema: listingFields(site),
});

/** One Markdown file per listing, with the same fields. The text under them is the longer description. */
const listings = defineCollection({
	// The path is the id, so that two files with one slug both get as far as listings.ts, which stops the build.
	loader: optional(FOLDER, glob({ base: `./${FOLDER}`, pattern: '**/*.md', generateId: ({ entry }) => entry })),
	schema: listingFields(site),
});

/** Standalone pages: `src/content/pages/about.md` is served at /about/. */
const pages = defineCollection({
	loader: glob({ base: './src/content/pages', pattern: '**/*.{md,mdx}' }),
	schema: z.object({
		title: z.string(),
		/** The H1, when it should differ from the title tag. */
		heading: z.string().optional(),
		description: z.string().optional(),
		/** Marks the page as an AboutPage in structured data. */
		about: z.boolean().default(false),
		noindex: z.boolean().default(false),
	}),
});

export const collections = { sheet, listings, pages };
