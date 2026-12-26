// The page's own collision guard. The sketch has no check for the bench or for the arm hitting itself, so a command
// it accepts can still drive the drawn arm through something. This file tests the drawn parts, outline against
// outline, at every degree of a move, and the page declines to send a move that would collide. That refusal is the
// page's, not the firmware's, and the page says so.
//
// The arm is flat: every part is an outline in the arm's own plane (distance out, height) with a span across the arm.
// Two parts collide when their spans overlap and their outlines cross. The outlines are the ones arm.js extrudes
// (dims.js). No three.js in here.
import {DIM, OUTLINE, SV} from './dims.js';
import {D2R, FW, glideAt, glideMs} from './firmware.js';

const {BASE_HEIGHT: B, UPPER_ARM: U} = FW;
const G = DIM.grip;
const box = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const EAR = SV.earL;
const HW = SV.W / 2;
// a fork prong: a round end on the joint, out to the bridge
const prong = [...Array.from({length: 7}, (_, i) => [DIM.prongR * Math.cos(((90 + i * 30) * Math.PI) / 180), DIM.prongR * Math.sin(((90 + i * 30) * Math.PI) / 180)]), [DIM.bridge[1], -DIM.prongR], [DIM.bridge[1], DIM.prongR]];
const forkY = [DIM.prongY, DIM.prongY + DIM.prongT];
const neg = ([a, b]) => [-b, -a];
const servoY = [-SV.mid, SV.H + SV.turretH + SV.shaftH - SV.mid];
const railY = [-SV.mid - 0.08, DIM.plate[0]];
const fork = (g, name) => [
  {g, name, pts: prong, y: forkY},
  {g, name, pts: prong, y: neg(forkY)},
  {g, name, pts: box(DIM.bridge[0], DIM.bridge[1], -DIM.prongR, DIM.prongR), y: [-forkY[1], forkY[1]]},
];

/** Every drawn part that can meet another, in the frame of the group that carries it. */
export const PARTS = [
  // the deck and what stands on it under the turntable: the same from every side, so drawn as boxes
  {g: 'base', name: 'deck', pts: box(-DIM.deckR - 0.05, DIM.deckR + 0.05, 0, DIM.baseT + 0.07), y: [-DIM.deckR, DIM.deckR]},
  {g: 'base', name: 'base servo', pts: box(-2.2, 2.2, DIM.baseT, DIM.tableZ[0]), y: [-2.2, 2.2]},
  // the turntable and what it carries
  {g: 'table', name: 'turntable', pts: box(-DIM.tableR, DIM.tableR, DIM.tableZ[0], DIM.tableZ[1]), y: [-DIM.tableR, DIM.tableR]},
  {g: 'table', name: 'upright', pts: OUTLINE.upright.pts, y: OUTLINE.upright.y},
  {g: 'table', name: 'upright', pts: box(-1.85, 0.05, DIM.tableZ[1], DIM.tableZ[1] + 0.49), y: [-1.1, 1.0]},
  {g: 'table', name: 'shoulder servo', pts: box(-SV.front - EAR, SV.back + EAR, B - HW, B + HW), y: servoY},
  {g: 'table', name: 'shoulder servo', pts: box(-0.25, 0.25, B - HW - 0.13, B + HW + 0.13), y: railY},
  // the upper arm
  ...fork('upper', 'upper arm'),
  {g: 'upper', name: 'upper arm', pts: OUTLINE.upper.pts, y: OUTLINE.upper.y},
  {g: 'upper', name: 'elbow servo', pts: box(U - SV.front - EAR, U + SV.back + EAR, -HW, HW), y: servoY},
  {g: 'upper', name: 'elbow servo', pts: box(U - 0.25, U + 0.25, -HW - 0.13, HW + 0.13), y: railY},
  // the forearm and the fixed finger
  ...fork('fore', 'forearm'),
  {g: 'fore', name: 'forearm', pts: OUTLINE.hand.pts, y: OUTLINE.hand.y},
  {g: 'fore', name: 'claw', pts: [[OUTLINE.finger.pts[0][0], 0], [FW.FOREARM, 0], ...OUTLINE.finger.pts.slice(2)], y: OUTLINE.finger.y},
  {g: 'fore', name: 'gripper servo', pts: box(G - HW, G + HW, -SV.back - EAR, SV.front + EAR), y: servoY},
  {g: 'fore', name: 'gripper servo', pts: box(G - HW - 0.13, G + HW + 0.13, -0.25, 0.25), y: railY},
  // the moving jaw
  {g: 'jaw', name: 'claw', pts: OUTLINE.jawSide.pts, y: OUTLINE.jawSide.y},
  {g: 'jaw', name: 'claw', pts: OUTLINE.jawSide.pts, y: neg(OUTLINE.jawSide.y)},
  {g: 'jaw', name: 'claw', pts: OUTLINE.jawBar.pts, y: OUTLINE.jawBar.y},
  {g: 'jaw', name: 'claw', pts: [...OUTLINE.jawPad.pts.slice(0, 3), [DIM.padR[1], 0], [DIM.padR[0], 0]], y: OUTLINE.jawPad.y},
];
// parts of one group never meet each other; neither do the deck and the turntable above it
const PAIRS = [];
for (let i = 0; i < PARTS.length; i++)
  for (let j = i + 1; j < PARTS.length; j++) {
    const a = PARTS[i];
    const b = PARTS[j];
    if (a.g === b.g || (a.g === 'base' && b.g === 'table')) continue;
    if (Math.min(a.y[1], b.y[1]) - Math.max(a.y[0], b.y[0]) < 0.01) continue; // side by side: they pass
    PAIRS.push([i, j]);
  }

