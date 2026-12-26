// Does the page's port of the sketch do what the sketch does on the chip?
//
//   node check/two-joint-arm/chip.mjs
//
// chip/record.json holds what inverse_kinematics_arm.ino did when it was built for an Arduino Uno and run in a
// simulator of the ATmega328P (chip/record.mjs makes it, and says what that needs). This file needs only Node. It
// asks the port (two-joint-arm-shared/firmware.js) the same questions and compares:
//   1. every whole millimetre in a 431 mm square: in reach or not, the line printed, both angles as printed, both
//      servo angles
//   2. every move between two servo angles: the 41 pulse widths smoothMove() leaves with the Servo library
//   3. setup() and 6027 passes of loop() with other points in its waypoint list: every line and every write
//   4. the clock: when each line has left the wire and when each servo write happens, for the firmware as flashed
//      and for a dozen other targets
//   5. the wire: the pulse width measured on pins 9 and 10 while the arm holds
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {BANNER, CLOCK, FW, INIT_MOVING, INIT_READY, ikAngleToServo, pass, printFloat, pulseUs, solveIK, stepsOf, timeBoot, timePass, wire} from '../../two-joint-arm-shared/firmware.js';

const rec = JSON.parse(readFileSync(new URL('./chip/record.json', import.meta.url), 'utf8'));
const sha = (data) => createHash('sha256').update(data).digest('hex');
let failed = 0;
const say = (ok, text) => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`);
};
console.log(`record: sketch ${rec.made.sketch_sha256.slice(0, 12)}, avr-gcc ${rec.made.avr_gcc}, Arduino core ${rec.made.arduino_core}, Servo ${rec.made.servo_library}, simavr ${rec.made.simavr}`);
console.log(`        the firmware takes ${rec.made.firmware.flash} bytes of flash and ${rec.made.firmware.ram} bytes of RAM\n`);

// ------------------------------------------------------------ 1. every whole millimetre
{
  const H = rec.grid.half;
  const lines = [];
  let reach = 0;
  let cut = 0; // targets in reach where a servo angle had to be cut back to 0..180
  for (let x = -H; x <= H; x++)
    for (let y = -H; y <= H; y++) {
      const ik = solveIK(x, y);
      if (!ik.reachable) {
        lines.push(`${x} ${y} ${ik.line}`);
        continue;
      }
      reach++;
      const s1 = ikAngleToServo(ik.theta1);
      const s2 = ikAngleToServo(ik.theta2);
      if (s1.raw !== s1.angle || s2.raw !== s2.angle) cut++;
      lines.push(`${x} ${y} R ${s1.angle} ${s2.angle} ${printFloat(ik.theta1, 1)} ${printFloat(ik.theta2, 1)} ${ikAngleToServo(ik.theta1, 0).angle} ${ikAngleToServo(ik.theta2, 0).angle}`);
    }
  say(lines.length === rec.grid.points && reach === rec.grid.reachable, `1. ${lines.length} targets, ${reach} of them in reach: the same count as on the chip`);
  say(sha(lines.join('\n')) === rec.grid.sha256, '   every line, printed angle and servo angle is the same as on the chip');
  console.log(`      (at ${cut} of the ${reach} targets in reach, ${((100 * cut) / reach).toFixed(1)}%, a servo angle is cut back to 0..180)`);
}

// ------------------------------------------------------------ 2. every move
{
  const bytes = Buffer.alloc(rec.moves.steps * 4);
  let o = 0;
  let calls = 0;
  for (let a = 0; a <= 180; a++)
    for (let b = a; b <= 180; b++) {
      const up = stepsOf(a, b);
      const down = stepsOf(b, a);
      calls++;
      for (let i = 0; i <= FW.STEPS; i++) {
        bytes.writeUInt16LE(pulseUs(up[i]), o);
        bytes.writeUInt16LE(pulseUs(down[i]), o + 2);
        o += 4;
      }
    }
  say(calls === rec.moves.calls && sha(bytes) === rec.moves.sha256, `2. ${calls} calls of smoothMove(), ${rec.moves.steps} steps: every pulse width is the same as on the chip`);
}

// ------------------------------------------------------------ 3. setup() and loop()
{
  // the driver's own random numbers: xorshift32, as in chip/drive.cpp
  let seed = 0x2545f491;
  const rnd = () => {
    seed = (seed ^ (seed << 13)) >>> 0;
    seed = (seed ^ (seed >>> 17)) >>> 0;
    seed = (seed ^ (seed << 5)) >>> 0;
    return (seed >>> 8) & 0xffff;
  };
  const targets = [...rec.loop.fixed];
  for (let n = 0; n < rec.loop.randoms; n++) {
    const x = (rnd() % 441) - 220;
    targets.push([x, (rnd() % 441) - 220]);
  }
  const out = [...BANNER, INIT_MOVING, `~${FW.HOME_MS} ${pulseUs(90)} ${pulseUs(90)}`, ...INIT_READY];
  let prev = [...FW.HOME];
  let idx = 0;
  let skipped = 0;
  for (const [x, y] of targets) {
    const p = pass(idx, x, y, prev);
    out.push(`#${idx} ${x} ${y}`, ...p.pre);
    if (p.reachable) for (const [a, b] of p.writes) out.push(`~${FW.STEP_MS} ${pulseUs(a)} ${pulseUs(b)}`);
    else skipped++;
    out.push(...p.post, `~${FW.HOLD_MS} ${pulseUs(p.to[0])} ${pulseUs(p.to[1])}`);
    prev = p.to;
    idx = (idx + 1) % FW.WAYPOINTS.length;
  }
  say(targets.length === rec.loop.passes && out.length === rec.loop.lines && sha(`${out.join('\n')}\n`) === rec.loop.sha256, `3. ${targets.length} passes of loop() (${skipped} out of reach), ${out.length} lines: every one the same as on the chip`);
}

