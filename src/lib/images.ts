/** Pictures of listings. The `image` field holds a file name from src/images/. */
import type { ImageMetadata } from 'astro';
import { getImage } from 'astro:assets';
import { href } from './urls';

const files = import.meta.glob<{ default: ImageMetadata }>('../images/**/*.{png,jpg,jpeg,webp,avif,gif,PNG,JPG,JPEG,WEBP}', { eager: true });

export function picture({ name, image }: { name: string; image?: string | undefined }): ImageMetadata | undefined {
	if (!image) return undefined;
	const file = files[`../images/${image}`];
	if (!file) throw new Error(`The listing "${name}" has the image "${image}", but there is no src/images/${image}.`);
	return file.default;
}

/** A picture named in the settings, such as the logo: a file in src/images/. photo-check.mjs has stopped the build when it isn't there. */
export function settingPicture(image: string): ImageMetadata {
	const file = files[`../images/${image.replace(/^\/+/, '')}`];
	if (!file) throw new Error(`There is no src/images/${image.replace(/^\/+/, '')}.`);
	return file.default;
}

/** The address of the map: a full address or an SVG in public/ as it is, or a copy of a picture in src/images/. */
export async function mapSource(src: string): Promise<string> {
	return /^(?:[a-z][a-z\d+.-]*:|\/\/)|\.svg$/i.test(src) ? href(src) : (await getImage({ src: settingPicture(src), format: 'webp' })).src;
}
