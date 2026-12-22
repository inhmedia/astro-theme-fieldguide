/** On a listing's page: the open line, from open.ts, and today's row in the table of hours. */
import { now } from './open.ts';

function markToday(): void {
	document.querySelectorAll('.week tr').forEach((row, day) => row.classList.toggle('is-today', day === now().day));
}

markToday();
setInterval(markToday, 60_000);
