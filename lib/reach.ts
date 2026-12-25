/**
 * The Bluetooth arm's inverse kinematics, as its firmware does them: turn the base to face the
 * point, then solve the shoulder and elbow as a triangle in the upright plane through it. Lengths
 * are in centimetres and the firmware's own: a base 5 high, and an upper arm and forearm of 5 each.
 */
const BASE = 5;
const UPPER = 5;
const FOREARM = 5;
const degrees = (radians: number) => (radians * 180) / Math.PI;

export function reach(x: number, y: number, z: number) {
  const out = Math.hypot(x, y);
  const up = z - BASE;
  const far = Math.hypot(out, up);
  // The angle the elbow is bent through, and how far the upper arm is raised from level.
  const bend = Math.PI - Math.acos((UPPER ** 2 + FOREARM ** 2 - far ** 2) / (2 * UPPER * FOREARM));
  const raise = Math.atan2(up, out) + Math.acos((UPPER ** 2 + far ** 2 - FOREARM ** 2) / (2 * UPPER * far));

  return {
    // What the firmware reports: whole degrees, with the shoulder's servo at 90 when the arm is level.
    angles: { base: Math.trunc(degrees(Math.atan2(y, x))), shoulder: Math.trunc(degrees(raise) + 90), elbow: Math.trunc(degrees(bend)) },
    // The arm from the side, as [distance out, height] in centimetres.
    shoulder: [0, BASE],
    elbow: [UPPER * Math.cos(raise), BASE + UPPER * Math.sin(raise)],
    tip: [out, z],
    // The way the forearm points, radians above level.
    aim: raise - bend,
  };
}
