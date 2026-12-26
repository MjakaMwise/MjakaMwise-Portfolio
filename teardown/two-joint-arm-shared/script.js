// The machine on its clock, and the tour. Nobody sends this arm commands: once powered it runs setup() and then
// loop() for ever, and the page keeps the board's time. A run is the list of what the sketch does from a known start;
// machineAt() gives everything on screen at a moment of it: the servo angles, the horns, the serial monitor, the tip's
// path. The film and the live page both draw from machineAt(), so they cannot disagree.
// SCRIPT is the tour: the operator's clicks, set against the passes of loop(). No DOM and no three.js in here.
import {SLEW} from './dims.js';
import {CLOCK, FW, pass, pose, poseOf, pulseUs, timeBoot, timePass, wire} from './firmware.js';

/** The second arguments of the sketch's two ikAngleToServo() calls. */
export const AS_WRITTEN = Object.freeze([FW.OFFSET, FW.OFFSET]);
/** The other mounting the repository's wiring notes describe, for the elbow: servo at 0 when the IK angle is 0. */
export const WHAT_IF = Object.freeze([FW.OFFSET, 0]);
export const VIEWS = ['arm', 'plane', 'shoulder', 'elbow', 'board'];
export const DISPLAY = ['labels', 'targets', 'triangle', 'reach', 'exploded', 'xray', 'slow'];
/** Seconds the camera takes from one view to the next. */
export const BLEND = 1.5;
/** The angle a servo goes to on attach(), before the first write: the library sends 1500 microseconds. */
export const ATTACH_DEG = ((FW.ATTACH_US - FW.SERVO_MIN_US) * 180) / (FW.SERVO_MAX_US - FW.SERVO_MIN_US);
/** A waypoint's name: the sketch's comments call its five A to E. */
export const nameOf = (i) => 'ABCDE'[i] ?? 'YOURS';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smoother = (x) => {
  const u = clamp(x, 0, 1);
  return u * u * u * (u * (u * 6 - 15) + 10);
};
export const ss = (a, b, t) => smoother((t - a) / (b - a));
const utf8 = new TextEncoder();
const bytes = (l) => utf8.encode(l).length + (l === '' ? 1 : 2);

// ------------------------------------------------------------ one waypoint, whatever came before it
/**
 * What the sketch makes of a target, with the page's own reading of it:
 *   cut     which servo angle constrain() cut back to 0..180
 *   landed  where the tip ends up, by the sketch's mapping (mm); miss: how far that is from the target
 *   asked   the pose solveIK() meant: {elbow, tip} in mm
 */
export function solve(index, target, offsets = AS_WRITTEN, prev = FW.HOME) {
  const p = pass(index, target[0], target[1], prev, offsets);
  if (!p.reachable) return {...p, cut: [false, false], landed: null, miss: null, asked: null};
  const landed = pose(p.to, offsets).tip;
  const a = poseOf(p.ik.theta1, p.ik.theta2);
  return {...p, cut: [p.raw[0] !== p.servo[0], p.raw[1] !== p.servo[1]], landed, miss: Math.hypot(landed[0] - target[0], landed[1] - target[1]), asked: {elbow: a.elbow, tip: a.tip}};
}
/** The tip's path through a pass's 41 writes, in mm. */
const pathOf = (p, offsets) => p.writes.map((w) => pose(w, offsets).tip);

// ------------------------------------------------------------ a run
/**
 * The machine from a known start. o:
 *   t0       the board's clock at the start, ms
 *   boot     true: the board has just been reset and setup() runs. false: loop() is entered at t0
 *   from     where the two horns are at t0, degrees
 *   prev     the sketch's prevS1 and prevS2 at t0 (after a reset they are 90 and 90)
 *   offsets  the two offsets the firmware was built with
 *   table    the waypoints, mm
 *   next     currentWaypoint at t0
 * The list of segments grows as extend() is asked for later times. table and next may be changed between passes.
 */
