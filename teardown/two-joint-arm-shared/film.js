// TWO-JOINT IK ARM, the film: the arm (arm.js) on its bench (stage.js) under the console (console.js), running the
// sketch's own loop in real time (script.js). Nobody drives the arm; the operator only walks the views and the display
// modes: the parts, the solve on the plane the tip moves in, what each servo can reach, the elbow servo from the
// inside as it comes to the end of its travel, the exploded stack, the wiring. A pure function of t.
import {runSim} from 'teardown-kit/runtime.js';
import {hitOnPath} from './clearance.js';
import {createConsole} from './console.js';
import {BENCH, DIM, RATIO} from './dims.js';
import {FW, pose, printFloat} from './firmware.js';
import {AS_WRITTEN, bandOf, BLEND, displayAt, DURATION, easedDisplay, flipAt, nameOf, reachEase, SCRIPT, solve, ss, TOUR_RUN, tourAt, viewAt, viewsOfTour} from './script.js';
import {createArmStage} from './stage.js';

export const DEFAULTS = {duration: DURATION, fps: 60, theme: 'light', hud: {enabled: false, title: 'Two-joint IK arm', subtitle: ''}, director: {enabled: false}, watermark: ''};
// the stage between the panels: where the picture is centred, and where labels may sit
export const FREE = {x0: 345, x1: 1272, y0: 118, y1: 742, cx: 809, cy: 428};
const SX = FREE.cx - 800;
const SY = FREE.cy - 450;
const D2R = Math.PI / 180;
/** The deck's top face in the sketch's frame, mm: nothing is drawn on the plane below it. */
const FLOOR = -(BENCH - DIM.deck.t) * 10;
/** Where the visitor's point rests until it is moved. */
export const POINT0 = [120, 120];

// ------------------------------------------------------------ views
// Scene coordinates are the sketch's x and y in cm with the bench at y = 0, and z toward the viewer. u = seconds on
// the view, s = the machine's state, t = time, q = {e: how far the arm is exploded, r: how far the reach is shown,
// x: how far the x-ray is on}, each 0..1. Exploded needs a little more room, the x-ray goes in closer, and the reach
// needs the whole ring in the picture from wherever the camera is. Nothing sits dead still: each view sways on a
// cycle that divides the tour, so the film loops without a jump.
const sway = (t, n, phase = 0) => Math.sin((2 * Math.PI * n * t) / DURATION + phase);
const mix = (a, b, k) => a + (b - a) * k;
const Q0 = {e: 0, r: 0, x: 0};
/** The frame that holds everything solveIK() accepts: the 210 mm ring down to the bench. */
const WIDE = {tx: 0.2, ty: 15.9, tz: 0, d: 96};
const elbowOf = (s) => {
  const p = pose(s.horn, s.seg.offsets ?? AS_WRITTEN);
  return [p.elbow[0] / 10, BENCH + p.elbow[1] / 10, p.t1];
};
export const VIEW_FN = {
  arm: (u, s, t, {e, r} = Q0) => ({tx: mix(2.4 + 0.4 * e, WIDE.tx, r), ty: mix(12.6 - 1.2 * e, WIDE.ty, r), tz: mix(0.5 + 1.6 * e, WIDE.tz, r), az: 24 + 3 * sway(t, 3) + 12 * e, el: 12 + 1.2 * sway(t, 2, 1) + 3 * e, d: mix(84 + 3 * e, WIDE.d, r), sx: SX, sy: SY}),
  // square on to the plane the arm moves in: the solve is drawn on it
  plane: (u, s, t, {e, r} = Q0) => ({tx: mix(2.6, WIDE.tx, r), ty: mix(12.7, WIDE.ty + 0.1, r), tz: 0, az: 1.6 * sway(t, 3), el: 3 + 0.8 * sway(t, 2, 1), d: mix(84 + 8 * e, WIDE.d, r), sx: SX, sy: SY}),
  // the shoulder servo in its stand, from the horn side
  shoulder: (u, s, t, {e, r, x} = Q0) => ({tx: mix(0.5, WIDE.tx, r), ty: mix(BENCH - 1.0, WIDE.ty, r), tz: mix(-0.6 + 1.2 * e, WIDE.tz, r), az: 40 + 4 * sway(t, 3), el: mix(15, 12, r), d: mix(36 - 7 * x + 12 * e, WIDE.d, r), sx: SX, sy: SY}),
  // the elbow servo, kept in the middle of the picture as the first link carries it round
  elbow: (u, s, t, {e, r, x} = Q0) => {
    const [ex, ey, t1] = elbowOf(s);
    // the middle of the servo's case, which lies back along the first link from the shaft. From the side the servo
    // shows behind the link; for the x-ray the camera comes round to the front, where the bench is behind it
    return {tx: mix(ex - 0.5 * Math.cos(t1), WIDE.tx, r), ty: mix(ey - 0.5 * Math.sin(t1), WIDE.ty, r), tz: mix(0.6 + 1.2 * e, WIDE.tz, r), az: 48 - 24 * x + 4 * sway(t, 3), el: mix(13 - 5 * x, 12, r), d: mix(38 - 14 * x + 12 * e, WIDE.d, r), sx: SX, sy: SY};
  },
  board: (u, s, t, {e, r} = Q0) => ({tx: mix(-7.2, WIDE.tx, r), ty: mix(1.2, WIDE.ty, r), tz: mix(-0.4, WIDE.tz, r), az: mix(-20, 0, r) + 4 * sway(t, 3), el: mix(37, 12, r), d: mix(44 + 4 * e, WIDE.d, r), sx: SX, sy: SY}),
};
const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
export const blend = (a, b, k) => {
  const o = {};
  for (const key in b) o[key] = key === 'az' ? a.az + wrap(b.az - a.az) * k : a[key] + (b[key] - a[key]) * k;
  // a zoom is a ratio: halfway from 80 cm to 25 cm is 45 cm, not 52
  o.d = a.d * (b.d / a.d) ** k;
  // pull back a little through a big swing, so the arm never clips the frame on the way round
  o.d *= 1 + 0.14 * Math.min(1, Math.abs(wrap(b.az - a.az)) / 90) * Math.sin(Math.PI * k);
  return o;
};
export const camAt = (t, s, q = Q0) => {
  const V = viewsOfTour;
  let i = 0;
  while (i < V.length - 1 && V[i + 1][0] <= t) i++;
  const cur = VIEW_FN[V[i][1]](t - V[i][0], s, t, q);
  if (i > 0) {
    const k = ss(V[i][0], V[i][0] + BLEND, t);
    if (k < 1) return blend(VIEW_FN[V[i - 1][1]](t - V[i - 1][0], s, t, q), cur, k);
  }
  return cur;
};

