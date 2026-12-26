// The arm's firmware as arithmetic. RoboticArmControl.ino is ported here function by function, so the page answers a
// command the way the sketch does: the same joint angles, the same replies, the same refusals and the same quirks.
// Everything on screen reads from this file: the pose, the panels, the terminal. No three.js in here.
//
// The sketch works in single precision, and cuts each angle to a whole degree, so one bit can move a joint by a
// degree. The port therefore rounds to single precision (Math.fround) wherever the sketch stores a float, and
// leaves double precision where the sketch mixes in PI or 2.0. check/sketch.mjs compares the two, line for line.

const f = Math.fround;
const PI = Math.PI; // Arduino's PI is the same double
export const D2R = PI / 180;

/** The numbers at the top of the sketch. Lengths in cm. */
export const FW = Object.freeze({
  BASE_HEIGHT: 5.0, // table to the shoulder joint
  UPPER_ARM: 5.0, // shoulder to elbow
  FOREARM: 5.0, // elbow to the tip
  SERVO_MIN_US: 500,
  SERVO_MAX_US: 2400,
  PERIOD_HZ: 50,
  NUM_SERVOS: 4,
  PINS: Object.freeze([13, 14, 26, 27]),
  NAMES: Object.freeze(['Base', 'Shoulder', 'Elbow', 'Gripper']),
  STEP_MS: 5, // glideMany(): one degree, then delay(5)
  HOME: Object.freeze([90, 90, 90, 90]),
  BT_NAME: 'MjakaMwise',
});
const {BASE_HEIGHT: B, UPPER_ARM: U, FOREARM: F} = FW;
/** What setup() prints over Bluetooth when the board starts: the sketch's own list of commands. */
export const BANNER = Object.freeze([
  '=== 3-DOF ARM WITH IK ===',
  'Commands:',
  '  IK,X=6,Y=3,Z=8[,G=45]   - Inverse kinematics',
  '  0,=120 or 1,+45         - Direct servo control',
  '  HOME                    - Move to home position',
  '  STATUS                  - Show current state',
  `Pins: ${FW.PINS.join(', ')}`,
  'Ready!',
]);

// ------------------------------------------------------------ the sketch's small helpers
const radToDeg = (rad) => f((f(rad) * 180.0) / PI);
const degToRad = (deg) => f((f(deg) * PI) / 180.0);
// "+ 0" turns a negative zero into the plain integer zero that a C long holds
const clampAngle = (a) => (a < 0 ? 0 : a > 180 ? 180 : Math.trunc(a) + 0);
// (long) of a float: toward zero. Not-a-number has no defined result on the board; here it is 0 and flagged.
const toLong = (x) => (Number.isNaN(x) ? 0 : Math.trunc(x) + 0);
// String::toFloat() and String::toInt(): the leading number, or 0
const atof = (s) => {
  const v = parseFloat(s);
  return Number.isFinite(v) ? f(v) : 0;
};
const atol = (s) => {
  const v = parseInt(s, 10);
  return Number.isFinite(v) ? v : 0;
};
/** printf("%.2f") of a float: ties to even on the exact value, and a minus sign on a negative zero. */
export const fx2 = (v) => {
  if (!Number.isFinite(v)) return Number.isNaN(v) ? 'nan' : v < 0 ? '-inf' : 'inf';
  const neg = v < 0 || Object.is(v, -0);
  const a = Math.abs(v);
  let n = Math.floor(a * 100);
  const twice = a * 200; // exact for a float
  if (Number.isInteger(twice) && twice % 2 === 1) n += n % 2; // an exact half: to the even neighbour
  else n = Math.round(a * 100);
  const s = String(n).padStart(3, '0');
  return `${neg ? '-' : ''}${s.slice(0, -2)}.${s.slice(-2)}`;
};

// ------------------------------------------------------------ forwardKinematics()
/** Where the sketch says the tip is, from whole-degree servo angles. Returns floats [x, y, z] in cm. */
export function forwardKinematics(angles) {
  const baseAngle = degToRad(angles[0]);
  const shoulderAngle = degToRad(angles[1]); // 90 = level
  const elbowAngle = degToRad(angles[2]); // 0 = straight
  const shoulderZ = f(B);
  const elbowZ = f(shoulderZ + U * Math.sin(shoulderAngle - PI / 2));
  const elbowR = f(U * Math.cos(shoulderAngle - PI / 2));
  const endZ = f(elbowZ + F * Math.sin(shoulderAngle - PI / 2 - elbowAngle));
  const endR = f(elbowR + F * Math.cos(shoulderAngle - PI / 2 - elbowAngle));
  return [f(endR * f(Math.cos(baseAngle))), f(endR * f(Math.sin(baseAngle))), endZ];
}

// ------------------------------------------------------------ inverseKinematics()
/**
 * The servo angles for a target, or a refusal. Besides the three whole-degree angles it returns the sketch's own
 * intermediate values, which the page draws: targetR, targetH, distance, alpha, beta, the elbow bend.
 */
