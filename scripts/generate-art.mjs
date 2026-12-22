/**
 * Draws the demo's pictures: two shopfronts, the picture for shared links, the
 * logo and the favicon. Colors come from src/styles/tokens.css and the drawings
 * from src/icons/ and public/map.svg.
 *
 * Replace the output with your own pictures. You never need to run this.
 *   npm run art
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const at = (path) => new URL(`../${path}`, import.meta.url);
const read = (path) => readFileSync(at(path), 'utf8');
const tokens = read('src/styles/tokens.css');

/** A color from tokens.css as sRGB, because sharp doesn't read oklch(). */
function color(name) {
	const [, lightness, chroma, hue] = tokens.match(new RegExp(`--${name}: oklch\\(([\\d.]+)% ([\\d.]+) ([\\d.]+)\\)`)).map(Number);
	const angle = (hue * Math.PI) / 180;
	const [L, a, b] = [lightness / 100, chroma * Math.cos(angle), chroma * Math.sin(angle)];
	const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
	const linear = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
	const channel = (value) => {
		const v = Math.min(1, Math.max(0, value));
		return Math.round((v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055) * 255);
	};
	return `#${linear.map((v) => channel(v).toString(16).padStart(2, '0')).join('')}`;
}

const inside = (svg) => svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
/** One of the icons, `size` wide with its center at x, y. */
const icon = (name, x, y, size, stroke, width = 1.8) =>
	`<g transform="translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${inside(read(`src/icons/${name}.svg`))}</g>`;
const picture = (width, height, body, viewBox = `0 0 ${width} ${height}`) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${viewBox}">${body}</svg>`;
const save = async (svg, path) => {
	mkdirSync(at(path.replace(/[^/]+$/, '')), { recursive: true });
	await sharp(Buffer.from(svg)).png({ palette: true, colors: 64 }).toFile(at(path).pathname.replace(/%([0-9A-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16))));
};

const paper = color('color-paper');
const rule = color('color-rule');
const land = color('color-land');
const cover = color('color-cover');

/** A shop with an awning, its trade in the window and a door on the right. */
function shop(trade, shade) {
	const stripes = Array.from({ length: 9 }, (_, i) => `<path fill="${i % 2 ? paper : shade}" d="M${180 + i * 70} 210h70v75a35 35 0 0 1-70 0z"/>`).join('');
	return picture(
		1280,
		720,
		`<path fill="${land}" d="M0 0h1280v720H0z"/>
		<path fill="${rule}" d="M0 640h1280v80H0z"/>
		<path fill="${paper}" d="M140 60h1000v580H140z"/>
		<path fill="${shade}" d="M140 60h1000v110H140z"/>
		<path fill="${cover}" d="M200 230h590v350H200z"/>
		<path fill="${rule}" d="M180 580h630v24H180z"/>
		${icon(trade, 495, 445, 220, paper, 1.4)}
		${stripes}
		<path fill="${shade}" d="M870 210h210v430H870z"/>
		<path fill="${cover}" d="M900 240h150v210H900z"/>
		<circle fill="${paper}" cx="1046" cy="490" r="9"/>`,
	);
}

await save(shop('bikes', color('cat-bikes')), 'src/images/old-quay-cycles.png');
await save(shop('clocks', color('cat-clocks')), 'src/images/halloran-clockworks.png');

const pins = [['shoes', 60, 180], ['lamps', 92, 118], ['books', 160, 112], ['bikes', 152, 192], ['clocks', 300, 176], ['music', 384, 200], ['chairs', 394, 142]];
const pin = ([trade, x, y]) => `<circle cx="${x}" cy="${y}" r="15" fill="${color(`cat-${trade}`)}" stroke="${paper}" stroke-width="2.5"/>${icon(trade, x, y, 19, paper)}`;
await save(picture(1200, 630, inside(read('public/map.svg')) + pins.map(pin).join(''), '0 30 440 231'), 'src/images/og-default.png');

const mark = (size, corner) => picture(size, size, `<rect width="32" height="32" rx="${corner}" fill="${cover}"/><path fill="${paper}" d="M8 8.500h16v3H8zM8 14.500h16v3H8zM8 20.500h10v3H8z"/>`, '0 0 32 32');
await save(mark(512, 0), 'src/images/logo.png');
writeFileSync(at('public/favicon.svg'), `${mark(32, 6)}\n`);
