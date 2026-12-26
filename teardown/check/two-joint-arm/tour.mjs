// The tour and the page's guard, checked without a browser.
//   node check/two-joint-arm/tour.mjs
// 1. The tour ends as it begins, so the film and the auto tour loop without a jump.
// 2. The loop on the drawn arm: nothing the sketch does, as written or with the elbow's offset at 0, passes through
//    the bench, the board or the power rail, and neither does the way home after a reset from anywhere in it.
// 3. A visitor's point, for every setting of the two sliders: what the sketch makes of it, what the page's guard
//    makes of it, and that a reset is safe while the arm is on its way to or from any point the page takes.
import {hitAt, hitOnPath} from '../../two-joint-arm-shared/clearance.js';
import {SLIDERS} from '../../two-joint-arm-shared/console.js';
import {SLEW} from '../../two-joint-arm-shared/dims.js';
import {FW, stepsOf} from '../../two-joint-arm-shared/firmware.js';
import {AS_WRITTEN, DISPLAY, displayAt, DURATION, extend, LAP, LAPS, makeRun, SCRIPT, solve, tourAt, viewAt, VIEWS, WHAT_IF} from '../../two-joint-arm-shared/script.js';

let bad = 0;
const check = (ok, text) => {
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${text}`);
};
const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
const NAMES = 'ABCDE';

// ------------------------------------------------------------ 1. the tour
console.log('--- the tour ---');
for (const e of SCRIPT) console.log(`  ${e.t.toFixed(2).padStart(5)} s  ${e.view ? `view ${e.view}` : `display ${e.display}`}`);
check(SCRIPT.every((e, i) => i === 0 || e.t > SCRIPT[i - 1].t) && SCRIPT[SCRIPT.length - 1].t < DURATION, `the script is in order, and its last click comes before the end at ${DURATION.toFixed(2)} s`);
check(SCRIPT.every((e) => (e.view ? VIEWS.includes(e.view) : DISPLAY.includes(e.display))), 'every click is on a view or a display mode the console has');
const a = tourAt(0);
const b = tourAt(DURATION);
check(same(a.horn, b.horn) && same(a.written, b.written) && a.phase === b.phase && a.seg.index === b.seg.index, `the arm is where it began: waypoint ${NAMES[b.seg.index]} just taken up, servos at ${JSON.stringify(b.written)}`);
check(a.log.length >= 17 && same(a.log, b.log), `the serial monitor ends on the same ${b.log.length} lines it starts on`);
check(same(a.trace.map((t) => t.pts), b.trace.map((t) => t.pts)), "the tip's path of the last lap is the same at both ends");
check(same(displayAt(0), displayAt(DURATION)), `the display ends as it begins: ${Object.entries(displayAt(DURATION)).filter(([, v]) => v).map(([k]) => k).join(', ')}`);
check(viewAt(0)[1] === viewAt(DURATION)[1], `the view ends as it begins: ${viewAt(DURATION)[1]}`);
// after a reset the first lap starts from home, not from the last waypoint: the tour is laid over it all the same
{
  const run = extend(makeRun({boot: true}), 4 * LAP);
  const starts = run.segs.filter((s) => s.kind === 'pass' && s.index === 0).map((s) => s.t0);
  const laps = starts.slice(1).map((t, i) => t - starts[i]);
  check(laps.length >= 2 && laps.every((l) => Math.abs(l - LAP) < 50), `after a reset a lap takes ${laps.map((l) => l.toFixed(2)).join(', ')} ms; the tour's lap is ${LAP.toFixed(2)} ms, ${LAPS} of them`);
}

