// BLUETOOTH ROBOTIC ARM, the picture: the arm (arm.js) on its bench (stage.js), with the sketch's own geometry drawn
// over it (overlay.js). Nobody drives the arm: the tour sends its lines (script.js) and walks the views and the
// display modes: the parts, a first target with the tip's path, the solve from the side and from above, the reach
// limit and a target the firmware refuses, the claw, the exploded set, and the inside of the shoulder servo while it
// lifts the arm. draw(t) is a pure function of the tour's time; the film records it and the page plays it.
import {runSim} from 'teardown-kit/runtime.js';
import {FRAME} from '../shared/frame.js';
import {RATIO} from './dims.js';
import {D2R, FW, fx2, pose} from './firmware.js';
import {createOverlay} from './overlay.js';
import {BLEND, displayAt, DURATION, easedDisplay, flipAt, reachEase, ss, tourAt, viewAt, viewsOfTour} from './script.js';
import {createArmStage} from './stage.js';

export const DEFAULTS = {duration: DURATION, fps: 60, theme: 'light', hud: {enabled: false, title: 'Bluetooth robotic arm', subtitle: ''}, director: {enabled: false}, watermark: ''};
// Where labels may stand on the frame, in its px. The two columns keep inside the frame's safe middle, and nothing is
// named within 42 px of the top or the bottom.
const NAMES = {xl: 296, xr: 829, y0: 46, y1: 556, close: 215};
/** A part is named only while it is this far inside the frame from top and bottom. */
const SEEN = {y0: 17, y1: 621};
/** A target's numbers keep this far inside the frame's safe middle. */
const TEXT = {x0: 122, x1: 998};

// ------------------------------------------------------------ views
// Scene coordinates are the sketch's (x, z, -y), in cm. u = seconds on the view, s = the tour's state, t = time,
// q = {e: how far the arm is exploded, r: how far the reach limit is shown}, each 0..1: both need a wider frame.
// sx, sy: px of the frame the picture is shifted by. Nothing sits dead still: each view sways on a cycle that divides
// the tour, so the film loops without a jump. A view asked for with no time (null) is the view at rest, without the
// sway.
const sway = (t, n, phase = 0) => (t === null ? 0 : Math.sin((2 * Math.PI * n * t) / DURATION + phase));
const along = (s, r, z) => [r * Math.cos(s.angles[0] * D2R), z, -r * Math.sin(s.angles[0] * D2R)];
const Q0 = {e: 0, r: 0};
/** cm: the height of the tip at the tour's first target, where the arm stands tallest. */
const HIGH = 7.94;
export const VIEW_FN = {
  // The camera looks lower while the arm is folded at home and rises with the tip, so either pose sits in the middle.
  // Pulled apart, the arm stands taller and its upper parts spread to the left: the camera backs off, and the picture
  // moves right to leave their names room beside them.
  hero: (u, s, t, {e, r} = Q0) => ({tx: 0.9, ty: 2.9 + 2.1 * ss(0, HIGH, pose(s.angles).tZ) + 2.0 * e + 0.5 * r, tz: -0.1, az: 232 + 3 * sway(t, 3), el: 20 + 1.2 * sway(t, 2, 1), d: 45 + 14 * e + 19 * r, sx: 70 * e}),
  // square on to the arm's own plane, wherever the base has turned it
  side: (u, s, t, {e, r} = Q0) => {
    const [x, y, z] = along(s, 3.4 * (1 - r), 5.5 + 0.8 * e + 1.7 * r);
    return {tx: x, ty: y, tz: z, az: 180 + s.angles[0] + 2.5 * sway(t, 3), el: 4, d: 41 + 12 * e + 16 * r};
  },
  // from above with X up the screen and Y to the left, as the sketch names them and the mat prints them
  top: (u, s, t, {e, r} = Q0) => ({tx: 3.9 - 2.4 * r, ty: 0, tz: -0.85, az: 270 + 1.5 * sway(t, 3), el: 88.2, d: 54 + 12 * e + 19 * r}),
  // the claw and the forearm that carries it, square on: the jaw swings in the plane of the picture
  gripper: (u, s, t, {e, r} = Q0) => {
    const p = pose(s.angles);
    const [x, y, z] = along(s, p.eR + 4.4 * Math.cos(p.fore), p.eZ + 4.4 * Math.sin(p.fore) - 0.25);
    // the claw sits left of centre, which leaves the elbow room inside the picture
    return {tx: x, ty: y, tz: z, az: 180 + s.angles[0] - 14 + 4 * sway(t, 3), el: 8, d: 22 + 8 * e + 26 * r, sx: -149 * (1 - r), sy: -4};
  },
  // the shoulder servo from its horn side and a little ahead: the rest of the arm then leaves the frame to the left
  servo: (u, s, t, {e, r} = Q0) => {
    const [x, y, z] = along(s, -0.45, FW.BASE_HEIGHT - 0.05 + 1.2 * e);
    // low in the picture and far enough back that the arm it lifts stays inside the top of it
    return {tx: x, ty: y, tz: z, az: 180 + s.angles[0] - 28 + 4 * sway(t, 3), el: 20, d: 15.5 + 10 * e + 32 * r, sy: 48 * (1 - r)};
  },
};
const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
export const blend = (a, b, k) => {
  const o = {};
  for (const key of ['tx', 'ty', 'tz', 'az', 'el', 'd', 'sx', 'sy']) {
    const from = a[key] ?? 0;
    const to = b[key] ?? 0;
    o[key] = key === 'az' ? from + wrap(to - from) * k : from + (to - from) * k;
  }
  // a zoom is a ratio: halfway from 45 cm to 15 cm is 26 cm, not 30
  o.d = a.d * (b.d / a.d) ** k;
  // pull back a little through a big swing, so the arm never clips the frame on the way round
  o.d *= 1 + 0.14 * Math.min(1, Math.abs(wrap(b.az - a.az)) / 90) * Math.sin(Math.PI * k);
  return o;
};
/**
 * The tour's camera at t. rest: the view it is on or is moving to, without its sway. The labels are placed from
 * there, so they come in where they will stay and do not creep while the camera finishes arriving.
 */
