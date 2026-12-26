// The arm's firmware as arithmetic. inverse_kinematics_arm.ino is ported here function by function, so the page
// prints the lines the sketch prints, writes the servo angles it writes and misses a target where it misses.
// Everything on screen reads from this file: the pose, the panels, the serial monitor. No three.js in here.
//
// On an Arduino Uno a float and a double are both 32 bits, and the sketch cuts every angle to a whole degree, so one
// bit can move a joint by a degree. The port therefore rounds to single precision (Math.fround) after every
// operation. check/two-joint-arm/chip.mjs compares it with the sketch itself, built for the ATmega328P and run in a
// simulator: every whole millimetre the page can ask for, and every move between two servo angles.

const f = Math.fround;

/** The numbers in the sketch. Lengths in mm, with the origin on the shoulder joint, +x forward and +y up. */
export const FW = Object.freeze({
  L1: 120, // shoulder to elbow
  L2: 90, // elbow to the tip
  MAX_REACH: 210, // L1 + L2
  MIN_REACH: 30, // abs(L1 - L2)
  PINS: Object.freeze([9, 10]),
  NAMES: Object.freeze(['Shoulder', 'Elbow']),
  OFFSET: 90, // ikAngleToServo(angle, 90.0f): the servo angle at an IK angle of 0
  STEPS: 40, // smoothMove(..., 40, 20): 41 writes
  STEP_MS: 20,
  HOLD_MS: 2000, // delay(2000) at the end of loop()
  HOME_MS: 1500, // delay(1500) in setup()
  HOME: Object.freeze([90, 90]),
  WAYPOINTS: Object.freeze([[150, 80], [80, 150], [180, 0], [100, 100], [60, 60]].map((p) => Object.freeze(p))),
  BAUD: 9600,
  // the Servo library on an Uno: write(angle) is map(angle, 0, 180, 544, 2400) microseconds, repeated every 20 ms
  SERVO_MIN_US: 544,
  SERVO_MAX_US: 2400,
  ATTACH_US: 1500, // what attach() sends until the first write
  FRAME_MS: 20,
});
const L1 = f(FW.L1);
const L2 = f(FW.L2);
const MAX_REACH = f(L1 + L2);
const MIN_REACH = f(Math.abs(f(L1 - L2)));
const L1SQ = f(L1 * L1);
const L2SQ = f(L2 * L2);
const TWO_L1_L2 = f(f(2.0 * L1) * L2);
const DEG = f(180.0 / f(Math.PI)); // 180.0f / PI, where PI is a 32-bit double

// ------------------------------------------------------------ Print::print(float, digits)
/**
 * A float as the Arduino core prints it: add half of the last digit, then cut. Two digits unless told otherwise.
 * A small negative number keeps its sign ("-0.0"), which is the core's own quirk.
 */
export function printFloat(v, digits = 2) {
  let n = f(v);
  if (Number.isNaN(n)) return 'nan';
  if (!Number.isFinite(n)) return 'inf';
  if (n > 4294967040.0 || n < -4294967040.0) return 'ovf';
  let s = '';
  if (n < 0.0) {
    s = '-';
    n = -n;
  }
  let rounding = f(0.5);
  for (let i = 0; i < digits; i++) rounding = f(rounding / 10.0);
  n = f(n + rounding);
  const whole = Math.trunc(n);
  let rest = f(n - whole);
  s += String(whole);
  if (digits > 0) s += '.';
  for (let i = 0; i < digits; i++) {
    rest = f(rest * 10.0);
    const d = Math.trunc(rest);
    s += String(d);
    rest = f(rest - d);
  }
  return s;
}