// ------------------------------------------------------------ 2. the loop on the drawn arm
console.log('--- the loop on the drawn arm ---');
/** The way two servos take when they are simply told an angle: each at its own speed. First thing hit, or null. */
const hitOnSlew = (from, to, offsets) => {
  const at = [...from];
  for (let n = 0; n < 2000; n++) {
    const hit = hitAt(at, offsets);
    if (hit) return hit;
    if (at[0] === to[0] && at[1] === to[1]) return null;
    for (const j of [0, 1]) {
      const most = SLEW[j] * 0.002;
      at[j] = Math.abs(to[j] - at[j]) <= most ? to[j] : at[j] + Math.sign(to[j] - at[j]) * most;
    }
  }
  return 'no end';
};
/** Every pair of servo angles smoothMove() writes on the way. */
const writes = (from, to) => {
  const p = stepsOf(from[0], to[0]);
  const q = stepsOf(from[1], to[1]);
  return p.map((v, i) => [v, q[i]]);
};
for (const [name, offsets] of [['as written', AS_WRITTEN], ['with the elbow offset at 0', WHAT_IF]]) {
  const poses = FW.WAYPOINTS.map((w, i) => solve(i, w, offsets).to);
  const moves = [[FW.HOME, poses[0], 'home to A'], ...poses.map((p, i) => [p, poses[(i + 1) % poses.length], `${NAMES[i]} to ${NAMES[(i + 1) % poses.length]}`])];
  const hits = moves.map(([f, t, n]) => [n, hitOnPath(f, t, offsets)]).filter(([, h]) => h);
  check(hitAt(FW.HOME, offsets) === null && hits.length === 0, `${name}: home, the five waypoints and the ${moves.length} moves between them are clear${hits.length ? ` (NOT: ${hits.map(([n, h]) => `${n} hits ${h}`).join('; ')})` : ''}`);
  let n = 0;
  const stops = [];
  for (const [f, t, label] of moves)
    for (const w of writes(f, t)) {
      n++;
      const hit = hitOnSlew(w, FW.HOME, offsets);
      if (hit) stops.push(`${label} at ${JSON.stringify(w)}: ${hit}`);
    }
  check(stops.length === 0, `${name}: a reset at any of the ${n} writes of those moves, and the way home is clear${stops.length ? ` (NOT: ${stops.slice(0, 3).join('; ')})` : ''}`);
}

// ------------------------------------------------------------ 3. a visitor's point
console.log("--- a visitor's point, at every setting of the sliders ---");
const [[, x0, x1, dx], [, y0, y1, dy]] = SLIDERS;
for (const [name, offsets] of [['as written', AS_WRITTEN], ['with the elbow offset at 0', WHAT_IF]]) {
  const from = solve(FW.WAYPOINTS.length - 1, FW.WAYPOINTS[FW.WAYPOINTS.length - 1], offsets).to;
  const after = solve(0, FW.WAYPOINTS[0], offsets).to;
  const count = {all: 0, skipped: 0, refused: 0, cut: 0, clean: 0};
  const why = {};
  const unsafe = [];
  let worst = 0;
  for (let x = x0; x <= x1; x += dx)
    for (let y = y0; y <= y1; y += dy) {
      count.all++;
      const r = solve(5, [x, y], offsets);
      if (!r.reachable) {
        count.skipped++;
        continue;
      }
      const hit = hitOnPath(from, r.to, offsets) ?? hitOnPath(r.to, after, offsets);
      if (hit) {
        count.refused++;
        why[hit] = (why[hit] ?? 0) + 1;
        continue;
      }
      if (r.cut[0] || r.cut[1]) count.cut++;
      else {
        count.clean++;
        worst = Math.max(worst, r.miss);
      }
      for (const w of [...writes(from, r.to), ...writes(r.to, after)]) {
        const h = hitOnSlew(w, FW.HOME, offsets);
        if (h) {
          unsafe.push(`(${x}, ${y}) at ${JSON.stringify(w)}: ${h}`);
          break;
        }
      }
    }
  const pc = (n) => `${n} (${((100 * n) / count.all).toFixed(1)} %)`;
  console.log(`  ${name}, ${count.all} points on the ${dx} mm grid:`);
  console.log(`    out of reach, the sketch skips it        ${pc(count.skipped)}`);
  console.log(`    the page will not add it                 ${pc(count.refused)}  ${Object.entries(why).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  console.log(`    added, a servo angle is cut to 0..180    ${pc(count.cut)}`);
  console.log(`    added, and the tip lands on it           ${pc(count.clean)}  at most ${worst.toFixed(1)} mm away`);
  check(unsafe.length === 0, `${name}: a reset on the way to or from any point the page adds, and the way home is clear${unsafe.length ? ` (NOT for ${unsafe.length}: ${unsafe.slice(0, 3).join('; ')})` : ''}`);
}

console.log(bad ? `RESULT: FAIL (${bad})` : 'RESULT: the tour loops, and the drawn arm stays clear of the bench in everything the page lets it do');
process.exit(bad ? 1 : 0);
