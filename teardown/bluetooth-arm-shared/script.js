// The tour. Its lines to the arm run through the firmware (firmware.js) in order, and stateAt() gives everything the
// picture shows at a moment of it: the servo angles, the solve, the target, the tip's path. The film and the page
// both draw from stateAt(), so they cannot disagree. SCRIPT is the tour, in seconds. No DOM and no three.js in here.
import {FW, glideAt, glideMs, handleLine, pose} from './firmware.js';

/** Moves are shown at a fifth of their real speed: the sketch turns a servo 200 degrees a second. */
export const SLOW = 0.2;
/** Seconds the camera takes from one view to the next. */
export const BLEND = 1.6;

/** The lines the tour sends, as the sketch reads them off Bluetooth. */
export const LINES = {
  home: 'HOME',
  lift: '1,+30',
  grip: '3,-45',
  ik1: 'IK,X=6,Y=3,Z=8',
  ikx: 'IK,X=10,Y=5,Z=8',
};
export const VIEWS = ['hero', 'side', 'top', 'gripper', 'servo'];
export const DISPLAY = ['labels', 'triangle', 'reach', 'trace', 'exploded', 'xray'];

/** The tour. A cmd is a key of LINES and t is when the arm gets it; a view is one of VIEWS; a display flips one of DISPLAY. */
export const SCRIPT = [
  {t: 0, view: 'hero'},
  {t: 0.9, display: 'labels'},
  {t: 4.2, display: 'labels'},
  {t: 4.7, display: 'trace'},
  {t: 5.75, cmd: 'ik1'},
  {t: 7.7, display: 'triangle'},
  {t: 8.2, view: 'side'},
  {t: 11.6, view: 'top'},
  {t: 14.2, display: 'triangle'},
  {t: 14.7, view: 'hero'},
  {t: 15.8, display: 'reach'},
  {t: 17.85, cmd: 'ikx'},
  {t: 20.3, display: 'reach'},
  {t: 20.8, display: 'trace'},
  {t: 21.3, view: 'gripper'},
  {t: 23.55, cmd: 'grip'},
  {t: 25.6, view: 'hero'},
  {t: 26.1, display: 'exploded'},
  {t: 26.7, display: 'labels'},
  {t: 29.7, display: 'labels'},
  {t: 30.2, display: 'exploded'},
  {t: 31.35, cmd: 'home'},
  {t: 32.6, view: 'servo'},
  {t: 33.3, display: 'xray'},
  {t: 34.0, display: 'labels'},
  {t: 37.85, cmd: 'lift'},
  {t: 39.85, cmd: 'home'},
  {t: 41.3, display: 'labels'},
  {t: 41.8, display: 'xray'},
  {t: 42.3, view: 'hero'},
];
export const DURATION = 44.2;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smoother = (x) => {
  const u = clamp(x, 0, 1);
  return u * u * u * (u * (u * 6 - 15) + 10);
};
export const ss = (a, b, t) => smoother((t - a) / (b - a));

// ------------------------------------------------------------ the lines, run through the firmware
/**
 * Runs lines through the firmware in order, from HOME. events: [{t, line, rate}], rate the speed a move is shown at
 * (1 = real time). A line waits while the arm is still moving, as it does in the sketch, whose glide does not return
 * until the servos arrive. Each comes back with a0, a1: the servo angles before and after, res: what the firmware
 * made of it, ms: how long its glide takes, tSend and tEnd: when it starts and ends on the tour's clock.
 */
export const fold = (events) => {
  const run = [];
  for (const e of events) {
    const last = run[run.length - 1];
    const angles = last ? last.a1 : FW.HOME;
    const tSend = Math.max(e.t, last ? last.tEnd : -Infinity);
    const res = handleLine(e.line, angles);
    const ms = res.targets ? glideMs(angles, res.targets) : 0;
    run.push({...e, a0: angles, a1: res.targets ?? angles, res, ms, tSend, tEnd: tSend + ms / 1000 / e.rate});
  }
  return run;
};

