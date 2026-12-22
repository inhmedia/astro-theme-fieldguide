// What a file holds that can tell the place where a photo was taken or the camera that took it.
// It reads the parts of a file that can hold such data: in a JPEG the segments before the image
// data, in a PNG the chunks and their names, in a TIFF the folders its header points to. Past the
// end of a JPEG, PNG, WebP or GIF, another JPEG is read too, and anything else is data it can't
// read. The pictures inside an SVG are read as files of their own.
// A copyright, the creator's name and the software may stay. Data that is packed or compressed,
// which this can't read, counts as if it held both. The Hugo version has the same rules in
// layouts/_partials/camera/.
import { closeSync, fstatSync, openSync, readSync } from 'node:fs';
import { basename } from 'node:path';

/** The kinds of file that phones and cameras save. They go on no site as they are. */
export const CAMERA = /\.(heics?|heifs?|hif|3fr|ari|arw|bay|braw|cap|cr2|cr3|crw|dcr|dcs|dng|drf|eip|erf|fff|gpr|iiq|k25|kdc|mdc|mef|mos|mrw|nef|nrw|orf|ori|pef|ptx|pxn|r3d|raf|raw|rw2|rwl|rwz|sr2|srf|srw|x3f)$/i;
/** Pictures, which are read whatever their size. */
export const PICTURE = /\.(?:jpe?g|jpe|jfif|jif|pjpeg|pjp|a?png|webp|gif|avifs?|tiff?|jxl|jp2|j2k|jpf|jpx|jpm|svgz?|psd|psb)$/i;
/** Kinds that are never read. Videos, PDFs and archives go on the site as they are. */
export const UNREAD = /\.(?:mov|mp4|m4v|3gp|3g2|avi|mkv|webm|mts|m2ts|mpe?g|wmv|flv|ogv|mp3|m4a|aac|wav|flac|ogg|oga|opus|aiff?|pdf|zip|gz|tgz|bz2|xz|7z|rar|tar|woff2?|ttf|otf|eot|html?|css|m?js|cjs|json|map|txt|xml|webmanifest|md|csv|ics|vcf|ya?ml|toml|wasm|ico|bmp)$/i;
/** A file of another kind is read when it is no bigger than this. */
export const LARGEST = 64 * 1024 * 1024;

/** XMP and JSON names for the place and for the camera. A name counts when it has a value. */
const PLACE_NAMES = String.raw`(?:exif|exifEX):GPS(?:Dest)?(?:Latitude|Longitude)|exif:GPS(?:Altitude|AreaInformation|ImgDirection|Track|Speed|HPositioningError)|photoshop:(?:City|State|Country)|Iptc4xmpCore:(?:Location|CountryCode)|Iptc4xmpExt:(?:LocationCreated|LocationShown|City|CountryName|CountryCode|ProvinceState|Sublocation|WorldRegion|GPSLatitude|GPSLongitude|GPSAltitude)|drone-dji:(?:Gps\w*|Latitude|Longitude|AbsoluteAltitude)`;
const CAMERA_NAMES = String.raw`tiff:(?:Make|Model)|(?:exif|exifEX):(?:BodySerialNumber|CameraSerialNumber|LensMake|LensModel|LensSerialNumber)|aux:(?:SerialNumber|Lens|LensID|LensSerialNumber)|drone-dji:(?:CameraSerialNumber|DroneSerialNumber|SerialNumber)`;
/** An attribute, an element or a JSON key with something in it. */
const valued = (names) => String.raw`\b(?:${names})\s*=\s*["']\s*[^"'\s]|<(?:${names})(?:\s[^>]*)?>\s*(?:[^<\s]|<[^/])|"(?:${names})"\s*:\s*(?:"\s*[^"\s]|[-\d{\[])`;
export const XMP_PLACE = valued(PLACE_NAMES);
export const XMP_CAMERA = valued(CAMERA_NAMES);
/** PNG text chunks whose name says what they hold. */
export const PNG_PLACE = String.raw`(?i)^(?:(?:exif|xmp|tiff|iptc)[:.])?(?:GPS\w*|City|State|Country|Location|Sub-?location)$`;
export const PNG_CAMERA = String.raw`(?i)^(?:(?:exif|xmp|tiff)[:.])?(?:Make|Model|\w*SerialNumber|LensMake|LensModel)$`;
const regex = (source) => (source.startsWith('(?i)') ? new RegExp(source.slice(4), 'i') : new RegExp(source));
const xmpPlace = regex(XMP_PLACE);
const xmpCamera = regex(XMP_CAMERA);
const pngPlace = regex(PNG_PLACE);
const pngCamera = regex(PNG_CAMERA);

