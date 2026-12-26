// The tour as the page runs it, checked: every line it sends is let through by the guard, and it ends exactly where
// it began, so the film and the auto tour loop without a jump. Then, for the record, what the guard makes of every
// preset button after every other, and of a sweep of the target sliders.
//   node check/tour.mjs
import {hitAt, hitOnPath, sayHit} from '../bluetooth-arm-shared/clearance.js';
import {FW, handleLine} from '../bluetooth-arm-shared/firmware.js';
import {DURATION, PRESETS, SCRIPT, TOUR, tourAt} from '../bluetooth-arm-shared/script.js';

let bad = 0;
const check = (ok, text) => {
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${text}`);
};

console.log('--- the tour ---');
for (const e of TOUR.run) console.log(`  ${e.t.toFixed(2).padStart(5)} s  ${e.line.padEnd(20)} ${e.res.kind.padEnd(8)} ${JSON.stringify(e.a0)} -> ${JSON.stringify(e.a1)}  ${String(e.ms).padStart(3)} ms, sent ${e.tSend.toFixed(2)}, done ${e.tEnd.toFixed(2)}${e.guard ? `  STOPPED: ${sayHit(e.guard)}` : ''}`);
check(TOUR.run.every((e) => !e.guard), 'the guard lets every line of the tour through');
check(SCRIPT.every((e, i) => i === 0 || e.t > SCRIPT[i - 1].t), 'the script is in order');
check(TOUR.run[TOUR.run.length - 1].tEnd < DURATION && SCRIPT[SCRIPT.length - 1].t < DURATION, `the last move and the last click come before the end at ${DURATION} s`);
const a = tourAt(0);
const b = tourAt(DURATION);
const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
check(same(a.angles, b.angles) && same(a.angles, FW.HOME), 'it starts and ends at HOME');
check(same(a.sliders, b.sliders), `the target sliders start and end at ${JSON.stringify(a.sliders)}`);
// the panel has room for 12 lines; a session carries the last 24 over (logTail)
check(a.log.length >= 24 && same(a.log.slice(-24), b.log.slice(-24)), 'the terminal ends on the same 24 lines it starts on');
check(a.marker === null && b.marker === null && a.typing === null && b.typing === null, 'no target is marked and nothing is being typed at either end');
const clock = (m) => (m ? `${Math.round(m.at)} of ${m.ms} ms` : 'at rest');
check(same(a.move, b.move), `the motion clock reads the same at both ends: ${clock(b.move)}`);
check(hitAt(FW.HOME) === null, 'HOME itself is clear of the guard');

// every preset after every other preset, five deep, from HOME
console.log('--- the preset buttons in every order ---');
const seen = new Map();
const stops = [];
const walk = (angles, depth, path) => {
  if (!depth) return;
  for (const k of Object.keys(PRESETS)) {
    const r = handleLine(PRESETS[k], angles);
    if (!r.targets) continue;
    const id = JSON.stringify([angles, r.targets]);
    if (!seen.has(id)) {
      seen.set(id, hitOnPath(angles, r.targets));
      if (seen.get(id)) stops.push(`  ${path.concat(k).map((x) => PRESETS[x]).join(' > ')}: ${sayHit(seen.get(id))}`);
    }
    // a line the guard stops never reaches the firmware, so the arm stays where it was
    walk(seen.get(id) ? angles : r.targets, depth - 1, path.concat(k));
  }
};
walk([...FW.HOME], 5, []);
console.log(`  ${seen.size} different moves, ${stops.length} stopped by the guard`);
for (const s of stops) console.log(s);

// the target sliders from HOME, on their own half-centimetre grid
console.log('--- the target sliders from HOME ---');
const why = {};
let taken = 0;
let refused = 0;
let stopped = 0;
for (let x = -10; x <= 10; x += 0.5)
  for (let y = 0; y <= 10; y += 0.5)
    for (let z = 0; z <= 15; z += 0.5) {
      const r = handleLine(`IK,X=${x},Y=${y},Z=${z},G=90`, [...FW.HOME]);
      if (!r.targets) {
        refused++;
        continue;
      }
      taken++;
      const hit = hitOnPath([...FW.HOME], r.targets);
      if (hit) {
        stopped++;
        why[`${hit.a} / ${hit.b}`] = (why[`${hit.a} / ${hit.b}`] ?? 0) + 1;
      }
    }
console.log(`  the firmware refuses ${refused} as out of reach and takes ${taken}; the guard stops ${stopped} of those (${((100 * stopped) / taken).toFixed(1)} %)`);
for (const [k, v] of Object.entries(why).sort((p, q) => q[1] - p[1])) console.log(`  ${String(v).padStart(6)}  ${k}`);

console.log(bad ? `RESULT: FAIL (${bad})` : 'RESULT: the tour is clear and loops');
process.exit(bad ? 1 : 0);