// ------------------------------------------------------------ the operator's pointer
// between clicks it rests in the gutter beside the bottom panel, clear of the arm and its labels
const REST = [[1228, 776], [1236, 812], [1224, 842]];
export function makeCursor(ui) {
  const EV = SCRIPT.filter((e) => e.t > 0).map((e) => ({t: e.t, spot: ui.spots[e.view ?? e.display]}));
  const WP = [[0, ...REST[0]]];
  EV.forEach((e, i) => {
    WP.push([e.t - 0.16, ...e.spot], [e.t + 0.22, ...e.spot]);
    const next = EV[i + 1]?.t ?? DURATION;
    if (next - e.t > 2.1) WP.push([e.t + 1.15, ...REST[i % REST.length]]);
  });
  WP.push([DURATION, ...REST[0]]);
  return (t) => {
    let i = 0;
    while (i < WP.length - 2 && t > WP[i + 1][0]) i++;
    const [t0, x0, y0] = WP[i];
    const [t1, x1, y1] = WP[i + 1];
    const k = ss(t0, t1, t);
    const len = Math.hypot(x1 - x0, y1 - y0);
    const bow = Math.sin(Math.PI * k) * Math.min(24, len * 0.07);
    let press = false;
    let ring = 0;
    let rx = 0;
    let ry = 0;
    for (const e of EV) {
      if (t >= e.t - 0.07 && t < e.t + 0.09) press = true;
      if (t >= e.t && t < e.t + 0.55) {
        ring = 1 - (t - e.t) / 0.55;
        [rx, ry] = e.spot;
      }
    }
    return {x: x0 + (x1 - x0) * k + (len ? (-(y1 - y0) / len) * bow : 0), y: y0 + (y1 - y0) * k + (len ? ((x1 - x0) / len) * bow : 0), press, ring, ringX: rx, ringY: ry};
  };
}