// ------------------------------------------------------------ what setup() prints
/** The lines the serial monitor shows when the board starts, before the servos are attached. */
export const BANNER = Object.freeze([
  '========================================',
  '  2-DOF IK Robotic Arm — Arduino',
  '========================================',
  `  L1 = ${printFloat(L1)} mm`,
  `  L2 = ${printFloat(L2)} mm`,
  `  Workspace: ${printFloat(MIN_REACH)} – ${printFloat(MAX_REACH)} mm`,
  '  Elbow convention: UP (positive sinTheta2)',
  '========================================',
  '',
]);
export const INIT_MOVING = '[INIT] Moving to home position (90°, 90°)...';
export const INIT_READY = Object.freeze(['[INIT] Ready.', '']);

// ------------------------------------------------------------ where the board's arithmetic shows
// The board's float routines (avr-libc) are not bit for bit the IEEE ones used here. Over every whole millimetre in
// a 431 mm square the two agree on which targets are in reach and on both servo angles. At four targets the last
// bit changes something a reader could see: a printed digit at three of them, and at (-72, 174) the whole degree
// the angle would be cut to with an offset of 0. For those four the board's own bits are kept here.
const bitsToFloat = (u) => new Float32Array(new Uint32Array([u]).buffer)[0];
const ON_BOARD = new Map(
  [
    ['-79,173', 0x42ba199a, 0x424af37f],
    ['-72,174', 0x42b40000, 0x4254853a],
    ['-17,-72', 0xc317c000, 0x430e0695],
    ['38,-72', 0xc2dd8001, 0x43094aa4],
  ].map(([k, a, b]) => [k, [bitsToFloat(a), bitsToFloat(b)]]),
);

// ------------------------------------------------------------ solveIK()
/**
 * The two joint angles for a target in mm, or a refusal with the line the sketch prints. Besides the angles in
 * degrees it returns the sketch's own intermediate values, which the page draws.
 */
export function solveIK(tx, ty) {
  const x = f(tx);
  const y = f(ty);
  const distSq = f(f(x * x) + f(y * y));
  const dist = f(Math.sqrt(distSq));
  if (dist > MAX_REACH || dist < MIN_REACH)
    return {reachable: false, x, y, distSq, dist, line: `[IK] UNREACHABLE — distance from origin: ${printFloat(dist)} mm  (valid range: ${printFloat(MIN_REACH)}–${printFloat(MAX_REACH)} mm)`};
  // step 1: the cosine rule gives cos(theta2)
  let cos2 = f(f(f(distSq - L1SQ) - L2SQ) / TWO_L1_L2);
  // step 2: constrain(), then the positive root: the sketch's "elbow-up" choice
  cos2 = cos2 < -1.0 ? -1.0 : cos2 > 1.0 ? 1.0 : cos2;
  const sin2 = f(Math.sqrt(f(1.0 - f(cos2 * cos2))));
  // step 3
  const theta2Rad = f(Math.atan2(sin2, cos2));
  // step 4: the angle to the target, less the angle the second link sets the first one back by
  const k1 = f(L1 + f(L2 * cos2));
  const k2 = f(L2 * sin2);
  const toTarget = f(Math.atan2(y, x));
  const setBack = f(Math.atan2(k2, k1));
  const theta1Rad = f(toTarget - setBack);
  // step 5
  const onBoard = ON_BOARD.get(`${x},${y}`);
  const theta1 = onBoard ? onBoard[0] : f(theta1Rad * DEG);
  const theta2 = onBoard ? onBoard[1] : f(theta2Rad * DEG);
  return {reachable: true, x, y, distSq, dist, cos2, sin2, k1, k2, toTarget, setBack, theta1Rad, theta2Rad, theta1, theta2};
}

// ------------------------------------------------------------ ikAngleToServo()
/** (int)(angle + offset), then constrain(0, 180). `raw` is the whole number before the constrain. */
export function ikAngleToServo(ikDegrees, offset = FW.OFFSET) {
  const raw = Math.trunc(f(f(ikDegrees) + f(offset))) + 0;
  return {raw, angle: raw < 0 ? 0 : raw > 180 ? 180 : raw};
}