/** IPTC data sets of record 2 that name a place: location code and name, city, sublocation, state, country code and name. */
const IPTC_PLACES = new Set([26, 27, 90, 92, 95, 100, 101]);
/** EXIF tags that name the camera: in the first folder make, model and the DNG serial; in the EXIF folder the serials, the lens and the maker's notes. */
const MAIN_CAMERA = new Set([0x010f, 0x0110, 0xc62f]);
const EXIF_CAMERA = new Set([0xa431, 0xa433, 0xa434, 0xa435, 0x927c]);
const EXIF_UUID = 'JpgTiffExif->JP2';
const XMP_UUID = Buffer.from('be7acfcb97a942e89c71999491e3afac', 'hex').toString('latin1');

const BLOCK = 65536;
/** The first bytes of the pictures Hugo's images.Config knows: JPEG, PNG, GIF, WebP, BMP and TIFF. */
const STARTS = /^(?:\xff\xd8|\x89PNG\r\n\x1a\n|GIF8[79]a|RIFF[\s\S]{4}WEBPVP8|BM[\s\S]{4}\0\0\0\0|II\*\0|MM\0\*)/;
const CHUNK = Buffer.alloc(1 << 20);
/** A file read in blocks, as they are needed. */
class Bytes {
	/** A file, or bytes already read, such as a picture inside an SVG. @param {string | Buffer} source */
	constructor(source) {
		/** @type {Buffer | undefined} */
		this.buffer = Buffer.isBuffer(source) ? source : undefined;
		this.fd = this.buffer ? -1 : openSync(/** @type {string} */ (source), 'r');
		this.size = this.buffer ? this.buffer.length : fstatSync(this.fd).size;
		/** @type {Map<number, Buffer>} */
		this.blocks = new Map();
	}
	/** @param {number} at */
	byte(at) {
		if (!(at >= 0 && at < this.size)) return -1;
		if (this.buffer) return this.buffer[at];
		const number = Math.floor(at / BLOCK);
		let block = this.blocks.get(number);
		if (!block) {
			block = Buffer.alloc(Math.min(BLOCK, this.size - number * BLOCK));
			readSync(this.fd, block, 0, block.length, number * BLOCK);
			this.blocks.set(number, block);
		}
		return block[at - number * BLOCK];
	}
	/** A number of `count` bytes, or -1 past the end. @param {number} at @param {number} count @param {boolean} little */
	number(at, count, little) {
		let out = 0;
		for (let i = 0; i < count; i++) {
			const byte = this.byte(little ? at + count - 1 - i : at + i);
			if (byte < 0) return -1;
			out = out * 256 + byte;
		}
		return out;
	}
	/** Bytes as Latin-1 text, cut at the end of the file. @param {number} at @param {number} length */
	text(at, length) {
		const end = Math.min(this.size, at + Math.max(0, length));
		if (!(at >= 0 && at < end)) return '';
		if (this.buffer) return this.buffer.toString('latin1', at, end);
		const out = Buffer.alloc(end - at);
		readSync(this.fd, out, 0, out.length, at);
		return out.toString('latin1');
	}
	/** Where `pattern` is next, from `at` on, or -1. It reads the rest of the file a megabyte at a time. @param {string} pattern @param {number} at */
	find(pattern, at) {
		const needle = Buffer.from(pattern, 'latin1');
		if (this.buffer) return this.buffer.indexOf(needle, Math.max(0, at));
		for (let from = Math.max(0, at); from < this.size; from += CHUNK.length - needle.length + 1) {
			const read = readSync(this.fd, CHUNK, 0, Math.min(CHUNK.length, this.size - from), from);
			const found = CHUNK.subarray(0, read).indexOf(needle);
			if (found >= 0) return from + found;
			if (from + read >= this.size) break;
		}
		return -1;
	}
	close() {
		if (!this.buffer) closeSync(this.fd);
	}
}

/** @typedef {{ place?: boolean, camera?: boolean, unread?: boolean, kind?: string }} Found */

