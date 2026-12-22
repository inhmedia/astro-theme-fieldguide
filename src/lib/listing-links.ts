/** The `rel` of links that leave a listing's page: the button, and links in the listing's own text. */
import type { HastPluginDefinition } from 'satteri';
import type { SiteConfig } from '../site.config.ts';
import { isYes } from './text.ts';

/** What the settings ask for, and "sponsored" for a paid listing. */
export const listingRel = (sponsored: boolean, { linkRel }: Pick<SiteConfig, 'linkRel'>): string | undefined => [linkRel, sponsored && 'sponsored'].filter(Boolean).join(' ') || undefined;

/** A Sätteri plugin (Astro's default Markdown processor) that adds it to outside links in src/content/listings/. */
export const listingLinks = (settings: SiteConfig): HastPluginDefinition & { settings: SiteConfig } => ({
	name: 'fieldguide:listing-links',
	// Astro keeps finished Markdown until its config changes. The settings are here so that a change in them counts.
	settings,
	element: {
		filter: ['a'],
		visit(node, ctx) {
			const address = String(node.properties.href ?? '');
			if (!ctx.fileURL?.pathname.includes('/src/content/listings/') || !URL.canParse(address, settings.url)) return;
			// Read from the site's own address, so that "/about/" stays on it and "//other.example" doesn't.
			const { protocol, host } = new URL(address, settings.url);
			if (!/^https?:$/.test(protocol) || host === new URL(settings.url).host) return;
			const { sponsored } = (ctx.data as { astro?: { frontmatter?: { sponsored?: unknown } } }).astro?.frontmatter ?? {};
			const rel = listingRel(isYes(sponsored), settings);
			if (rel) ctx.setProperty(node, 'rel', rel);
		},
	},
});