export function makeRun({t0 = 0, boot = false, from = FW.HOME, prev = FW.HOME, offsets = AS_WRITTEN, table = FW.WAYPOINTS, next = 0} = {}) {
  const run = {t0, offsets, table: table.map((p) => [...p]), next, prev: [...prev], segs: [], line: null};
  if (boot) {
    run.line = wire();
    const tb = timeBoot(t0, run.line);
    const ev = [[tb.attach, ATTACH_DEG], [tb.home, FW.HOME[0]]];
    run.segs.push({kind: 'boot', t0, end: tb.end, lines: tb.lines, tb, from: [...from], to: [...FW.HOME], ev: [ev, ev]});
    run.prev = [...FW.HOME];
  } else run.horn0 = [...from];
  return run;
}
/** Makes sure the run reaches past `m`, one pass of loop() at a time. */
export function extend(run, m) {
  let last = run.segs[run.segs.length - 1];
  while (!last || last.end <= m) {
    const index = run.next < run.table.length ? run.next : 0;
    // the bytes of setup() are still leaving when loop() first prints; after that every pass finds the line idle
    const line = last && last.kind === 'boot' ? run.line : wire();
    const t0 = last ? last.end : run.t0;
    const p = solve(index, run.table[index], run.offsets, run.prev);
    const tm = timePass(p, t0, line);
    const from = last ? last.to : run.horn0;
    const seg = {kind: 'pass', index, t0, end: tm.end, lines: tm.lines, p, tm, from, to: p.to, offsets: run.offsets, target: run.table[index]};
    if (p.reachable) {
      seg.ev = [0, 1].map((j) => tm.writes.map((t, i) => [t, p.writes[i][j]]));
      seg.path = pathOf(p, run.offsets);
    }
    run.segs.push(seg);
    run.prev = p.to;
    run.next = (index + 1) % run.table.length;
    last = seg;
  }
  return run;
}

const toward = (from, to, most) => (Math.abs(to - from) <= most ? to : from + Math.sign(to - from) * most);
/** A horn that turns at `slew` degrees a second toward whatever its servo was last told: its angle at `m`. */
function follow(start, events, m, slew) {
  let pos = start;
  for (let i = 0; i < events.length; i++) {
    const [t, target] = events[i];
    if (t > m) break;
    pos = toward(pos, target, (slew * (Math.min(m, events[i + 1]?.[0] ?? Infinity) - t)) / 1000);
  }
  return pos;
}

/** How many lines the serial monitor keeps. */
const KEEP = 18;
/**
 * Everything on screen at the board's time `m` (ms) of a run that reaches it.
 *   seg       the segment in progress: setup() or one pass of loop()
 *   phase     'boot' | 'solve' (printing, before the first write) | 'move' | 'hold' | 'skip'
 *   written   the whole degrees last written to each servo, or null before the first write
 *   us        the pulse each servo is being sent, microseconds; null before attach()
 *   horn      where the two horns are, degrees
 *   step      the write smoothMove() is on, 0..40, or -1
 *   move      {at, ms} of the move in progress or just made, or null
 *   hold      {at, ms} of the delay(2000), or null
 *   log       the last lines of the serial monitor
 *   tx        whether a byte is on the wire
 *   trace     the tip's path through the last lap: [{pts, live}], pts in mm
 */
