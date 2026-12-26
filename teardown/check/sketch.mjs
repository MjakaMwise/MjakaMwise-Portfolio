// The picture moves by bluetooth-arm-shared/firmware.js, a port of the arm's sketch. This compiles the
// sketch itself on a desktop, with the stand-in Arduino headers in check/sketch/, feeds both the same lines and
// compares every reply, every servo angle and the length of every move.
//   node check/sketch.mjs /path/to/RoboticArmControl.ino
// Needs g++. The port follows the sketch as it stands once forwardKinematics() undoes inverseKinematics() (commit
// a53ad00 of PLATIC-WASTE-SORTING-ROBOTIC-ARM). An older sketch reports another position after "OK: Reached", and
// this check then fails on those lines.
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {FW, forwardKinematics, glideAt, glideMs, handleLine, pose, pulseUs, writtenAt} from '../bluetooth-arm-shared/firmware.js';
import {TOUR} from '../bluetooth-arm-shared/script.js';

const sketch = process.argv[2] && path.resolve(process.argv[2]);
if (!sketch || !fs.existsSync(sketch)) {
  console.log('usage: node check/sketch.mjs /path/to/RoboticArmControl.ino');
  process.exit(2);
}
const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'arm-sketch-'));
const seq = path.join(tmp, 'seq');
execFileSync('g++', ['-std=c++17', '-O2', '-w', '-I', path.join(here, 'sketch'), `-DSKETCH="${sketch}"`, '-x', 'c++', path.join(here, 'sketch', 'seq.cpp'), '-o', seq], {stdio: 'inherit'});

// "home" starts every line from HOME; "seq" carries the servo angles from one line to the next
const fromSketch = (mode, lines) => {
  const file = path.join(tmp, 'lines.txt');
  fs.writeFileSync(file, `${lines.join('\n')}\n`);
  return execFileSync(seq, [mode, file], {maxBuffer: 1 << 30})
    .toString()
    .trim()
    .split('\n')
    .map((l) => JSON.parse(l));
};
const fromPort = (mode, lines) => {
  let a = [...FW.HOME];
  return lines.map((line) => {
    if (mode === 'home') a = [...FW.HOME];
    const r = handleLine(line, a);
    const ms = r.targets ? glideMs(a, r.targets) : 0;
    if (r.targets) a = [...r.targets];
    return {out: [...r.pre, ...r.post].map((l) => `${l}\n`).join(''), angles: [...a], ms};
  });
};
let bad = 0;
let total = 0;
const check = (name, mode, lines) => {
  const want = fromSketch(mode, lines);
  const got = fromPort(mode, lines);
  let n = 0;
  for (let i = 0; i < lines.length; i++) {
    const w = want[i];
    const g = got[i];
    if (w.out === g.out && w.angles.join() === g.angles.join() && w.ms === g.ms) continue;
    if (n++ < 6) console.log(`  DIFFERS  ${lines[i]}\n    sketch: ${JSON.stringify(w.out)} ${w.angles} ${w.ms} ms\n    port:   ${JSON.stringify(g.out)} ${g.angles} ${g.ms} ms`);
  }
  bad += n;
  total += lines.length;
  console.log(`${n ? 'FAIL' : 'ok  '}  ${name}: ${lines.length} lines, ${n} differ`);
};

// 1. every point of a half-centimetre grid round the arm, each sent to an arm at HOME. The shoulder itself is left
//    out: the sketch divides by zero there.
const grid = [];
for (let ix = -24; ix <= 24; ix++)
  for (let iy = -24; iy <= 24; iy++)
    for (let iz = -4; iz <= 34; iz++) {
      if (ix === 0 && iy === 0 && iz === 10) continue;
      grid.push(`IK,X=${ix * 0.5},Y=${iy * 0.5},Z=${iz * 0.5}`);
    }
check('IK on a 0.5 cm grid, X and Y from -12 to 12, Z from -2 to 17', 'home', grid);

// 2. a finer grid over the half of the bench in front of the arm, with a gripper value
const fine = [];
for (let ix = -40; ix <= 40; ix++)
  for (let iy = 0; iy <= 40; iy++)
    for (let iz = 0; iz <= 60; iz += 2) {
      if (ix === 0 && iy === 0 && iz === 20) continue;
      fine.push(`IK,X=${(ix * 0.25).toFixed(2)},Y=${(iy * 0.25).toFixed(2)},Z=${(iz * 0.25).toFixed(2)},G=${(ix + iy + iz + 400) % 181}`);
    }
