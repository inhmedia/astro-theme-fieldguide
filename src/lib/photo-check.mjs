// Astro puts every file in public/ on the site as it is, and a photo can have the
// camera and the place where it was taken in it. This stops the build for a file in
// public/ with that data (camera-data.mjs says what counts), and for a picture in the
// settings that isn't in src/images/, where astro:assets makes the copies that go on
// the site. A map that is an SVG, a drawing, stays in public/, and one at a full
// address stays there. Links to folders and files are followed, as Astro follows them.
import { existsSync, readdirSync, readFileSync, realpathSync, rmSync, statSync } from 'node:fs';
import { basename, isAbsolute, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cameraAdvice, cameraData, cameraWords } from './camera-data.mjs';

/** What astro:assets can make copies of. */
const COPIES = /\.(?:jpe?g|png|webp|gif)$/i;

/**
 * Every file under a folder, through links, each folder once. A link that leads nowhere is
 * returned as `broken`. @param {string} folder @param {Set<string>} [seen]
 * @returns {{ path: string, broken?: boolean }[]}
 */
export function walk(folder, seen = new Set()) {
	if (!existsSync(folder)) return [];
	const real = realpathSync(folder);
	if (seen.has(real)) return [];
	seen.add(real);
	return readdirSync(folder).flatMap((name) => {
		const path = join(folder, name);
		try {
			return statSync(path).isDirectory() ? walk(path, seen) : [{ path }];
		} catch {
			return [{ path, broken: true }];
		}
	});
}

/** The problems with the files in a public folder. @param {string} root @param {string} publicDir @returns {string[]} */
export function publicProblems(root, publicDir) {
	const problems = [];
	for (const { path, broken } of walk(publicDir)) {
		const file = relative(root, path).replaceAll('\\', '/');
		if (broken) {
			problems.push(`${file} is a link that leads nowhere, so the build can't read it. Take the link out, or point it at a file or folder that is there.`);
			continue;
		}
		const words = cameraWords(cameraData(path));
		if (words) problems.push(`${file} ${words}, and Astro puts every file in public/ on the site as it is. ${cameraAdvice(file, 'src/images/')}`);
	}
	return problems;
}

/**
 * The problems with the files Astro made in its assets folder, which are taken out of the site
 * again. Astro puts an SVG there as it is, such as one in the text of a listing, and a photo that
 * a page of the site's own uses through .src or ?url, and the other pictures as copies without
 * their data. Each problem names the file it came from: one of the files Vite read (`read`, from
 * readFiles), or else one in src/. It is named by its path in the project, or in full outside it.
 * @param {string} root @param {string} out @param {string} assets @param {string} src @param {Iterable<string>} [read]
 * @returns {string[]}
 */
export function builtProblems(root, out, assets, src, read = []) {
	const where = (path) => relative(root, path).replaceAll('\\', '/');
	const named = (path) => (/^\.\.(?:[\\/]|$)/.test(relative(root, path)) || isAbsolute(relative(root, path)) ? path.replaceAll('\\', '/') : where(path));
	const sources = [...new Set([...read, ...walk(src).flatMap(({ path, broken }) => (broken ? [] : [path]))])];
	/** @type {Map<string, { named: string, words: string, copies: string[] }>} */
	const found = new Map();
	for (const { path, broken } of walk(join(out, assets))) {
		const words = broken ? '' : cameraWords(cameraData(path));
		if (!words) continue;
		const bytes = readFileSync(path);
		rmSync(path, { force: true });
		// Astro names a copy after its file, with a hash before the ending, and can make two of one file.
		const name = basename(path).replace(/\.[\w-]+(\.\w+)$/, '$1');
		const source = sources.find((file) => basename(file) === name && existsSync(file) && readFileSync(file).equals(bytes));
		const key = source ? named(source) : `A picture named ${name}`;
		const seen = found.get(key) ?? { named: name, words, copies: [] };
		seen.copies.push(where(path));
		found.set(key, seen);
	}
	return [...found].map(([file, { named, words, copies }]) => {
		const advice = /\.svgz?$/i.test(named) ? 'Save the drawing without that data' : 'Show the photo with <Image> or in Markdown, which make copies without that data';
		return `${file} ${words}, and Astro put it on the site as it is, as ${copies.join(' and ')}. The build took ${copies.length > 1 ? 'those files' : 'that file'} out of ${where(out)}/ again. ${advice}, then build again.`;
	});
}

/**
 * Vite writes a file under 4 KB that a page imports with ?url into the page as a data: address,
 * where the check after the build can't see it. A file with camera or location data goes out as
 * a file of its own instead, which builtProblems finds. Other files are written as before, by
 * the site's own build.assetsInlineLimit when it has one.
 * @param {number | ((file: string, content: Buffer) => boolean | undefined) | undefined} limit
 * @returns {(file: string, content: Buffer) => boolean | undefined}
 */