export function machineAt(run, m) {
  const segs = run.segs;
  let lo = 0;
  let hi = segs.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (segs[mid].t0 <= m) lo = mid;
    else hi = mid - 1;
  }
  const seg = segs[lo];
  const out = {m, seg, i: lo, phase: 'boot', written: null, us: null, horn: seg.from, step: -1, move: null, hold: null, tx: false, log: [], trace: []};
  if (seg.kind === 'boot') {
    const {tb} = seg;
    out.horn = [0, 1].map((j) => follow(seg.from[j], seg.ev[j], m, SLEW[j]));
    if (m >= tb.home) {
      out.written = [...FW.HOME];
      out.us = FW.HOME.map(pulseUs);
    } else if (m >= tb.attach) out.us = [FW.ATTACH_US, FW.ATTACH_US];
  } else {
    const {p, tm} = seg;
    out.written = seg.from;
    if (!p.reachable) out.phase = 'skip';
    else {
      const W = tm.writes;
      let k = -1;
      while (k < W.length - 1 && W[k + 1] <= m) k++;
      out.step = k;
      if (k >= 0) out.written = p.writes[k];
      out.horn = [0, 1].map((j) => follow(seg.from[j], seg.ev[j], m, SLEW[j]));
      out.phase = k < 0 ? 'solve' : m < tm.done ? 'move' : 'hold';
      out.move = {at: clamp(m - W[0], 0, W[W.length - 1] - W[0]), ms: W[W.length - 1] - W[0]};
    }
    const h0 = tm.end - CLOCK.HOLD_MS;
    if (m >= h0) out.hold = {at: m - h0, ms: CLOCK.HOLD_MS};
    out.us = out.written.map(pulseUs);
  }
  // the serial monitor: whole lines, each as its last byte leaves the wire
  for (let i = Math.max(0, lo - 4); i <= lo; i++)
    for (const l of segs[i].lines) {
      if (l.at > m) break;
      out.log.push(l.text);
    }
  if (out.log.length > KEEP) out.log = out.log.slice(-KEEP);
  for (const l of seg.lines) {
    if (l.at - bytes(l.text) * CLOCK.BYTE_MS <= m && m < l.at) out.tx = true;
  }
  // the tip's path: the moves of the last lap, and this one as far as it has got
  for (let i = Math.max(0, lo - run.table.length + 1); i <= lo; i++) {
    const s = segs[i];
    if (!s.path) continue;
    if (i < lo) out.trace.push({pts: s.path, live: false});
    else if (out.step >= 0) out.trace.push({pts: [...s.path.slice(0, out.step + 1), pose(out.horn, s.offsets).tip], live: out.phase === 'move'});
  }
  return out;
}

// ------------------------------------------------------------ the loop in its steady state
/** The pose the arm is in when loop() comes round to the first waypoint again: the last waypoint's. */
const lastPose = (offsets = AS_WRITTEN, table = FW.WAYPOINTS) => solve(table.length - 1, table[table.length - 1], offsets).to ?? FW.HOME;
/** One lap of the sketch's five waypoints, in ms: the same every time once the loop has been round once. */
export const LAP = (() => {
  const run = extend(makeRun({from: lastPose(), prev: lastPose()}), 0);
  while (run.segs.length < FW.WAYPOINTS.length) extend(run, run.segs[run.segs.length - 1].end);
  return run.segs[run.segs.length - 1].end;
})();
/** The tour runs three laps of the loop, so the film ends as it began. */
export const LAPS = 3;
export const DURATION = (LAPS * LAP) / 1000;
/** The loop long since under way: a run that starts a lap before time 0, so the monitor and the path are full. */
export const steadyRun = () => makeRun({t0: -LAP, from: lastPose(), prev: lastPose()});
/** The tour's machine. */
export const TOUR_RUN = (() => {
  const run = steadyRun();
  extend(run, LAPS * LAP + 1);
  return run;
})();
/** The tour's passes of loop(): 0..14, three laps. */
const PASS0 = FW.WAYPOINTS.length;
export const tourPass = (i) => TOUR_RUN.segs[PASS0 + i];
/** Seconds into the tour at which pass `i` of loop() is entered, plus `dt`. */
const at = (i, dt = 0) => Math.round((tourPass(i).t0 / 1000 + dt) * 1000) / 1000;
/**
 * The board's time for a moment of the tour, which is shown in real time. A millionth of a millisecond on, so that
 * the tour's first frame is loop() taking up the first waypoint and not the last instant of the wait before it.
 */
export const tourMs = (t) => t * 1000 + 1e-6;
export const tourAt = (t) => machineAt(TOUR_RUN, tourMs(t));

