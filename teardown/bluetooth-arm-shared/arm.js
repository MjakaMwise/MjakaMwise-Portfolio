// The arm, built from code in centimetres in the sketch's own frame (X forward, Y left, Z up): a deck holding the
// base servo and the ESP32 board, a turntable, and two fork links with a servo at each joint and a claw at the end.
// Every dimension comes from dims.js. update({angles, explode, xray}) poses it: angles are the four servo angles in
// degrees, whole or between steps.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {DIM, OUTLINE, SV, TRAIN} from './dims.js';
import {D2R, FW} from './firmware.js';

const V3 = THREE.Vector3;
const {BASE_HEIGHT, UPPER_ARM, FOREARM} = FW;

// ------------------------------------------------------------ geometry helpers (all in a z-up frame)
const cyl = (axis, r, h, seg = 28) => {
  const g = new THREE.CylinderGeometry(r, r, h, seg);
  if (axis === 'z') g.rotateX(Math.PI / 2);
  else if (axis === 'x') g.rotateZ(Math.PI / 2);
  return g;
};
const rbox = (w, d, h, r = 0.05) => new RoundedBoxGeometry(w, d, h, 3, Math.min(r, w / 2.01, d / 2.01, h / 2.01));
const shapeOf = (pts) => {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return s;
};
const rectHole = ([x0, x1, y0, y1]) => {
  const h = new THREE.Path();
  h.moveTo(x0, y0);
  h.lineTo(x0, y1);
  h.lineTo(x1, y1);
  h.lineTo(x1, y0);
  h.closePath();
  return h;
};
const BEVEL = 0.035;
const extrude = (shape, t, bevel = BEVEL) =>
  new THREE.ExtrudeGeometry(shape, {depth: t - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 20}).translate(0, 0, bevel);
/** A plate standing in the arm's plane: the shape is drawn in (along, up), and spans y0..y1 across. */
const plateXZ = (shape, y0, y1) =>
  extrude(shape, y1 - y0)
    .rotateX(Math.PI / 2)
    .translate(0, y1, 0);
/** One of dims.js's outlines as that plate, with its servo pocket cut out. */
const outline = ({pts, y, hole}) => {
  const s = shapeOf(pts);
  if (hole) s.holes.push(rectHole(hole));
  return plateXZ(s, y[0], y[1]);
};
/** A plate lying flat: the shape is drawn in (x, y), and spans z0..z1. */
const plateXY = (shape, z0, z1) => extrude(shape, z1 - z0).translate(0, 0, z0);

// a spur gear in the xy plane, centred, `w` thick along z; a tooth is centred on +x at rotation 0
function gearGeo(teeth, m, w, bore = 0) {
  const rp = (teeth * m) / 2;
  const ra = rp + m * 0.9;
  const rr = rp - m * 1.1;
  const s = new THREE.Shape();
  const da = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * da;
    const pts = [[rr, -0.5], [rr, -0.3], [ra, -0.13], [ra, 0.13], [rr, 0.3]];
    pts.forEach(([r, k], j) => {
      const x = r * Math.cos(a + k * da);
      const y = r * Math.sin(a + k * da);
      if (i === 0 && j === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    });
  }
  s.closePath();
  if (bore) {
    const h = new THREE.Path();
    h.absarc(0, 0, bore, 0, Math.PI * 2, true);
    s.holes.push(h);
  }
  return new THREE.ExtrudeGeometry(s, {depth: w, bevelEnabled: false, curveSegments: 6}).translate(0, 0, -w / 2);
}