// ------------------------------------------------------------ the labels
// side: which column a label stands in, -1 left or 1 right, and it never leaves it. Within a column the labels stand
// in the order their leaders run in, so no two leaders cross; where two are about level, the one listed first
// stands above. up: px the label sits above its part (below, if negative). moves: its part is carried by the arm,
// so the label steps aside while the arm makes a long move and comes back where the parts then are.
const zeroOf = (o, straight) => `${o}° IS ${straight}`;
const PARTS = (o, apart) => [
  // pulled apart, the shoulder servo backs out behind the stand and shows on its right
  apart ? {at: 'shoulderSide', name: 'SHOULDER SERVO', sub: `PIN ${FW.PINS[0]} · ${zeroOf(o[0], 'LEVEL')}`, side: 1, moves: true} : {at: 'shoulder', name: 'SHOULDER SERVO', sub: `PIN ${FW.PINS[0]} · ${zeroOf(o[0], 'LEVEL')}`, side: -1},
  {at: 'pins', name: 'SIGNAL WIRES', sub: `PIN ${FW.PINS[0]} SHOULDER · PIN ${FW.PINS[1]} ELBOW`, side: -1},
  {at: 'rail', name: 'POWER RAIL', sub: '5 V FROM A SUPPLY OF ITS OWN', side: -1},
  {at: 'board', name: 'ARDUINO UNO', sub: 'RUNS THE SKETCH, NO COMMANDS IN', side: -1},
  {at: 'tip', name: 'TIP', sub: 'THE POINT A WAYPOINT NAMES', side: 1, up: 16, moves: true},
  {at: apart ? 'link2Far' : 'link2', name: 'LINK 2', sub: `${FW.L2} mm, ELBOW TO TIP`, side: 1, moves: true},
  {at: 'link1', name: 'LINK 1', sub: `${FW.L1} mm, SHOULDER TO ELBOW`, side: 1, moves: true},
  {at: 'elbow', name: 'ELBOW SERVO', sub: `PIN ${FW.PINS[1]} · ${zeroOf(o[1], 'STRAIGHT')}`, side: 1, moves: true},
];
// on the board the three on the right stand below what they name, in front of the stand's foot
const WIRING = [
  {at: 'supply', name: '5 V SUPPLY', sub: 'SERVOS DO NOT RUN OFF THE BOARD', side: -1},
  {at: 'usb', name: 'USB', sub: 'POWER, AND THE SERIAL MONITOR', side: -1},
  {at: 'board', name: 'ARDUINO UNO', sub: 'ATMEGA328P AT 16 MHz', side: -1},
  {at: 'rail', name: 'POWER RAIL', sub: 'RED AND BROWN OF BOTH SERVOS', side: 1, up: -70},
  {at: 'gnd', name: 'GROUND', sub: 'SHARED WITH THE SUPPLY', side: 1, up: -70},
  {at: 'pins', name: `PINS ${FW.PINS[0]} AND ${FW.PINS[1]}`, sub: 'ONE SIGNAL WIRE TO EACH SERVO', side: 1, up: -70},
];
const INSIDE = (n) => [
  {at: `horn${n}`, name: 'HORN', sub: `TURNS LINK ${n}`, side: -1, moves: n === 2},
  {at: `motor${n}`, name: 'DC MOTOR', sub: 'FAST, WITH LITTLE FORCE', side: -1, moves: n === 2},
  {at: `pcb${n}`, name: 'CONTROL BOARD', sub: 'MATCHES ANGLE TO PULSE', side: 1, moves: n === 2},
  {at: `pot${n}`, name: 'POTENTIOMETER', sub: "REPORTS THE HORN'S ANGLE", side: 1, moves: n === 2},
  {at: `gears${n}`, name: 'GEAR TRAIN', sub: `FOUR STAGES, ${Math.round(RATIO)} TO 1 AS DRAWN`, side: 1, moves: n === 2},
];
const ROW = 6; // px: the arm's outline is sampled in rows this tall
const PITCH = 34; // px from one label to the next in a column
const AHEAD = 40; // px: a label starts to give way when the arm comes this near its column
const LEVEL = 12; // px: two leaders nearer level than this keep the order their labels are listed in
/**
 * Places the labels in two columns. Each goes as near the height of its part as it can. What a place costs rises
 * with the square of its distance from there, which has one best answer and moves it smoothly, and with how far the
 * arm's outline on screen (stage.rows) reaches into the rows the label would take, so a label gives way a little at
 * a time as the arm comes near. Round a servo's insides the rest of the arm is glass, and the labels take no notice
 * of it. o: how far the labels are shown, 0..1; steady: the same for those the arm carries.
 */
