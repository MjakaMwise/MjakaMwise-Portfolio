// The session and the tour. A session is a list of lines sent to the arm; fold() runs each one through the firmware
// (firmware.js) in order, and stateAt() gives everything on screen at a moment of it: the servo angles, the terminal,
// the solve, the tip's path. The film and the live page both draw from stateAt(), so they cannot disagree.
// SCRIPT is the tour: the operator's clicks in seconds. No DOM and no three.js in here.
import {hitOnPath, sayHit} from './clearance.js';
import {FW, forwardKinematics, glideAt, glideMs, handleLine, pose, writtenAt} from './firmware.js';

/** Moves are shown at a fifth of their real speed: the sketch turns a servo 200 degrees a second. */
export const SLOW = 0.2;
/** Seconds the page takes to type a line into the terminal. */
export const TYPE = 0.45;
/** Seconds the camera takes from one view to the next. */
export const BLEND = 1.6;

/** The buttons of the COMMANDS panel: each sends exactly the line it shows. */
export const PRESETS = {
  home: 'HOME',
  status: 'STATUS',
  lift: '1,+30',
  grip: '3,-45',
  ik1: 'IK,X=6,Y=3,Z=8',
  ik2: 'IK,X=0,Y=7,Z=5',
  ik3: 'IK,X=8,Y=0,Z=5,G=45',
  ikx: 'IK,X=10,Y=5,Z=8',
};
export const VIEWS = ['hero', 'side', 'top', 'gripper', 'board', 'servo'];
export const DISPLAY = ['labels', 'triangle', 'reach', 'trace', 'exploded', 'xray', 'orbit', 'realtime'];

/** The tour. A cmd is a key of PRESETS, a view one of VIEWS, a display flips one of DISPLAY. */
export const SCRIPT = [
  {t: 0, view: 'hero'},
  {t: 0.9, display: 'labels'},
  {t: 4.2, display: 'labels'},
  {t: 4.7, display: 'trace'},
  {t: 5.3, cmd: 'ik1'},
  {t: 7.7, display: 'triangle'},
  {t: 8.2, view: 'side'},
  {t: 11.6, view: 'top'},
  {t: 14.2, display: 'triangle'},
  {t: 14.7, view: 'hero'},
  {t: 15.8, display: 'reach'},
  {t: 17.4, cmd: 'ikx'},
  {t: 20.3, display: 'reach'},
  {t: 20.8, display: 'trace'},
  {t: 21.3, view: 'gripper'},
  {t: 23.1, cmd: 'grip'},
  {t: 25.6, view: 'hero'},
  {t: 26.1, display: 'exploded'},
  {t: 26.7, display: 'labels'},
  {t: 29.7, display: 'labels'},
  {t: 30.2, display: 'exploded'},
  {t: 30.9, cmd: 'home'},
  {t: 32.6, view: 'servo'},
  {t: 33.3, display: 'xray'},
  {t: 34.0, display: 'labels'},
  {t: 37.4, cmd: 'lift'},
  {t: 39.4, cmd: 'home'},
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
const half = (v) => Math.round(v * 2) / 2 + 0;

// ------------------------------------------------------------ what the target sliders show
/** The tip for these whole-degree angles as slider values: X, Y, Z to the half centimetre, and the gripper. */
export const tipSliders = (angles) => {
  const [x, y, z] = forwardKinematics(angles);
  return [half(x), half(y), half(z), angles[3]];
};
/** The line the target sliders send. */
export const composeLine = ([x, y, z, g]) => `IK,X=${x.toFixed(1)},Y=${y.toFixed(1)},Z=${z.toFixed(1)},G=${Math.round(g)}`;

// ------------------------------------------------------------ the session
/** A session's first moment: the servos where setup() leaves them, and the terminal as the last tour left it. */
export const START = Object.freeze({angles: FW.HOME, log: Object.freeze([])});

/**
 * Runs one more line through the firmware, after the lines already in `run`. e: {t, line, rate}; t is when typing
 * starts, rate the speed its move is shown at (1 = real time). The line is sent TYPE seconds later and waits while the
 * arm is still moving, as it does in the sketch, whose glide does not return until the servos arrive.
 */
export function foldOne(run, e, start = START) {
  const last = run[run.length - 1];
  const angles = last ? last.a1 : start.angles;
  const tSend = Math.max(e.t + TYPE, last ? last.tEnd : -Infinity);
  let res = handleLine(e.line, angles);
  let guard = null;
  if (res.targets) {
    guard = hitOnPath(angles, res.targets);
    // the page's own refusal: the line never reaches the firmware, so none of its replies are printed
    if (guard) res = {...res, kind: 'guard', pre: [], post: [], targets: null};
  }
  const ms = res.targets ? glideMs(angles, res.targets) : 0;
  return {...e, a0: angles, a1: res.targets ?? angles, res, guard, ms, tSend, tEnd: tSend + ms / 1000 / e.rate};
}
/** A whole session: events in the order sent. */
export const fold = (events, start = START) => {
  const run = [];
  for (const e of events) run.push(foldOne(run, e, start));
  return run;
};

const MOVES = new Set(['ik', 'refused', 'guard', 'home', 'direct']);
/**
 * Everything on screen at time T of a folded session.
 *   angles    the servo angles the horns are at (between whole degrees while they turn)
 *   written   the whole degrees the sketch has written so far, which is what a servo is told
 *   move      {a0, a1, ms, at} for the glide in progress or the last one, or null; before the first line it is
 *             the one the session began with (start.move), if it began with one
 *   log       the terminal: [{k: 'in' | 'out' | 'page', s}]
 *   typing    the part typed so far of a line not yet sent, or null
 *   shown     the last line that set the arm a task (not STATUS), once the firmware has it; null before the first
 *   moving    whether a glide is in progress
 *   marker    {p, ok, o} for the last IK target, or null; one that was refused shows for a few seconds
 *   sliders   [x, y, z, g] the target sliders rest on
 *   trace     the tip's path through the last glide, up to now, as points in the sketch's frame
 */
export function stateAt(run, T, start = START) {
  let cur = null;
  let shown = null;
  for (const e of run) {
    if (e.tSend > T) break;
    cur = e;
    if (MOVES.has(e.res.kind)) shown = e;
  }
  const at = cur ? clamp((T - cur.tSend) * 1000 * cur.rate, 0, cur.ms) : 0;
  const moving = !!cur && cur.ms > 0 && at < cur.ms;
  const angles = cur ? (moving ? glideAt(cur.a0, cur.a1, at) : cur.a1) : start.angles;
  const written = cur ? (moving ? writtenAt(cur.a0, cur.a1, at) : cur.a1) : start.angles;
  // the glide whose path is traced: the last one that moved anything
  let glide = null;
  for (const e of run) if (e.tSend <= T && e.ms > 0) glide = e;
  const trace = [];
  if (glide) {
    const upTo = glide === cur ? at : glide.ms;
    for (let ms = 0; ms < upTo; ms += 2 * FW.STEP_MS) trace.push(pose(glideAt(glide.a0, glide.a1, ms)).tip);
    trace.push(pose(glideAt(glide.a0, glide.a1, upTo)).tip);
  }

  const log = [...start.log];
  let typing = null;
  for (const e of run) {
    if (e.t > T) break;
    if (T < e.t + TYPE) {
      // typed in the first four fifths of the time, then a beat before it is sent
      typing = e.line.slice(0, clamp(Math.ceil(((T - e.t) / (TYPE * 0.8)) * e.line.length), 0, e.line.length));
      continue;
    }
    log.push({k: 'in', s: e.line});
    if (T < e.tSend) continue;
    if (e.guard) log.push({k: 'page', s: `Not sent: ${sayHit(e.guard)}. The firmware has no such check.`});
    for (const s of e.res.pre) log.push({k: 'out', s});
    if (T >= e.tEnd) for (const s of e.res.post) log.push({k: 'out', s});
  }

  // the target marker: on from the moment the firmware has an IK line, off once HOME or a direct command follows
  let marker = null;
  {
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
      if (o > 0.004) marker = {p: [mk.res.ik.x, mk.res.ik.y, mk.res.ik.z], ok: mk.res.kind === 'ik', o};
    }
  }

  // the target sliders: set by an IK line as it is typed, and by where the tip ends up after any other move
  const sets = [[-Infinity, tipSliders(start.angles)]];
  for (const e of run) {
    if (e.res.ik && e.t <= T) {
      const g = /G\s*=\s*(-?\d+)/i.exec(e.line);
      sets.push([e.t, [e.res.ik.x, e.res.ik.y, e.res.ik.z, g ? clamp(parseInt(g[1], 10), 0, 180) : e.a0[3]]]);
    } else if ((e.res.kind === 'home' || e.res.kind === 'direct') && e.tEnd <= T) sets.push([e.tEnd, tipSliders(e.a1)]);
  }
  sets.sort((a, b) => a[0] - b[0]);
  const [setT, to] = sets[sets.length - 1];
  const from = sets.length > 1 ? sets[sets.length - 2][1] : to;
  const k = Number.isFinite(setT) ? ss(setT, setT + 0.4, T) : 1;
  const sliders = to.map((v, i) => from[i] + (v - from[i]) * k);

  const move = cur ? (cur.ms > 0 ? {a0: cur.a0, a1: cur.a1, ms: cur.ms, at} : null) : (start.move ?? null);
  return {angles, written, moving, move, cur, shown, log, typing, marker, sliders, trace};
}

