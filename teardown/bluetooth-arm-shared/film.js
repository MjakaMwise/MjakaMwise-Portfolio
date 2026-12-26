// BLUETOOTH ROBOTIC ARM, the film: the arm (arm.js) on its bench (stage.js) under the console (console.js). The
// operator sends the tour's lines (script.js) and walks the views and display modes: the labels, a first target with
// the tip's path, the solve from the side and from above, the reach limit and a target the firmware refuses, the
// claw, the exploded set, and the inside of the shoulder servo while it lifts the arm. A pure function of t.
import {runSim} from 'teardown-kit/runtime.js';
import {hitOnPath, sayHit} from './clearance.js';
import {createConsole} from './console.js';
import {DIM, RATIO} from './dims.js';
import {D2R, FW, forwardKinematics, fx2, handleLine, pose, pulseUs} from './firmware.js';
import {BLEND, composeLine, displayAt, DURATION, easedDisplay, flipAt, PRESETS, reachEase, SCRIPT, SLOW, ss, TOUR, tourAt, viewAt, viewsOfTour} from './script.js';
import {createArmStage} from './stage.js';

export const DEFAULTS = {duration: DURATION, fps: 60, theme: 'light', hud: {enabled: false, title: 'Bluetooth robotic arm', subtitle: ''}, director: {enabled: false}, watermark: ''};
// the stage between the panels: where the picture is centred, and where labels may sit
export const FREE = {x0: 345, x1: 1272, y0: 118, y1: 742, cx: 809, cy: 428};
const SX = FREE.cx - 800;
const SY = FREE.cy - 450;

// ------------------------------------------------------------ views
// Scene coordinates are the sketch's (x, z, -y), in cm. u = seconds on the view, s = the session's state, t = time,
// q = {e: how far the arm is exploded, r: how far the reach limit is shown}, each 0..1: both need a wider frame.
// Nothing sits dead still: each view sways on a cycle that divides the tour, so the film loops without a jump.
const sway = (t, n, phase = 0) => Math.sin((2 * Math.PI * n * t) / DURATION + phase);
const along = (s, r, z) => [r * Math.cos(s.angles[0] * D2R), z, -r * Math.sin(s.angles[0] * D2R)];
const Q0 = {e: 0, r: 0};
export const VIEW_FN = {
  hero: (u, s, t, {e, r} = Q0) => ({tx: 0.9, ty: 5.0 + 2.0 * e + 1.3 * r, tz: -0.1, az: 232 + 3 * sway(t, 3), el: 20 + 1.2 * sway(t, 2, 1), d: 45 + 9 * e + 9 * r, sx: SX, sy: SY}),
  // square on to the arm's own plane, wherever the base has turned it
  side: (u, s, t, {e, r} = Q0) => {
    const [x, y, z] = along(s, 3.4 * (1 - r), 5.5 + 0.8 * e + 1.7 * r);
    return {tx: x, ty: y, tz: z, az: 180 + s.angles[0] + 2.5 * sway(t, 3), el: 4, d: 41 + 12 * e + 16 * r, sx: SX, sy: SY};
  },
  // from above with X up the screen and Y to the left, as the sketch names them
  top: (u, s, t, {e, r} = Q0) => ({tx: 3.0 - 2.4 * r, ty: 0, tz: -0.85, az: 270 + 1.5 * sway(t, 3), el: 88.2, d: 50 + 12 * e + 19 * r, sx: SX, sy: SY}),
  // the claw and the forearm that carries it, square on: the jaw swings in the plane of the picture
  gripper: (u, s, t, {e, r} = Q0) => {
    const p = pose(s.angles);
    const [x, y, z] = along(s, p.eR + 4.4 * Math.cos(p.fore), p.eZ + 4.4 * Math.sin(p.fore) - 0.25);
    // the claw sits left of centre, which leaves the elbow room inside the stage
    return {tx: x, ty: y, tz: z, az: 180 + s.angles[0] - 14 + 4 * sway(t, 3), el: 8, d: 22 + 8 * e + 26 * r, sx: SX - 149 * (1 - r), sy: SY - 4};
  },
  board: (u, s, t, {e, r} = Q0) => ({tx: 0.2, ty: 1.3 + 0.6 * e + 4 * r, tz: -DIM.board.y - 0.4, az: 318 + 4 * sway(t, 3), el: 30, d: 23 + 4 * e + 30 * r, sx: SX, sy: SY}),
  // the shoulder servo from its horn side and a little ahead: the rest of the arm then leaves the frame to the left
  servo: (u, s, t, {e, r} = Q0) => {
    const [x, y, z] = along(s, -0.45, FW.BASE_HEIGHT - 0.05 + 1.2 * e);
    // low in the picture and far enough back that the arm it lifts stays under the header
    return {tx: x, ty: y, tz: z, az: 180 + s.angles[0] - 28 + 4 * sway(t, 3), el: 20, d: 15.5 + 10 * e + 32 * r, sx: SX, sy: SY + 48 * (1 - r)};
  },
};
const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
export const blend = (a, b, k) => {
  const o = {};
  for (const key in b) o[key] = key === 'az' ? a.az + wrap(b.az - a.az) * k : a[key] + (b[key] - a[key]) * k;
  // a zoom is a ratio: halfway from 45 cm to 15 cm is 26 cm, not 30
  o.d = a.d * (b.d / a.d) ** k;
  // pull back a little through a big swing, so the arm never clips the frame on the way round
  o.d *= 1 + 0.14 * Math.min(1, Math.abs(wrap(b.az - a.az)) / 90) * Math.sin(Math.PI * k);
  return o;
};
export const camAt = (t, s, q = Q0, orbit = 0) => {
  const V = viewsOfTour;
  let i = 0;
  while (i < V.length - 1 && V[i + 1][0] <= t) i++;
  const cur = VIEW_FN[V[i][1]](t - V[i][0], s, t, q);
  let o = cur;
  if (i > 0) {
    const k = ss(V[i][0], V[i][0] + BLEND, t);
    if (k < 1) o = blend(VIEW_FN[V[i - 1][1]](t - V[i - 1][0], s, t, q), cur, k);
  }
  // the orbit: a steady turn from when it came on
  if (orbit > 0) o = {...o, az: o.az + 14 * Math.max(0, t - flipAt('orbit', t)) * orbit};
  return o;
};