export function makeLabels(st) {
  const n = Math.ceil((FREE.y1 - FREE.y0) / ROW);
  const Y0 = FREE.y0 + 30;
  const C = Math.floor((FREE.y1 - 36 - Y0) / 2) + 1; // a label's top may sit every 2 px
  const GAP = PITCH / 2;
  return (list, inside, o, steady = 1) => {
    if (o < 0.02) return [];
    // round a servo's insides the columns sit close in; otherwise at the edges of the stage
    const xl = inside ? FREE.cx - 215 : FREE.x0 + 200; // where the left column's text ends
    const xr = inside ? FREE.cx + 215 : FREE.x1 - 194; // where the right column's text starts
    const pts = list
      .map((p) => {
        const v = st.arm.at(p.at);
        return {p, at: st.project(v.x, v.y, v.z), w: Math.max(p.name.length * 6.95 + 12, p.sub.length * 5.9), o: o * (p.moves ? steady : 1)};
      })
      .filter((x) => x.o >= 0.02 && x.at && x.at[0] > FREE.x0 - 40 && x.at[0] < FREE.x1 + 40 && x.at[1] > FREE.y0 + 12 && x.at[1] < FREE.y1 - 8);
    if (!pts.length) return [];
    const rows = inside ? null : st.rows(FREE.y0, n, ROW);
    const out = [];
    const column = (all, side) => {
      if (!all.length) return;
      // Leaders do not cross when the labels stand in the order the leaders run in. That is read off where the
      // parts end, at the part nearest the column: the height each leader has there, were its label to stand where
      // it wants to. For a label level with its part that is the height of the part.
      const xe = side < 0 ? xl + 10 : xr - 10; // where a leader meets its label
      const xs = side < 0 ? Math.min(...all.map((l) => l.at[0])) : Math.max(...all.map((l) => l.at[0]));
      const col = [];
      for (const l of all) {
        l.want = l.at[1] - 10 - (l.p.up ?? 0);
        const k = Math.min(1, Math.max(0, (xs - l.at[0]) / (xe - l.at[0] || 1)));
        l.key = l.at[1] + (l.want + 5 - l.at[1]) * k;
        let i = col.length;
        while (i > 0 && l.key < col[i - 1].key - LEVEL) i--;
        col.splice(i, 0, l);
      }
      // what the arm adds to the cost of each height: up to 60 for every row of the label it lies in
      const pen = new Float32Array(C);
      if (rows)
        for (let c = 0; c < C; c++) {
          const y = Y0 + c * 2;
          for (let r = Math.max(0, Math.floor((y - 8 - FREE.y0) / ROW)); r <= Math.min(n - 1, Math.floor((y + 32 - FREE.y0) / ROW)); r++) {
            const into = side < 0 ? xl + AHEAD - rows.min[r] : rows.max[r] - (xr - AHEAD);
            if (into > 0) pen[c] += 60 * Math.min(1, into / 90);
          }
        }
      let prev = null;
      const back = [];
      for (const lab of col) {
        const want = lab.want;
        const cost = new Float32Array(C);
        const from = new Int16Array(C);
        let best = Infinity;
        let bestC = -1;
        for (let c = 0; c < C; c++) {
          if (prev && c >= GAP && prev[c - GAP] < best) {
            best = prev[c - GAP];
            bestC = c - GAP;
          }
          cost[c] = (prev ? best : 0) + (Y0 + c * 2 - want) ** 2 / 40 + pen[c];
          from[c] = bestC;
        }
        back.push(from);
        prev = cost;
      }
      let c = 0;
      for (let i = 1; i < C; i++) if (prev[i] < prev[c]) c = i;
      for (let i = col.length - 1; i >= 0; i--) {
        const lab = col[i];
        out.push({name: lab.p.name, sub: lab.p.sub, at: lab.at, label: [side < 0 ? xl - lab.w : xr, Y0 + c * 2], w: lab.w, side, o: lab.o});
        c = back[i][c];
      }
    };
    column(pts.filter((x) => x.p.side < 0), -1);
    column(pts.filter((x) => x.p.side > 0), 1);
    return out;
  };
}