/** XMP, or any text that can have XMP or JSON names in it. @param {string} text @param {Found} found */
function xmp(text, found) {
	if (xmpPlace.test(text)) found.place = true;
	if (xmpCamera.test(text)) found.camera = true;
}

/** A TIFF structure: the folders of a TIFF file or of EXIF data. @param {Bytes} f @param {number} base @param {number} end @param {Found} found */
function tiff(f, base, end, found) {
	const order = f.text(base, 4);
	const little = order === 'II*\0';
	if (!little && order !== 'MM\0*') {
		found.unread = true;
		return;
	}
	const u16 = (at) => f.number(at, 2, little);
	const u32 = (at) => f.number(at, 4, little);
	/** @type {[number, string][]} */
	const queue = [[u32(base + 4), 'main']];
	const seen = new Set();
	for (let step = 0; step < 64 && queue.length; step++) {
		const [offset, kind] = /** @type {[number, string]} */ (queue.shift());
		if (offset === 0 || seen.has(offset)) continue;
		seen.add(offset);
		const folder = base + offset;
		const count = u16(folder);
		if (offset < 0 || count < 0 || folder + 2 + count * 12 > end) {
			found.unread = true;
			continue;
		}
		for (let i = 0; i < count; i++) {
			const entry = folder + 2 + i * 12;
			const tag = u16(entry);
			const type = u16(entry + 2);
			const length = u32(entry + 4);
			const value = u32(entry + 8);
			const filled = length > (type === 2 ? 1 : 0);
			if (kind === 'gps') {
				if (tag !== 0) found.place = true;
			} else if (kind === 'exif') {
				if (EXIF_CAMERA.has(tag) && filled) found.camera = true;
			} else if (MAIN_CAMERA.has(tag) && filled) found.camera = true;
			else if (tag === 0x8769) queue.push([value, 'exif']);
			else if (tag === 0x8825) queue.push([value, 'gps']);
			else if (tag === 0x014a) {
				if (length === 1) queue.push([value, 'main']);
				else for (let k = 0; k < Math.min(length, 16); k++) queue.push([u32(base + value + k * 4), 'main']);
			} else if (tag === 0x02bc) xmp(f.text(base + value, length), found);
			else if (tag === 0x83bb) iptc(f, base + value, base + value + length * (type === 4 ? 4 : 1), found);
			else if (tag === 0x8649) photoshop(f, base + value, base + value + length, found);
		}
		if (kind === 'main') queue.push([u32(folder + 2 + count * 12), 'main']);
	}
}

/** EXIF data, with or without "Exif" and two zeros in front. @param {Bytes} f @param {number} start @param {number} end @param {Found} found */
function exif(f, start, end, found) {
	tiff(f, f.text(start, 6) === 'Exif\0\0' ? start + 6 : start, end, found);
}

/** IPTC data sets. @param {Bytes} f @param {number} start @param {number} end @param {Found} found */
function iptc(f, start, end, found) {
	let at = start;
	for (let step = 0; step < 10000 && at + 5 <= end; step++) {
		if (at + 5 > f.size) {
			found.unread = true;
			return;
		}
		const mark = f.byte(at);
		if (mark === 0) return;
		if (mark !== 0x1c) {
			found.unread = true;
			return;
		}
		const record = f.byte(at + 1);
		const set = f.byte(at + 2);
		let length = f.number(at + 3, 2, false);
		let data = at + 5;
		if (length >= 0x8000) {
			const bytes = length - 0x8000;
			if (bytes < 1 || bytes > 4) {
				found.unread = true;
				return;
			}
			length = f.number(data, bytes, false);
			data += bytes;
		}
		if (record === 2 && IPTC_PLACES.has(set) && length > 0) found.place = true;
		at = data + length;
	}
}

/** Photoshop's resources, one of which is the IPTC data. @param {Bytes} f @param {number} start @param {number} end @param {Found} found */
function photoshop(f, start, end, found) {
	let at = start;
	for (let step = 0; step < 1000 && at + 12 <= end; step++) {
		if (at + 12 > f.size) {
			found.unread = true;
			return;
		}
		if (f.text(at, 4) !== '8BIM') return;
		const id = f.number(at + 4, 2, false);
		// The name: a length and that many letters, made even.
		const name = (f.byte(at + 6) + 2) & ~1;
		const size = f.number(at + 6 + name, 4, false);
		const data = at + 10 + name;
		if (size < 0 || data + size > end) {
			found.unread = true;
			return;
		}
		if (id === 0x0404) iptc(f, data, data + size, found);
		else if (id === 0x0422 || id === 0x0423) exif(f, data, data + size, found);
		else if (id === 0x0424) xmp(f.text(data, size), found);
		at = data + size + (size & 1);
	}
}