export const camAt = (t, s, q = Q0, rest = false) => {
  const V = viewsOfTour;
  let i = 0;
  while (i < V.length - 1 && V[i + 1][0] <= t) i++;
  const cur = VIEW_FN[V[i][1]](t - V[i][0], s, rest ? null : t, q);
  if (i > 0 && !rest) {
    const k = ss(V[i][0], V[i][0] + BLEND, t);
    if (k < 1) return blend(VIEW_FN[V[i - 1][1]](t - V[i - 1][0], s, t, q), cur, k);
  }
  return cur;
};

// ------------------------------------------------------------ the labels
// side: which column a label stands in, -1 left or 1 right, and it never leaves it: what the arm carries is named on
// the left, what stands on the bench on the right.
const cm = (v) => `${v.toFixed(1)} cm`;
const PARTS = [
  {at: 'board', name: 'ESP32 DEV BOARD', sub: `BLUETOOTH NAME "${FW.BT_NAME}"`, side: 1},
  {at: 'wires', name: 'SIGNAL WIRES', sub: `GPIO ${FW.PINS.join(' · ')}`, side: 1},
  {at: 'base', name: 'BASE SERVO', sub: `GPIO ${FW.PINS[0]} · 0° FACES +X`, side: 1},
  {at: 'shoulder', name: 'SHOULDER SERVO', sub: `GPIO ${FW.PINS[1]} · 90° IS LEVEL`, side: 1},
  {at: 'upper', name: 'UPPER ARM', sub: `${cm(FW.UPPER_ARM)}, SHOULDER TO ELBOW`, side: -1},
  {at: 'elbow', name: 'ELBOW SERVO', sub: `GPIO ${FW.PINS[2]} · 0° IS STRAIGHT`, side: -1},
  {at: 'fore', name: 'FOREARM', sub: `${cm(FW.FOREARM)}, ELBOW TO TIP`, side: -1},
  {at: 'claw', name: 'GRIPPER SERVO', sub: `GPIO ${FW.PINS[3]} · TURNS ONE JAW`, side: -1},
  {at: 'tip', name: 'TIP', sub: 'THE POINT A COMMAND NAMES', side: -1},
];
const INSIDE = [
  {at: 'horn', name: 'HORN', sub: 'TURNS THE UPPER ARM', side: 1},
  {at: 'gears', name: 'GEAR TRAIN', sub: `FOUR STAGES, ${Math.round(RATIO)} TO 1 AS DRAWN`, side: 1},
  {at: 'motor', name: 'DC MOTOR', sub: 'FAST, WITH LITTLE FORCE', side: 1},
  {at: 'pot', name: 'POTENTIOMETER', sub: "REPORTS THE HORN'S ANGLE", side: -1},
  {at: 'pcb', name: 'CONTROL BOARD', sub: 'MATCHES ANGLE TO PULSE', side: -1},
];
const ROW = 6; // px: the arm's outline is sampled in rows this tall
const PITCH = 34; // px from one label to the next in a column
const CLEAR = 14; // px: two leaders nearer than this to crossing are taken to cross
/**
 * Places the labels in two columns. Each goes as near its part's height as it can while staying in order, a pitch
 * apart, and clear of the arm: the arm's outline on screen (stage.rows) marks the rows of a column it reaches into.
 * Two neighbours whose leaders would then cross change places. Round a servo's insides the rest of the arm is glass,
 * and the labels keep still while it moves behind them.
 */
