// Writes bluetooth-arm-film/timeline.json from the tour's script, or with --check says whether the file on disk
// still matches. Every beat is a number of seconds: the operator's clicks, when each line reaches the firmware, when
// the arm arrives, and when each view and display mode has settled.
//   node check/timeline.mjs            write
//   node check/timeline.mjs --check    compare
import {readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {BLEND, DURATION, SCRIPT, TOUR} from '../bluetooth-arm-shared/script.js';

const r2 = (v) => Math.round(v * 100) / 100;
const beats = {};
const n = {};
const put = (name, t) => {
  n[name] = (n[name] ?? 0) + 1;
  beats[n[name] > 1 ? `${name}_${n[name]}` : name] = r2(t);
};
let c = 0;
for (const e of SCRIPT) {
  if (e.view) {
    put(`view_${e.view}`, e.t);
    put(`view_${e.view}_settled`, e.t + BLEND);
  } else if (e.display) {
    put(`${e.display}`, e.t);
    put(`${e.display}_eased`, e.t + 0.9);
  } else {
    const r = TOUR.run[c++];
    put(`click_${e.cmd}`, e.t);
    put(`sent_${e.cmd}`, r.tSend);
    if (r.ms) {
      put(`halfway_${e.cmd}`, (r.tSend + r.tEnd) / 2);
      put(`arrived_${e.cmd}`, r.tEnd);
    }
  }
}
const text = `${JSON.stringify({duration: DURATION, fps: 60, beats: Object.fromEntries(Object.entries(beats).sort((a, b) => a[1] - b[1]))}, null, 2)}\n`;
const file = fileURLToPath(new URL('../bluetooth-arm-film/timeline.json', import.meta.url));
if (process.argv.includes('--check')) {
  const same = readFileSync(file, 'utf8') === text;
  console.log(same ? `timeline.json matches the script: ${Object.keys(beats).length} beats over ${DURATION} s` : 'timeline.json is out of date: run node check/timeline.mjs');
  process.exit(same ? 0 : 1);
}
writeFileSync(file, text);
console.log(`wrote ${Object.keys(beats).length} beats over ${DURATION} s`);
