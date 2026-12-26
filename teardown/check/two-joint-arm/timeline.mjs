// Writes two-joint-arm-film/timeline.json from the tour's script, or with --check says whether the file on disk
// still matches. Every beat is a number of seconds: when loop() takes up each waypoint and when the arm has arrived,
// the operator's clicks, and when each view and display mode has settled.
//   node check/two-joint-arm/timeline.mjs            write
//   node check/two-joint-arm/timeline.mjs --check    compare
import {readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {BLEND, DURATION, LAPS, nameOf, SCRIPT, tourPass} from '../../two-joint-arm-shared/script.js';
import {FW} from '../../two-joint-arm-shared/firmware.js';

const r2 = (v) => Math.round(v * 100) / 100;
const beats = {};
const n = {};
const put = (name, t) => {
  n[name] = (n[name] ?? 0) + 1;
  beats[n[name] > 1 ? `${name}_${n[name]}` : name] = r2(t);
};
for (const e of SCRIPT) {
  if (e.view) {
    put(`view_${e.view}`, e.t);
    put(`view_${e.view}_settled`, e.t + BLEND);
  } else {
    put(`${e.display}`, e.t);
    put(`${e.display}_eased`, e.t + 0.9);
  }
}
for (let i = 0; i < LAPS * FW.WAYPOINTS.length; i++) {
  const seg = tourPass(i);
  const lap = Math.floor(i / FW.WAYPOINTS.length) + 1;
  put(`lap${lap}_${nameOf(seg.index)}`, seg.t0 / 1000);
  put(`lap${lap}_${nameOf(seg.index)}_arrived`, seg.tm.done / 1000);
}
const text = `${JSON.stringify({duration: r2(DURATION), fps: 60, beats: Object.fromEntries(Object.entries(beats).sort((a, b) => a[1] - b[1]))}, null, 2)}\n`;
const file = fileURLToPath(new URL('../../two-joint-arm-film/timeline.json', import.meta.url));
if (process.argv.includes('--check')) {
  const same = readFileSync(file, 'utf8') === text;
  console.log(same ? `timeline.json matches the script: ${Object.keys(beats).length} beats over ${r2(DURATION)} s` : 'timeline.json is out of date: run node check/two-joint-arm/timeline.mjs');
  process.exit(same ? 0 : 1);
}
writeFileSync(file, text);
console.log(`wrote ${Object.keys(beats).length} beats over ${r2(DURATION)} s`);