export function inverseKinematics(tx, ty, tz) {
  const X = f(tx);
  const Y = f(ty);
  const Z = f(tz);
  // 1. base: rotation about the vertical axis
  const baseRad = f(Math.atan2(Y, X));
  const base = clampAngle(toLong(radToDeg(baseRad)));
  // 2. the arm's own plane: distance out, height above the shoulder
  const targetR = f(Math.sqrt(f(f(X * X) + f(Y * Y))));
  const targetH = f(Z - B);
  const distance = f(Math.sqrt(f(f(targetR * targetR) + f(targetH * targetH))));
  const maxReach = f(U + F);
  const minReach = f(Math.abs(f(U - F)));
  const geo = {x: X, y: Y, z: Z, targetR, targetH, distance, minReach, maxReach, baseRad};
  if (distance > maxReach || distance < minReach) return {ok: false, ...geo};
  // 3. elbow: law of cosines, then the bend away from straight
  let cosElbow = f(f(f(f(U * U) + f(F * F)) - f(distance * distance)) / (2.0 * U * F));
  cosElbow = f(cosElbow < -1.0 ? -1.0 : cosElbow > 1.0 ? 1.0 : cosElbow);
  const elbowRad = f(PI - f(Math.acos(cosElbow)));
  // 4. shoulder: the line to the target, plus the triangle's angle at the shoulder (elbow on top)
  const alpha = f(Math.atan2(targetH, targetR));
  const beta = f(Math.acos(f(f(f(U * U) + f(distance * distance)) - f(F * F)) / (2.0 * U * distance)));
  const shoulderRad = f(alpha + beta);
  const shoulderDeg = radToDeg(f(shoulderRad + PI / 2));
  const elbowDeg = radToDeg(elbowRad);
  return {
    ok: true,
    ...geo,
    alpha,
    beta,
    shoulderRad,
    elbowRad,
    // before the cut to whole degrees, for the page's readouts
    exact: [radToDeg(baseRad), shoulderDeg, elbowDeg],
    undefinedOnBoard: Number.isNaN(shoulderDeg) || Number.isNaN(elbowDeg),
    base,
    shoulder: clampAngle(toLong(shoulderDeg)),
    elbow: clampAngle(toLong(elbowDeg)),
  };
}

// ------------------------------------------------------------ the command parser: handleLine()
const indexFromPin = (pin) => FW.PINS.indexOf(pin);
function parseTargetId(id) {
  const t = id.trim();
  let isNum = true;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (!(c >= '0' && c <= '9') && !(i === 0 && c === '-')) {
      isNum = false;
      break;
    }
  }
  if (isNum) {
    const v = atol(t);
    const pinIdx = indexFromPin(v);
    if (pinIdx >= 0) return pinIdx;
    if (v >= 0 && v < FW.NUM_SERVOS) return v;
  }
  return -1;
}
function parseOp(op, angles) {
  const comma = op.indexOf(',');
  if (comma < 0) return null;
  const idx = parseTargetId(op.slice(0, comma));
  const valStr = op.slice(comma + 1).trim();
  if (idx < 0 || valStr.length === 0) return null;
  const target = valStr[0] === '=' ? clampAngle(atol(valStr.slice(1))) : clampAngle(angles[idx] + atol(valStr));
  return {idx, target};
}
function parseIKCommand(cmd) {
  const out = {x: 0, y: 0, z: 0, gripper: -1, hasGripper: false};
  let start = 3; // skip "IK,"
  while (start < cmd.length) {
    const comma = cmd.indexOf(',', start);
    const pair = (comma < 0 ? cmd.slice(start) : cmd.slice(start, comma)).trim();
    const eq = pair.indexOf('=');
    if (eq > 0) {
      const key = pair.slice(0, eq).trim().toUpperCase();
      const val = pair.slice(eq + 1).trim();
      if (key === 'X') out.x = atof(val);
      else if (key === 'Y') out.y = atof(val);
      else if (key === 'Z') out.z = atof(val);
      else if (key === 'G') {
        out.gripper = clampAngle(atol(val));
        out.hasGripper = true;
      }
    }
    if (comma < 0) break;
    start = comma + 1;
  }
  return out;
}

/**
 * One line from the Bluetooth terminal, with the servos at `angles` (whole degrees).
 * Returns what the sketch prints before it moves (`pre`), where the servos are sent (`targets`, or null when
 * nothing moves) and what it prints once they have arrived (`post`). `ik` carries the solve for an IK command.
 */
