/**
 * Every internal link goes through `href()`, so the theme also works in a
 * subfolder (set `base` in astro.config.mjs).
 */
const base = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Adds the subfolder to an address that starts at the root of the site. Others pass through. */
export const href = (path: string): string => (/^\/(?!\/)/.test(path) ? base + path : path);

/** The full address, for canonical tags and structured data. */
export const absolute = (path: string, origin: URL | string): string => new URL(href(path), origin).href;
