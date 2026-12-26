// The tour and the drawn arm, checked without a browser.
//   node check/two-joint-arm/tour.mjs
// 1. The tour ends as it begins, so the film and the page loop without a jump.
// 2. The loop on the drawn arm: nothing the sketch does takes a link through the bench, the board or the power rail.
import {hitAt, hitOnPath} from '../../two-joint-arm-shared/clearance.js';
import {FW} from '../../two-joint-arm-shared/firmware.js';
import {AS_WRITTEN, DISPLAY, displayAt, DURATION, nameOf, SCRIPT, solve, tourAt, viewAt, VIEWS} from '../../two-joint-arm-shared/script.js';

let bad = 0;
const check = (ok, text) => {
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${text}`);
};
const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);

// ------------------------------------------------------------ 1. the tour
console.log('--- the tour ---');
for (const e of SCRIPT) console.log(`  ${e.t.toFixed(2).padStart(5)} s  ${e.view ? `view ${e.view}` : `display ${e.display}`}`);
check(SCRIPT.every((e, i) => i === 0 || e.t > SCRIPT[i - 1].t) && SCRIPT[SCRIPT.length - 1].t < DURATION, `the script is in order, and its last change comes before the end at ${DURATION.toFixed(2)} s`);
check(SCRIPT.every((e) => (e.view ? VIEWS.includes(e.view) : DISPLAY.includes(e.display))), 'every change is to a view or a display mode the picture has');
const a = tourAt(0);
const b = tourAt(DURATION);
check(same(a.horn, b.horn) && same(a.written, b.written) && a.phase === b.phase && a.seg.index === b.seg.index, `the arm is where it began: waypoint ${nameOf(b.seg.index)} just taken up, servos at ${JSON.stringify(b.written)}`);
check(a.log.length >= 17 && same(a.log, b.log) && a.tx === b.tx, `the board has just printed the same ${b.log.length} lines at both ends`);
check(same(a.trace.map((t) => t.pts), b.trace.map((t) => t.pts)), "the tip's path of the last lap is the same at both ends");
check(same(displayAt(0), displayAt(DURATION)), `the display ends as it begins: ${Object.entries(displayAt(DURATION)).filter(([, v]) => v).map(([k]) => k).join(', ')}`);
check(viewAt(0)[1] === viewAt(DURATION)[1], `the view ends as it begins: ${viewAt(DURATION)[1]}`);

// ------------------------------------------------------------ 2. the loop on the drawn arm
console.log('--- the loop on the drawn arm ---');
const poses = FW.WAYPOINTS.map((w, i) => solve(i, w, AS_WRITTEN).to);
const moves = [[FW.HOME, poses[0], 'home to A'], ...poses.map((p, i) => [p, poses[(i + 1) % poses.length], `${nameOf(i)} to ${nameOf((i + 1) % poses.length)}`])];
const hits = moves.map(([f, t, n]) => [n, hitOnPath(f, t, AS_WRITTEN)]).filter(([, h]) => h);
check(hitAt(FW.HOME, AS_WRITTEN) === null && hits.length === 0, `home, the five waypoints and the ${moves.length} moves between them are clear${hits.length ? ` (NOT: ${hits.map(([n, h]) => `${n} hits ${h}`).join('; ')})` : ''}`);

console.log(bad ? `RESULT: FAIL (${bad})` : 'RESULT: the tour loops, and the drawn arm stays clear of the bench');
process.exit(bad ? 1 : 0);