export const inlineLimit = (limit) => (file, content) => {
	let words = '';
	try {
		words = cameraWords(cameraData(file));
	} catch {
		// A name that isn't a file, such as a stylesheet Astro made, is up to the limit.
	}
	if (words) return false;
	if (typeof limit === 'function') return limit(file, content);
	return limit === undefined ? undefined : content.length < Number(limit);
};

/**
 * Vite writes a file that a page imports with ?inline into the page as it is, whatever its size.
 * One with camera or location data stops the build when Vite reads it. @param {string} root
 */
export const inlineCheck = (root) => ({
	name: 'fieldguide:photo-inline',
	enforce: /** @type {const} */ ('pre'),
	/** @param {string} id */
	load(id) {
		if (!/[?&]inline(?:[&=]|$)/.test(id)) return null;
		const path = id.replace(/[?#].*$/, '');
		let words = '';
		try {
			words = cameraWords(cameraData(path));
		} catch {
			// Not a file, such as a module of Vite's own.
		}
		if (!words) return null;
		const advice = /\.svgz?$/i.test(path) ? 'Save the drawing without that data' : 'Show the photo with <Image> or in Markdown, which make copies without that data';
		throw new Error(`${relative(root, path).replaceAll('\\', '/')} ${words}, and a page imports it with ?inline, so Vite writes it into the page as it is. ${advice}, then build again.`);
	},
});

/**
 * Keeps the path of every picture file Vite reads, so that builtProblems can name a photo from
 * outside src/. @param {Set<string>} read
 */
export const readFiles = (read) => ({
	name: 'fieldguide:photo-files',
	enforce: /** @type {const} */ ('pre'),
	/** @param {string} id */
	load(id) {
		const path = id.replace(/[?#].*$/, '');
		if (!id.startsWith('\0') && /\.(?:jpe?g|png|webp|gif|avif|svgz?|tiff?|bmp|ico|jxl|heic|heif)$/i.test(path)) read.add(path);
		return null;
	},
});

/** @param {import('../site.config').SiteConfig} site */
export function photoCheck(site) {
	let built = { root: '', assets: '_astro', src: '' };
	/** @type {Set<string>} */
	const read = new Set();
	return {
		name: 'fieldguide:photo-check',
		hooks: {
			/** @param {{ config: import('astro').AstroConfig, updateConfig: (config: Record<string, unknown>) => unknown }} options */
			'astro:config:setup': ({ config, updateConfig }) => {
				updateConfig({ vite: { build: { assetsInlineLimit: inlineLimit(config.vite?.build?.assetsInlineLimit) }, plugins: [inlineCheck(fileURLToPath(config.root)), readFiles(read)] } });
			},
			/** @param {{ config: import('astro').AstroConfig }} options */
			'astro:config:done': async ({ config }) => {
				const root = fileURLToPath(config.root);
				const publicDir = fileURLToPath(config.publicDir);
				const images = join(fileURLToPath(config.srcDir), 'images');
				const problems = [];
				const named = [['organization.logo', site.organization.logo], ['defaultImage.src', site.defaultImage.src]];
				if (site.map && !/^(?:[a-z][a-z\d+.-]*:|\/\/)|\.svg$/i.test(site.map.src)) named.push(['map.src', site.map.src]);
				for (const [setting, value] of named) {
					const file = value.replace(/^\/+/, '');
					const said = `src/site.config.ts: ${setting} is "${value}"`;
					if (existsSync(join(images, file))) {
						if (!COPIES.test(file)) problems.push(`${said}, which the theme can't make copies of. Save it as JPEG, PNG or WebP.`);
					} else if (existsSync(join(publicDir, file))) {
						problems.push(`${said}, which is in public/, where Astro puts files on the site as they are. Move it to src/images/${file}, and the theme makes the copy that goes on the site.`);
					} else {
						problems.push(`${said}, but there is no src/images/${file}.`);
					}
				}
				problems.push(...publicProblems(root, publicDir));
				if (problems.length) throw new Error(problems.join('\n'));
				built = { root, assets: config.build.assets, src: fileURLToPath(config.srcDir) };
			},
			/** @param {{ dir: URL }} options */
			'astro:build:done': ({ dir }) => {
				const problems = builtProblems(built.root, fileURLToPath(dir).replace(/[\\/]$/, ''), built.assets, built.src, read);
				if (problems.length) throw new Error(problems.join('\n'));
			},
		},
	};
}
