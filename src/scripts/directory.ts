/**
 * The search, "Near" and "Open today" on every list. They go through all the
 * listings the page's category has, not only the ones on this page, and keep
 * the list, heading, count, pins and address in step. The markup comes from
 * templates in the page, and text from a listing is only ever set as text.
 */
import { opensToday } from '../lib/open.ts';
import { group, pinLabel, pinText } from '../lib/pins.ts';
import { type SearchRecord, finder } from '../lib/search.ts';
import { showOpen, stateNow } from './open.ts';

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const copy = (id: string) => get<HTMLTemplateElement>(id).content.firstElementChild!.cloneNode(true) as HTMLElement;

const book = get('list');
const page = book.dataset as Record<string, string>;
const form = get<HTMLFormElement>('ask');
/** There's no "Near" when every listing is in one place, and no "Open today" when none has hours. */
const { q, near = {} as HTMLSelectElement, open } = form.elements as unknown as { q: HTMLInputElement; near?: HTMLSelectElement; open?: HTMLInputElement };
const none = get('none');

/** On the page of a place, "Near" starts on that place. */
const preset = page.place ?? '';

/** The parts that change, and what the build put in them. There are no pins without a map. */
const parts = ['title', 'count', 'entries', 'more', 'pins'].map(get);
const built = parts.map((part) => [...(part?.childNodes ?? [])]);

let records: Promise<SearchRecord[]> | undefined;
/** The search on screen, as it is in the address. */
let shown = '';

/** The controls as the end of an address, or "" when nothing is set. */
function query(): string {
	const params = new URLSearchParams(new FormData(form) as unknown as URLSearchParams);
	if (!q.value) params.delete('q');
	if (near.value === preset) params.delete('near');
	return `${params}` && `?${params}`;
}

function entry(record: SearchRecord, i: number): HTMLElement {
	const item = copy('entry');
	item.id = `listing-${record.slug}`;
	item.style.cssText = `--cat:${record.color}`;
	item.dataset.n = item.firstElementChild!.textContent = `${i + 1}`;
	item.querySelector('a')!.href = record.url;
	item.querySelector<HTMLElement>('[data-hours]')!.dataset.hours = JSON.stringify(record.hours);
	for (const part of item.querySelectorAll<HTMLElement>('[data-field]')) {
		const value = record[part.dataset.field as keyof SearchRecord];
		if (!value) part.remove();
		else if (typeof value === 'string') part.textContent = value;
	}
	return item;
}

const markers = (found: SearchRecord[]) =>
	group(found.flatMap((record, i) => (record.at ? { ...record, ...record.at, n: i + 1 } : [])), +page.pin!).map((items) => {
		const item = copy('pin');
		const pin = item.querySelector('a')!;
		const [{ x, y, slug, color }] = items;
		const text = pinText(items);
		pin.href = `#listing-${slug}`;
		pin.dataset.n = items.map(({ n }) => n).join(' ');
		pin.textContent = text;
		pin.ariaLabel = pinLabel(items, page.many!);
		pin.style.cssText = `--x:${x};--y:${y};--cat:${color};--d:${text.length}`;
		return item;
	});

async function show(): Promise<void> {
	const search = (shown = query());
	let content: (string | Node)[][] = built;
	if (search) {
		const all: SearchRecord[] = await (records ??= fetch(page.index!).then((response) => response.json()));
		// Someone typed on while the index was loading.
		if (search !== shown) return;
		const matches = finder(q.value);
		const found = all.filter((record) => (!page.category || record.category === page.category) && (!near.value || record.near === near.value) && matches(record.text) && (!open?.checked || (record.hours && opensToday(stateNow(record.hours)))));
		content = [[(near.selectedOptions?.[0] ?? book).dataset.heading!], [`${found.length} ${page.of}`], found.map(entry), [], markers(found)];
	}
	parts.forEach((part, i) => part?.replaceChildren(...content[i]!));
	none.hidden = !search || !!content[2]![0];
	// Its first line is for when "Open today" is the only thing set.
	none.dataset.search = search;
	// The search goes along to the other categories, and to the whole directory.
	for (const link of book.querySelectorAll<HTMLAnchorElement>('.tabs a, #none a')) link.search = search;
	showOpen();
}

const update = () =>
	show().catch(() => {
		// The next search asks for it again.
		records = undefined;
		parts[1]!.textContent = page.failed!;
	});

/** Sets the controls from the address. */
function read(): void {
	const params = new URLSearchParams(location.search);
	q.value = params.get('q') ?? '';
	near.value = params.get('near') ?? preset;
	// A place that isn't in the list, or no list at all.
	if (!(near.selectedIndex >= 0)) near.value = preset;
	if (open) open.checked = params.has('open');
	if (query() !== shown) update();
}

addEventListener('input', ({ target }) => {
	const search = query();
	if (search === shown) return;
	// Changing one control again and again, like typing a word or going down the places with the arrow keys, is one step in the browser's history.
	const { id } = target as Element;
	history[history.state === id ? 'replaceState' : 'pushState'](id, '', location.pathname + search);
	update();
});
form.addEventListener('submit', (event) => {
	event.preventDefault();
	update();
	parts[0]!.focus();
	book.scrollIntoView();
});
addEventListener('popstate', read);

// Marks a listing and its pin together, under the pointer or chosen with a click. A shared marker has several numbers.
for (const event of ['pointerover', 'focusin', 'click']) {
	addEventListener(event, ({ target, type }) => {
		const numbers = (target as Element).closest<HTMLElement>('[data-n]')?.dataset.n ?? '';
		const same = numbers.split(' ').map((n) => `[data-n~="${n}"]`);
		for (const item of book.querySelectorAll('[data-n]')) item.classList.toggle(type === 'click' ? 'is-picked' : 'is-hot', item.matches(`${same}`));
	});
}

read();
