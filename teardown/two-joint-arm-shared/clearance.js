// The page's own guard, for a point the visitor adds. The sketch checks only that a target is between 30 and 210 mm
// from the shoulder; it knows nothing of the bench, the board beside the arm or the stand under it. Before the page
// writes a visitor's point into the loop it tries the moves on the drawn arm (dims.js) and holds the point back if a
// link would pass through something. The sketch's own five waypoints never come near. No three.js in here.
import {BENCH, DIM, L1, L2} from './dims.js';
import {stepsOf} from './firmware.js';

const D2R = Math.PI / 180;
/** Clearance kept round every part, cm. */
const GAP = 0.15;
// What stands on the bench under the arm, in the sketch's frame (cm, y up from the shoulder joint): [x0, x1, top,
// name]. The links swing in front of the stand, so only what reaches forward into their planes is listed. The power
// rail stops short of the links, but the elbow servo hangs behind link 1 and would meet it.
const B = DIM.board;
const R = DIM.rail;
const FLOOR = -BENCH;
const DECK = [DIM.deck.x[0], DIM.deck.x[1], FLOOR + DIM.deck.t, 'the bench'];
const BOARD = [B.x, B.x + B.wid, FLOOR + DIM.deck.t + B.up + B.t + 2.15, 'the board'];
const RAIL = [R.x, R.x + R.w, FLOOR + DIM.deck.t + R.h + 1.0, 'the power rail'];
const UNDER_LINKS = [DECK, BOARD];
const UNDER_ELBOW = [DECK, BOARD, RAIL];
/** The top of whatever is under a disc of radius r at x, and its name. */
function under(things, x, r) {
  let top = FLOOR;
  let name = 'the bench';
  for (const [x0, x1, t, n] of things)
    if (x + r > x0 && x - r < x1 && t > top) {
      top = t;
      name = n;
    }
  return [top, name];
}
// each link as a row of discs: [how far along it, radius]
const discs = (from, to, r0, r1, n) => Array.from({length: n + 1}, (_, i) => [from + ((to - from) * i) / n, r0 + ((r1 - r0) * i) / n]);
const WAIST1 = discs(0, DIM.link1.pad[0], DIM.link1.waist, DIM.link1.waist, 10);
// the pad at the end of link 1, with the elbow servo behind it
const PAD1 = discs(DIM.link1.pad[0], DIM.link1.pad[1], DIM.link1.padHalf, DIM.link1.padHalf, 4);
const LINK2 = discs(0, L2, DIM.link2.waist, DIM.link2.end, 10);

/** What the drawn arm would be in at these two servo angles, as a name, or null when it is clear. */
export function hitAt(servo, offsets) {
  const t1 = (servo[0] - offsets[0]) * D2R;
  const t12 = t1 + (servo[1] - offsets[1]) * D2R;
  const ex = L1 * Math.cos(t1);
  const ey = L1 * Math.sin(t1);
  for (const [list, things] of [[WAIST1, UNDER_LINKS], [PAD1, UNDER_ELBOW]])
    for (const [d, r] of list) {
      const [top, name] = under(things, d * Math.cos(t1), r);
      if (d * Math.sin(t1) - r < top + GAP) return name;
    }
  for (const [d, r] of LINK2) {
    const [top, name] = under(UNDER_LINKS, ex + d * Math.cos(t12), r);
    if (ey + d * Math.sin(t12) - r < top + GAP) return name;
  }
  return null;
}
/** The same along a whole move of smoothMove(), from one pair of servo angles to another: every pair it writes. */
export function hitOnPath(from, to, offsets) {
  const a = stepsOf(from[0], to[0]);
  const b = stepsOf(from[1], to[1]);
  for (let i = 0; i < a.length; i++) {
    const hit = hitAt([a[i], b[i]], offsets);
    if (hit) return hit;
  }
  return null;
}
