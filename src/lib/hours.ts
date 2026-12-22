/**
 * Opening hours. One line of text describes a week:
 *
 *   Mon-Wed 9:00-17:30; Fri 11:00-14:00, 17:00-22:00
 *
 * A semicolon separates days, a comma separates two openings on one day, and a
 * day left out is closed. Times use the 24-hour clock. An end before its start
 * runs past midnight and belongs to the day it started: 18:00-2:00, or
 * 18:00-26:00. A line that looks like a 12-hour clock, such as 9-5 or
 * 1:00-5:00, is refused. For the early morning, write 01:00-05:00.
 */

/** Minutes after midnight. `close` passes 1440 when the opening runs past midnight. */
export interface Range {
	open: number;
	close: number;
}

/** Seven days, Monday first. A closed day is an empty list. */
export type Week = Range[][];

/** Dates the place is shut, whatever the week says. `to` is the last closed day. */
export interface Closure {
	from: string;
	to?: string;
	note?: string;
}

export interface Now {
	/** 0 is Monday. */
	day: number;
	minutes: number;
	/** YYYY-MM-DD */
	date: string;
}

export interface Next {
	day: number;
	at: number;
	/** How many days from today. */
	days: number;
}

export type State =
	/** Open now. `until` is a clock time in minutes; without it, the place never shuts. */
	| { kind: 'open'; until?: number }
	/** Opens later today. */
	| { kind: 'later'; at: number }
	/** Was open today and has finished. */
	| { kind: 'done'; next?: Next }
	/** Not open at all today. `note` comes from a closure. */
	| { kind: 'closed'; next?: Next; note?: string };

const DAY = 1440;
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function dayIndex(name: string): number {
	const index = /^[a-z]{3,}$/i.test(name) ? DAYS.findIndex((day) => day.toLowerCase().startsWith(name.toLowerCase())) : -1;
	if (index < 0) throw new Error(`"${name}" isn't a day. Use Mon, Tue, Wed, Thu, Fri, Sat or Sun.`);
	return index;
}

function days(text: string): number[] {
	if (/^daily$/i.test(text)) return [0, 1, 2, 3, 4, 5, 6];
	const [first = '', last] = text.split('-');
	const from = dayIndex(first);
	if (last === undefined) return [from];
	const length = ((dayIndex(last) - from + 7) % 7) + 1;
	return Array.from({ length }, (_, i) => (from + i) % 7);
}

function range(text: string): Range {
	const match = text.match(/^(\d{1,2})(?::(\d\d))?-(\d{1,2})(?::(\d\d))?$/);
	const [open = NaN, openPast = 0, close = NaN, closePast = 0] = (match ?? []).slice(1).map((part) => Number(part ?? 0));
	const from = open * 60 + openPast;
	const to = close * 60 + closePast;
	if (!match || from >= DAY || to - from > DAY || openPast > 59 || closePast > 59 || from === to) {
		throw new Error(`"${text}" isn't a time range. Use the 24-hour clock, such as 9:00-17:30.`);
	}
	// "9-5" and "11:00-2:00" are how people write a 12-hour clock. Reading them as 24-hour times would publish the wrong hours.
	const short = (match[2] === undefined || match[4] === undefined) && open <= 12 && close <= 12;
	if (short || (to < from && open <= 12)) {
		throw new Error(`"${text}" could be morning or evening. Use the 24-hour clock: 17:00 is 5 pm, and 26:00 is 2 am the next day.`);
	}
	// "1:00-5:00" is a Sunday afternoon far more often than a night. A 0 in front settles it.
	if (match[1]!.length === 1 && open >= 1 && open < 6 && to <= DAY / 2) {
		const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
		throw new Error(`"${text}" could be morning or evening. Write ${clock(from)}-${clock(to)} or ${clock(from + DAY / 2)}-${clock(to + DAY / 2)}.`);
	}
	return { open: from, close: to < from ? to + DAY : to };
}