export function makeLabels(st) {
  const n = Math.ceil(FRAME.h / ROW);
  const Y0 = NAMES.y0;
  const C = Math.floor((NAMES.y1 - Y0) / 2) + 1; // a label's top may sit every 2 px
  const GAP = PITCH / 2;
  const place = (inside, o) => {
    // round a servo's insides the columns sit close in; otherwise out toward the sides
    const xl = inside ? FRAME.w / 2 - NAMES.close : NAMES.xl; // where the left column's text ends
    const xr = inside ? FRAME.w / 2 + NAMES.close : NAMES.xr; // where the right column's text starts
    const pts = (inside ? INSIDE : PARTS)
      .map((p) => {
        const v = st.arm.at(p.at);
        return {p, at: st.project(v.x, v.y, v.z), w: Math.max(p.name.length * 6.95 + 12, p.sub.length * 5.9)};
      })
      .filter((x) => x.at && x.at[0] > xl - 150 && x.at[0] < xr + 150 && x.at[1] > SEEN.y0 && x.at[1] < SEEN.y1);
    if (!pts.length) return [];
    const {min, max} = st.rows(0, n, ROW);
    const out = [];
    const column = (col, side) => {
      if (!col.length) return;
      col.sort((a, b) => a.at[1] - b.at[1]);
      // what it costs to put a label's top at each height: 60 px for every row of it that lies over the arm
      const pen = new Float32Array(C);
      for (let c = 0; c < C; c++) {
        const y = Y0 + c * 2;
        if (inside) continue;
        for (let r = Math.max(0, Math.floor((y - 8) / ROW)); r <= Math.min(n - 1, Math.floor((y + 32) / ROW)); r++) if (side < 0 ? min[r] < xl + 18 : max[r] > xr - 18) pen[c] += 60;
      }
      let prev = null;
      const back = [];
      for (const lab of col) {
        const cost = new Float32Array(C);
        const from = new Int16Array(C);
        let best = Infinity;
        let bestC = -1;
        for (let c = 0; c < C; c++) {
          if (prev && c >= GAP && prev[c - GAP] < best) {
            best = prev[c - GAP];
            bestC = c - GAP;
          }
          cost[c] = (prev ? best : 0) + Math.abs(Y0 + c * 2 - (lab.at[1] - 10)) + pen[c];
          from[c] = bestC;
        }
        back.push(from);
        prev = cost;
      }
      let c = 0;
      for (let i = 1; i < C; i++) if (prev[i] < prev[c]) c = i;
      // the heights the labels of this column take, top to bottom
      const ys = new Array(col.length);
      for (let i = col.length - 1; i >= 0; i--) {
        ys[i] = Y0 + c * 2;
        c = back[i][c];
      }
      // Every leader of a column leaves it at xe. Where the shorter of two ends, the lower one should still be below
      // the upper one by CLEAR; if it is not, and it would be nearer to that with the two labels changed over, they
      // change over. The margin keeps the choice from flickering as the camera sways.
      const xe = side < 0 ? xl + 10 : xr - 10;
      const leaderY = (lab, y, x) => y + 5 + (lab.at[1] - y - 5) * Math.min(1, Math.max(0, (x - xe) / (lab.at[0] - xe || 1)));
      const below = (up, low, i) => {
        const x = side < 0 ? Math.min(up.at[0], low.at[0]) : Math.max(up.at[0], low.at[0]);
        return leaderY(low, ys[i + 1], x) - leaderY(up, ys[i], x);
      };
      for (let pass = 0, moved = true; moved && pass < col.length; pass++) {
        moved = false;
        for (let i = 0; i + 1 < col.length; i++) {
          const now = below(col[i], col[i + 1], i);
          if (now < CLEAR && below(col[i + 1], col[i], i) > now) {
            [col[i], col[i + 1]] = [col[i + 1], col[i]];
            moved = true;
          }
        }
      }
      col.forEach((lab, i) => out.push({part: lab.p.at, name: lab.p.name, sub: lab.p.sub, at: lab.at, label: [side < 0 ? xl - lab.w : xr, ys[i]], w: lab.w, side, o}));
    };
    column(pts.filter((x) => x.p.side < 0), -1);
    column(pts.filter((x) => x.p.side > 0), 1);
    return out;
  };
  /**
   * inside: whether a servo's insides are being named; o: how far the labels are shown, 0..1; cams: {rest, now}, the
   * camera without its sway and as the frame was drawn. The labels are placed as the camera at rest sees the arm, so
   * they stand still while the picture breathes; each leader then runs to its part where the frame shows it.
   */
  return (inside, o, cams) => {
    if (o < 0.02) return [];
    if (!cams) return place(inside, o);
    st.aim(cams.rest);
    const out = place(inside, o);
    st.aim(cams.now);
    for (const l of out) {
      const v = st.arm.at(l.part);
      l.rest = l.at;
      l.at = st.project(v.x, v.y, v.z);
    }
    return out;
  };
}

