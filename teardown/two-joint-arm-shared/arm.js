// The arm, built from code in centimetres: a deck with a stand, the shoulder servo in the stand, link 1 on its horn,
// the elbow servo in the end of link 1, link 2 on that horn with a stylus for a tip; beside it the Uno-sized board,
// a power rail and the 5 V supply, wired as the repository's wiring notes say. Every dimension comes from dims.js.
// The frame is the sketch's (x forward, y up, origin on the shoulder joint) with z toward the viewer.
// update({servo, offset, explode, xray, lift, tx}) poses it: servo is the two servo angles in degrees, whole or
// between steps, and offset the servo angle at which each joint is at an IK angle of 0.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {BENCH, DIM, L1, L2, MG996R, PIN_AT, pocket, SG90, TRAIN, Z} from './dims.js';
import {FW} from './firmware.js';

const V3 = THREE.Vector3;
const D2R = Math.PI / 180;
const OFFSETS = [FW.OFFSET, FW.OFFSET];

// ------------------------------------------------------------ geometry helpers
const cyl = (axis, r, h, seg = 28) => {
  const g = new THREE.CylinderGeometry(r, r, h, seg);
  if (axis === 'z') g.rotateX(Math.PI / 2);
  else if (axis === 'x') g.rotateZ(Math.PI / 2);
  return g;
};
const rbox = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const rectHole = ([x0, x1, y0, y1]) => {
  const h = new THREE.Path();
  h.moveTo(x0, y0);
  h.lineTo(x0, y1);
  h.lineTo(x1, y1);
  h.lineTo(x1, y0);
  h.closePath();
  return h;
};
/** A slot with round ends from x0 to x1, `r` half high. */
const slotHole = (x0, x1, r, y = 0) => {
  const h = new THREE.Path();
  h.moveTo(x0, y - r);
  h.absarc(x0, y, r, -Math.PI / 2, Math.PI / 2, true);
  h.lineTo(x1, y + r);
  h.absarc(x1, y, r, Math.PI / 2, -Math.PI / 2, true);
  h.closePath();
  return h;
};
const roundRect = (x0, x1, y0, y1, r) => {
  const s = new THREE.Shape();
  s.moveTo(x0 + r, y0);
  s.lineTo(x1 - r, y0);
  s.quadraticCurveTo(x1, y0, x1, y0 + r);
  s.lineTo(x1, y1 - r);
  s.quadraticCurveTo(x1, y1, x1 - r, y1);
  s.lineTo(x0 + r, y1);
  s.quadraticCurveTo(x0, y1, x0, y1 - r);
  s.lineTo(x0, y0 + r);
  s.quadraticCurveTo(x0, y0, x0 + r, y0);
  return s;
};
const BEVEL = 0.04;
/** A plate in the x-y plane from z0 to z1. */
const plate = (shape, z0, z1, bevel = BEVEL) =>
  new THREE.ExtrudeGeometry(shape, {depth: z1 - z0 - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 24}).translate(0, 0, z0 + bevel);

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
    // the printed structure: one marigold, split in two so the x-ray can fade the links without the stand
    link: phys({color: '#f2b40f', roughness: 0.52, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.5}),
    stand: phys({color: '#f2b40f', roughness: 0.52, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.5}),
    deck: std({color: '#26231f', roughness: 0.72, metalness: 0.05}),
    servoBlue: phys({color: '#2b55e0', roughness: 0.3, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.25}),
    seamBlue: std({color: '#1a3899', roughness: 0.5}),
    servoBlack: phys({color: '#25262b', roughness: 0.36, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.3}),
    seamBlack: std({color: '#0f1013', roughness: 0.5}),
    nylon: phys({color: '#f4f1ea', roughness: 0.45, metalness: 0, clearcoat: 0.2}),
    alu: std({color: '#c8ccd2', roughness: 0.36, metalness: 1}),
    steel: std({color: '#c3c7cd', roughness: 0.32, metalness: 1}),
    dark: std({color: '#1b1c1f', roughness: 0.45, metalness: 0.4}),
    gear: std({color: '#c79a3f', roughness: 0.38, metalness: 0.9}),
    gearB: std({color: '#bcc1ca', roughness: 0.36, metalness: 0.95}),
    hornA: std({color: '#c8ccd2', roughness: 0.36, metalness: 1}),
    hornN: phys({color: '#f4f1ea', roughness: 0.45, metalness: 0, clearcoat: 0.2}),
    cap: std({color: '#1b1c1f', roughness: 0.45, metalness: 0.4}),
    edgeBlue: new THREE.LineBasicMaterial({color: '#1a3899', transparent: true, opacity: 0, depthWrite: false}),
    edgeBlack: new THREE.LineBasicMaterial({color: '#15130f', transparent: true, opacity: 0, depthWrite: false}),
    motor: std({color: '#b9bdc4', roughness: 0.38, metalness: 0.95}),
    brass: std({color: '#b98f3c', roughness: 0.35, metalness: 0.9}),
    pcbGreen: std({color: '#2f7d55', roughness: 0.6}),
    pcbTeal: std({color: '#0d6f7a', roughness: 0.55, metalness: 0.05}),
    pcbDark: std({color: '#15181b', roughness: 0.55, metalness: 0.1}),
    header: std({color: '#17181b', roughness: 0.6}),
    can: std({color: '#b4b8bf', roughness: 0.46, metalness: 1}),
    gold: std({color: '#d7b24a', roughness: 0.35, metalness: 1}),
    terminal: std({color: '#2f8f58', roughness: 0.55}),
    wireSig: std({color: '#f08a24', roughness: 0.6}),
    wireV: std({color: '#d23a2f', roughness: 0.6}),
    wireG: std({color: '#6b4a34', roughness: 0.6}),
    wireK: std({color: '#1d1e21', roughness: 0.6}),
    // the same colours on parts that are not wires, which the x-ray leaves alone
    button: std({color: '#d23a2f', roughness: 0.6}),
    barV: std({color: '#d23a2f', roughness: 0.6}),
    barK: std({color: '#1d1e21', roughness: 0.6}),
    // the elbow servo's own lead
    leadSig: std({color: '#f08a24', roughness: 0.6}),
    leadV: std({color: '#d23a2f', roughness: 0.6}),
    leadG: std({color: '#6b4a34', roughness: 0.6}),
    usb: std({color: '#d9d6cf', roughness: 0.6}),
    ledOn: new THREE.MeshBasicMaterial({color: '#39d27a'}),
    ledTx: new THREE.MeshBasicMaterial({color: '#5b4a1e'}),
    ledOff: std({color: '#6b5a2a', roughness: 0.5}),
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
  /** A wire through points, as a tube. */
  const wire = (parent, pts, mat, r = 0.055, seg = 40) => {
    const m = mesh(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p)), false, 'centripetal'), seg, r, 6), mat);
    m.receiveShadow = false;
    // a label may lie over a wire: its box says little about where the wire is
    m.userData.ground = true;
    return m;
  };

  // ------------------------------------------------------------ a servo of either size
  // The case is built from its own dimensions. What is inside (board, motor, potentiometer, four gear stages) is
  // drawn once at SG90 size and scaled to the case.
  const T = TRAIN;
  const cd = ((T.pinion + T.rest) * T.m) / 2; // output shaft to the idle shaft
  const cdM = ((T.pinion + T.first) * T.m) / 2; // idle shaft to the motor
  const LV = [1.68, 1.84, 2.0, 2.16]; // the four gear levels, z
  const G0 = SG90;
  const g0L = G0.back + G0.front;
  const g0X = (G0.front - G0.back) / 2;
  const GUT = {
    motor: cyl('z', 0.36, 1.22, 28),
    spindle: cyl('z', 0.045, 0.5, 10),
    pin: cyl('z', 0.045, 0.72, 10),
    pot: cyl('z', 0.4, 0.42, 28),
    potShaft: cyl('z', 0.045, 0.95, 10),
    wiper: new THREE.BoxGeometry(0.34, 0.07, 0.03),
    board: rbox(g0L - 0.2, G0.W - 0.2, 0.07, 0.02),
    chip: new THREE.BoxGeometry(0.42, 0.42, 0.07),
    pinion: gearGeo(T.pinion, T.m, 0.2),
    first: gearGeo(T.first, T.m, 0.1, 0.05),
    big: gearGeo(T.rest, T.m, 0.1, 0.05),
    out: gearGeo(T.rest, T.m, 0.12),
  };
  const TAU = Math.PI * 2;
  // Two gears mesh when a tooth of one sits in a gap of the other on the line between their centres. Given gear A
  // (nA teeth, turned by phiA) and the direction psi from A to B, this is the turn of gear B (nB teeth).
  const meshTo = (phiA, nA, psi, nB) => psi + Math.PI + (TAU / nB) * (-(phiA - psi) / (TAU / nA) - 0.5);
  function buildServo(S, caseMat, seamMat, edgeMat, gearMat) {
    const g = new THREE.Group();
    const bodyL = S.back + S.front;
    const bodyX = (S.front - S.back) / 2;
    const shell = new THREE.Group(); // the case: goes to glass in the x-ray
    g.add(shell);
    const lowH = 0.16 * S.H;
    mesh(shell, rbox(bodyL, S.W, lowH, 0.06), caseMat, [bodyX, 0, lowH / 2]);
    mesh(shell, rbox(bodyL, S.W, S.earZ - lowH - 0.03, 0.05), caseMat, [bodyX, 0, lowH + 0.03 + (S.earZ - lowH - 0.03) / 2]);
    mesh(shell, rbox(bodyL + 2 * S.earL, S.W, S.earT, 0.05), caseMat, [bodyX, 0, S.earZ + S.earT / 2]);
    mesh(shell, rbox(bodyL, S.W, S.H - S.earZ - S.earT, 0.05), caseMat, [bodyX, 0, (S.earZ + S.earT + S.H) / 2]);
    mesh(shell, cyl('z', S.turretR, S.turretH, 40), caseMat, [0, 0, S.H + S.turretH / 2]);
    mesh(shell, cyl('z', S.turretR * 0.5, S.turretH * 0.8, 28), caseMat, [cd * S.k, 0, S.H + S.turretH * 0.4]);
    mesh(shell, new THREE.BoxGeometry(bodyL + 0.012, S.W + 0.012, 0.024), seamMat, [bodyX, 0, lowH + 0.015]);
    // a screw through each ear, its head on the side the plate is
    for (const x of [-S.back - S.earL / 2, S.front + S.earL / 2]) mesh(g, cyl('z', 0.13 * Math.sqrt(S.k), 0.09, 14), M.cap, [x, 0, S.earZ - 0.04]);
    mesh(g, cyl('z', S.shaftR, S.shaftH + 0.3, 20), S.k > 1 ? M.brass : M.nylon, [0, 0, S.H + S.turretH + S.shaftH / 2 - 0.15]);
    // the lead leaves the short end, low down: ground, power, signal
    [M.wireG, M.wireV, M.wireSig].forEach((m, i) => mesh(g, cyl('x', 0.055, 0.4, 8), m, [-S.back - 0.15, (i - 1) * 0.13, 0.13 * S.H]));
    const inner = new THREE.Group();
    g.add(inner);
    for (const [geo, at] of [
      [new THREE.EdgesGeometry(new THREE.BoxGeometry(bodyL, S.W, S.H)), [bodyX, 0, S.H / 2]],
      [new THREE.EdgesGeometry(new THREE.BoxGeometry(bodyL + 2 * S.earL, S.W, S.earT)), [bodyX, 0, S.earZ + S.earT / 2]],
      [new THREE.EdgesGeometry(cyl('z', S.turretR, S.turretH, 40), 30), [0, 0, S.H + S.turretH / 2]],
    ]) {
      const l = new THREE.LineSegments(geo, edgeMat);
      l.position.set(at[0], at[1], at[2]);
      inner.add(l);
    }
    const guts = new THREE.Group();
    guts.scale.setScalar(S.k);
    inner.add(guts);
    mesh(guts, GUT.board, M.pcbGreen, [g0X, 0, 0.2]);
    mesh(guts, GUT.chip, M.dark, [g0X + 0.25, 0, 0.27]);
    mesh(guts, GUT.motor, M.motor, [cd + cdM, 0, 0.36 + 0.61]);
    mesh(guts, GUT.pot, M.dark, [0, 0, 0.5 + 0.21]);
    mesh(guts, GUT.pin, M.steel, [cd, 0, 1.94]);
    const gm = group(guts, [cd + cdM, 0, LV[0]]);
    mesh(gm, GUT.pinion, M.brass);
    mesh(gm, GUT.spindle, M.steel, [0, 0, -0.16]);
    const g1 = group(guts, [cd, 0, LV[0]]);
    mesh(g1, GUT.first, gearMat);
    mesh(g1, GUT.pinion, gearMat, [0, 0, 0.14]);
    const g2 = group(guts, [0, 0, LV[1]]);
    mesh(g2, GUT.big, M.gearB);
    mesh(g2, GUT.pinion, M.gearB, [0, 0, 0.14]);
    const g3 = group(guts, [cd, 0, LV[2]]);
    mesh(g3, GUT.big, gearMat);
    mesh(g3, GUT.pinion, gearMat, [0, 0, 0.14]);
    const out = group(guts);
    mesh(out, GUT.out, M.gearB, [0, 0, LV[3]]);
    mesh(out, GUT.potShaft, M.brass, [0, 0, 0.92 + 0.475]);
    mesh(out, GUT.wiper, M.gold, [0.17, 0, 0.94]);
    /** th: the output angle, radians. Each stage back toward the motor turns the other way, 3.75 times as fast. */
    const setAngle = (th) => {
      out.rotation.z = th;
      const p3 = meshTo(th, T.rest, 0, T.pinion);
      const p2 = meshTo(p3, T.rest, Math.PI, T.pinion);
      const p1 = meshTo(p2, T.rest, 0, T.pinion);
      g3.rotation.z = p3;
      g2.rotation.z = p2;
      g1.rotation.z = p1;
      gm.rotation.z = meshTo(p1, T.first, 0, T.pinion);
    };
    setAngle(0);
    return {g, shell, inner, setAngle, S};
  }
  /** Seat a servo: `z` and `x` are the directions its shaft and its long side point, in the parent's frame. */
  const seat = (parent, sv, at, z, x) => {
    const zz = new V3(...z);
    const xx = new V3(...x);
    sv.g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xx, new V3().crossVectors(zz, xx), zz));
    sv.g.position.set(at[0], at[1], at[2]);
    sv.home = sv.g.position.clone();
    parent.add(sv.g);
    return sv;
  };

  const root = new THREE.Group();
  // ------------------------------------------------------------ the deck, on the bench
  const deckTop = DIM.deck.t;
  {
    const d = DIM.deck;
    // drawn in (x, -z) and laid flat
    const s = roundRect(d.x[0], d.x[1], -d.z[1], -d.z[0], d.r);
    // the deck is ground as far as the labels go: they may sit over it
    mesh(root, plate(s, 0, d.t, 0.05).rotateX(-Math.PI / 2), M.deck).userData.ground = true;
    for (const x of [d.x[0] + 0.7, d.x[1] - 0.7]) for (const z of [d.z[0] + 0.7, d.z[1] - 0.7]) mesh(root, cyl('y', 0.2, 0.07, 16), M.steel, [x, d.t + 0.03, z]).userData.ground = true;
  }
  // the sketch's frame: origin on the shoulder joint
  const fw = group(root, [0, BENCH, 0]);
  const floorY = -BENCH + deckTop; // the deck's top face, in the sketch's frame

  // ------------------------------------------------------------ the stand
  const stand = group(fw);
  {
    const u = DIM.upright;
    const s = new THREE.Shape();
    const r = 0.85;
    s.moveTo(-u.half, floorY);
    s.lineTo(u.half, floorY);
    s.lineTo(u.half, u.top - r);
    s.quadraticCurveTo(u.half, u.top, u.half - r, u.top);
    s.lineTo(-u.half + r, u.top);
    s.quadraticCurveTo(-u.half, u.top, -u.half, u.top - r);
    s.closePath();
    // the shoulder servo's pocket: its long side runs down the stand
    const [p0, p1, q0, q1] = pocket(MG996R);
    s.holes.push(rectHole([q0, q1, p0, p1]));
    // a window lower down, to save plastic
    const w = new THREE.Path();
    const [wy0, wy1, wr] = [floorY + 1.9, -5.1, 0.95];
    w.moveTo(-wr, wy0);
    w.absarc(0, wy0, wr, Math.PI, 0, false);
    w.lineTo(wr, wy1);
    w.absarc(0, wy1, wr, 0, Math.PI, false);
    w.closePath();
    s.holes.push(w);
    mesh(stand, plate(s, Z.plate[0], Z.plate[1]), M.stand);
    // a foot screwed to the deck, and two gussets behind
    mesh(stand, rbox(2 * u.half, 0.4, 4.4, 0.08), M.stand, [0, floorY + 0.2, -1.5]);
    const gus = new THREE.Shape();
    gus.moveTo(0, 0);
    gus.lineTo(3.1, 0);
    gus.lineTo(0, 4.6);
    gus.closePath();
    const gusGeo = new THREE.ExtrudeGeometry(gus, {depth: 0.32, bevelEnabled: false}).rotateY(Math.PI / 2);
    for (const x of [-u.half, u.half - 0.32]) mesh(stand, gusGeo, M.stand, [x, floorY + 0.4, Z.plate[0]]);
    for (const x of [-1.5, 1.5]) for (const z of [-3.2, 0.3]) mesh(stand, cyl('y', 0.17, 0.07, 14), M.steel, [x, floorY + 0.43, z]);
  }
  // shoulder servo: shaft toward the viewer, long side down the stand
  const s1 = seat(fw, buildServo(MG996R, M.servoBlack, M.seamBlack, M.edgeBlack, M.gear), [0, 0, Z.s1], [0, 0, 1], [0, -1, 0]);

  // ------------------------------------------------------------ link 1: shoulder to elbow
  const shoulder = group(fw); // rotation.z = theta1
  const horn1 = group(shoulder);
  mesh(horn1, cyl('z', DIM.horn1R, Z.horn1[1] - Z.horn1[0], 48), M.hornA, [0, 0, (Z.horn1[0] + Z.horn1[1]) / 2]);
  mesh(horn1, cyl('z', 0.52, 0.34, 24), M.hornA, [0, 0, Z.horn1[0] - 0.15]);
  const link1 = group(shoulder);
  {
    const d = DIM.link1;
    const a = Math.asin(d.waist / d.hub);
    const s = new THREE.Shape();
    s.absarc(0, 0, d.hub, a, TAU - a, false);
    s.lineTo(d.pad[0] - 0.9, -d.waist);
    s.lineTo(d.pad[0], -d.padHalf);
    s.lineTo(d.pad[1] - 0.5, -d.padHalf);
    s.quadraticCurveTo(d.pad[1], -d.padHalf, d.pad[1], -d.padHalf + 0.5);
    s.lineTo(d.pad[1], d.padHalf - 0.5);
    s.quadraticCurveTo(d.pad[1], d.padHalf, d.pad[1] - 0.5, d.padHalf);
    s.lineTo(d.pad[0], d.padHalf);
    s.lineTo(d.pad[0] - 0.9, d.waist);
    s.closePath();
    s.holes.push(rectHole(pocket(SG90, L1)));
    s.holes.push(slotHole(3.1, d.pad[0] - 2.0, 0.34));
    mesh(link1, plate(s, Z.link1[0], Z.link1[1]), M.link);
    // the screw into the shoulder horn, and four round it
    mesh(link1, cyl('z', 0.3, 0.12, 20), M.cap, [0, 0, Z.link1[1] + 0.05]);
    for (let i = 0; i < 4; i++) mesh(link1, cyl('z', 0.13, 0.08, 12), M.steel, [0.78 * Math.cos(i * 1.5708 + 0.7854), 0.78 * Math.sin(i * 1.5708 + 0.7854), Z.link1[1] + 0.03]);
  }
  // elbow servo: shaft toward the viewer, long side back toward the shoulder
  const s2 = seat(link1, buildServo(SG90, M.servoBlue, M.seamBlue, M.edgeBlue, M.gear), [L1, 0, Z.s2], [0, 0, 1], [-1, 0, 0]);
  // its lead: out of the far end, round under the pad, back along the link to a clip near the hub
  const CLIP = [2.5, -1.12, Z.link1[0] - 0.16];
  const lead2 = group(link1);
  {
    const z = Z.link1[0] - 0.16;
    const path = [[L1 + 0.74, 0, Z.s2 + 0.3], [L1 + 1.55, -0.25, Z.s2 + 0.42], [L1 + 1.62, -1.2, -0.2], [L1 + 0.6, -1.62, z], [L1 - 2.6, -1.5, z], [L1 - 4.4, -1.12, z], [6, -1.12, z], CLIP];
    [M.leadG, M.leadV, M.leadSig].forEach((m, i) => wire(lead2, path.map(([x, y, zz], j) => [x, y + (j < 2 ? 0 : (i - 1) * 0.12), zz + (j < 2 ? (i - 1) * 0.0 : 0)]), m, 0.052, 56));
    mesh(lead2, rbox(0.5, 0.55, 0.22, 0.05), M.cap, [CLIP[0] + 0.5, CLIP[1], z]);
    mesh(lead2, rbox(0.5, 0.55, 0.22, 0.05), M.cap, [L1 - 4.0, -1.14, z]);
  }

  // ------------------------------------------------------------ link 2: elbow to the tip
  const elbow = group(link1, [L1, 0, 0]); // rotation.z = theta2
  const horn2 = group(elbow);
  mesh(horn2, cyl('z', DIM.horn2R, Z.horn2[1] - Z.horn2[0], 40), M.hornN, [0, 0, (Z.horn2[0] + Z.horn2[1]) / 2]);
  mesh(horn2, cyl('z', 0.34, 0.3, 24), M.hornN, [0, 0, Z.horn2[0] - 0.13]);
  const link2 = group(elbow);
  const stylus = group(link2, [L2, 0, 0]);
  {
    const d = DIM.link2;
    const a = Math.asin(d.waist / d.hub);
    const s = new THREE.Shape();
    s.absarc(0, 0, d.hub, a, TAU - a, false);
    s.lineTo(L2, -d.end);
    s.absarc(L2, 0, d.end, -Math.PI / 2, Math.PI / 2, false);
    s.closePath();
    s.holes.push(slotHole(2.3, L2 - 2.1, 0.22));
    mesh(link2, plate(s, Z.link2[0], Z.link2[1], 0.035), M.link);
    mesh(link2, cyl('z', 0.22, 0.1, 18), M.cap, [0, 0, Z.link2[1] + 0.04]);
    for (const k of [-1, 1]) mesh(link2, cyl('z', 0.1, 0.07, 10), M.steel, [0.5 * k, 0, Z.link2[1] + 0.03]);
    // the tip: a stylus through the end of the link, pointing at the viewer
    const len = Z.tip - Z.link2[0] + 0.5;
    mesh(stylus, cyl('z', DIM.stylusR, len - 0.3, 20), M.dark, [0, 0, Z.link2[0] - 0.5 + (len - 0.3) / 2]);
    const cone = new THREE.ConeGeometry(DIM.stylusR, 0.3, 20).rotateX(Math.PI / 2);
    mesh(stylus, cone, M.steel, [0, 0, Z.tip - 0.15]);
    mesh(stylus, cyl('z', 0.3, 0.14, 20), M.steel, [0, 0, Z.link2[1] + 0.07]);
  }

  // ------------------------------------------------------------ the board: Uno-sized, USB end to the back
  const B = DIM.board;
  const board = group(root, [B.x, deckTop, B.z]);
  const pcb = group(board, [0, B.up, 0]);
  // board coordinates in cm: u along its length from the USB edge (toward the viewer), v across from the analog
  // side toward the digital header (toward the arm), w up from the top of the board
  const at = (u, v, w = 0) => [v, B.t + w, u];
  let ledTx;
  {
    for (const [u, v] of [[1.397, 0.254], [1.524, 5.08], [6.604, 0.762], [6.604, 3.556]]) {
      mesh(board, cyl('y', 0.16, B.up, 12), M.brass, [v, B.up / 2, u]);
      mesh(pcb, cyl('y', 0.15, 0.06, 12), M.steel, at(u, v, 0.03));
    }
    mesh(pcb, rbox(B.wid, B.t, B.len, 0.04), M.pcbTeal, [B.wid / 2, B.t / 2, B.len / 2]);
    // USB socket and power jack at the back edge
    mesh(pcb, rbox(1.2, 1.08, 1.62, 0.05), M.can, at(0.18, 3.78, 0.54));
    mesh(pcb, rbox(0.9, 1.08, 1.42, 0.06), M.dark, at(0.52, 0.78, 0.54));
    // header strips: two on the digital side, two on the power and analog side
    const strip = (u0, n, v) => {
      mesh(pcb, rbox(0.254, 0.85, n * 0.254, 0.02), M.header, at(u0 + ((n - 1) * 0.254) / 2, v, 0.425));
      const pins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.03, 0.1), M.gold, n);
      const mx = new THREE.Matrix4();
      for (let i = 0; i < n; i++) pins.setMatrixAt(i, mx.makeTranslation(...at(u0 + i * 0.254, v, 0.86)));
      pcb.add(pins);
      all.push(pins);
    };
    strip(1.8796, 10, 5.08);
    strip(4.572, 8, 5.08);
    strip(2.794, 8, 0.254);
    strip(5.08, 6, 0.254);
    // the microcontroller in its socket, the USB chip, the crystal, the regulator
    mesh(pcb, rbox(0.95, 0.2, 3.7, 0.03), M.header, at(4.55, 1.75, 0.1));
    mesh(pcb, rbox(0.76, 0.3, 3.56, 0.03), M.dark, at(4.55, 1.75, 0.33));
    mesh(pcb, rbox(0.52, 0.1, 0.52, 0.02), M.dark, at(1.95, 3.7, 0.05));
    mesh(pcb, rbox(0.45, 0.34, 1.1, 0.12), M.can, at(2.35, 2.75, 0.17));
    mesh(pcb, rbox(0.62, 0.16, 0.36, 0.02), M.dark, at(1.55, 1.95, 0.08));
    for (const u of [2.3, 2.95]) mesh(pcb, cyl('y', 0.26, 0.55, 18), M.can, at(u, 1.0 + (u > 2.5 ? 0.5 : 0), 0.275));
    // reset button, in the corner by the USB socket
    mesh(pcb, rbox(0.6, 0.24, 0.6, 0.03), M.can, at(0.6, 4.86, 0.12));
    mesh(pcb, cyl('y', 0.17, 0.12, 14), M.button, at(0.6, 4.86, 0.29));
    // the 2 x 3 programming header at the front end
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) mesh(pcb, new THREE.BoxGeometry(0.07, 0.62, 0.07), M.gold, at(6.45 + (j - 0.5) * 0.254, 2.55 + i * 0.254, 0.31));
    mesh(pcb, rbox(0.56, 0.24, 0.82, 0.02), M.header, at(6.45, 2.8, 0.12));
    // lamps: power on, and TX, which flickers while the board talks to the serial monitor
    mesh(pcb, new THREE.BoxGeometry(0.1, 0.05, 0.16), M.ledOn, at(5.55, 3.95, 0.03)).castShadow = false;
    ledTx = mesh(pcb, new THREE.BoxGeometry(0.1, 0.05, 0.16), M.ledTx, at(2.85, 4.05, 0.03));
    ledTx.castShadow = false;
    mesh(pcb, new THREE.BoxGeometry(0.1, 0.05, 0.16), M.ledOff, at(2.85, 3.75, 0.03)).castShadow = false;
    mesh(pcb, new THREE.BoxGeometry(0.1, 0.05, 0.16), M.ledOff, at(2.85, 4.45, 0.03)).castShadow = false;
    // the USB plug and its cable, off to the computer that shows the serial monitor
    mesh(pcb, rbox(1.3, 1.0, 1.9, 0.12), M.usb, at(-1.55, 3.78, 0.54));
  }
  // a point on the board in root coordinates
  const onBoard = (u, v, w = 0) => [B.x + v, deckTop + B.up + B.t + w, B.z + u];
  // the plug housing on a header pin, and where its wire leaves
  const plug = (mm) => {
    const u = mm / 10;
    mesh(root, rbox(0.25, 1.3, 0.25, 0.03), M.header, onBoard(u, 5.08, 0.85 + 0.65));
    return onBoard(u, 5.08, 0.85 + 1.3);
  };
  wire(root, [onBoard(-2.5, 3.78, 0.54), onBoard(-3.6, 3.7, 0.3), [B.x + 2.9, 0.2, B.z - 5.4], [B.x + 0.6, 0.2, B.z - 9.0], [B.x - 3.5, 0.2, B.z - 12.5], [B.x - 9, 0.2, B.z - 15]], M.usb, 0.19, 60).receiveShadow = false;

  // ------------------------------------------------------------ the power rail and the 5 V supply
  const R = DIM.rail;
  const rail = group(root, [R.x, deckTop, R.z]);
  const bar = {v: R.w * 0.27, g: R.w * 0.73}; // across the rail: the 5 V bar, the ground bar
  {
    for (const [x, z] of [[0.25, 0.25], [R.w - 0.25, 0.25], [0.25, R.len - 0.25], [R.w - 0.25, R.len - 0.25]]) mesh(rail, cyl('y', 0.13, R.h, 10), M.brass, [x, R.h / 2, z]);
    mesh(rail, rbox(R.w, 0.16, R.len, 0.04), M.pcbDark, [R.w / 2, R.h + 0.08, R.len / 2]);
    for (const [x, mat] of [[bar.v, M.barV], [bar.g, M.barK]]) {
      mesh(rail, rbox(0.34, 0.1, R.len - 1.5, 0.02), M.gold, [x, R.h + 0.21, 1.05 + (R.len - 1.5) / 2]);
      mesh(rail, new THREE.BoxGeometry(0.07, 0.02, R.len - 1.5), mat, [x + (x < R.w / 2 ? -0.3 : 0.3), R.h + 0.17, 1.05 + (R.len - 1.5) / 2]).castShadow = false;
    }
    // the supply's two-way screw terminal, at the back
    mesh(rail, rbox(1.2, 0.85, 0.8, 0.04), M.terminal, [R.w / 2, R.h + 0.16 + 0.425, 0.5]);
    for (const x of [bar.v, bar.g]) mesh(rail, cyl('y', 0.15, 0.06, 12), M.steel, [x, R.h + 0.16 + 0.87, 0.5]);
  }
  // a point on a bus bar in root coordinates: `k` runs 0..1 along it from the back
  const onBar = (which, k, w = 0) => [R.x + bar[which], deckTop + R.h + 0.26 + w, R.z + 1.15 + k * (R.len - 1.7)];
  const K = DIM.brick;
  {
    const g = group(root, [K.x, 0, K.z]);
    mesh(g, rbox(K.w, K.h, K.d, 0.3), M.dark, [K.w / 2, K.h / 2, K.d / 2]);
    mesh(g, rbox(K.w * 0.62, 0.03, K.d * 0.5, 0.01), M.nylon, [K.w / 2, K.h + 0.005, K.d / 2]).castShadow = false;
    // its lead to the screw terminal: one round cable, two cores at the end
    const t = [R.x + R.w / 2, deckTop + R.h + 0.16 + 0.5, R.z + 0.1];
    wire(root, [[K.x + K.w - 0.2, 1.0, K.z + K.d / 2], [K.x + K.w + 1.5, 0.3, K.z + K.d / 2 + 0.2], [t[0] - 1.2, 0.2, R.z - 4.6], [t[0] - 0.1, deckTop + 0.25, R.z - 1.7], [t[0], t[1], R.z - 0.55], t], M.wireK, 0.15, 48);
  }

  // ------------------------------------------------------------ the wiring, as the repository's notes have it
  // pin 9 to the shoulder servo's signal, pin 10 to the elbow servo's, the board's ground to the supply's negative,
  // and both servos' power straight from the supply
  const yDeck = deckTop + 0.07;
  const wires = group(root);
  {
    const up = (p, dy) => [p[0], p[1] + dy, p[2]];
    // from the board: ground, pin 10, pin 9
    const pG = plug(PIN_AT.GND);
    plug(PIN_AT.D10); // its lead comes from the elbow servo, further down
    const p9 = plug(PIN_AT.D9);
    wire(wires, [pG, up(pG, 0.55), [pG[0] + 1.3, pG[1] + 0.35, pG[2] - 0.5], [R.x + bar.g, deckTop + R.h + 1.2, R.z + 1.9], onBar('g', 0.12)], M.wireK);
    // the shoulder servo's lead: out of the top of the servo behind the stand, down to the deck, over to the rail
    const s1Out = [0, BENCH + MG996R.back + 0.35, Z.s1 + 0.13 * MG996R.H];
    const drop = (dx, dz) => [[s1Out[0] + dx, s1Out[1] + 0.5, s1Out[2] - 0.45 + dz], [-1.55 + dx, BENCH + 0.2, -4.35 + dz], [-1.75 + dx, BENCH - 5, -4.25 + dz], [-2.0 + dx, 1.6, -4.1 + dz], [-3.0 + dx, yDeck, -3.4 + dz]];
    wire(wires, [[s1Out[0] - 0.13, s1Out[1], s1Out[2]], ...drop(-0.13, 0.13), [R.x + R.w + 0.5, yDeck, R.z + 2.3], [R.x + bar.g + 0.7, deckTop + R.h + 0.8, R.z + 2.5], onBar('g', 0.45)], M.wireG);
    wire(wires, [s1Out, ...drop(0, 0), [R.x + R.w + 0.55, yDeck, R.z + 1.7], [R.x + bar.v + 1.2, deckTop + R.h + 1.1, R.z + 1.9], onBar('v', 0.3)], M.wireV);
    wire(wires, [[s1Out[0] + 0.13, s1Out[1], s1Out[2]], ...drop(0.13, -0.13), [R.x + R.w + 0.9, yDeck, R.z + 3.9], [R.x + 0.4, yDeck, R.z + 4.35], [p9[0] + 1.5, yDeck + 0.5, p9[2] + 0.5], up(p9, 0.6), p9], M.wireSig);
  }
  // the elbow servo's lead hangs from the clip on link 1 to the deck, then runs behind the stand to the rail
  const FOOT = [3.15, yDeck, 0.75];
  {
    const p10 = onBoard(PIN_AT.D10 / 10, 5.08, 0.85 + 1.3);
    const back = (dz) => [[FOOT[0] + 0.25, yDeck, -1.2 + dz], [2.9, yDeck, -4.55 + dz], [-0.4, yDeck, -5.0 + dz], [-3.05 - dz, yDeck, -4.5 + dz]];
    wire(wires, [[FOOT[0], yDeck, FOOT[2] - 0.12], ...back(-0.12), [R.x + R.w + 0.7, yDeck, R.z + 3.1], [R.x + bar.g + 0.6, deckTop + R.h + 0.7, R.z + 3.3], onBar('g', 0.8)], M.wireG);
    wire(wires, [FOOT, ...back(0), [R.x + R.w + 0.6, yDeck, R.z + 2.75], [R.x + bar.v + 1.3, deckTop + R.h + 1.2, R.z + 2.95], onBar('v', 0.68)], M.wireV);
    wire(wires, [[FOOT[0], yDeck, FOOT[2] + 0.12], ...back(0.12), [R.x + R.w + 1.1, yDeck, R.z + 4.2], [R.x + 0.5, yDeck, R.z + 4.75], [p10[0] + 1.9, yDeck + 0.4, p10[2] + 0.9], [p10[0] + 0.5, p10[1] + 0.9, p10[2] + 0.2], p10], M.wireSig);
  }
  // the hanging part, redrawn when the shoulder turns
  const HANG = 13.4; // cm of lead between the clip and the deck
  const hang = [M.leadG, M.leadV, M.leadSig].map((m) => {
    const mm = new THREE.Mesh(new THREE.BufferGeometry(), m);
    mm.castShadow = true;
    mm.frustumCulled = false;
    root.add(mm);
    all.push(mm);
    return mm;
  });
  let hangKey = '';
  const setHang = (th1, dz) => {
    const key = `${th1.toFixed(4)}|${dz.toFixed(3)}`;
    if (key === hangKey) return;
    hangKey = key;
    const c = Math.cos(th1);
    const s = Math.sin(th1);
    // the clip, and the way the lead is heading as it leaves it (back toward the shoulder), in root coordinates
    const P = new V3(CLIP[0] * c - CLIP[1] * s, BENCH + CLIP[0] * s + CLIP[1] * c, CLIP[2] + dz);
    const dir = new V3(-c, -s, 0);
    const Q = new V3(...FOOT);
    const slack = Math.sqrt(Math.max(0, HANG * HANG - P.distanceToSquared(Q)));
    // the loop swings out to the right of the stand, further the more slack there is
    const mid = new V3().addVectors(P, Q).multiplyScalar(0.5).add(new V3(0.32 * slack + 0.5, -0.1 * slack, 0));
    const pts = [P, new V3().copy(P).addScaledVector(dir, 0.9).add(new V3(0, -0.35, 0)), mid, new V3(Q.x + 0.25, Q.y + 1.3, Q.z + (P.z - Q.z) * 0.25), Q];
    hang.forEach((m, i) => {
      const off = (i - 1) * 0.12;
      m.geometry.dispose();
      m.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V3(p.x, p.y, p.z + off)), false, 'centripetal'), 36, 0.052, 6);
    });
  };

  // ------------------------------------------------------------ where the labels point, and the display modes
  const mark = (parent, p) => group(parent, p);
  const anchors = {
    board: mark(pcb, at(4.6, 2.9, 0.2)),
    usb: mark(pcb, at(-1.6, 3.78, 1.0)),
    pins: mark(root, onBoard((PIN_AT.D9 + PIN_AT.D10) / 20, 5.08, 2.15)),
    gnd: mark(root, onBoard(PIN_AT.GND / 10, 5.08, 2.15)),
    rail: mark(rail, [R.w / 2, R.h + 0.3, R.len * 0.62]),
    supply: mark(root, [K.x + K.w / 2, K.h, K.z + K.d / 2]),
    stand: mark(stand, [-1.6, -6.6, 0]),
    shoulder: mark(s1.g, [MG996R.front * 0.7, 0, MG996R.H]),
    // its right side, which is what shows of it once it has backed out behind the stand
    shoulderSide: mark(s1.g, [0.3, MG996R.W / 2, MG996R.H * 0.55]),
    link1: mark(link1, [6.2, 0.6, Z.link1[1]]),
    elbow: mark(s2.g, [SG90.front * 0.5, 0, SG90.H]),
    link2: mark(link2, [4.6, 0.3, Z.link2[1]]),
    // further up it: pulled apart, link 2 hangs in front of the shoulder servo, and the two names must not meet
    link2Far: mark(link2, [6.4, 0.3, Z.link2[1]]),
    tip: mark(stylus, [0, 0, Z.tip]),
    lead: mark(root, [FOOT[0] + 0.9, 4.2, FOOT[2]]),
    // inside each servo: 1 the shoulder's, 2 the elbow's
    horn1: mark(horn1, [0.8, 0, Z.horn1[1]]),
    horn2: mark(horn2, [0.5, 0, Z.horn2[1]]),
    ...Object.fromEntries(
      [s1, s2].flatMap((sv, i) => {
        const k = sv.S.k;
        return [
          [`gears${i + 1}`, mark(sv.g, [0.27 * k, 0, 2.0 * k])],
          [`motor${i + 1}`, mark(sv.g, [1.09 * k, 0, 1.0 * k])],
          [`pot${i + 1}`, mark(sv.g, [0, 0, 0.72 * k])],
          [`pcb${i + 1}`, mark(sv.g, [0.9 * k, 0, 0.2 * k])],
        ];
      }),
    ),
    // joints and the tip, at the front of the part that turns there: the overlays are pinned to these
    jointS: mark(link1, [0, 0, Z.link1[1] + 0.11]),
    jointE: mark(link2, [0, 0, Z.link2[1] + 0.09]),
  };
  const servos = [s1, s2];
  let xrayNow = -1;
  const setXray = (k) => {
    if (Math.abs(k - xrayNow) < 1e-3) return;
    xrayNow = k;
    for (const [m, floor] of [[M.servoBlue, 0.1], [M.seamBlue, 0.12], [M.servoBlack, 0.1], [M.seamBlack, 0.12], [M.link, 0.13], [M.stand, 0.12], [M.hornA, 0.2], [M.hornN, 0.2], [M.cap, 0.1], [M.leadG, 0.16], [M.leadV, 0.16], [M.leadSig, 0.16], [M.wireG, 0.16], [M.wireV, 0.16], [M.wireSig, 0.16], [M.wireK, 0.16]]) {
      m.transparent = k > 0.001;
      m.opacity = 1 - (1 - floor) * k;
      m.depthWrite = k < 0.5;
      m.needsUpdate = true;
    }
    M.edgeBlue.opacity = 0.62 * k;
    M.edgeBlack.opacity = 0.62 * k;
    for (const s of servos) s.inner.visible = k > 0.001;
  };
  let txNow = null;
  const tmp = new V3();
  /**
   * servo: [shoulder, elbow] in degrees. offset: the servo angle at which each joint is at an IK angle of 0, which is
   * how the horn is put on its shaft: the sketch has 90 for both. explode 0..1 pulls the stack apart along the two
   * shafts. xray 0..1 turns the servo cases, the horns, the links and the stand to glass; each case keeps its
   * outline. lift 0..1 takes link 2 off its horn, to put it back at another angle. tx lights the board's TX lamp.
   */
  const update = ({servo = FW.HOME, offset = OFFSETS, explode = 0, xray = 0, lift = 0, tx = false} = {}) => {
    const e = explode;
    setXray(xray);
    const th1 = (servo[0] - offset[0]) * D2R;
    const th2 = (servo[1] - offset[1]) * D2R;
    shoulder.rotation.z = th1;
    elbow.rotation.z = th2;
    // inside a servo the output gear is at the servo's own angle, however the horn is put on
    s1.setAngle((servo[0] - 90) * D2R);
    s2.setAngle((servo[1] - 90) * D2R);
    // exploded: each servo backs out of its pocket, each horn and link comes forward off the shaft behind it
    s1.g.position.z = s1.home.z - 3.4 * e;
    horn1.position.z = 2.0 * e;
    link1.position.z = 4.3 * e;
    s2.g.position.z = s2.home.z - 3.0 * e;
    horn2.position.z = 2.0 * e;
    link2.position.z = 4.2 * e + 2.3 * lift;
    stylus.position.z = 1.6 * e;
    setHang(th1, 4.3 * e);
    if (tx !== txNow) {
      txNow = tx;
      ledTx.material = tx ? M.ledTxOn : M.ledTx;
    }
  };
  M.ledTxOn = new THREE.MeshBasicMaterial({color: '#ffc02e'});
  update();
  root.updateMatrixWorld(true);
  /** A label anchor in scene coordinates. */
  const where = (name) => anchors[name].getWorldPosition(tmp);
  return {root, fw, update, at: where, anchors, M, all, servos, parts: {stand, shoulder, link1, elbow, link2, stylus, board, rail}};
}
