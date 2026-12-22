/** The words for opening hours: the line under a listing, and the days in the table on its page. */
import { type Range, type State, time } from './hours.ts';

export function openLine(now: State, clock: 12 | 24): string {
	if (now.kind === 'open') return now.until === undefined ? 'Open 24 hours' : `Open until ${time(now.until, clock)}`;
	if (now.kind === 'later') return `Opens at ${time(now.at, clock)}`;
	return now.kind === 'done' ? 'Closed for the day' : 'Closed today';
}

/** What "Open today" keeps: open now, or opening later today. One that has shut for the day is no use any more. */
export const opensToday = ({ kind }: State): boolean => kind === 'open' || kind === 'later';

/** "9 am to 5:30 pm", "11 am to 2 pm, 5 pm to 10 pm" or "Closed". A line can only break between two openings. */
export function dayTimes(day: Range[], clock: 12 | 24): string {
	if (!day.length) return 'Closed';
	if (day[0]!.open === 0 && day[0]!.close === 1440) return 'Open 24 hours';
	return day.map(({ open, close }) => `${time(open, clock)} to ${time(close, clock)}`.replaceAll(' ', '\u00A0')).join(', ');
}