export function handleLine(line, angles) {
  const cmd = line.trim().toUpperCase();
  if (cmd === 'HOME') {
    const targets = [...FW.HOME];
    return {kind: 'home', pre: [], targets, post: ['OK: Moved to HOME position', ...targets.map((a, i) => `  Servo ${i}: ${a}°`)], ik: null};
  }
  if (cmd === 'STATUS') {
    const [x, y, z] = forwardKinematics(angles);
    return {
      kind: 'status',
      pre: [
        '=== ARM STATUS ===',
        `Servo 0 (Base):     ${angles[0]}°`,
        `Servo 1 (Shoulder): ${angles[1]}°`,
        `Servo 2 (Elbow):    ${angles[2]}°`,
        `Servo 3 (Gripper):  ${angles[3]}°`,
        `Position: X=${fx2(x)} Y=${fx2(y)} Z=${fx2(z)} cm`,
      ],
      targets: null,
      post: [],
      ik: null,
    };
  }
  if (cmd.startsWith('IK,')) {
    const p = parseIKCommand(line);
    const ik = inverseKinematics(p.x, p.y, p.z);
    if (!ik.ok)
      return {
        kind: 'refused',
        pre: [`IK: Target unreachable. Distance=${fx2(ik.distance)}cm (min=${fx2(ik.minReach)}, max=${fx2(ik.maxReach)})`],
        targets: null,
        post: [],
        ik,
      };
    const targets = [ik.base, ik.shoulder, ik.elbow, p.hasGripper ? p.gripper : angles[3]];
    const [rx, ry, rz] = forwardKinematics(targets);
    return {
      kind: 'ik',
      pre: [`IK: Target (${fx2(ik.x)}, ${fx2(ik.y)}, ${fx2(ik.z)}) -> Base=${ik.base}° Shoulder=${ik.shoulder}° Elbow=${ik.elbow}°`],
      targets,
      post: [`OK: Reached (${fx2(rx)}, ${fx2(ry)}, ${fx2(rz)})`],
      ik,
      reached: [rx, ry, rz],
    };
  }
  // direct servo control: "<index or pin>,<=angle or +/-change>", several joined by ';'
  const targets = [...angles];
  const pre = [];
  let any = false;
  let start = 0;
  while (start < line.length) {
    const sep = line.indexOf(';', start);
    const op = (sep < 0 ? line.slice(start) : line.slice(start, sep)).trim();
    if (op.length > 0) {
      const r = parseOp(op, angles);
      if (!r) pre.push(`ERR: Bad op '${op}'. Use index 0..${FW.NUM_SERVOS - 1} or pin.`);
      else {
        targets[r.idx] = r.target;
        any = true;
      }
    }
    if (sep < 0) break;
    start = sep + 1;
  }
  if (!any) return {kind: 'none', pre, targets: null, post: [], ik: null};
  return {kind: 'direct', pre, targets, post: targets.map((a, i) => `OK idx=${i} angle=${a}`), ik: null};
}

// ------------------------------------------------------------ glideMany(): every servo one degree per 5 ms
/** How long the sketch takes to move from a0 to a1, in ms: the largest change, times 5 ms. */
export const glideMs = (a0, a1) => Math.max(0, ...a0.map((v, i) => Math.abs(a1[i] - v))) * FW.STEP_MS;
/** The angles `ms` into the move, as a smooth ramp through the sketch's steps (what a servo horn follows). */
export const glideAt = (a0, a1, ms) =>
  a0.map((v, i) => {
    const d = a1[i] - v;
    return v + Math.sign(d) * Math.min(Math.abs(d), Math.max(0, ms) / FW.STEP_MS);
  });
/** The whole-degree angles the sketch has written `ms` into the move: the first step lands at once. */
export const writtenAt = (a0, a1, ms) =>
  a0.map((v, i) => {
    const d = a1[i] - v;
    const steps = ms < 0 ? 0 : Math.min(Math.abs(d), Math.floor(ms / FW.STEP_MS) + 1);
    return v + Math.sign(d) * steps;
  });

// ------------------------------------------------------------ Servo::write(): a whole degree becomes a pulse width
/** ESP32Servo's write(): map(angle, 0, 180, min, max) in whole microseconds, sent 50 times a second. */
export const pulseUs = (angle) => Math.trunc((clampAngle(angle) * (FW.SERVO_MAX_US - FW.SERVO_MIN_US)) / 180) + FW.SERVO_MIN_US;

// ------------------------------------------------------------ the pose, for drawing
/**
 * The joints in the sketch's frame (X forward, Y left, Z up, cm) for any angles, whole or between steps.
 * Base 0 = along +X, 90 = along +Y. Shoulder 90 = upper arm level, 180 = straight up. Elbow 0 = forearm in line
 * with the upper arm, larger = folded down by that many degrees.
 */
export function pose(angles) {
  const yaw = angles[0] * D2R;
  const up = (angles[1] - 90) * D2R; // upper arm above level
  const fore = up - angles[2] * D2R; // forearm above level
  const eR = U * Math.cos(up);
  const eZ = B + U * Math.sin(up);
  const tR = eR + F * Math.cos(fore);
  const tZ = eZ + F * Math.sin(fore);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return {yaw, up, fore, eR, eZ, tR, tZ, shoulder: [0, 0, B], elbow: [eR * c, eR * s, eZ], tip: [tR * c, tR * s, tZ]};
}