// ------------------------------------------------------------ the plane, clipped at the bench
/** A closed outline (mm) kept to the part above the deck. */
function aboveFloor(pts) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const ina = a[1] >= FLOOR;
    const inb = b[1] >= FLOOR;
    if (ina) out.push(a);
    if (ina !== inb) {
      const k = (FLOOR - a[1]) / (b[1] - a[1]);
      out.push([a[0] + (b[0] - a[0]) * k, FLOOR]);
    }
  }
  return out;
}
/** A circle round the shoulder (mm), as the points of it above the deck, in order. */
function ringAbove(r, n = 96) {
  if (r <= -FLOOR) return Array.from({length: n + 1}, (_, i) => [r * Math.cos((2 * Math.PI * i) / n), r * Math.sin((2 * Math.PI * i) / n)]);
  const a0 = Math.asin(FLOOR / r);
  const a1 = Math.PI - a0;
  return Array.from({length: n + 1}, (_, i) => [r * Math.cos(a0 + ((a1 - a0) * i) / n), r * Math.sin(a0 + ((a1 - a0) * i) / n)]);
}
const RINGS = [FW.MIN_REACH, FW.MAX_REACH];
const keyOf = (o) => o.join();
const bands = new Map();
const bandFor = (o) => {
  if (!bands.has(keyOf(o))) bands.set(keyOf(o), {full: bandOf(o), above: aboveFloor(bandOf(o))});
  return bands.get(keyOf(o));
};
const solved = new Map();
/** solve() for a table entry, kept: the loop's table is asked for every frame. */
const solveFor = (i, p, o) => {
  const k = `${i}|${p[0]}|${p[1]}|${keyOf(o)}`;
  if (!solved.has(k)) {
    if (solved.size > 400) solved.clear();
    solved.set(k, solve(i, p, o));
  }
  return solved.get(k);
};
const SERVO_NAME = ['THE SHOULDER', 'THE ELBOW'];

/**
 * What the sketch would do with a point of the visitor's, and whether the page will add it to the loop.
 * from: the servo angles the arm will be at when the point's turn comes; after: the first waypoint's angles, which
 * follow it. A point out of reach may go in: the sketch prints why and skips it, and nothing moves.
 */
export function judge(p, offsets, from, after) {
  const r = solveFor(5, p, offsets);
  if (!r.reachable) return {r, ok: true, kind: 'stop', note: `OUT OF REACH: ${printFloat(r.ik.dist)} mm FROM THE SHOULDER, NOT ${FW.MIN_REACH} TO ${FW.MAX_REACH} · THE SKETCH SKIPS IT`};
  const hit = hitOnPath(from, r.to, offsets) ?? hitOnPath(r.to, after, offsets);
  if (hit) return {r, ok: false, kind: 'stop', note: `NOT ADDED: THE DRAWN ARM WOULD HIT ${hit.toUpperCase()} · THE SKETCH HAS NO SUCH CHECK`};
  const j = r.cut[0] ? 0 : r.cut[1] ? 1 : -1;
  if (j >= 0) return {r, ok: true, kind: 'stop', note: `THE SKETCH TAKES IT, BUT ${SERVO_NAME[j]} IS CUT FROM ${r.raw[j]}° TO ${r.servo[j]}° · LANDS ${r.miss.toFixed(1)} mm AWAY`};
  return {r, ok: true, kind: 'ok', note: `IN REACH FOR THE SKETCH AND FOR THE SERVOS · LANDS ${r.miss.toFixed(1)} mm AWAY`};
}

// ------------------------------------------------------------ the console's state for one frame
const deg1 = (rad) => `${((rad * 180) / Math.PI).toFixed(1)}°`;
const BAD = 5; // mm: a tip further than this from its target is marked

