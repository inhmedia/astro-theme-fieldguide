/** Fills in the open line of every listing on the page, in the directory's own time zone, and keeps it right. */
import { type State, type Week, localNow, state } from '../lib/hours.ts';
import { openLine } from '../lib/open.ts';

const { zone, clock } = document.querySelector('main')!.dataset;

export const now = () => localNow(zone!);
export const stateNow = (week: Week): State => state(week, now());

export function showOpen(): void {
	for (const line of document.querySelectorAll<HTMLElement>('[data-hours]')) {
		const current = stateNow(JSON.parse(line.dataset.hours!));
		line.textContent = openLine(current, +clock! as 12 | 24);
		line.classList.toggle('is-open', current.kind === 'open');
	}
}

showOpen();
setInterval(showOpen, 60_000);