/**
 * A JPEG, from its start: the segments before the image data. Another picture in it, as phones
 * save, is read too, and so is what comes after the end of the picture. It gives where the image
 * data or the end is, or -1 when it can't read that far.
 * @param {Bytes} f @param {number} start @param {Found} found @param {number} [depth]
 */
function jpeg(f, start, found, depth = 0) {
	let at = start + 2;
	for (let step = 0; step < 4096; step++) {
		if (f.byte(at) !== 0xff) {
			found.unread = true;
			return -1;
		}
		let marker = f.byte(at + 1);
		while (marker === 0xff) marker = f.byte(++at + 1);
		// The end, or the image data.
		if (marker === 0xd9 || marker === 0xda) {
			if (depth === 0) rest(f, pictureEnd(f, at), found);
			return at;
		}
		if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
			at += 2;
			continue;
		}
		const length = f.number(at + 2, 2, false);
		const data = at + 4;
		const end = at + 2 + length;
		if (length < 2 || end > f.size) {
			found.unread = true;
			return -1;
		}
		if (marker === 0xe1 && f.text(data, 6) === 'Exif\0\0') tiff(f, data + 6, end, found);
		else if (marker === 0xed && f.text(data, 14) === 'Photoshop 3.0\0') photoshop(f, data + 14, end, found);
		else if (marker === 0xe2 && f.text(data, 4) === 'MPF\0') pictures(f, data + 4, end, found, depth);
		else if (marker === 0xe2 && f.text(data, 12) === 'ICC_PROFILE\0') {
			// The colors.
		} else if ((marker >= 0xe0 && marker <= 0xef) || marker === 0xfe) xmp(f.text(data, length - 2), found);
		at = end;
	}
	found.unread = true;
	return -1;
}

/**
 * Where a JPEG ends, from its image data or its end: the image data has no FF D9 in it but its
 * end. -1 when it has no end. @param {Bytes} f @param {number} at
 */
function pictureEnd(f, at) {
	if (f.byte(at + 1) === 0xd9) return at + 2;
	const end = f.find('\xff\xd9', at + 2);
	return end < 0 ? -1 : end + 2;
}

/** Zeros and spaces that some programs put after a picture. */
const PADDING = new Set([0x00, 0x09, 0x0a, 0x0d, 0x20]);

/**
 * What comes after the end of a picture: other JPEGs, as phones and some programs add, are read,
 * up to 16. Anything else there, such as the video of a moving photo, is data the build can't
 * read. @param {Bytes} f @param {number} at @param {Found} found
 */
function rest(f, at, found) {
	for (let count = 0; at >= 0; count++) {
		while (at < f.size && PADDING.has(f.byte(at))) at++;
		if (at >= f.size) return;
		if (count === 16 || f.text(at, 3) !== '\xff\xd8\xff') {
			found.unread = true;
			return;
		}
		const scan = jpeg(f, at, found, 1);
		if (scan < 0) return;
		at = pictureEnd(f, scan);
	}
}

/** The other pictures in a JPEG, from its MPF segment. @param {Bytes} f @param {number} base @param {number} end @param {Found} found @param {number} depth */
function pictures(f, base, end, found, depth) {
	const order = f.text(base, 4);
	const little = order === 'II*\0';
	if (!little && order !== 'MM\0*') return;
	const folder = base + f.number(base + 4, 4, little);
	const count = f.number(folder, 2, little);
	if (count < 0 || folder + 2 + count * 12 > end) return;
	for (let i = 0; i < count; i++) {
		const entry = folder + 2 + i * 12;
		if (f.number(entry, 2, little) !== 0xb002) continue;
		const list = base + f.number(entry + 8, 4, little);
		const pictures = Math.floor(f.number(entry + 4, 4, little) / 16);
		for (let k = 1; k < Math.min(pictures, 16); k++) {
			const offset = f.number(list + k * 16 + 8, 4, little);
			if (offset <= 0) continue;
			if (f.number(base + offset, 2, false) !== 0xffd8) found.unread = true;
			else if (depth < 2) jpeg(f, base + offset, found, depth + 1);
		}
	}
}