// ------------------------------------------------------------ outlines in the arm's plane
// pulled in by a hair, so parts that only touch (a servo ear on its plate, two closed jaws) do not count
const SHRINK = 0.985;
const place = (pts, ox, oz, th) => {
  const c = Math.cos(th);
  const s = Math.sin(th);
  let mx = 0;
  let mz = 0;
  for (const [x, z] of pts) {
    mx += x;
    mz += z;
  }
  mx /= pts.length;
  mz /= pts.length;
  return pts.map(([x, z]) => {
    const px = mx + (x - mx) * SHRINK;
    const pz = mz + (z - mz) * SHRINK;
    return [ox + px * c - pz * s, oz + px * s + pz * c];
  });
};
const cross = (ax, az, bx, bz) => ax * bz - az * bx;
const segs = (p, q, r, s) => {
  const d1 = cross(q[0] - p[0], q[1] - p[1], r[0] - p[0], r[1] - p[1]);
  const d2 = cross(q[0] - p[0], q[1] - p[1], s[0] - p[0], s[1] - p[1]);
  const d3 = cross(s[0] - r[0], s[1] - r[1], p[0] - r[0], p[1] - r[1]);
  const d4 = cross(s[0] - r[0], s[1] - r[1], q[0] - r[0], q[1] - r[1]);
  return d1 * d2 < 0 && d3 * d4 < 0;
};
const inside = (p, poly) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) hit = !hit;
  }
  return hit;
};
const overlap = (A, C) => {
  for (let i = 0; i < A.length; i++) for (let j = 0; j < C.length; j++) if (segs(A[i], A[(i + 1) % A.length], C[j], C[(j + 1) % C.length])) return true;
  return inside(A[0], C) || inside(C[0], A);
};

/**
 * What the drawn arm hits at these servo angles (degrees, whole or between steps), or null when it is clear.
 * Returns {a, b}: two part names, or a part and 'bench'.
 */
export function hitAt(angles) {
  const up = (angles[1] - 90) * D2R;
  const fore = up - angles[2] * D2R;
  const ex = U * Math.cos(up);
  const ez = B + U * Math.sin(up);
  const frame = {
    base: [0, 0, 0],
    table: [0, 0, 0],
    upper: [0, B, up],
    fore: [ex, ez, fore],
    jaw: [ex + G * Math.cos(fore), ez + G * Math.sin(fore), fore - angles[3] * D2R],
  };
  const placed = PARTS.map((p) => place(p.pts, ...frame[p.g]));
  for (let i = 0; i < PARTS.length; i++) {
    if (PARTS[i].g === 'base' || PARTS[i].g === 'table') continue;
    for (const [, z] of placed[i]) if (z < -0.02) return {a: PARTS[i].name, b: 'bench'};
  }
  for (const [i, j] of PAIRS) if (overlap(placed[i], placed[j])) return {a: PARTS[i].name, b: PARTS[j].name};
  return null;
}

/**
 * The first collision on the sketch's glide from a0 to a1 (whole degrees), or null. Checked at every degree step,
 * since the joints travel together and the path between two clear poses can still cross something.
 */
export function hitOnPath(a0, a1) {
  const ms = glideMs(a0, a1);
  for (let t = 0; t <= ms; t += FW.STEP_MS) {
    const a = glideAt(a0, a1, t);
    const hit = hitAt(a);
    if (hit) return {...hit, angles: a.map(Math.round), ms: t};
  }
  return null;
}
/** The guard's finding in the words the page prints. */
export const sayHit = (h) => (h.b === 'bench' ? `the ${h.a} would go through the bench` : `the ${h.a} would hit the ${h.b}`);