// ------------------------------------------------------------ what is drawn over one frame
export function makeOverlayFrame(ov, st) {
  const labels = makeLabels(st);

  /**
   * x: {s: the tour's state, eased: {labels, triangle, trace}, inside: whether a servo's insides are being named,
   * cams: the camera at rest and as drawn, for the labels}
   */
  return (x) => {
    const {s} = x;
    const p = pose(s.angles);
    const e = s.shown;
    const ik = e?.res.ik ?? null;
    // the solve's own numbers: of the target it was given, or of the tip when the arm was sent no target
    const R = ik ? ik.targetR : p.tR;
    const H = ik ? ik.targetH : p.tZ - FW.BASE_HEIGHT;
    const d = ik ? ik.distance : Math.hypot(R, H);

    // drawn into the scene: the tip's path, and the two triangles the sketch solves. On the bench, X and Y give the
    // base angle; in the arm's own plane, R and H give the distance d that sets the shoulder and the elbow.
    const geo = {trace: null, tri: null, plan: null, target: null};
    if (x.eased.trace > 0.02 && s.trace.length > 1) geo.trace = {pts: s.trace.map((q) => st.projectFw(q)).filter(Boolean), o: x.eased.trace};
    if (x.eased.triangle > 0.02) {
      const goal = ik ? [ik.x, ik.y, ik.z] : p.tip;
      const ok = !ik || e.res.kind === 'ik';
      const o = x.eased.triangle;
      const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
      const area = (a, b, c) => Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
      // a label beside the middle of a side, on the far side from the corner opposite; none on a side too short to read
      const tag = (text, a, b, c, least) => {
        if (len(a, b) < least) return [];
        const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        let n = [-(b[1] - a[1]) / len(a, b), (b[0] - a[0]) / len(a, b)];
        if (n[0] * (c[0] - m[0]) + n[1] * (c[1] - m[1]) > 0) n = [-n[0], -n[1]];
        const w = text.length * 5.6 + 10;
        return [{s: text, at: [m[0] + n[0] * (9 + (Math.abs(n[0]) * w) / 2), m[1] + n[1] * 13 + 2], w}];
      };
      const S = st.projectFw(p.shoulder);
      const E = st.projectFw(p.elbow);
      const Tp = st.projectFw(p.tip);
      const G = st.projectFw(goal);
      const K = st.projectFw([goal[0], goal[1], FW.BASE_HEIGHT]);
      if (S && E && Tp && G && K) {
        // seen from above this triangle is a line, and its labels would pile up on it
        const text = area(S, K, G) < 2600 ? [] : [...tag(`R ${fx2(R)}`, S, K, G, 44), ...tag(`H ${fx2(H)}`, K, G, S, 30), ...tag(`d ${fx2(d)}`, S, G, K, 44)];
        geo.tri = {S, E, T: Tp, G, K, ok, text, o};
      }
      const O = st.projectFw([0, 0, 0]);
      const A = st.projectFw([goal[0], 0, 0]);
      const F = st.projectFw([goal[0], goal[1], 0]);
      if (O && A && F) {
        const turn = ik ? ik.baseRad : s.angles[0] * D2R;
        const ra = Math.max(1, Math.min(4.7, 0.8 * Math.hypot(goal[0], goal[1])));
        const arc = Array.from({length: 17}, (_, i) => st.projectFw([ra * Math.cos((turn * i) / 16), ra * Math.sin((turn * i) / 16), 0])).filter(Boolean);
        const text = [];
        if (area(O, A, F) >= 2600) {
          text.push(...tag(`X ${fx2(goal[0])}`, O, A, F, 44), ...tag(`Y ${fx2(goal[1])}`, A, F, O, 30));
          const mid = st.projectFw([ra * 0.6 * Math.cos(turn / 2), ra * 0.6 * Math.sin(turn / 2), 0]);
          const deg = `${(turn / D2R).toFixed(1)}°`;
          if (mid && arc.length > 1 && len(arc[0], arc[arc.length - 1]) > 22) text.push({s: deg, at: [mid[0], mid[1] + 2], w: deg.length * 5.6 + 10});
        }
        geo.plan = {O, A, F, arc, ok, text, o};
      }
    }
    if (s.marker) {
      const m = s.marker;
      const at = st.projectFw(m.p);
      const foot = st.projectFw([m.p[0], m.p[1], 0]);
      const sh = st.projectFw(p.shoulder);
      if (at) {
        // the target as the line gave it and, for one the firmware refused, the two numbers it compared
        const lines = [`${fx2(m.p[0])}, ${fx2(m.p[1])}, ${fx2(m.p[2])}`];
        if (!m.ok) lines.push('OUT OF REACH', `${fx2(m.ik.distance)} cm, MAX ${fx2(m.ik.maxReach)}`);
        const w = Math.max(...lines.map((l) => l.length)) * 5.6 + 12;
        // the numbers go on the side away from the arm where there is room, and make way for the part labels
        const left = !!sh && sh[0] > at[0] ? at[0] - 18 - w > TEXT.x0 : at[0] + 18 + w > TEXT.x1;
        geo.target = {at, foot, ok: m.ok, o: m.o, left, textO: 1 - x.eased.labels, lines, w};
      }
    }
    ov.update({geo, labels: labels(x.inside, x.eased.labels, x.cams)});
  };
}