// ------------------------------------------------------------ materials
function materials() {
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const phys = (o) => new THREE.MeshPhysicalMaterial(o);
  return {
    // the printed structure: one marigold, split in two so the x-ray can fade the links without the base
    link: phys({color: '#f2b40f', roughness: 0.52, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.5}),
    base: phys({color: '#f2b40f', roughness: 0.52, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.5}),
    deck: std({color: '#26231f', roughness: 0.72, metalness: 0.05}),
    servo: phys({color: '#2b55e0', roughness: 0.3, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.25}),
    servoSeam: std({color: '#1a3899', roughness: 0.5}),
    nylon: phys({color: '#f4f1ea', roughness: 0.45, metalness: 0, clearcoat: 0.2}),
    steel: std({color: '#c3c7cd', roughness: 0.32, metalness: 1}),
    dark: std({color: '#1b1c1f', roughness: 0.45, metalness: 0.4}),
    rubber: std({color: '#2a2a2c', roughness: 0.9}),
    // metal gears, as in the metal-geared version of this size of servo: they read against a pale bench
    gear: std({color: '#c79a3f', roughness: 0.38, metalness: 0.9}),
    gearB: std({color: '#bcc1ca', roughness: 0.36, metalness: 0.95}),
    horn: phys({color: '#f4f1ea', roughness: 0.45, metalness: 0, clearcoat: 0.2}),
    // the screws in the servo ears, and the screw and pin ends on the forks: they go with the cases in the x-ray
    cap: std({color: '#1b1c1f', roughness: 0.45, metalness: 0.4}),
    capS: std({color: '#c3c7cd', roughness: 0.32, metalness: 1}),
    // the outline a servo's case keeps when the x-ray turns it to glass
    edge: new THREE.LineBasicMaterial({color: '#1a3899', transparent: true, opacity: 0, depthWrite: false}),
    motor: std({color: '#b9bdc4', roughness: 0.38, metalness: 0.95}),
    brass: std({color: '#b98f3c', roughness: 0.35, metalness: 0.9}),
    pcbGreen: std({color: '#2f7d55', roughness: 0.6}),
    pcb: std({color: '#15181b', roughness: 0.55, metalness: 0.1}),
    can: std({color: '#b4b8bf', roughness: 0.46, metalness: 1}),
    gold: std({color: '#d7b24a', roughness: 0.35, metalness: 1}),
    wireSig: std({color: '#f08a24', roughness: 0.6}),
    wireV: std({color: '#d23a2f', roughness: 0.6}),
    wireG: std({color: '#6b4a34', roughness: 0.6}),
    led: new THREE.MeshBasicMaterial({color: '#ff5a48'}),
  };
}

