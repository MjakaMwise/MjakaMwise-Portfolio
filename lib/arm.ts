// The link lengths (mm) and equations of robotic-arm-ik-arduino, with the elbow mirrored so the arm
// bends up and away from whatever it reaches for.
export const L1 = 120;
export const L2 = 90;
/** The arm can't fold further in than this, mm from its shoulder. */
export const NEAREST = L1 - L2 + 25;
/** Nor quite straighten out. */
export const FARTHEST = L1 + L2 - 1;

const DEG = 180 / Math.PI;

/** Joint angles, in degrees: the upper arm from the horizontal, then the forearm from the upper arm. */
export type Pose = { t1: number; t2: number };

/** The angles that put the gripper at a point, mm from the shoulder. A point out of reach is pulled in. */
export function solveIK(x: number, y: number): Pose {
  const dist = Math.hypot(x, y) || 1;
  const reach = Math.min(Math.max(dist, NEAREST), FARTHEST);
  x *= reach / dist;
  y *= reach / dist;
  const cos2 = Math.min(1, Math.max(-1, (reach * reach - L1 * L1 - L2 * L2) / (2 * L1 * L2)));
  const sin2 = -Math.sqrt(1 - cos2 * cos2);
  return {
    t1: (Math.atan2(y, x) - Math.atan2(L2 * sin2, L1 + L2 * cos2)) * DEG,
    t2: Math.atan2(sin2, cos2) * DEG,
  };
}