// ------------------------------------------------------------ the way home
// The straight glide home can take the drawn arm through the bench or itself, and the guard then holds the line back.
// Lifting the shoulder first clears it: of 13,524 poses reached by random lines the guard let through, 96.6 % could
// go straight home and every other one after a lift to 120 or 150 degrees (check/home.mjs).
const WAYS = [['HOME'], ['1,=120', 'HOME'], ['1,=150', 'HOME'], ['1,=180', 'HOME'], ['1,=150', '2,=90', 'HOME'], ['3,=90', '1,=150', 'HOME']];
/** Lines that take the arm home from these angles, every one of them clear of the guard; null if none of WAYS is. */
export function wayHome(angles) {
  for (const way of WAYS) {
    let a = angles;
    for (const line of way) {
      const r = a && handleLine(line, a);
      a = r && r.targets && !hitOnPath(a, r.targets) ? r.targets : null;
    }
    if (a && a.every((v, i) => v === FW.HOME[i])) return way;
  }
  return null;
}

// ------------------------------------------------------------ the tour as a session
/** The last lines of a terminal, as the start of the session that follows it. */
export const logTail = (log) => log.slice(-24).map(({k, s}) => ({k, s}));
/** The tour's lines. Its terminal and its motion clock open on the end of the tour before it: the film loops without a jump. */
export const TOUR = (() => {
  const events = SCRIPT.filter((e) => e.cmd).map((e) => ({t: e.t, line: PRESETS[e.cmd], rate: SLOW}));
  const end = stateAt(fold(events), DURATION);
  const start = {angles: FW.HOME, log: logTail(end.log), move: end.move};
  return {events, start, run: fold(events, start)};
})();
export const tourAt = (t) => stateAt(TOUR.run, t, TOUR.start);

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
