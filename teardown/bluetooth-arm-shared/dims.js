// Every drawn dimension, in centimetres, in one place: the 3D model (arm.js) extrudes these outlines and the page's
// collision guard (clearance.js) tests the same ones, so the two cannot disagree. No three.js in here.
//
// The three lengths that set the motion come from the sketch (firmware.js): the shoulder joint BASE_HEIGHT above the
// table, UPPER_ARM to the elbow, FOREARM to the tip. The servos are SG90-sized. The plates, the claw and the inside
// of a servo are a generic build drawn around those numbers. They are not measured from the real arm.
import {FW} from './firmware.js';

const {BASE_HEIGHT, UPPER_ARM, FOREARM} = FW;

/** An SG90-sized servo. Its own frame: z up the output shaft from the bottom of the case, x along the long side. */
export const SV = Object.freeze({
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
  mid: 1.5, // the height that sits on a link's centre plane
  hornZ: 3.1, // top face of the horn
});

/** The build around the servos. */
export const DIM = Object.freeze({
  plate: [-0.2, 0.1], // centre plates, across the arm: the servo ears rest on the +y face
  prongY: 1.6, // inner face of a fork prong, which is the horn's top face
  prongT: 0.25,
  prongR: 0.6, // half height of a prong and of the bridge
  bridge: [1.95, 2.2], // along the link, from its joint
  baseT: 0.3, // the deck under everything
  deckR: 4.0,
  deckHalf: 3.0,
  deckEnd: -9.4,
  tableR: 2.3, // the turntable
  tableZ: [2.9, 3.15],
  grip: 3.2, // the claw's pivot, along the forearm from the elbow
  padR: [1.36, 1.8], // the moving jaw's pad, from its pivot: 1.8 reaches the tip
  pad: 0.035, // rubber on each jaw
  jawBoss: 0.36,
  gripMax: 130, // past this the drawn jaw would fold back into the forearm's fork
  board: {x: 0, y: -6.7, w: 5.2, d: 2.8, z: 0.85}, // the ESP32 dev board, behind the arm's sweep
});

/** Gear teeth inside a servo: a typical four-stage hobby train, drawn to mesh. Not counted from a real SG90. */
export const TRAIN = Object.freeze({m: 0.03, pinion: 8, first: 30, rest: 30});
/** How many times the motor turns for one turn of the horn. */
export const RATIO = (TRAIN.first / TRAIN.pinion) * (TRAIN.rest / TRAIN.pinion) ** 3;

const b = DIM.bridge[1];
const G = DIM.grip;
const [P0, P1] = DIM.padR;
const zt = DIM.tableZ[1];
/** The servo pocket in a centre plate: the case, with a hair of clearance. `ax`, `az` are the shaft axis. */
export const pocket = (ax, az, along = 'x') =>
  along === 'x'
    ? [ax - SV.front - 0.015, ax + SV.back + 0.015, az - SV.W / 2 - 0.015, az + SV.W / 2 + 0.015]
    : [ax - SV.W / 2 - 0.015, ax + SV.W / 2 + 0.015, az - SV.back - 0.015, az + SV.front + 0.015];

/**
 * Plate outlines as [along, up] points in the frame of the part that carries them: the turntable (origin on the base
 * axis at table height), a link (origin on its joint, x toward the next joint) or the jaw (origin on its pivot).
 * `y` is the span across the arm.
 */
export const OUTLINE = Object.freeze({
  upright: {pts: [[-2.35, zt - 0.02], [0.7, zt - 0.02], [1.25, 3.95], [1.25, 5.6], [0.85, 5.98], [-2.35, 5.98]], y: DIM.plate, hole: pocket(0, BASE_HEIGHT)},
  upper: {pts: [[b - 0.1, -0.6], [2.75, -0.96], [6.0, -0.96], [6.25, -0.7], [6.25, 0.7], [6.0, 0.96], [2.75, 0.96], [b - 0.1, 0.6]], y: DIM.plate, hole: pocket(UPPER_ARM, 0)},
  // the hand's lower edge is an arc of radius 1.30 about the claw's pivot: it covers the servo's lower ear, and the
  // moving jaw (1.36 from the same pivot at its nearest) swings past it with 0.6 mm to spare
  hand: {pts: [[b - 0.1, -0.6], [2.454, -1.065], [2.864, -1.256], [G, -1.3], [3.536, -1.256], [3.87, -1.11], [4.0, -0.95], [4.0, 2.0], [3.8, 2.32], [2.5, 2.32], [b - 0.1, 0.6]], y: DIM.plate, hole: pocket(G, 0, 'z')},
  finger: {pts: [[3.95, DIM.pad], [FOREARM, DIM.pad], [FOREARM, 0.16], [4.35, 0.46], [3.95, 0.46]], y: [-0.5, 0.5]},
  jawBar: {pts: [[P0, -0.45], [P1 - 0.25, -0.45], [P1 - 0.034, -0.2], [P0, -0.2]], y: [-DIM.prongY, DIM.prongY]},
  jawPad: {pts: [[P0, -0.25], [P1 - 0.08, -0.25], [P1, -0.17], [P1, -DIM.pad], [P0, -DIM.pad]], y: [-0.5, 0.5]},
  // the jaw's two side plates: a boss round the pivot (an arc in the model, its corners here) and a wedge out to the pad
  jawSide: {pts: [[0, DIM.jawBoss], [-DIM.jawBoss, 0], [0, -DIM.jawBoss], [P0, -0.45], [P1 - 0.25, -0.45], [P1, -0.16], [P1, -DIM.pad], [P0, -DIM.pad]], y: [DIM.prongY, DIM.prongY + DIM.prongT]},
});