/** A PNG: every chunk's name, and the ones that hold data. @param {Bytes} f @param {Found} found */
function png(f, found) {
	let at = 8;
	for (let step = 0; step < 1_000_000 && at + 8 <= f.size; step++) {
		const length = f.number(at, 4, false);
		const type = f.text(at + 4, 4);
		const data = at + 8;
		const next = data + length + 4;
		if (next > f.size) {
			found.unread = true;
			return;
		}
		if (type === 'IEND') {
			rest(f, next, found);
			return;
		}
		if (/^e[xX][iI][fF]$/.test(type)) exif(f, data, data + length, found);
		else if (/^z[xX][iI][fF]$/.test(type)) found.unread = true;
		else if (type === 'tEXt' || type === 'zTXt' || type === 'iTXt') {
			const head = f.text(data, Math.min(length, 80));
			const zero = head.indexOf('\0');
			const keyword = zero < 0 ? head : head.slice(0, zero);
			if (type === 'zTXt' || keyword.startsWith('Raw profile type') || (type === 'iTXt' && f.byte(data + zero + 1) === 1)) found.unread = true;
			else if (keyword === 'XML:com.adobe.xmp') xmp(f.text(data, length), found);
			else if (length > zero + 1 && pngPlace.test(keyword)) found.place = true;
			else if (length > zero + 1 && pngCamera.test(keyword)) found.camera = true;
		}
		at = next;
	}
}

/** A WebP: its chunks. @param {Bytes} f @param {Found} found */
function webp(f, found) {
	const end = Math.min(f.size, 8 + f.number(4, 4, true));
	let at = 12;
	for (let step = 0; step < 100_000 && at + 8 <= end; step++) {
		const type = f.text(at, 4);
		const size = f.number(at + 4, 4, true);
		const data = at + 8;
		if (data + size > end) {
			found.unread = true;
			return;
		}
		if (type === 'EXIF') exif(f, data, data + size, found);
		else if (type === 'XMP ') xmp(f.text(data, size), found);
		at = data + size + (size & 1);
	}
	rest(f, end + (end & 1), found);
}

/** JPEG XL and JPEG 2000: their boxes. @param {Bytes} f @param {Found} found */
function boxes(f, found) {
	let at = 0;
	for (let step = 0; step < 4096 && at + 8 <= f.size; step++) {
		let size = f.number(at, 4, false);
		const type = f.text(at + 4, 4);
		let data = at + 8;
		if (size === 1) {
			size = f.number(at + 8, 8, false);
			data = at + 16;
		} else if (size === 0) size = f.size - at;
		const end = at + size;
		if (size < data - at || end > f.size) {
			found.unread = true;
			return;
		}
		if (type === 'Exif') exif(f, data + 4 + f.number(data, 4, false), end, found);
		else if (type === 'xml ') xmp(f.text(data, end - data), found);
		else if (type === 'brob') found.unread = true;
		else if (type === 'uuid') {
			const id = f.text(data, 16);
			if (id === EXIF_UUID) exif(f, data + 16, end, found);
			else if (id === XMP_UUID) xmp(f.text(data + 16, end - data - 16), found);
		}
		at = end;
	}
}

/**
 * AVIF: its EXIF and XMP items. They can be anywhere in the file, so this finds the EXIF by its
 * start and the XMP by its first tag. An item it can't find counts as data it can't read.
 * @param {Bytes} f @param {Found} found
 */
function avif(f, found) {
	const all = f.text(0, f.size);
	let exifItem = false;
	for (let at = all.indexOf('infe'); at >= 0; at = all.indexOf('infe', at + 4)) {
		if (all.slice(at + 12, at + 16) === 'Exif' || all.slice(at + 14, at + 18) === 'Exif') exifItem = true;
	}
	if (exifItem) {
		const starts = [];
		for (let at = all.indexOf('Exif\0\0'); at >= 0; at = all.indexOf('Exif\0\0', at + 6)) {
			if (/^(?:II\*\0|MM\0\*)$/.test(all.slice(at + 6, at + 10))) starts.push(at + 6);
		}
		if (!starts.length) {
			for (const head of ['MM\0*\0\0\0\x08', 'II*\0\x08\0\0\0']) for (let at = all.indexOf(head); at >= 0; at = all.indexOf(head, at + 8)) starts.push(at);
		}
		if (!starts.length) found.unread = true;
		for (const start of starts) tiff(f, start, f.size, found);
	}
	if (all.includes('application/rdf+xml')) {
		const packets = all.split('<x:xmpmeta').slice(1);
		if (!packets.length) found.unread = true;
		for (const packet of packets) xmp(packet.split('</x:xmpmeta>')[0], found);
	}
}