export function buildArm() {
  const M = materials();
  const all = [];
  const mesh = (parent, geo, mat, at) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    if (at) m.position.set(at[0], at[1], at[2]);
    parent.add(m);
    all.push(m);
    return m;
  };
  const group = (parent, at) => {
    const g = new THREE.Group();
    if (at) g.position.set(at[0], at[1], at[2]);
    parent.add(g);
    return g;
  };

  // ------------------------------------------------------------ one servo, shared geometry
  const S = SV;
  const bodyL = S.back + S.front;
  const bodyX = (S.front - S.back) / 2;
  const T = TRAIN;
  const cd = ((T.pinion + T.rest) * T.m) / 2; // output shaft to the idle shaft
  const cdM = ((T.pinion + T.first) * T.m) / 2; // idle shaft to the motor
  const LV = [1.68, 1.84, 2.0, 2.16]; // the four gear levels, z
  const GEO = {
    lower: rbox(bodyL, S.W, 0.36, 0.06),
    mid: rbox(bodyL, S.W, S.earZ - 0.39, 0.05),
    ears: rbox(bodyL + 2 * S.earL, S.W, S.earT, 0.05),
    top: rbox(bodyL, S.W, S.H - S.earZ - S.earT, 0.05),
    turret: cyl('z', S.turretR, S.turretH, 40),
    bump: cyl('z', 0.3, S.turretH * 0.8, 28),
    seam: new THREE.BoxGeometry(bodyL + 0.012, S.W + 0.012, 0.024),
    edgeBody: new THREE.EdgesGeometry(new THREE.BoxGeometry(bodyL, S.W, S.H)),
    edgeEars: new THREE.EdgesGeometry(new THREE.BoxGeometry(bodyL + 2 * S.earL, S.W, S.earT)),
    edgeTurret: new THREE.EdgesGeometry(cyl('z', S.turretR, S.turretH, 40), 30),
    shaft: cyl('z', S.shaftR, S.shaftH + 0.5, 20),
    screw: cyl('z', 0.13, 0.09, 14),
    motor: cyl('z', 0.36, 1.22, 28),
    spindle: cyl('z', 0.045, 0.5, 10),
    pin: cyl('z', 0.045, 0.72, 10),
    pot: cyl('z', 0.4, 0.42, 28),
    potShaft: cyl('z', 0.045, 0.95, 10),
    wiper: new THREE.BoxGeometry(0.34, 0.07, 0.03),
    board: rbox(bodyL - 0.2, S.W - 0.2, 0.07, 0.02),
    chip: new THREE.BoxGeometry(0.42, 0.42, 0.07),
    pinion: gearGeo(T.pinion, T.m, 0.2),
    first: gearGeo(T.first, T.m, 0.1, 0.05),
    big: gearGeo(T.rest, T.m, 0.1, 0.05),
    out: gearGeo(T.rest, T.m, 0.12),
    horn: cyl('z', 0.78, 0.14, 40),
    hornHub: cyl('z', 0.34, 0.42, 24),
    lead: cyl('x', 0.055, 0.5, 8),
  };
  // Two gears mesh when a tooth of one sits in a gap of the other on the line between their centres. Given gear A
  // (nA teeth, turned by phiA) and the direction psi from A to B, this is the turn of gear B (nB teeth).
  const TAU = Math.PI * 2;
  const meshTo = (phiA, nA, psi, nB) => psi + Math.PI + (TAU / nB) * (-(phiA - psi) / (TAU / nA) - 0.5);
  function buildServo() {
    const g = new THREE.Group();
    const shell = new THREE.Group(); // the case: goes to glass in the x-ray
    g.add(shell);
    mesh(shell, GEO.lower, M.servo, [bodyX, 0, 0.18]);
    mesh(shell, GEO.mid, M.servo, [bodyX, 0, 0.39 + (S.earZ - 0.39) / 2]);
    mesh(shell, GEO.ears, M.servo, [bodyX, 0, S.earZ + S.earT / 2]);
    mesh(shell, GEO.top, M.servo, [bodyX, 0, (S.earZ + S.earT + S.H) / 2]);
    mesh(shell, GEO.turret, M.servo, [0, 0, S.H + S.turretH / 2]);
    mesh(shell, GEO.bump, M.servo, [cd, 0, S.H + S.turretH * 0.4]);
    mesh(shell, GEO.seam, M.servoSeam, [bodyX, 0, 0.375]);
    for (const x of [-S.back - S.earL / 2, S.front + S.earL / 2]) mesh(g, GEO.screw, M.cap, [x, 0, S.earZ + S.earT + 0.04]);
    // the lead leaves the short end, low down: ground, power, signal
    [M.wireG, M.wireV, M.wireSig].forEach((m, i) => mesh(g, GEO.lead, m, [-S.back - 0.2, (i - 1) * 0.13, 0.22]));
    // inside: the control board, the motor, the feedback potentiometer and the gear train
    const inner = new THREE.Group();
    g.add(inner);
    for (const [geo, at] of [[GEO.edgeBody, [bodyX, 0, S.H / 2]], [GEO.edgeEars, [bodyX, 0, S.earZ + S.earT / 2]], [GEO.edgeTurret, [0, 0, S.H + S.turretH / 2]]]) {
      const l = new THREE.LineSegments(geo, M.edge);
      l.position.set(at[0], at[1], at[2]);
      inner.add(l);
    }
    mesh(inner, GEO.board, M.pcbGreen, [bodyX, 0, 0.2]);
    mesh(inner, GEO.chip, M.dark, [bodyX + 0.25, 0, 0.27]);
    mesh(inner, GEO.motor, M.motor, [cd + cdM, 0, 0.36 + 0.61]);
    mesh(inner, GEO.pot, M.dark, [0, 0, 0.5 + 0.21]);
    mesh(inner, GEO.pin, M.steel, [cd, 0, 1.94]);
    const spin = (parent, at) => group(parent, at);
    // motor pinion, on the motor shaft
    const gm = spin(inner, [cd + cdM, 0, LV[0]]);
    mesh(gm, GEO.pinion, M.brass);
    mesh(gm, GEO.spindle, M.steel, [0, 0, -0.16]);
    // gear 1 on the idle shaft, with its pinion a level up
    const g1 = spin(inner, [cd, 0, LV[0]]);
    mesh(g1, GEO.first, M.gear);
    mesh(g1, GEO.pinion, M.gear, [0, 0, 0.14]);
    // gear 2 runs free on the output shaft
    const g2 = spin(inner, [0, 0, LV[1]]);
    mesh(g2, GEO.big, M.gearB);
    mesh(g2, GEO.pinion, M.gearB, [0, 0, 0.14]);
    // gear 3 on the idle shaft
    const g3 = spin(inner, [cd, 0, LV[2]]);
    mesh(g3, GEO.big, M.gear);
    mesh(g3, GEO.pinion, M.gear, [0, 0, 0.14]);
    // the output gear, its shaft, and the potentiometer's wiper under it
    const out = spin(inner, [0, 0, 0]);
    mesh(out, GEO.out, M.gearB, [0, 0, LV[3]]);
    mesh(out, GEO.potShaft, M.brass, [0, 0, 0.92 + 0.475]);
    mesh(out, GEO.wiper, M.gold, [0.17, 0, 0.94]);
    mesh(out, GEO.shaft, M.nylon, [0, 0, S.H + S.turretH + S.shaftH / 2 - 0.25]);
    /** th: the output angle, radians. Each stage back toward the motor turns the other way, 3.75 times as fast. */
    const setAngle = (th) => {
      out.rotation.z = th;
      const p3 = meshTo(th, T.rest, 0, T.pinion); // gear 3's pinion, on the idle shaft at +x of the output gear
      const p2 = meshTo(p3, T.rest, Math.PI, T.pinion); // gear 2's pinion, back on the output shaft
      const p1 = meshTo(p2, T.rest, 0, T.pinion);
      g3.rotation.z = p3;
      g2.rotation.z = p2;
      g1.rotation.z = p1;
      gm.rotation.z = meshTo(p1, T.first, 0, T.pinion); // the motor pinion, at +x of the idle shaft
    };
    setAngle(0);
    return {g, shell, inner, setAngle};
  }
  /** Seat a servo: `z` and `x` are the directions its shaft and its long side point, in the parent's frame. */
  const seat = (parent, at, z, x) => {
    const sv = buildServo();
    const zz = new V3(...z);
    const xx = new V3(...x);
    sv.g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xx, new V3().crossVectors(zz, xx), zz));
    sv.g.position.set(at[0], at[1], at[2]);
    sv.home = sv.g.position.clone();
    parent.add(sv.g);
    return sv;
  };
  // a horn on a joint: a white disc under the driven part, pressed on the shaft
  const horn = (parent, axis) => {
    const g = group(parent);
    const d = mesh(g, GEO.horn, M.horn);
    const h = mesh(g, GEO.hornHub, M.horn);
    if (axis === 'y') {
      d.rotation.x = -Math.PI / 2;
      h.rotation.x = -Math.PI / 2;
      d.position.y = DIM.prongY - 0.07;
      h.position.y = DIM.prongY - 0.21;
    } else {
      d.position.z = DIM.tableZ[0] - 0.07;
      h.scale.z = 0.5;
      h.position.z = DIM.tableZ[0] - 0.105;
    }
    return g;
  };

  const root = new THREE.Group();
  // the sketch's frame: X forward, Y left, Z up. In the scene that is (x, z, -y).
  const fw = group(root);
  fw.rotation.x = -Math.PI / 2;

  // ------------------------------------------------------------ the base: deck, posts, the base servo, the board
  const base = group(fw);
  {
    const R = DIM.deckR;
    const hw = DIM.deckHalf;
    const yEnd = DIM.deckEnd;
    const yc = -Math.sqrt(R * R - hw * hw);
    const s = new THREE.Shape();
    s.moveTo(-hw + 0.6, yEnd);
    s.lineTo(hw - 0.6, yEnd);
    s.quadraticCurveTo(hw, yEnd, hw, yEnd + 0.6);
    s.lineTo(hw, yc);
    s.absarc(0, 0, R, Math.atan2(yc, hw), Math.atan2(yc, -hw) + Math.PI * 2, false);
    s.lineTo(-hw, yEnd + 0.6);
    s.quadraticCurveTo(-hw, yEnd, -hw + 0.6, yEnd);
    s.holes.push(rectHole([-S.W / 2 - 0.02, S.W / 2 + 0.02, -S.front - 0.02, S.back + 0.02]));
    mesh(base, plateXY(s, 0, DIM.baseT), M.deck);
    // four screws holding the deck down, and the two posts the base servo's ears screw to
    for (const [x, y] of [[-2.45, -8.85], [2.45, -8.85], [-2.75, 2.45], [2.75, 2.45]]) mesh(base, cyl('z', 0.17, 0.07, 16), M.steel, [x, y, DIM.baseT + 0.03]);
    const postH = 0.02 + S.earZ - DIM.baseT;
    for (const y of [S.back + S.earL / 2, -S.front - S.earL / 2]) mesh(base, rbox(S.W, S.earL - 0.03, postH, 0.05), M.base, [0, y, DIM.baseT + postH / 2]);
  }
  // base servo: shaft up, long side toward the board (-Y), standing in the deck's pocket
  const s0 = seat(base, [0, 0, 0.02], [0, 0, 1], [0, -1, 0]);

  // the ESP32 dev board on four standoffs, its four signal wires running to the arm
  const board = group(base, [DIM.board.x, DIM.board.y, 0]);
  {
    const {w, d} = DIM.board;
    const z0 = DIM.board.z;
    for (const [x, y] of [[-w / 2 + 0.25, -d / 2 + 0.25], [w / 2 - 0.25, -d / 2 + 0.25], [-w / 2 + 0.25, d / 2 - 0.25], [w / 2 - 0.25, d / 2 - 0.25]])
      mesh(board, cyl('z', 0.14, z0 - DIM.baseT, 12), M.brass, [x, y, (z0 + DIM.baseT) / 2]);
    const pcb = group(board, [0, 0, z0]);
    mesh(pcb, rbox(w, d, 0.16, 0.04), M.pcb, [0, 0, 0.08]);
    // the radio module: a shielded can and the bare antenna end of its little board
    mesh(pcb, rbox(2.5, 1.8, 0.09, 0.02), M.dark, [-w / 2 + 1.4, 0, 0.2]);
    mesh(pcb, rbox(1.75, 1.55, 0.26, 0.04), M.can, [-w / 2 + 1.72, 0, 0.36]);
    for (let i = 0; i < 5; i++) mesh(pcb, new THREE.BoxGeometry(0.05, 1.3 - (i % 2) * 0.5, 0.012), M.gold, [-w / 2 + 0.3 + i * 0.1, i % 2 ? 0.25 : 0, 0.25]);
    // usb socket, two buttons, the regulator and the serial chip
    mesh(pcb, rbox(0.6, 0.78, 0.28, 0.03), M.can, [w / 2 - 0.26, 0, 0.3]);
    for (const y of [-0.9, 0.9]) {
      mesh(pcb, rbox(0.42, 0.34, 0.16, 0.02), M.can, [w / 2 - 0.55, y, 0.24]);
      mesh(pcb, cyl('z', 0.09, 0.08, 10), M.dark, [w / 2 - 0.55, y, 0.35]);
    }
    mesh(pcb, rbox(0.5, 0.5, 0.1, 0.02), M.dark, [0.75, 0.15, 0.21]);
    mesh(pcb, rbox(0.34, 0.62, 0.16, 0.02), M.dark, [1.35, -0.45, 0.24]);
    mesh(pcb, new THREE.BoxGeometry(0.12, 0.07, 0.05), M.led, [1.15, 0.72, 0.185]).castShadow = false;
    // two rows of header pins
    for (const y of [-d / 2 + 0.2, d / 2 - 0.2]) {
      mesh(pcb, rbox(w - 1.3, 0.24, 0.24, 0.02), M.dark, [0.15, y, -0.12]);
      const pins = new THREE.InstancedMesh(cyl('z', 0.03, 0.62, 6), M.gold, 15);
      const mx = new THREE.Matrix4();
      for (let i = 0; i < 15; i++) pins.setMatrixAt(i, mx.makeTranslation(0.15 + (i - 7) * 0.254, y, -0.13));
      pins.castShadow = true;
      pcb.add(pins);
      all.push(pins);
    }
    board.userData.pcb = pcb;
  }
  // four signal wires: off the board's near header, along the deck, up into the base
  {
    const y0 = DIM.board.y + DIM.board.d / 2 - 0.2;
    for (let i = 0; i < 4; i++) {
      const x = -0.5 + i * 0.254;
      const pts = [new V3(x, y0, 0.82), new V3(x, y0 + 0.45, 0.6), new V3(x * 0.8, y0 + 0.9, 0.37), new V3((i - 1.5) * 0.16, -3.4, 0.37), new V3((i - 1.5) * 0.15, -2.6, 0.5), new V3((i - 1.5) * 0.15, -S.front - S.earL + 0.02, 0.62)];
      const m = mesh(base, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 28, 0.05, 6), M.wireSig);
      m.receiveShadow = false;
    }
  }

  // ------------------------------------------------------------ the turntable: disc, upright, the shoulder servo
  const yaw = group(fw);
  const horn0 = horn(yaw, 'z');
  const table = group(yaw);
  mesh(table, cyl('z', DIM.tableR, DIM.tableZ[1] - DIM.tableZ[0], 64), M.base, [0, 0, (DIM.tableZ[0] + DIM.tableZ[1]) / 2]);
  {
    const zt = DIM.tableZ[1];
    mesh(table, outline(OUTLINE.upright), M.base);
    // two feet that brace the upright
    for (const y of [DIM.plate[1] + 0.45, DIM.plate[0] - 0.45]) mesh(table, rbox(1.9, 0.9, 0.5, 0.08), M.base, [-0.9, y, zt + 0.24]);
  }
  // the bracket round the back of a servo that carries the idle pivot for the fork's second prong
  const idle = (parent, ax, az, along) => {
    const g = group(parent);
    const yb = -S.mid;
    const reach = S.W / 2 + 0.07;
    const len = DIM.plate[0] - (yb - 0.08);
    const ym = (DIM.plate[0] + yb - 0.08) / 2;
    for (const s of [-1, 1]) {
      if (along === 'x') mesh(g, rbox(0.5, len, 0.12, 0.03), M.link, [ax, ym, az + s * reach]);
      else mesh(g, rbox(0.12, len, 0.5, 0.03), M.link, [ax + s * reach, ym, az]);
    }
    mesh(g, along === 'x' ? rbox(0.5, 0.08, 2 * reach + 0.12, 0.03) : rbox(2 * reach + 0.12, 0.08, 0.5, 0.03), M.link, [ax, yb - 0.04, az]);
    mesh(g, cyl('y', 0.16, 0.4, 20), M.steel, [ax, yb - 0.2, az]);
    return g;
  };
  const idle1 = idle(table, 0, BASE_HEIGHT, 'x');
  idle1.children.forEach((m) => m.material === M.link && (m.material = M.base));
  // shoulder servo: shaft across the arm (+y), long side to the back
  const s1 = seat(table, [0, -S.mid, BASE_HEIGHT], [0, 1, 0], [-1, 0, 0]);

  // ------------------------------------------------------------ a fork: two prongs round a servo, and a bridge
  const prongShape = () => {
    const s = new THREE.Shape();
    s.moveTo(0, DIM.prongR);
    s.absarc(0, 0, DIM.prongR, Math.PI / 2, (Math.PI * 3) / 2, false);
    s.lineTo(DIM.bridge[1], -DIM.prongR);
    s.lineTo(DIM.bridge[1], DIM.prongR);
    s.closePath();
    return s;
  };
  const prongGeo = plateXZ(prongShape(), 0, DIM.prongT);
  const bridgeGeo = rbox(DIM.bridge[1] - DIM.bridge[0], 2 * (DIM.prongY + DIM.prongT), 2 * DIM.prongR, 0.05);
  const capGeo = cyl('y', 0.2, 0.07, 20);
  const fork = (parent, mat = M.link) => {
    mesh(parent, prongGeo, mat, [0, DIM.prongY, 0]);
    mesh(parent, prongGeo, mat, [0, -DIM.prongY - DIM.prongT, 0]);
    mesh(parent, bridgeGeo, mat, [(DIM.bridge[0] + DIM.bridge[1]) / 2, 0, 0]);
    // the horn screw on one side, the idle pin's end on the other
    mesh(parent, capGeo, M.cap, [0, DIM.prongY + DIM.prongT + 0.03, 0]);
    mesh(parent, capGeo, M.capS, [0, -DIM.prongY - DIM.prongT - 0.03, 0]);
  };

  // ------------------------------------------------------------ the upper arm: shoulder to elbow
  const upper = group(yaw, [0, 0, BASE_HEIGHT]); // turns about y: rotation.y = -(angle above level)
  const horn1 = horn(upper, 'y');
  const upperBody = group(upper);
  fork(upperBody);
  mesh(upperBody, outline(OUTLINE.upper), M.link);
  idle(upperBody, UPPER_ARM, 0, 'x');
  // elbow servo: shaft across, long side back toward the shoulder
  const s2 = seat(upperBody, [UPPER_ARM, -S.mid, 0], [0, 1, 0], [-1, 0, 0]);

  // ------------------------------------------------------------ the forearm: elbow to the tip, with the claw
  const elbow = group(upperBody, [UPPER_ARM, 0, 0]); // rotation.y = +(elbow bend)
  const horn2 = horn(elbow, 'y');
  const foreBody = group(elbow);
  fork(foreBody);
  const G = DIM.grip;
  const PAD = DIM.pad;
  // the hand: a plate across the forearm that holds the claw's servo, and the fixed finger out to the tip
  mesh(foreBody, outline(OUTLINE.hand), M.link);
  mesh(foreBody, outline(OUTLINE.finger), M.link);
  mesh(foreBody, rbox(FOREARM - DIM.padR[0] - G, 0.94, PAD, 0.012), M.rubber, [(FOREARM + DIM.padR[0] + G) / 2, 0, PAD / 2]).castShadow = false;
  idle(foreBody, G, 0, 'z');
  // claw servo: shaft across, long side to the outside of the forearm
  const s3 = seat(foreBody, [G, -S.mid, 0], [0, 1, 0], [0, 0, 1]);
  // the moving jaw: a small fork on the claw servo, its pad closing up against the fixed finger
  const jaw = group(foreBody, [G, 0, 0]); // rotation.y = +(gripper angle): 0 closed
  const horn3 = horn(jaw, 'y');
  const jawBody = group(jaw);
  {
    const [p0, p1] = DIM.padR;
    // the side plates: dims.js's outline with the boss round the pivot drawn as an arc
    const side = new THREE.Shape();
    side.moveTo(0, DIM.jawBoss);
    side.absarc(0, 0, DIM.jawBoss, Math.PI / 2, (Math.PI * 3) / 2, false);
    for (const [x, z] of OUTLINE.jawSide.pts.slice(3)) side.lineTo(x, z);
    side.closePath();
    const sideGeo = plateXZ(side, 0, DIM.prongT);
    mesh(jawBody, sideGeo, M.link, [0, DIM.prongY, 0]);
    mesh(jawBody, sideGeo, M.link, [0, -DIM.prongY - DIM.prongT, 0]);
    mesh(jawBody, outline(OUTLINE.jawBar), M.link);
    mesh(jawBody, outline(OUTLINE.jawPad), M.link);
    mesh(jawBody, rbox(p1 - p0, 0.94, PAD, 0.012), M.rubber, [(p0 + p1) / 2, 0, -PAD / 2]).castShadow = false;
    mesh(jawBody, capGeo, M.cap, [0, DIM.prongY + DIM.prongT + 0.03, 0]);
    mesh(jawBody, capGeo, M.capS, [0, -DIM.prongY - DIM.prongT - 0.03, 0]);
  }

  // ------------------------------------------------------------ where the labels point, and the display modes
  const mark = (parent, at) => group(parent, at);
  const anchors = {
    board: mark(board.userData.pcb, [0.15, 0, 0.12]),
    wires: mark(base, [0, -4.3, 0.4]),
    base: mark(s0.g, [SV.front * 0.5, 0, 1.0]),
    table: mark(table, [-1.7, 1.2, DIM.tableZ[1]]),
    shoulder: mark(s1.g, [SV.front * 0.55, 0, SV.H * 0.5]),
    upper: mark(upperBody, [2.9, DIM.plate[1], 0.75]),
    elbow: mark(s2.g, [SV.front * 0.55, 0, SV.H * 0.5]),
    fore: mark(foreBody, [1.2, DIM.prongY + DIM.prongT, 0]),
    claw: mark(s3.g, [SV.front * 0.6, 0, SV.H * 0.5]),
    jaw: mark(jawBody, [DIM.padR[1] - 0.2, 0, -0.3]),
    tip: mark(foreBody, [FOREARM, 0, 0]),
    gears: mark(s1.g, [0.27, 0, 2.0]),
    motor: mark(s1.g, [1.09, 0, 1.0]),
    pot: mark(s1.g, [0, 0, 0.72]),
    pcb: mark(s1.g, [0.9, 0, 0.2]),
    horn: mark(upper, [0, DIM.prongY - 0.07, 0]),
  };
  const servos = [s0, s1, s2, s3];
  let xrayNow = -1;
  const setXray = (k) => {
    if (Math.abs(k - xrayNow) < 1e-3) return;
    xrayNow = k;
    for (const [m, floor] of [[M.servo, 0.1], [M.servoSeam, 0.12], [M.link, 0.05], [M.base, 0.12], [M.horn, 0.2], [M.cap, 0.1], [M.capS, 0.1]]) {
      m.transparent = k > 0.001;
      m.opacity = 1 - (1 - floor) * k;
      m.depthWrite = k < 0.5;
      m.needsUpdate = true;
    }
    M.edge.opacity = 0.62 * k;
    for (const s of servos) s.inner.visible = k > 0.001;
  };
  const out = {yaw: 0, up: 0, fore: 0};
  const tmp = new V3();
  /**
   * angles: [base, shoulder, elbow, gripper] in degrees. explode 0..1 opens every joint along the chain and slides
   * each servo out of its pocket. xray 0..1 turns the servo cases, the horns and the links to glass; each case keeps
   * its outline.
   */
  const update = ({angles = FW.HOME, explode = 0, xray = 0} = {}) => {
    const e = explode;
    setXray(xray);
    const yawA = angles[0] * D2R;
    const up = (angles[1] - 90) * D2R;
    const bend = angles[2] * D2R;
    const grip = angles[3] * D2R;
    Object.assign(out, {yaw: yawA, up, fore: up - bend});
    yaw.rotation.z = yawA;
    upper.rotation.y = -up;
    elbow.rotation.y = bend;
    jaw.rotation.y = grip;
    s0.setAngle(yawA);
    s1.setAngle(-up);
    s2.setAngle(bend);
    s3.setAngle(grip);
    // exploded: the base servo and its horn lift, the turntable lifts further, every link slides out along itself
    s0.g.position.z = s0.home.z + 0.9 * e;
    horn0.position.z = 1.7 * e;
    table.position.z = 2.6 * e;
    upper.position.z = BASE_HEIGHT + 2.6 * e;
    board.userData.pcb.position.z = 0.85 + 1.2 * e;
    s1.g.position.y = s1.home.y + 1.5 * e;
    horn1.position.y = 2.3 * e;
    upperBody.position.x = 2.3 * e;
    s2.g.position.y = s2.home.y + 1.5 * e;
    horn2.position.y = 2.3 * e;
    foreBody.position.x = 2.3 * e;
    s3.g.position.y = s3.home.y + 1.5 * e;
    horn3.position.y = 2.3 * e;
    jawBody.position.x = 1.3 * e;
  };
  update();
  root.updateMatrixWorld(true);
  /** A label anchor in scene coordinates. */
  const at = (name) => anchors[name].getWorldPosition(tmp);
  return {root, fw, update, at, anchors, M, all, servos, parts: {base, board, yaw, table, upper, upperBody, elbow, foreBody, jaw, jawBody}, out};
}

export {DIM, SV, TRAIN};
/** A point in the sketch's frame (cm) as a scene position. */
export const toScene = (p, v = new V3()) => v.set(p[0], p[2], -p[1]);