export function makeConsoleFrame(ui, st) {
  const labels = makeLabels(st);
  let judged = {key: '', v: null};

  /**
   * x: {ms: the machine's state, run, view, display: {key: 0|1}, eased: {labels, targets, triangle, explode, xray},
   *     reach: 0..1, cursor, rate, and on the live page: sliders (the visitor's), point: {inLoop, draft: whether
   *     their point is drawn while it is not in the loop}, board: {paused, reset}, drawn: the two offsets the arm is
   *     drawn with while link 2 is being put on its horn the other way}
   */
  return (T, x) => {
    const {ms, run} = x;
    const {seg} = ms;
    const offsets = seg.offsets ?? run.offsets;
    const p = seg.kind === 'pass' ? seg.p : null;
    const now = pose(ms.horn, x.drawn ?? offsets);
    const table = run.table;
    const rows = table.map((w, i) => {
      const r = solveFor(i, w, offsets);
      return {name: nameOf(i).slice(0, 3), index: i, x: w[0], y: w[1], servo: r.servo, cut: r.cut, miss: r.miss, reachable: r.reachable, bad: !r.reachable || r.miss >= BAD, cur: !!p && seg.index === i};
    });
    const cutAt = p && p.reachable ? (p.cut[0] ? 0 : p.cut[1] ? 1 : -1) : -1;

    // 02 the state line
    let state;
    if (!p) state = {badge: '·', title: 'Starting up', sub: ms.us ? 'setup() · HOME, THEN delay(1500)' : 'setup() · PRINTING THE BANNER', kind: 'go'};
    else {
      const title = `Waypoint ${seg.index}`;
      const badge = nameOf(seg.index).slice(0, 3);
      if (ms.phase === 'skip') state = {badge, title, sub: 'OUT OF REACH · SKIPPED', kind: 'stop'};
      else if (ms.phase === 'solve') state = {badge, title, sub: 'SOLVING AND PRINTING', kind: 'go'};
      else if (ms.phase === 'move') state = {badge, title, sub: `MOVING · WRITE ${ms.step + 1} OF 41`, kind: 'go'};
      else state = {badge, title, sub: `HOLDING · ${p.miss.toFixed(1)} mm FROM THE TARGET`, kind: p.miss >= BAD ? 'stop' : 'ok'};
    }

    // the visitor's point: the sliders, and what would come of it
    const sliders = x.sliders ?? POINT0;
    const pt = [Math.round(sliders[0]), Math.round(sliders[1])];
    const inLoop = !!x.point?.inLoop;
    const draft = !!x.sliders && !inLoop && x.point?.draft !== false;
    // the waypoint before the visitor's, whether or not theirs is in the table yet
    const before = FW.WAYPOINTS.length - 1;
    const from = solveFor(before, table[before], offsets).to;
    const jk = `${pt}|${keyOf(offsets)}|${from}`;
    if (judged.key !== jk) judged = {key: jk, v: judge(pt, offsets, from, solveFor(0, table[0], offsets).to)};
    const mine = judged.v;

    // drawn into the scene, on the plane the tip moves in. Pulled apart, the plane has nowhere to be.
    const flat = 1 - Math.min(1, x.eased.explode * 3);
    const geo = {reach: null, axes: null, trace: null, tri: null, targets: null};
    const PJ = (q) => st.projectFw(q);
    const all = (list) => {
      const out = list.map(PJ);
      return out.every(Boolean) ? out : null;
    };
    const S = PJ([0, 0]);
    if (x.reach > 0.02 && flat > 0.02 && S) {
      const band = all(bandFor(offsets).above);
      const rings = RINGS.map((r) => all(ringAbove(r)));
      if (band && rings.every(Boolean)) {
        const text = [];
        const tag = (s, q, ac) => {
          const at = PJ(q);
          if (at) text.push({s, at, w: s.length * 5.6 + 12, ac});
        };
        // on the outer ring's upper left, and in the middle of what the servos cover
        tag(`solveIK() ACCEPTS ${FW.MIN_REACH} TO ${FW.MAX_REACH} mm`, [-168, 168]);
        const mid = bandFor(offsets).full;
        const c = mid.reduce((a, q) => [a[0] + q[0] / mid.length, a[1] + q[1] / mid.length], [0, 0]);
        const far = Math.hypot(c[0], c[1]) || 1;
        tag('THE SERVOS REACH THIS', [(c[0] / far) * 183, Math.max(40, (c[1] / far) * 183)], true);
        geo.reach = {band, rings, text, o: x.reach * flat};
      }
    }
    const axesO = Math.max(x.eased.triangle, x.reach) * flat;
    if (axesO > 0.02 && S) {
      const X = PJ([62, 0]);
      const Y = PJ([0, 62]);
      const tx = PJ([74, 0]);
      const ty = PJ([0, 74]);
      if (X && Y && tx && ty) geo.axes = {O: S, X, Y, ticks: [], text: [{s: '+x', at: [tx[0], tx[1] + 3]}, {s: '+y', at: [ty[0], ty[1] + 3]}], o: axesO};
    }
    const showT = x.eased.targets * flat;
    if (showT > 0.02) {
      const lines = ms.trace.map((t) => ({pts: t.pts.map(PJ).filter(Boolean), live: t.live}));
      geo.trace = {lines, o: showT};
      const points = [];
      table.forEach((w, i) => {
        const at = PJ(w);
        if (!at) return;
        const cur = rows[i].cur;
        points.push({at, name: nameOf(i).slice(0, 3), cur, bad: cur && ms.phase === 'hold' && rows[i].bad, dx: cur ? 17 : 12, dy: cur ? -12 : -8});
      });
      geo.targets = {points, o: showT, miss: null, yours: null};
      if (p && p.reachable && ms.phase === 'hold' && p.miss >= BAD) {
        const a = PJ(p.landed);
        const b = PJ(seg.target);
        if (a && b) {
          const s = `${p.miss.toFixed(1)} mm OFF`;
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          // the label sits beside the middle of the gap, on its lower right
          const n = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
          const side = n[1] < 0 ? -1 : 1;
          const w = s.length * 5.6 + 12;
          geo.targets.miss = {from: a, to: b, s, w, at: [(a[0] + b[0]) / 2 + side * n[0] * (12 + Math.abs(n[0]) * w * 0.5), (a[1] + b[1]) / 2 + side * n[1] * 18 + 3], o: ss(0, 300, ms.hold ? ms.hold.at : 0)};
        }
      }
      // the visitor's point, while it is not one of the loop's: where it is, and the pose the sketch would ask for
      if (draft) {
        const at = PJ(pt);
        if (at) geo.targets.yours = {at, kind: mine.kind, ghost: mine.r.reachable ? all([[0, 0], mine.r.asked.elbow, mine.r.asked.tip]) : null};
      }
    }
    if (x.eased.triangle * flat > 0.02 && p && p.reachable && S) {
      const {ik} = p;
      const G = PJ(seg.target);
      const E = PJ(p.asked.elbow);
      const a1 = ik.theta1 * D2R;
      const a2 = ik.theta2 * D2R;
      const ext = PJ([p.asked.elbow[0] + 34 * Math.cos(a1), p.asked.elbow[1] + 34 * Math.sin(a1)]);
      if (G && E && ext) {
        const arc = (c, r, from, to) => Array.from({length: 17}, (_, i) => PJ([c[0] + r * Math.cos(from + ((to - from) * i) / 16), c[1] + r * Math.sin(from + ((to - from) * i) / 16)])).filter(Boolean);
        const arcs = [arc([0, 0], 30, 0, a1), arc(p.asked.elbow, 22, a1, a1 + a2)];
        const text = [];
        const tag = (s, q, bad) => {
          const at = PJ(q);
          if (at) text.push({s, at, w: s.length * 5.6 + 12, bad});
        };
        // the distance beside the middle of the line to the target, on the side away from the elbow
        const away = Math.sign(-(seg.target[1] * p.asked.elbow[0] - seg.target[0] * p.asked.elbow[1])) || 1;
        const nx = (-seg.target[1] / ik.dist) * away;
        const ny = (seg.target[0] / ik.dist) * away;
        tag(`${ik.dist.toFixed(1)} mm`, [seg.target[0] * 0.56 + nx * 13, seg.target[1] * 0.56 + ny * 13]);
        tag(`θ₁ ${printFloat(ik.theta1, 1)}°`, [50 * Math.cos(a1 / 2 - 0.5 * away), 50 * Math.sin(a1 / 2 - 0.5 * away) - 4]);
        tag(`θ₂ ${printFloat(ik.theta2, 1)}°`, [p.asked.elbow[0] + 45 * Math.cos(a1 + a2 / 2), p.asked.elbow[1] + 45 * Math.sin(a1 + a2 / 2)], cutAt === 1);
        geo.tri = {S, E, G, ext, arcs, ok: cutAt < 0, text, o: x.eased.triangle * flat};
      }
    }

    // which names are shown changes half way through a change of mode, with the names faded out
    const close = x.view === 'elbow' || x.view === 'shoulder';
    const inside = close && x.eased.xray > 0.5;
    const apart = x.eased.explode > 0.5;
    const list = inside ? INSIDE(x.view === 'elbow' ? 2 : 1) : x.view === 'board' ? WIRING : PARTS(offsets, apart);
    const settled = (k) => Math.min(1, Math.abs(k - 0.5) / 0.2);
    const named = x.eased.labels * (close ? settled(x.eased.xray) : 1) * (inside || x.view === 'board' ? 1 : settled(x.eased.explode));
    // the names the arm carries step aside while it makes a long move, and come back once it has arrived
    const far = p && p.reachable ? ss(18, 26, Math.max(Math.abs(p.to[0] - seg.from[0]), Math.abs(p.to[1] - seg.from[1]))) : 0;
    const there = ms.phase === 'move' ? 1 - ss(0, 100, ms.move.at) : ms.phase === 'hold' ? ss(0, 250, ms.m - seg.tm.done) : 1;
    const steady = 1 - far * (1 - there);
    ui.update({
      log: ms.log,
      tx: ms.tx,
      state,
      map: {
        bench: -FLOOR,
        band: bandFor(offsets).full,
        rings: RINGS,
        points: rows.map((r, i) => ({p: table[i], cur: r.cur, bad: r.cur && ms.phase === 'hold' && r.bad})),
        asked: cutAt >= 0 ? p.asked : null,
        arm: {elbow: now.elbow, tip: now.tip},
        yours: draft ? {p: pt, kind: mine.kind} : null,
      },
      ikRows: p ? [[`${p.ik.dist.toFixed(1)} mm`, !p.reachable], [p.reachable ? deg1(p.ik.toTarget) : '–'], [p.reachable ? deg1(p.ik.setBack) : '–']] : [['–'], ['–'], ['–']],
      angRows: [0, 1].map((j) => (p && p.reachable ? [`${printFloat(j ? p.ik.theta2 : p.ik.theta1, 1)}°`, `${p.servo[j]}°`, p.cut[j]] : ['–', '–', false])),
      cutNote: cutAt >= 0 ? `ASKED ${p.raw[cutAt]}°, STOPS AT ${p.servo[cutAt]}°` : '',
      miss: p && p.reachable ? [`${p.miss.toFixed(1)} mm`, p.miss >= BAD] : ['–', false],
      servos: [0, 1].map((j) => ({angle: ms.written ? ms.written[j] : null, to: p && p.reachable ? p.servo[j] : ms.written ? ms.written[j] : null, us: ms.us ? ms.us[j] : null, asked: p && p.reachable && p.cut[j] ? p.raw[j] : null})),
      loop: {rows, hold: ms.hold ? ms.hold.at / ms.hold.ms : 0},
      motion: {
        step: ms.step,
        lines: p && p.reachable ? [0, 1].map((j) => ({from: seg.from[j], to: p.to[j], vals: (seg.vals ??= [0, 1].map((q) => p.writes.map((w) => w[q])))[j]})) : null,
        state: !p ? ['STARTING', 'mute'] : ms.phase === 'move' ? ['MOVING', 'go'] : ms.phase === 'hold' ? ['ARRIVED', 'mute'] : ms.phase === 'skip' ? ['SKIPPED', 'stop'] : ['SOLVING', 'mute'],
        note: x.rate >= 1 ? '41 WRITES, 20 ms APART · SHOWN IN REAL TIME' : `41 WRITES, 20 ms APART · SHOWN AT 1/${Math.round(1 / x.rate)} SPEED`,
      },
      view: x.view,
      display: x.display,
      board: {paused: !!x.board?.paused, reset: !!x.board?.reset, whatIf: offsets[1] !== FW.OFFSET, note: offsets[1] !== FW.OFFSET ? 'WHAT IF · NOT THE SKETCH AS WRITTEN' : 'AS WRITTEN: BOTH OFFSETS ARE 90'},
      sliders,
      point: {line: `{${pt[0].toFixed(1)}, ${pt[1].toFixed(1)}}`, note: [inLoop ? `IN THE LOOP AS WAYPOINT ${table.length - 1} · ${mine.note}` : mine.note, mine.kind], inLoop},
      geo,
      callouts: labels(list, inside, named, steady),
      cursor: x.cursor,
    });
    return mine;
  };
}
/** The camera's angles in radians, for the stage. */
export const toRad = (cam) => ({...cam, az: cam.az * D2R, el: cam.el * D2R});
/** The panels are laid out with the page's own typeface, which the browser loads on first use. */
export const fontsReady = () => document.fonts.load('700 40px "JetBrains Mono"').catch(() => {});