/** GIF keeps XMP in an application block. Its blocks lead to its end, and what comes after it is read too. @param {Bytes} f @param {Found} found */
function gif(f, found) {
	const all = f.text(0, f.size);
	for (const packet of all.split('XMP DataXMP').slice(1)) xmp(packet.split('</x:xmpmeta>')[0], found);
	const screen = f.byte(10);
	let at = 13 + (screen & 0x80 ? 3 << ((screen & 7) + 1) : 0);
	for (let step = 0; step < 1_000_000; step++) {
		const block = f.byte(at);
		if (block === 0x3b) return rest(f, at + 1, found);
		if (block === 0x21) at += 2;
		else if (block === 0x2c) {
			const flags = f.byte(at + 9);
			at += 11 + (flags & 0x80 ? 3 << ((flags & 7) + 1) : 0);
		} else break;
		// Its parts, each with its length first, up to a part of no length.
		for (let length = f.byte(at); length > 0; length = f.byte(at)) at += length + 1;
		if (at >= f.size) break;
		at += 1;
	}
	found.unread = true;
}

/**
 * What a file holds: `place` for where the photo was taken, `camera` for its make, model or a
 * serial number, `unread` for data that is packed or compressed, or `kind` for a kind of file
 * that phones and cameras save.
 * @param {string} path @returns {Found}
 */
export function cameraData(path) {
	const name = basename(path);
	const kind = name.match(CAMERA)?.[1];
	if (kind) return { kind: kind.toUpperCase() };
	if (UNREAD.test(name)) return {};
	const f = new Bytes(path);
	try {
		// A large file whose name doesn't end like a picture is read only when it starts like one that
		// Hugo can tell by its first bytes, as the Hugo version can't read part of a file.
		if (!PICTURE.test(name) && f.size > LARGEST && !STARTS.test(f.text(0, 16))) return {};
		return read(f, 0, /\.svgz?$/i.test(name));
	} finally {
		f.close();
	}
}

/**
 * What the bytes hold, by what kind of picture they are. `drawing` says that the name or the
 * data: address says it is an SVG, which is then read as one wherever its <svg> tag starts.
 * @param {Bytes} f @param {number} depth @param {boolean} [drawing] @returns {Found}
 */