check('IK on a 0.25 cm grid with a gripper value', 'home', fine);

// 3. targets with awkward decimals
let seed = 12345;
const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const pick = (a) => a[Math.floor(rnd() * a.length)];
const odd = [];
for (let i = 0; i < 60000; i++) odd.push(`IK,X=${(rnd() * 22 - 11).toFixed(3)},Y=${(rnd() * 22 - 11).toFixed(3)},Z=${(rnd() * 18 - 2).toFixed(3)}`);
check('IK at 60,000 pseudo-random points', 'home', odd);

// 4. one long session of every kind of line, good and bad, with the angles carried over
const session = ['STATUS'];
for (let i = 0; i < 20000; i++) {
  const k = rnd();
  if (k < 0.35) session.push(`IK,X=${(rnd() * 16 - 8).toFixed(1)},Y=${(rnd() * 9).toFixed(1)},Z=${(rnd() * 14).toFixed(1)}${rnd() < 0.3 ? `,G=${Math.floor(rnd() * 200) - 10}` : ''}`);
  else if (k < 0.5) session.push('STATUS');
  else if (k < 0.56) session.push('HOME');
  else if (k < 0.6) session.push(pick(['home', ' status ', 'ik,x=6,y=3,z=8', 'IK, X = 6 , Y = 3 , Z = 8', 'IK,Z=8', 'IK,X=6,Y=3,Z=8,G=45.9', 'hello', '9,=10', '0,', ',=90', '0,=abc', '1,+5;;2,-5', '13,+10;14,-10;26,=77;27,=12']));
  else {
    const ops = [];
    for (let j = 0, m = 1 + Math.floor(rnd() * 3); j < m; j++) ops.push(`${pick(['0', '1', '2', '3', '13', '14', '26', '27'])},${pick(['=', '+', '-'])}${Math.floor(rnd() * 200)}`);
    session.push(ops.join(';'));
  }
}
check('one session of 20,000 mixed lines', 'seq', session);

// 5. the lines of the tour, then the other examples of the sketch's README
check('the tour, then the README\'s other examples', 'seq', [...TOUR.map((e) => e.line), 'STATUS', 'IK,X=0,Y=7,Z=5', 'IK,X=8,Y=0,Z=5,G=45']);

// The glide: the smooth ramp the picture draws stays within a degree of the steps the sketch writes, and ends on them
{
  const a0 = [...FW.HOME];
  const a1 = [26, 156, 85, 45];
  const ms = glideMs(a0, a1);
  let worst = 0;
  for (let t = 0; t <= ms + 20; t += 0.25) {
    const w = writtenAt(a0, a1, t);
    const g = glideAt(a0, a1, t);
    for (let i = 0; i < 4; i++) worst = Math.max(worst, Math.abs(w[i] - g[i]));
  }
  const ok = worst <= 1 + 1e-9 && glideAt(a0, a1, ms).join() === a1.join() && writtenAt(a0, a1, ms).join() === a1.join();
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'}  the glide from HOME to ${a1}: ${ms} ms, the drawn ramp within ${worst.toFixed(2)} degree of the written steps`);
}
// The drawn pose and forwardKinematics() give the same tip
{
  let worst = 0;
  for (let b = 0; b <= 180; b += 3)
    for (let s = 0; s <= 180; s += 3)
      for (let e = 0; e <= 180; e += 3) {
        const p = pose([b, s, e]).tip;
        const q = forwardKinematics([b, s, e]);
        worst = Math.max(worst, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]));
      }
  const ok = worst < 1e-5;
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'}  the drawn tip and forwardKinematics() differ by at most ${worst.toExponential(1)} cm over every third degree of the three joints`);
}
console.log(`pulse widths: 0 degrees ${pulseUs(0)} us, 90 degrees ${pulseUs(90)} us, 180 degrees ${pulseUs(180)} us`);
fs.rmSync(tmp, {recursive: true, force: true});
console.log(bad ? `RESULT: FAIL (${bad})` : `RESULT: the port and the sketch agree on all ${total} lines`);
process.exit(bad ? 1 : 0);