// ------------------------------------------------------------ 4. the clock, and 5. the wire
// the simulator's serial line takes 11 bit times a byte and holds one byte fewer than the chip
const SIM = {...CLOCK, BYTE_MS: 1.144, HELD: 64};
function clock(name, run, targets) {
  const line = wire(SIM);
  const boot = timeBoot(0, line, SIM);
  const lines = boot.lines.map((l) => [l.text, l.at]);
  const writes = [[boot.home, 0, 90], [boot.home, 1, 90]];
  let t = boot.end;
  let prev = [...FW.HOME];
  let idx = 0;
  for (const [x, y] of targets) {
    const p = pass(idx, x, y, prev);
    const tp = timePass(p, t, line, SIM);
    lines.push(...tp.lines.map((l) => [l.text, l.at]));
    if (p.reachable) p.writes.forEach(([a, b], i) => writes.push([tp.writes[i], 0, a], [tp.writes[i], 1, b]));
    t = tp.end;
    prev = p.to;
    idx = (idx + 1) % FW.WAYPOINTS.length;
  }
  let wrong = 0;
  let lineGap = 0;
  let writeGap = 0;
  run.lines.forEach(([text, at], i) => {
    if (!lines[i] || lines[i][0] !== text) wrong++;
    else lineGap = Math.max(lineGap, Math.abs(lines[i][1] - at));
  });
  run.writes.forEach(([at, servo, angle], i) => {
    if (!writes[i] || writes[i][1] !== servo || writes[i][2] !== angle) wrong++;
    else writeGap = Math.max(writeGap, Math.abs(writes[i][0] - at));
  });
  say(wrong === 0 && run.lines.length <= lines.length && run.writes.length <= writes.length, `4. ${name}: ${run.lines.length} lines and ${run.writes.length} servo writes over ${(run.writes[run.writes.length - 1][0] / 1000).toFixed(1)} s, all the same and in the same order`);
  say(writeGap < 3 && lineGap < 5, `   the port's clock is within ${writeGap.toFixed(2)} ms of the chip's on every write and ${lineGap.toFixed(2)} ms on every line`);
  let worst = 0;
  for (const [, angle, width] of run.holds) worst = Math.max(worst, Math.abs(width - pulseUs(angle)));
  say(worst < 1, `5. ${run.holds.length} holds: the pulse on the pin is within ${worst.toFixed(2)} us of the width the port gives for the angle`);
}
const laps = Math.ceil(rec.flashed.writes.length / 82 / FW.WAYPOINTS.length) + 1;
clock('the firmware as flashed', rec.flashed, Array.from({length: laps}, () => FW.WAYPOINTS).flat());
clock('a dozen other targets', rec.timed, rec.timed.targets);

// ------------------------------------------------------------ what the five waypoints come to
console.log('\nthe five waypoints, as the firmware runs them:');
{
  let prev = [...FW.HOME];
  const D2R = Math.PI / 180;
  FW.WAYPOINTS.forEach(([x, y], i) => {
    const p = pass(i, x, y, prev);
    const [a, b] = p.servo;
    const t1 = (a - 90) * D2R;
    const t12 = t1 + (b - 90) * D2R;
    const tip = [FW.L1 * Math.cos(t1) + FW.L2 * Math.cos(t12), FW.L1 * Math.sin(t1) + FW.L2 * Math.sin(t12)];
    const miss = Math.hypot(tip[0] - x, tip[1] - y);
    console.log(`  ${'ABCDE'[i]} (${x}, ${y})  asks ${p.raw[0]} and ${p.raw[1]}, writes S1=${a} S2=${b}  tip (${tip[0].toFixed(1)}, ${tip[1].toFixed(1)})  ${miss.toFixed(1)} mm from the target${p.raw[1] !== b || p.raw[0] !== a ? '  <- cut back to 180' : ''}`);
    prev = p.to;
  });
}
console.log(failed ? `\nRESULT: ${failed} checks failed` : '\nRESULT: the port and the chip agree');
process.exit(failed ? 1 : 0);