function read(f, depth, drawing = false) {
	/** @type {Found} */
	const found = {};
	const head = f.text(0, 12);
	if (head.startsWith('\xff\xd8\xff')) jpeg(f, 0, found);
	else if (head.startsWith('\x89PNG\r\n\x1a\n')) png(f, found);
	else if (head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP') webp(f, found);
	else if (head.startsWith('GIF8')) gif(f, found);
	else if (head.startsWith('II*\0') || head.startsWith('MM\0*')) tiff(f, 0, f.size, found);
	else if (head.startsWith('II+\0') || head.startsWith('MM\0+')) found.unread = true;
	else if (head.startsWith('\0\0\0\x0cJXL \r\n') || head.startsWith('\0\0\0\x0cjP  \r\n')) boxes(f, found);
	else if (head.startsWith('8BPS')) psd(f, found);
	else if (head.slice(4, 8) === 'ftyp') {
		const brands = f.text(8, Math.min(64, f.number(0, 4, false) - 8));
		const major = brands.slice(0, 4);
		if (['avif', 'avis'].includes(major) || (['mif1', 'msf1', 'miaf'].includes(major) && /avi[fs]/.test(brands))) avif(f, found);
		else if (['heic', 'heix', 'heim', 'heis', 'hevc', 'hevx', 'heif', 'mif1', 'msf1'].includes(major)) return { kind: 'HEIC' };
		else if (major === 'crx ') return { kind: 'CR3' };
	} else if (drawing && head.startsWith('\x1f\x8b')) {
		// A compressed SVG (.svgz), which this can't read inside.
		found.unread = true;
	} else {
		const start = f.text(0, 4096);
		if (drawing || /<svg[\s>]/.test(start)) svg(f, found, depth);
		// XMP on its own, as Lightroom and darktable keep it beside a photo.
		else if (/<\?xpacket|<x:x[am]pmeta/.test(start)) xmp(f.text(0, f.size), found);
	}
	return found;
}

/** A Photoshop file: its resources, after its header and its colors. @param {Bytes} f @param {Found} found */
function psd(f, found) {
	const colors = f.number(26, 4, false);
	const length = f.number(30 + colors, 4, false);
	const start = 34 + colors;
	if (colors < 0 || length < 0 || start + length > f.size) found.unread = true;
	else photoshop(f, start, start + length, found);
}

/** An SVG: its XMP, and the pictures in it as data: addresses, up to 16. @param {Bytes} f @param {Found} found @param {number} depth */
function svg(f, found, depth) {
	const text = f.text(0, f.size);
	xmp(text, found);
	let count = 0;
	// Spaces as Go's regular expressions have them, as the Hugo version reads the same.
	for (const [, type, written] of text.matchAll(/data:image\/([\w+.-]+);base64,((?:[A-Za-z0-9+/=\t\n\f\r ]|&#(?:[xX][0-9a-fA-F]+|[0-9]+);)+)/g)) {
		if (count++ >= 16) break;
		// A line break in the base64 can be written as a character reference, such as &#xA;.
		const data = written.replace(/&#(?:[xX]([0-9a-fA-F]+)|([0-9]+));/g, (_, hex, decimal) => character(hex ? parseInt(hex, 16) : Number(decimal))).replace(/[\t\n\f\r ]+/g, '');
		const inner = depth < 2 && /^[A-Za-z0-9+/]*={0,2}$/.test(data) && data.length % 4 === 0 ? read(new Bytes(Buffer.from(data, 'base64')), depth + 1, type.startsWith('svg')) : { unread: true };
		// A kind of file the build can't read, inside an SVG, is data it can't read.
		if (inner.kind) found.unread = true;
		for (const key of /** @type {const} */ (['place', 'camera', 'unread'])) if (inner[key]) found[key] = true;
	}
}

/** The character a reference names, or U+FFFD for a number that names none, as Go's html.UnescapeString has it. @param {number} code */
const character = (code) => (code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff) ? String.fromCodePoint(code) : '\ufffd');

/** "holds the place where the photo was taken and the camera's name or serial number", or "" for nothing. @param {Found} found */
export function cameraWords(found) {
	if (found.kind) return `is a ${found.kind} file, which can hold the camera and the place where the photo was taken`;
	if (found.unread && !found.place && !found.camera) return "holds data that the build can't read, which can be the camera and the place where the photo was taken";
	const parts = [found.place && 'the place where the photo was taken', found.camera && "the camera's name or serial number", found.unread && "data that the build can't read"].filter(Boolean);
	return parts.length ? `holds ${parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]}` : '';
}

/** Whether the theme can make copies of a file of this name, or the owner saves it in another kind first. @param {string} name */
export const copyable = (name) => /\.(?:jpe?g|png|webp|gif)$/i.test(name);

/** The copy of a photo that a photo program keeps, such as exiftool's IMG_0001.jpg_original or shop.jpg.bak. */
const BACKUP = /(?:\.(?:jpe?g|png|gif|webp|tiff?|heic|heif|avif|dng|cr[23w]|nef|arw)[._~-][^/]*|_original|\.bak)$/i;

/**
 * What to do with a file that stops the build, by its kind: `folder` is where photos go, such as
 * "src/images/". The Hugo version has the same in layouts/_partials/camera/advice.html.
 * @param {string} file @param {string} folder
 */
export function cameraAdvice(file, folder) {
	const name = basename(file);
	const copies = 'and the theme puts copies on the site without that data.';
	if (/\.xmp$/i.test(name)) return "A photo program keeps this XMP beside a photo, and the site doesn't use it: delete it.";
	if (/\.svg$/i.test(name)) return 'Save the drawing without that data.';
	if (/\.svgz$/i.test(name)) return 'Save it as a plain SVG, which the build can read.';
	if (copyable(name)) return `Put the photo in ${folder}, ${copies}`;
	if (BACKUP.test(name)) return "A photo program keeps this copy of a photo, and the site doesn't use it: delete it.";
	return `Save the photo as JPEG, PNG or WebP and put it in ${folder}, ${copies}`;
}
