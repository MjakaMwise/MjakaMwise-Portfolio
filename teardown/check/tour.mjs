// The tour and the drawn arm, checked without a browser.
//   node check/tour.mjs
// 1. The tour ends as it begins, so the film and the page loop without a jump.
// 2. The sketch has no check for the bench or for the arm hitting itself, so a line it accepts can still drive the
//    drawn arm through something. Every move of the tour is tested for that, outline against outline, at every
//    degree of the move (clearance.js).
import {hitAt, hitOnPath, sayHit} from '../bluetooth-arm-shared/clearance.js';
import {FW} from '../bluetooth-arm-shared/firmware.js';
import {DISPLAY, displayAt, DURATION, LINES, SCRIPT, TOUR, tourAt, viewAt, VIEWS} from '../bluetooth-arm-shared/script.js';

let bad = 0;
const check = (ok, text) => {
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${text}`);
};
const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);

// ------------------------------------------------------------ 1. the tour
console.log('--- the tour ---');
for (const e of TOUR) console.log(`  ${e.tSend.toFixed(2).padStart(5)} s  ${e.line.padEnd(18)} ${e.res.kind.padEnd(8)} ${JSON.stringify(e.a0)} -> ${JSON.stringify(e.a1)}  ${String(e.ms).padStart(3)} ms, shown until ${e.tEnd.toFixed(2)} s`);
check(SCRIPT.every((e, i) => i === 0 || e.t > SCRIPT[i - 1].t), 'the script is in order');
check(SCRIPT.every((e) => (e.cmd ? e.cmd in LINES : e.view ? VIEWS.includes(e.view) : DISPLAY.includes(e.display))), 'every entry is a line, a view or a display mode the picture has');
check(TOUR.every((e, i) => e.tSend === e.t && (i === 0 || e.t >= TOUR[i - 1].tEnd)), 'the arm gets every line when the script says, with the move before it over');
check(TOUR[TOUR.length - 1].tEnd < DURATION && SCRIPT[SCRIPT.length - 1].t < DURATION, `the last move and the last change come before the end at ${DURATION} s`);
const a = tourAt(0);
const b = tourAt(DURATION);
check(same(a.angles, b.angles) && same(a.angles, FW.HOME), 'it starts and ends at HOME');
check(a.marker === null && b.marker === null && !a.moving && !b.moving, 'no target is marked and nothing is moving at either end');
check(same(displayAt(0), displayAt(DURATION)) && Object.values(displayAt(DURATION)).every((v) => !v), 'every display mode is off at both ends');
check(viewAt(0)[1] === viewAt(DURATION)[1], `the view ends as it begins: ${viewAt(DURATION)[1]}`);
const kinds = TOUR.map((e) => e.res.kind).join(' ');
check(kinds === 'ik refused direct home direct home', `the firmware takes the lines as the tour means them: ${kinds}`);

// ------------------------------------------------------------ 2. the tour on the drawn arm
console.log('--- the tour on the drawn arm ---');
check(hitAt(FW.HOME) === null, 'HOME is clear');
const hits = TOUR.filter((e) => e.res.targets).map((e) => [e.line, hitOnPath(e.a0, e.a1)]).filter(([, h]) => h);
check(hits.length === 0, `the ${TOUR.filter((e) => e.res.targets).length} moves are clear of the bench and of the arm itself${hits.length ? ` (NOT: ${hits.map(([l, h]) => `${l}: ${sayHit(h)}`).join('; ')})` : ''}`);

console.log(bad ? `RESULT: FAIL (${bad})` : 'RESULT: the tour loops, and the drawn arm stays clear');
process.exit(bad ? 1 : 0);
