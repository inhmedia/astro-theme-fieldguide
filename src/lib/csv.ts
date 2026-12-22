/**
 * Reads a spreadsheet saved as CSV, the way Excel, Numbers and Google Sheets
 * write it: quoted cells with commas and line breaks in them, a byte-order
 * mark, Windows line ends, blank rows. Excel in some languages puts semicolons
 * between cells instead of commas, so the first line decides.
 */

export interface Row {
	/** The line of the file the row starts on. The column names are line 1. */
	line: number;
	row: Record<string, string>;
}

export function parseCsv(text: string): Row[] {
	const source = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
	const first = source.split('\n', 1)[0]!;
	const count = (mark: string) => first.split(mark).length;
	const comma = [',', ';', '\t'].reduce((best, mark) => (count(mark) > count(best) ? mark : best));

	const rows: { line: number; cells: string[] }[] = [];
	let line = 1;
	let at = 0;
	while (at < source.length) {
		const cells: string[] = [];
		const start = line;
		let ended = false;
		while (!ended) {
			let cell = '';
			while (source[at] === ' ') at++;
			if (source[at] === '"') {
				const opened = line;
				for (at++; source[at] !== '"' || source[at + 1] === '"'; at++) {
					if (at >= source.length) throw new Error(`The quote that opens on line ${opened} never closes.`);
					if (source[at] === '\n') line++;
					if (source[at] === '"') at++;
					cell += source[at];
				}
				at++;
			}
			while (at < source.length && source[at] !== comma && source[at] !== '\n') cell += source[at++];
			cells.push(cell.trim());
			ended = source[at] !== comma;
			at++;
		}
		line++;
		rows.push({ line: start, cells });
	}

	const [head, ...body] = rows;
	return body
		.filter(({ cells }) => cells.some(Boolean))
		.map(({ line: number, cells }) => ({ line: number, row: Object.fromEntries(head!.cells.map((name, i) => [name, cells[i] ?? ''])) }));
}
