// @ts-check
import { readFileSync } from 'node:fs';
import { satteri } from '@astrojs/markdown-satteri';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { defineConfig, fontProviders } from 'astro/config';
import { baseLinks, builtFile, readConfig } from './src/lib/base-links.mjs';
import { listingLinks } from './src/lib/listing-links.ts';
import { photoCheck } from './src/lib/photo-check.mjs';
import { scrollableTables } from './src/lib/scrollable-tables.mjs';
import { site } from './src/site.config.ts';

// https://astro.build/config
export default defineConfig({
  site: site.url,
  trailingSlash: 'always',
  // Two files that would make the same page stop the build.
  prerenderConflictBehavior: 'error',
  markdown: {
    processor: satteri({ hastPlugins: [baseLinks, listingLinks(site), scrollableTables] }),
  },
  integrations: [
    readConfig,
    photoCheck(site),
    mdx(),
    // The pages are built by now, so the sitemap goes by what they say themselves.
    sitemap({
      filter: (page) => !/<meta name="robots" content="noindex/.test(readFileSync(builtFile(page), 'utf8')),
    }),
  ],
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: 'National Park',
      cssVariable: '--font-national-park',
      weights: ['200 800'],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['Trebuchet MS', 'sans-serif'],
    },
    {
      provider: fontProviders.fontsource(),
      name: 'Atkinson Hyperlegible Next',
      cssVariable: '--font-atkinson',
      weights: ['200 800'],
      styles: ['normal', 'italic'],
      subsets: ['latin'],
      fallbacks: ['Verdana', 'sans-serif'],
    },
  ],
});