const MOVES = new Set(['ik', 'refused', 'home', 'direct']);
/**
 * Everything the picture shows at time T of a folded run.
 *   angles    the servo angles the horns are at (between whole degrees while they turn)
 *   shown     the last line that set the arm a task; null before the first
 *   moving    whether a glide is in progress
 *   marker    {p, ok, o, ik} for the last IK target, or null; one the firmware refused shows for a few seconds
 *   trace     the tip's path through the last glide, up to now, as points in the sketch's frame
 */
export function stateAt(run, T) {
  let cur = null;
  let shown = null;
  for (const e of run) {
    if (e.tSend > T) break;
    cur = e;
    if (MOVES.has(e.res.kind)) shown = e;
  }
  const at = cur ? clamp((T - cur.tSend) * 1000 * cur.rate, 0, cur.ms) : 0;
  const moving = !!cur && cur.ms > 0 && at < cur.ms;
  const angles = cur ? (moving ? glideAt(cur.a0, cur.a1, at) : cur.a1) : FW.HOME;
  // the glide whose path is traced: the last one that moved anything
  let glide = null;
  for (const e of run) if (e.tSend <= T && e.ms > 0) glide = e;
  const trace = [];
  if (glide) {
    const upTo = glide === cur ? at : glide.ms;
    for (let ms = 0; ms < upTo; ms += 2 * FW.STEP_MS) trace.push(pose(glideAt(glide.a0, glide.a1, ms)).tip);
    trace.push(pose(glideAt(glide.a0, glide.a1, upTo)).tip);
  }

  // the target marker: on from the moment the firmware has an IK line, off once HOME or a direct command follows
  let marker = null;
  let mk = null;
  let off = null;
  for (const e of run) {
    if (e.tSend > T) break;
    if (e.res.ik) {
      mk = e;
      off = null;
    } else if (mk && !off && (e.res.kind === 'home' || e.res.kind === 'direct')) off = e;
  }
  if (mk) {
    // a target the arm was not sent to is marked for a moment, then goes
    const gone = mk.res.kind === 'ik' ? 0 : ss(mk.tSend + 2.4, mk.tSend + 2.9, T);
    const o = ss(mk.tSend, mk.tSend + 0.35, T) * (off ? 1 - ss(off.tSend, off.tSend + 0.35, T) : 1) * (1 - gone);
    if (o > 0.004) marker = {p: [mk.res.ik.x, mk.res.ik.y, mk.res.ik.z], ok: mk.res.kind === 'ik', o, ik: mk.res.ik};
  }
  return {angles, moving, shown, marker, trace};
}

// ------------------------------------------------------------ the tour
/** The tour's lines, run. It starts at HOME and its last line is HOME, so the film loops without a jump. */
export const TOUR = fold(SCRIPT.filter((e) => e.cmd).map((e) => ({t: e.t, line: LINES[e.cmd], rate: SLOW})));
export const tourAt = (t) => stateAt(TOUR, t);

/** Display toggles at tour time t, and one of them eased over `dur` seconds. */
export const displayAt = (t) => {
  const out = Object.fromEntries(DISPLAY.map((k) => [k, 0]));
  for (const e of SCRIPT) if (e.display && e.t <= t) out[e.display] = out[e.display] ? 0 : 1;
  return out;
};
const lastFlip = (key, t) => SCRIPT.filter((e) => e.display === key && e.t <= t).pop()?.t ?? -9;
export const easedDisplay = (key, t, dur = 0.7) => {
  const on = displayAt(t)[key];
  const k = ss(lastFlip(key, t), lastFlip(key, t) + dur, t);
  return on ? k : 1 - k;
};
export const flipAt = lastFlip;
/**
 * The reach limit: [how much of the dome shows, how far the camera has pulled back for it]. The camera goes first,
 * so the dome never appears cut off by the frame. on: 0|1, since: seconds since it was flipped.
 */
export const reachEase = (on, since) => (on ? [ss(0.45, 1.15, since), ss(0, 1.1, since)] : [1 - ss(0, 0.45, since), 1 - ss(0.2, 1.3, since)]);
const VIEW_AT = SCRIPT.filter((e) => e.view).map((e) => [e.t, e.view]);
export const viewsOfTour = VIEW_AT;
export const viewAt = (t) => VIEW_AT.filter(([a]) => a <= t).pop();
