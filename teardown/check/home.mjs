// The auto tour starts from HOME, so the page must be able to bring the arm home from wherever a visitor leaves it,
// by lines the guard lets through (wayHome in script.js). This walks random sessions of lines the guard allows and
// asks for a way home from every pose they reach.
//   node check/home.mjs
import {hitOnPath} from '../bluetooth-arm-shared/clearance.js';
import {FW, handleLine} from '../bluetooth-arm-shared/firmware.js';
import {wayHome} from '../bluetooth-arm-shared/script.js';

let seed = 12345;
const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const step = (a, line) => {
  const r = handleLine(line, a);
  return r.targets && !hitOnPath(a, r.targets) ? r.targets : null;
};
const randomLine = () => {
  const k = rnd();
  if (k < 0.45) return `IK,X=${(ri(-20, 20) / 2).toFixed(1)},Y=${(ri(0, 20) / 2).toFixed(1)},Z=${(ri(0, 30) / 2).toFixed(1)},G=${ri(0, 26) * 5}`;
  if (k < 0.8) return `${ri(0, 3)},=${ri(0, 180)}`;
  return `${ri(0, 3)},${rnd() < 0.5 ? '+' : '-'}${ri(1, 90)}`;
};
const poses = new Map();
for (let w = 0; w < 6000; w++) {
  let a = FW.HOME;
  for (let d = 0; d < 5; d++) {
    const n = step(a, randomLine());
    if (n) {
      a = n;
      poses.set(a.join(), a);
    }
  }
}
const used = new Map();
const lost = [];
for (const a of poses.values()) {
  const way = wayHome(a);
  if (!way) lost.push(a.join(','));
  else used.set(way.join(' > '), (used.get(way.join(' > ')) ?? 0) + 1);
}
console.log(`${poses.size} poses reached by random lines the guard let through`);
for (const [k, v] of [...used.entries()].sort((p, q) => q[1] - p[1])) console.log(`  ${String(v).padStart(6)}  ${k}`);
console.log(lost.length ? `RESULT: FAIL, no way home from ${lost.length}: ${lost.slice(0, 10).join('  ')}` : 'RESULT: there is a way home from every one');
process.exit(lost.length ? 1 : 0);