// ------------------------------------------------------------ one frame of the tour
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/**
 * draw(t, look): the arm, the bench and what is drawn over them at the tour's time t. look, on the page: the
 * visitor's own turn of the camera, {az, el: degrees added to the tour's, k: how many times further away}.
 */
export function makePicture(st, ov) {
  const over = makeOverlayFrame(ov, st);
  return (t, look) => {
    const s = tourAt(t);
    const disp = displayAt(t);
    const [vt0, view] = viewAt(t);
    const eased = {
      labels: easedDisplay('labels', t, 0.5) * ss(vt0 + 1.1, vt0 + 1.7, t),
      triangle: easedDisplay('triangle', t, 0.5),
      trace: easedDisplay('trace', t, 0.4),
      explode: easedDisplay('exploded', t, 0.9),
      xray: easedDisplay('xray', t, 0.7),
    };
    const [reach, back] = reachEase(disp.reach, t - flipAt('reach', t));
    const q = {e: eased.explode, r: back};
    const seen = (cam) => toRad(look ? {...cam, az: cam.az + look.az, el: clamp(cam.el + look.el, 1, 89), d: cam.d * look.k} : cam);
    const now = seen(camAt(t, s, q));
    st.frame({angles: s.angles, explode: eased.explode, xray: eased.xray, reach, target: s.marker}, now);
    over({s, eased, inside: view === 'servo' && !!disp.xray, cams: {rest: seen(camAt(t, s, q, true)), now}});
  };
}
/** The camera's angles in radians, for the stage. */
export const toRad = (cam) => ({...cam, az: cam.az * D2R, el: cam.el * D2R});
/** The labels and the mat's lettering are set in the page's own typeface, which the browser loads on first use. */
export const fontsReady = () => document.fonts.load('700 40px "JetBrains Mono"').catch(() => {});

export function makeFilm() {
  return async ({canvas, capture, cfg}) => {
    const st = createArmStage({canvas});
    // a capture on a machine with no GPU can ask for a lighter render: {"quality": {"shadow": 2048}}
    if (cfg.quality) st.setQuality(cfg.quality);
    const ov = createOverlay(document.getElementById('app'));
    const resize = () => {
      st.resize(innerWidth, innerHeight, capture ? devicePixelRatio || 1 : Math.min(devicePixelRatio || 1, 2));
      ov.place(innerWidth, innerHeight, st.size.fit);
    };
    resize();
    const draw = makePicture(st, ov);
    await fontsReady();
    st.printMat();
    window.CS = st;
    return {
      resize,
      render(t) {
        draw(t);
        return {};
      },
    };
  };
}

export const run = () => runSim(DEFAULTS, makeFilm());
