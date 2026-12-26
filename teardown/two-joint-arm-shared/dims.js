// Every drawn dimension, in centimetres, in one place: the 3D model (arm.js) builds from these and the page's
// collision guard (clearance.js) tests the same ones, so the two cannot disagree. No three.js in here.
//
// The two lengths that set the motion come from the sketch (firmware.js): 120 mm from the shoulder to the elbow and
// 90 mm from the elbow to the tip. The servo sizes follow the repository's wiring notes, which suggest an MG996R at
// the shoulder and an SG90 at the elbow. Everything else (the stand, the shape of the links, the board, the power
// rail) is a generic build drawn around those numbers. It is not measured from the real arm.
//
// The frame is the sketch's, in cm: x forward, y up, origin on the shoulder joint. z comes toward the viewer, out of
// the plane the arm moves in. The bench is BENCH below the shoulder.
import {FW} from './firmware.js';

export const L1 = FW.L1 / 10;
export const L2 = FW.L2 / 10;
/** The shoulder joint above the bench. */
export const BENCH = 10.0;

/** An SG90-sized servo. Its own frame: z up the output shaft from the bottom of the case, x along the long side. */
export const SG90 = Object.freeze({
  back: 0.59, // shaft axis to the short end of the case
  front: 1.66, // shaft axis to the long end
  W: 1.22,
  H: 2.27, // bottom to the top of the case
  earL: 0.485, // each mounting ear, beyond the case
  earZ: 1.6,
  earT: 0.25,
  turretR: 0.59,
  turretH: 0.4,
  shaftR: 0.24,
  shaftH: 0.32,
  k: 1, // the size of what is inside, against an SG90's
});
/** An MG996R-sized servo, in the same frame. */
export const MG996R = Object.freeze({
  back: 1.03,
  front: 3.04,
  W: 1.97,
  H: 3.7,
  earL: 0.69,
  earZ: 2.75,
  earT: 0.25,
  turretR: 0.68,
  turretH: 0.25,
  shaftR: 0.29,
  shaftH: 0.34,
  k: 1.63,
});
/** Datasheet speeds with no load at 4.8 V, in degrees a second: what a servo does when it is written to in one jump. */
export const SLEW = Object.freeze([60 / 0.17, 60 / 0.1]);

/** Gear teeth inside a servo: a typical four-stage hobby train, drawn to mesh. Not counted from a real servo. */
export const TRAIN = Object.freeze({m: 0.03, pinion: 8, first: 30, rest: 30});
/** How many times the motor turns for one turn of the horn. */
export const RATIO = (TRAIN.first / TRAIN.pinion) * (TRAIN.rest / TRAIN.pinion) ** 3;

const PLATE = 0.4; // the upright
const T1 = 0.4; // link 1
const T2 = 0.3; // link 2
const HORN1 = 0.22;
const HORN2 = 0.16;
// the stack along z, from the upright's front face at z = 0. Each servo goes into its pocket from behind until its
// ears stop against the back of the plate that carries it, and the next part sits on the horn in front.
const s1 = -PLATE - (MG996R.earZ + MG996R.earT); // bottom of the shoulder servo's case
const horn1 = s1 + MG996R.H + MG996R.turretH + MG996R.shaftH - 0.05; // front face of the shoulder horn
const link1 = horn1; // back face of link 1
const s2 = link1 - (SG90.earZ + SG90.earT); // bottom of the elbow servo's case
const horn2 = s2 + SG90.H + SG90.turretH + SG90.shaftH - 0.05;
const link2 = horn2;
export const Z = Object.freeze({
  plate: [-PLATE, 0],
  s1,
  horn1: [horn1 - HORN1, horn1],
  link1: [link1, link1 + T1],
  s2,
  horn2: [horn2 - HORN2, horn2],
  link2: [link2, link2 + T2],
  tip: link2 + T2 + 0.75, // the front end of the stylus: where the overlays put "the tip"
});

/** The build around the servos. */
export const DIM = Object.freeze({
  // the deck everything is screwed to: [x0, x1], [z0, z1], thickness
  deck: {x: [-14.6, 5.2], z: [-6.6, 5.0], t: 0.4, r: 0.7},
  upright: {half: 2.25, top: 2.45}, // half width, and how far it stands above the shoulder axis
  horn1R: 1.2,
  horn2R: 0.78,
  link1: {hub: 1.45, waist: 0.95, pad: [L1 - 2.35, L1 + 1.3], padHalf: 1.25}, // a round hub, a waist, a pad for the servo
  link2: {hub: 0.95, waist: 0.62, end: 0.55},
  stylusR: 0.17,
  // the Arduino-Uno-sized board: 68.6 x 53.4 mm, lying with its USB end to the back and its digital header toward
  // the arm. `x` and `z` are the corner nearest the USB socket on the analog side; `up` is the top of its standoffs.
  board: {x: -12.45, z: -2.9, len: 6.86, wid: 5.34, up: 0.55, t: 0.16},
  // the power rail: two bus bars, 5 V and ground, with the supply's screw terminal at the back
  rail: {x: -5.9, z: -3.6, w: 1.9, len: 3.6, h: 0.5},
  // the 5 V supply's brick, behind the deck
  brick: {x: -13.6, z: -11.6, w: 5.2, d: 2.9, h: 2.7},
});

/** Uno header pins used here, in mm along the board from its USB edge. */
export const PIN_AT = Object.freeze({GND: 26.416, D10: 36.576, D9: 39.116});

/** The pocket a servo sits in, as [x0, x1, y0, y1] with a hair of clearance. The long side runs along -x. */
export const pocket = (S, ax = 0) => [ax - S.front - 0.015, ax + S.back + 0.015, -S.W / 2 - 0.015, S.W / 2 + 0.015];