/**
 * The tour. A view is one of VIEWS, a display flips one of DISPLAY. Times are set against the passes of loop(): each
 * takes 2.9 s, of which the arm moves for the first 0.9 s and holds for the rest.
 */
export const SCRIPT = [
  {t: 0, view: 'arm'},
  // lap 1: what it does, and how it solves a point
  {t: at(0, 1.15), display: 'labels'},
  {t: at(1, 2.05), display: 'labels'},
  {t: at(1, 2.5), display: 'triangle'},
  {t: at(2, 1.0), view: 'plane'},
  {t: at(4, 1.35), display: 'reach'},
  // lap 2: what the servos can reach, and the elbow servo from the inside
  {t: at(5, 2.1), display: 'triangle'},
  {t: at(6, 1.75), display: 'reach'},
  {t: at(6, 2.2), view: 'elbow'},
  {t: at(7, 1.0), display: 'xray'},
  {t: at(7, 1.6), display: 'labels'},
  {t: at(9, 1.3), display: 'labels'},
  {t: at(9, 1.8), display: 'xray'},
  // lap 3: how it is wired, and what it is made of. The stack is named while the arm is at its fourth and fifth
  // waypoints, which the servos make almost the same pose, so the names keep still
  {t: at(9, 2.3), view: 'board'},
  {t: at(10, 0.75), display: 'labels'},
  {t: at(11, 1.25), display: 'labels'},
  {t: at(11, 1.7), view: 'arm'},
  {t: at(12, 1.3), display: 'exploded'},
  {t: at(13, 0.3), display: 'labels'},
  {t: at(14, 0.75), display: 'labels'},
  {t: at(14, 1.3), display: 'exploded'},
];
/** What the display shows when the tour begins, and so when it ends. */
export const DISPLAY0 = Object.freeze({targets: 1});

/** Display toggles at tour time t, and one of them eased over `dur` seconds. */
export const displayAt = (t) => {
  const out = Object.fromEntries(DISPLAY.map((k) => [k, DISPLAY0[k] ?? 0]));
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
 * The reach display: [how much of it shows, how far the camera has pulled back for it]. The camera goes first, so
 * the rings never appear cut off by the frame. on: 0|1, since: seconds since it was flipped.
 */
export const reachEase = (on, since) => (on ? [ss(0.45, 1.15, since), ss(0, 1.1, since)] : [1 - ss(0, 0.45, since), 1 - ss(0.2, 1.3, since)]);
const VIEW_AT = SCRIPT.filter((e) => e.view).map((e) => [e.t, e.view]);
export const viewsOfTour = VIEW_AT;
export const viewAt = (t) => VIEW_AT.filter(([a]) => a <= t).pop();

// ------------------------------------------------------------ the region each mapping can reach
/**
 * Where the tip can be with neither servo angle cut, as an outline in mm: the two joint ranges a servo's 0..180 gives
 * with these offsets, the elbow's kept to the 0..180 that solveIK() ever asks for.
 */
export function bandOf(offsets = AS_WRITTEN, n = 24) {
  const lo1 = -offsets[0];
  const hi1 = 180 - offsets[0];
  const lo2 = Math.max(0, -offsets[1]);
  const hi2 = Math.min(180, 180 - offsets[1]);
  const tip = (a, b) => poseOf(a, b).tip;
  const out = [];
  for (let i = 0; i <= 3 * n; i++) out.push(tip(lo1 + ((hi1 - lo1) * i) / (3 * n), lo2));
  for (let i = 1; i <= n; i++) out.push(tip(hi1, lo2 + ((hi2 - lo2) * i) / n));
  for (let i = 1; i <= 3 * n; i++) out.push(tip(hi1 - ((hi1 - lo1) * i) / (3 * n), hi2));
  for (let i = 1; i < n; i++) out.push(tip(lo1, hi2 - ((hi2 - lo2) * i) / n));
  return out;
}