// ------------------------------------------------------------ smoothMove()
/** The whole degrees smoothMove() writes to one servo on the way from `from` to `to`: steps + 1 of them. */
export function stepsOf(from, to, steps = FW.STEPS) {
  const out = new Array(steps + 1);
  for (let i = 0; i <= steps; i++) {
    const t = f(i / steps);
    out[i] = Math.trunc(f(from + f(t * (to - from)))) + 0;
  }
  return out;
}

// ------------------------------------------------------------ Servo::write()
/** The Servo library's write(): constrain to 0..180, then map() to whole microseconds. */
export const pulseUs = (angle) => {
  const a = angle < 0 ? 0 : angle > 180 ? 180 : Math.trunc(angle);
  return Math.trunc((a * (FW.SERVO_MAX_US - FW.SERVO_MIN_US)) / 180) + FW.SERVO_MIN_US;
};

// ------------------------------------------------------------ one pass of loop()
const OFFSETS = Object.freeze([FW.OFFSET, FW.OFFSET]);
/**
 * What loop() does with one target. `prev` is [prevS1, prevS2] going in.
 * Returns the lines it prints before moving, the 41 pairs of servo angles it writes (null when the target is out
 * of reach), the lines after, and [prevS1, prevS2] coming out.
 * `offsets` are the second arguments of the two ikAngleToServo() calls: 90 and 90 in the sketch as written.
 */
export function pass(index, tx, ty, prev, offsets = OFFSETS) {
  const ik = solveIK(tx, ty);
  const pre = [`[TARGET] Waypoint ${index}  x=${printFloat(ik.x, 1)} mm  y=${printFloat(ik.y, 1)} mm`];
  if (!ik.reachable) return {index, target: [tx, ty], ik, reachable: false, pre: [...pre, ik.line], servo: null, raw: null, writes: null, post: ['[SKIP]  Waypoint skipped (unreachable).', ''], from: prev, to: prev};
  const s1 = ikAngleToServo(ik.theta1, offsets[0]);
  const s2 = ikAngleToServo(ik.theta2, offsets[1]);
  pre.push(`[IK]    θ₁ = ${printFloat(ik.theta1, 1)}°    θ₂ = ${printFloat(ik.theta2, 1)}°`);
  pre.push(`[SERVO] S1 = ${s1.angle}°    S2 = ${s2.angle}°`);
  const a = stepsOf(prev[0], s1.angle);
  const b = stepsOf(prev[1], s2.angle);
  return {index, target: [tx, ty], ik, reachable: true, pre, servo: [s1.angle, s2.angle], raw: [s1.raw, s2.raw], writes: a.map((v, i) => [v, b[i]]), post: ['[DONE]  Holding position...', ''], from: prev, to: [s1.angle, s2.angle]};
}

// ------------------------------------------------------------ the board's clock
/**
 * How long things take, in ms. The delays are the sketch's. The rest was measured on the firmware in the simulator:
 * a step of smoothMove() is its delay(20) plus 0.2 ms of arithmetic and two Servo.write() calls.
 * print() does not wait for the wire until the board holds HELD bytes; after that each byte costs BYTE_MS.
 */
export const CLOCK = Object.freeze({
  BYTE_MS: 1.04, // 10 bits at the 9615 baud that Serial.begin(9600) sets on a 16 MHz board
  HELD: 65, // 63 in the core's buffer and 2 in the chip
  START_MS: 0.45, // reset to the first byte of the banner (the simulator has no bootloader; a real Uno's adds a pause)
  QUEUED_MS: 0.12, // the last line queued to the first servo write
  STEP_MS: 20.195,
  LAST_MS: 20.15, // the last write to [DONE]
  HOLD_MS: 2000.24, // delay(2000) and the turn of loop()
  HOME_MS: 1500.12, // delay(1500) in setup()
});
const utf8 = new TextEncoder();
/** Bytes on the wire for lines as the sketch prints them: a println() ends in CR LF, a blank line is one LF more. */
export const bytesOf = (lines) => lines.reduce((n, l) => n + utf8.encode(l).length + (l === '' ? 1 : 2), 0);