// ------------------------------------------------------------ the operator's pointer
// between clicks it rests in the gutter beside the target panel, clear of the arm and its labels
const REST = [[1228, 776], [1236, 812], [1224, 842]];
export function makeCursor(ui) {
  const EV = SCRIPT.filter((e) => e.t > 0).map((e) => ({t: e.t, spot: ui.spots[e.cmd ?? e.view ?? e.display]}));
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
const cm = (v) => `${v.toFixed(1)} cm`;
const PARTS = [
  {at: 'board', name: 'ESP32 DEV BOARD', sub: `BLUETOOTH NAME "${FW.BT_NAME}"`},
  {at: 'wires', name: 'SIGNAL WIRES', sub: `GPIO ${FW.PINS.join(' · ')}`},
  {at: 'base', name: 'BASE SERVO', sub: `GPIO ${FW.PINS[0]} · 0° FACES +X`},
  {at: 'shoulder', name: 'SHOULDER SERVO', sub: `GPIO ${FW.PINS[1]} · 90° IS LEVEL`},
  {at: 'upper', name: 'UPPER ARM', sub: `${cm(FW.UPPER_ARM)}, SHOULDER TO ELBOW`},
  {at: 'elbow', name: 'ELBOW SERVO', sub: `GPIO ${FW.PINS[2]} · 0° IS STRAIGHT`},
  {at: 'fore', name: 'FOREARM', sub: `${cm(FW.FOREARM)}, ELBOW TO TIP`},
  {at: 'claw', name: 'GRIPPER SERVO', sub: `GPIO ${FW.PINS[3]} · TURNS ONE JAW`},
  {at: 'tip', name: 'TIP', sub: 'THE POINT A COMMAND NAMES'},
];
const INSIDE = [
  {at: 'horn', name: 'HORN', sub: 'TURNS THE UPPER ARM'},
  {at: 'gears', name: 'GEAR TRAIN', sub: `FOUR STAGES, ${Math.round(RATIO)} TO 1 AS DRAWN`},
  {at: 'motor', name: 'DC MOTOR', sub: 'FAST, WITH LITTLE FORCE'},
  {at: 'pot', name: 'POTENTIOMETER', sub: "REPORTS THE HORN'S ANGLE"},
  {at: 'pcb', name: 'CONTROL BOARD', sub: 'MATCHES ANGLE TO PULSE'},
];
const ROW = 6; // px: the arm's outline is sampled in rows this tall
const PITCH = 34; // px from one label to the next in a column
/**
 * Places the labels in two columns. Each goes as near its part's height as it can while staying in order, a pitch
 * apart, and clear of the arm: the arm's outline on screen (stage.rows) marks the rows of a column it reaches into.
 * Round a servo's insides the rest of the arm is glass, and the labels keep still while it moves behind them.
 */
export function makeLabels(st) {
  const n = Math.ceil((FREE.y1 - FREE.y0) / ROW);
  const Y0 = FREE.y0 + 30;
  const C = Math.floor((FREE.y1 - 36 - Y0) / 2) + 1; // a label's top may sit every 2 px
  const GAP = PITCH / 2;
  return (inside, o) => {
    if (o < 0.02) return [];
    // round a servo's insides the columns sit close in; otherwise at the edges of the stage
    const xl = inside ? FREE.cx - 215 : FREE.x0 + 200; // where the left column's text ends
    const xr = inside ? FREE.cx + 215 : FREE.x1 - 194; // where the right column's text starts
    const pts = (inside ? INSIDE : PARTS)
      .map((p) => {
        const v = st.arm.at(p.at);
        return {p, at: st.project(v.x, v.y, v.z), w: Math.max(p.name.length * 6.95 + 12, p.sub.length * 5.9)};
      })
      .filter((x) => x.at && x.at[0] > xl - 150 && x.at[0] < xr + 150 && x.at[1] > FREE.y0 + 12 && x.at[1] < FREE.y1 - 8);
    if (!pts.length) return [];
    const {min, max} = st.rows(FREE.y0, n, ROW);
    const out = [];
    const column = (col, side) => {
      if (!col.length) return;
      col.sort((a, b) => a.at[1] - b.at[1]);
      // what it costs to put a label's top at each height: 60 px for every row of it that lies over the arm
      const pen = new Float32Array(C);
      for (let c = 0; c < C; c++) {
        const y = Y0 + c * 2;
        if (inside) continue;
        for (let r = Math.max(0, Math.floor((y - 8 - FREE.y0) / ROW)); r <= Math.min(n - 1, Math.floor((y + 32 - FREE.y0) / ROW)); r++) if (side < 0 ? min[r] < xl + 18 : max[r] > xr - 18) pen[c] += 60;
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
      for (let i = col.length - 1; i >= 0; i--) {
        const lab = col[i];
        out.push({name: lab.p.name, sub: lab.p.sub, at: lab.at, label: [side < 0 ? xl - lab.w : xr, Y0 + c * 2], w: lab.w, side, o});
        c = back[i][c];
      }
    };
    const mid = (xl + xr) / 2;
    column(pts.filter((x) => x.at[0] < mid), -1);
    column(pts.filter((x) => x.at[0] >= mid), 1);
    return out;
  };
}

// ------------------------------------------------------------ the console's state for one frame
const HOME_STATE = ['Home', 'ALL FOUR SERVOS AT 90°', 'ok'];
const stateOf = (s) => {
  const e = s.shown;
  if (!e) return HOME_STATE;
  const going = s.moving && s.cur === e;
  const k = e.res.kind;
  if (k === 'home') return going ? ['Going home', 'EVERY SERVO BACK TO 90°', 'go'] : HOME_STATE;
  if (k === 'direct') return [going ? 'Moving' : 'Set', 'SERVO ANGLES SET DIRECTLY', going ? 'go' : 'ok'];
  const ik = e.res.ik;
  if (k === 'refused') return ['Refused', `${fx2(ik.distance)} cm OUT · REACH IS ${fx2(ik.maxReach)}`, 'stop'];
  if (k === 'guard') return ['Not sent', 'THE DRAWN ARM WOULD COLLIDE', 'stop'];
  if (going) return ['Moving', `TO ${fx2(ik.x)}, ${fx2(ik.y)}, ${fx2(ik.z)}`, 'go'];
  const r = e.res.reached;
  const miss = Math.hypot(r[0] - ik.x, r[1] - ik.y, r[2] - ik.z);
  // a servo at the end of its travel leaves the tip well short; the sketch still reports where it got to
  return miss > 0.5 ? ['Reached, off target', `${miss.toFixed(2)} cm AWAY · A SERVO IS AT ITS LIMIT`, 'stop'] : ['Reached', `${miss.toFixed(2)} cm FROM THE TARGET`, 'ok'];
};
const snap = (v, i) => (i === 3 ? Math.round(v) : Math.round(v * 10) / 10);

export function makeConsoleFrame(ui, st) {
  const labels = makeLabels(st);
  // what sending the sliders' line would do: asked of the same firmware and the same guard as a real send
  let noteKey = '';
  let note = ['', ''];
  const noteFor = (line, from) => {
    const key = line + from.join();
    if (key === noteKey) return note;
    noteKey = key;
    const r = handleLine(line, from);
    if (r.kind === 'refused') note = [`OUT OF REACH · ${fx2(r.ik.distance)} cm FROM THE SHOULDER, MAX ${fx2(r.ik.maxReach)}`, 'stop'];
    else {
      const hit = r.targets && hitOnPath(from, r.targets);
      note = hit ? [`NOT SENT · ${sayHit(hit).toUpperCase()}`, 'stop'] : [`IN REACH · ${fx2(r.ik.distance)} cm FROM THE SHOULDER`, 'ok'];
    }
    return note;
  };

  /**
   * x: {s: the session's state, view, display: {key: 0|1}, eased: {labels, triangle, trace, explode, xray}, cursor,
   *     rate, preset, and on the live page: sliders (the visitor's own, while they differ) and caret}
   */
  return (T, x) => {
    const {s} = x;
    const p = pose(s.angles);
    const e = s.shown;
    const ik = e?.res.ik ?? null;
    const [fx, fy, fz] = forwardKinematics(s.written);
    const sliders = (x.sliders ?? s.sliders).map(snap);
    const line = composeLine(sliders);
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
      const at = st.projectFw(s.marker.p);
      const foot = st.projectFw([s.marker.p[0], s.marker.p[1], 0]);
      const sh = st.projectFw(p.shoulder);
      // the numbers go on the side away from the arm, and make way for the part labels
      if (at) geo.target = {at, foot, ok: s.marker.ok, o: s.marker.o, left: !!sh && sh[0] > at[0], textO: 1 - x.eased.labels, text: `${fx2(s.marker.p[0])}, ${fx2(s.marker.p[1])}, ${fx2(s.marker.p[2])}`};
    }

    ui.update({
      log: s.log,
      typing: s.typing,
      caret: x.caret ?? (T * 2) % 1 < 0.6,
      state: stateOf(s),
      plane: {shoulderZ: FW.BASE_HEIGHT, reach: FW.UPPER_ARM + FW.FOREARM, elbow: [p.eR, p.eZ], tip: [p.tR, p.tZ], target: ik ? {r: ik.targetR, z: ik.z, ok: e.res.kind === 'ik'} : null},
      ikRows: [[fx2(R)], [fx2(H)], [fx2(d), !!ik && e.res.kind === 'refused']],
      angRows: [0, 1, 2].map((i) => (ik && ik.ok ? [`${ik.exact[i].toFixed(1)}°`, `${[ik.base, ik.shoulder, ik.elbow][i]}°`] : ik ? ['–', '–'] : ['–', `${s.written[i]}°`])),
      tip: `${fx2(fx)}  ${fx2(fy)}  ${fx2(fz)} cm`,
      servos: s.written.map((a, i) => ({angle: a, to: s.cur ? s.cur.a1[i] : a, us: pulseUs(a)})),
      move: s.move,
      rate: x.rate,
      sliders,
      line,
      note: noteFor(line, s.cur ? s.cur.a1 : s.written),
      preset: x.preset ?? null,
      view: x.view,
      display: x.display,
      geo,
      callouts: labels(x.view === 'servo' && !!x.display.xray, x.eased.labels),
      cursor: x.cursor,
    });
  };
}
/** The preset button to light: the one whose line is being typed, is waiting, or is being carried out. */
export const presetOf = (run, T) => {
  let e = null;
  for (const q of run) if (q.t <= T && T < q.tEnd + 0.5) e = q;
  return e ? Object.keys(PRESETS).find((k) => PRESETS[k] === e.line) ?? null : null;
};
/** The camera's angles in radians, for the stage. */
export const toRad = (cam) => ({...cam, az: cam.az * D2R, el: cam.el * D2R});
/** The mat's lettering needs the page's own typeface, which the browser loads on first use. */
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
    st.printMat();
    window.CS = st;
    return {
      resize,
      render(t) {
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
        st.frame({angles: s.angles, explode: eased.explode, xray: eased.xray, reach, target: s.marker}, toRad(camAt(t, s, {e: eased.explode, r: back}, disp.orbit)));
        frame(t, {s, view, display: disp, eased, cursor: cursorAt(t), rate: SLOW, preset: presetOf(TOUR.run, t)});
        return {};
      },
    };
  };
}

export const run = () => runSim(DEFAULTS, makeFilm());
