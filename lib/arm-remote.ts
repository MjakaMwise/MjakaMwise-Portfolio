import { FARTHEST } from "./arm";

type Point = [x: number, y: number];

// The gripper stays this far above the bench, and this far to either side of the shoulder, mm.
const FLOOR = 20;
const SIDES = [-70, 210];

/**
 * A place for anything but the scroll and the mouse to hold the arm's gripper: the buttons of the
 * remote, a phone, a hand in front of the camera. The drawing reads `target` every frame, and says
 * where its gripper is with `report`, so that a nudge starts from there.
 */
let target: Point | null = null;
let tip: Point = [60, 120];
const listeners = new Set<() => void>();

const within = ([x, y]: Point): Point => {
  x = Math.min(Math.max(x, SIDES[0]), SIDES[1]);
  y = Math.max(y, FLOOR);
  const far = Math.hypot(x, y);
  return far > FARTHEST ? [(x * FARTHEST) / far, Math.max((y * FARTHEST) / far, FLOOR)] : [x, y];
};

export const armRemote = {
  get: () => target,
  /** Hold the gripper at a point, mm from the shoulder. `null` gives the arm back to the scroll. */
  set(point: Point | null) {
    target = point && within(point);
    listeners.forEach((tell) => tell());
  },
  /** Move the gripper by this much from where it is. */
  nudge(dx: number, dy: number) {
    const [x, y] = target ?? tip;
    armRemote.set([x + dx, y + dy]);
  },
  report(point: Point) {
    tip = point;
  },
  on(tell: () => void) {
    listeners.add(tell);
    return () => void listeners.delete(tell);
  },
};