/** The serial line: what print() costs the sketch, and when each line has left the wire. */
export function wire(clock = CLOCK) {
  const ends = []; // when each byte so far has left the wire
  /** The sketch prints `lines` at `now`. Returns when print() returns, and when each line is complete on the wire. */
  const print = (now, lines) => {
    const shown = [];
    for (const l of lines) {
      const n = utf8.encode(l).length + (l === '' ? 1 : 2);
      for (let i = 0; i < n; i++) {
        const k = ends.length;
        if (k >= clock.HELD) now = Math.max(now, ends[k - clock.HELD]); // no room: wait for a byte to leave
        ends.push(Math.max(now, k ? ends[k - 1] : -Infinity) + clock.BYTE_MS);
      }
      shown.push(ends[ends.length - 1]);
    }
    return {now, shown};
  };
  return {print, idleAt: () => ends[ends.length - 1] ?? 0};
}

/**
 * setup() on the clock, from reset at `t0`. Returns the lines with the time each is complete on the wire, when the
 * servos are attached, when they are written to 90, and when loop() first runs.
 */
export function timeBoot(t0, line, clock = CLOCK) {
  const a = line.print(t0 + clock.START_MS, BANNER);
  const b = line.print(a.now, [INIT_MOVING]);
  const c = line.print(b.now + clock.HOME_MS, INIT_READY);
  return {
    t0,
    lines: [...BANNER.map((text, i) => ({text, at: a.shown[i]})), {text: INIT_MOVING, at: b.shown[0]}, ...INIT_READY.map((text, i) => ({text, at: c.shown[i]}))],
    attach: a.now,
    home: b.now,
    end: c.now,
  };
}

/**
 * One pass of loop() on the clock, entered at `t0`. `p` comes from pass(). Returns the lines with the time each is
 * complete on the wire, the times of the 41 writes (null when nothing moves), and when loop() runs again.
 */
export function timePass(p, t0, line, clock = CLOCK) {
  const a = line.print(t0, p.pre);
  const lines = p.pre.map((text, i) => ({text, at: a.shown[i]}));
  let writes = null;
  let after = a.now;
  if (p.reachable) {
    const first = a.now + clock.QUEUED_MS;
    writes = p.writes.map((_, i) => first + i * clock.STEP_MS);
    after = writes[writes.length - 1] + clock.LAST_MS;
  }
  const b = line.print(after, p.post);
  lines.push(...p.post.map((text, i) => ({text, at: b.shown[i]})));
  return {t0, lines, writes, done: after, end: b.now + clock.HOLD_MS};
}

// ------------------------------------------------------------ the pose, for drawing
const D2R = Math.PI / 180;
/**
 * The joints in the sketch's frame (mm) for two servo angles, whole or between steps, by the sketch's own mapping:
 * servo angle = IK angle + offset, and both offsets are 90 as written. Shoulder 90 = first link along +x.
 * Elbow 90 = second link in line with the first.
 */
export function pose(servo, offsets = OFFSETS) {
  const t1 = (servo[0] - offsets[0]) * D2R;
  const t12 = t1 + (servo[1] - offsets[1]) * D2R;
  const elbow = [FW.L1 * Math.cos(t1), FW.L1 * Math.sin(t1)];
  return {theta1: servo[0] - offsets[0], theta2: servo[1] - offsets[1], t1, t12, elbow, tip: [elbow[0] + FW.L2 * Math.cos(t12), elbow[1] + FW.L2 * Math.sin(t12)]};
}
/** The joints for IK angles in degrees, before any servo gets involved: where solveIK() means the arm to be. */
export const poseOf = (theta1, theta2) => pose([theta1, theta2], [0, 0]);
