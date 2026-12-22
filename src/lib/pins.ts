/**
 * Pins on the map. The build and the script in the browser both use this, so
 * the map looks the same before and after a search.
 */

/** A picture of the area and the degrees at its four edges. */
export interface MapArea {
	/** Size of the picture. Positions and distances are in the same units. */
	width: number;
	height: number;
	north: number;
	south: number;
	east: number;
	west: number;
}

export interface Point {
	x: number;
	y: number;
}

/** The width of a pin, as a share of the map's width. The same number is in components.css. */
export const PIN = 0.074;

/** Where a place is on the picture, or null when it's off the edge or has no coordinates. */
export function position(lat: number | undefined, lng: number | undefined, map: MapArea | null): Point | null {
	if (!map || lat === undefined || lng === undefined) return null;
	// Past the 180th meridian, degrees start again at -180.
	const fromWest = (degrees: number) => (degrees < map.west ? degrees + 360 : degrees) - map.west;
	const x = fromWest(lng) / fromWest(map.east);
	const y = (map.north - lat) / (map.north - map.south);
	if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) return null;
	const tenth = (value: number) => Math.round(value * 10) / 10;
	return { x: tenth(x * map.width), y: tenth(y * map.height) };
}

/** The markers, each as the points on it. One marker takes the points closer than `distance` to its first, which is where it sits. */
export function group<T extends Point>(points: T[], distance: number): [T, ...T[]][] {
	const markers: [T, ...T[]][] = [];
	for (const point of points) {
		const near = markers.find(([{ x, y }]) => Math.hypot(point.x - x, point.y - y) < distance);
		if (near) near.push(point);
		else markers.push([point]);
	}
	return markers;
}

/** The number on a marker: the listing's own, or how many listings share it. */
export const pinText = (items: [{ n: number }, ...unknown[]]): string => `${items[1] ? items.length : items[0].n}`;

/** What a screen reader says for a marker. */
export const pinLabel = (items: { n: number; name: string }[], many: string): string => (items[1] ? `${items.length} ${many}: ` : '') + items.map(({ n, name }) => `${n}. ${name}`).join('; ');