/** Reads a line of hours. Throws an error that names the part it can't read. */
export function parseHours(text: string): Week {
	const week: Week = Array.from({ length: 7 }, () => []);
	const seen = new Set<number>();
	const clean = text.replace(/\s*[-–—]\s*/g, '-');
	for (const entry of clean.split(';').map((part) => part.trim()).filter(Boolean)) {
		const [, names = '', rest = ''] = entry.match(/^([^\d]*?)\s*(\d.*|closed)?$/i) ?? [];
		if (!names || !rest) throw new Error(`"${entry}" needs days and times, such as Mon-Fri 9:00-17:30.`);
		const ranges = /^closed$/i.test(rest) ? [] : rest.split(',').map((part) => range(part.trim()));
		for (const name of names.split(/\s+/)) {
			for (const day of days(name)) {
				if (seen.has(day)) throw new Error(`"${DAYS[day]!.slice(0, 3)}" is listed twice. Put its times together, separated by a comma.`);
				seen.add(day);
				week[day] = [...ranges].sort((a, b) => a.open - b.open);
			}
		}
	}
	return week;
}

/** The day, time and date in a time zone such as "America/New_York". */
export function localNow(timeZone: string, moment = new Date()): Now {
	const format = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
	const part = Object.fromEntries(format.formatToParts(moment).map(({ type, value }) => [type, value]));
	return {
		day: DAYS.findIndex((day) => day.startsWith(part.weekday!)),
		minutes: Number(part.hour) * 60 + Number(part.minute),
		date: `${part.year}-${part.month}-${part.day}`,
	};
}

const addDays = (date: string, count: number) => new Date(Date.parse(date) + count * 864e5).toISOString().slice(0, 10);

/** Whether the place is open now, and what happens next. */
export function state(week: Week, now: Now, closures: Closure[] = []): State {
	const closure = (offset: number) => {
		const date = addDays(now.date, offset);
		return closures.find(({ from, to = from }) => from <= date && date <= to);
	};
	const on = (offset: number) => (closure(offset) ? [] : week[(now.day + offset + 7) % 7]!);

	const last = on(-1).find((r) => r.close - DAY > now.minutes);
	const current = last ? { ...last, close: last.close - DAY } : on(0).find((r) => r.open <= now.minutes && now.minutes < r.close);
	if (current) {
		// Hours that stop at midnight carry on if the next day starts there.
		let { close } = current;
		for (let days = 1; close % DAY === 0 && close / DAY === days; days++) {
			const next = on(days).find((r) => r.open === 0);
			if (!next) break;
			if (days === 7) return { kind: 'open' };
			close += next.close;
		}
		return { kind: 'open', until: close > DAY ? close % DAY || DAY : close };
	}

	const today = on(0);
	const later = today.find((r) => r.open > now.minutes);
	if (later) return { kind: 'later', at: later.open };

	let next: Next | undefined;
	for (let days = 1; days <= 366 && !next && week.some((ranges) => ranges.length); days++) {
		const first = on(days)[0];
		if (first) next = { day: (now.day + days) % 7, at: first.open, days };
	}
	const note = closure(0)?.note;
	return { kind: today.length ? 'done' : 'closed', ...(note && { note }), ...(next && { next }) };
}

/** A clock time: "5:30 pm" and "noon" on a 12-hour clock, "17:30" on a 24-hour one. */
export function time(minutes: number, clock: 12 | 24 = 12): string {
	const past = String(minutes % 60).padStart(2, '0');
	if (clock === 24) return minutes === DAY ? '24:00' : `${Math.floor((minutes % DAY) / 60)}:${past}`;
	const inDay = minutes % DAY;
	if (inDay === 0) return 'midnight';
	if (inDay === 720) return 'noon';
	const hour = Math.floor(inDay / 60);
	return `${hour % 12 || 12}${past === '00' ? '' : `:${past}`} ${hour < 12 ? 'am' : 'pm'}`;
}

/** The week as schema.org OpeningHoursSpecification, one entry per set of days that share hours. */
export function specification(week: Week) {
	const groups = new Map<string, { '@type': 'OpeningHoursSpecification'; dayOfWeek: string[]; opens: string; closes: string }>();
	const stamp = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
	week.forEach((ranges, day) => {
		for (const { open, close } of ranges) {
			const opens = stamp(open);
			const closes = close === DAY ? '23:59' : stamp(close % DAY);
			const group = groups.get(opens + closes) ?? { '@type': 'OpeningHoursSpecification', dayOfWeek: [], opens, closes };
			group.dayOfWeek.push(DAYS[day]!);
			groups.set(opens + closes, group);
		}
	});
	return [...groups.values()];
}
