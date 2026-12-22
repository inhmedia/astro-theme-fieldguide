/** llms.txt: a plain-text map of the site for language models (https://llmstxt.org). */
import type { APIRoute } from 'astro';
import { getDirectory, getPages } from '../lib/content';
import { byCategory, categoryPages, paths, summaryLine } from '../lib/listings';
import { absolute } from '../lib/urls';
import { site } from '../site.config';

export const GET: APIRoute = async ({ site: origin }) => {
	const url = (path: string) => absolute(path, origin ?? site.url);
	const { listings, places } = await getDirectory();
	const lines = [`# ${site.title}`, '', `> ${site.description}`, ''];

	for (const { slug, title } of site.categories) {
		const inCategory = byCategory(listings, slug).filter(({ noindex }) => !noindex);
		if (!inCategory.length) continue;
		lines.push(`## ${title}`, '');
		if (categoryPages(site).length) lines.push(`All of them: ${url(paths.category(slug))}`, '');
		for (const listing of inCategory) lines.push(`- [${listing.name}](${url(paths.listing(listing.slug))}): ${listing.place}. ${summaryLine(listing)}`);
		lines.push('');
	}
	if (places.length) {
		lines.push(`## By ${site.words.place}`, '');
		for (const { slug, name, count } of places) lines.push(`- [${name}](${url(paths.place(slug))}): ${count} ${count === 1 ? site.words.one : site.words.many}`);
		lines.push('');
	}
	const pages = (await getPages()).filter(({ data }) => !data.noindex).sort((a, b) => (a.id < b.id ? -1 : 1));
	if (pages.length) {
		lines.push('## Optional', '');
		for (const { id, data } of pages) lines.push(`- [${data.title}](${url(paths.page(id))})${data.description ? `: ${data.description}` : ''}`);
		lines.push('');
	}
	return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