export function makeFilm() {
  return async ({canvas, capture, cfg}) => {
    const st = createArmStage({canvas});
    // a capture on a machine with no GPU can ask for a lighter render: {"quality": {"shadow": 2048}}
    if (cfg.quality) st.setQuality(cfg.quality);
    const resize = () => st.resize(1600, 900, capture ? devicePixelRatio || 1 : Math.min(devicePixelRatio || 1, 2));
    resize();
    const ui = createConsole(document.getElementById('app'));
    const cursorAt = makeCursor(ui);
    const frame = makeConsoleFrame(ui, st);
    await fontsReady();
    window.CS = st;
    return {
      resize,
      render(t) {
        const ms = tourAt(t);
        const disp = displayAt(t);
        const [vt0, view] = viewAt(t);
        const eased = {
          labels: easedDisplay('labels', t, 0.5) * ss(vt0 + 1.1, vt0 + 1.7, t),
          targets: easedDisplay('targets', t, 0.4),
          triangle: easedDisplay('triangle', t, 0.5),
          explode: easedDisplay('exploded', t, 0.9),
          xray: easedDisplay('xray', t, 0.7),
        };
        const [reach, back] = reachEase(disp.reach, t - flipAt('reach', t));
        st.frame({servo: ms.horn, offset: AS_WRITTEN, explode: eased.explode, xray: eased.xray, tx: ms.tx}, toRad(camAt(t, ms, {e: eased.explode, r: back, x: eased.xray})));
        frame(t, {ms, run: TOUR_RUN, view, display: disp, eased, reach, cursor: cursorAt(t), rate: 1});
        return {};
      },
    };
  };
}

export const run = () => runSim(DEFAULTS, makeFilm());
