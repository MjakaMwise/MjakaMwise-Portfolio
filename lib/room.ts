/**
 * The living room of the 3D smart home, drawn from scratch each frame: a few boxes, and a viewer
 * who starts straight overhead, where the room is a flat plan, and comes down to one side as the
 * boxes rise out of it.
 *
 * Lengths are in metres, near enough. x runs along the back wall, z out from it, y up.
 */

export type Point = [x: number, y: number, z: number];

/** How the room is looked at, and how much of it has risen from the plan. */
export type View = {
  /** Turned about the upright, radians. At 0 the back wall runs straight across. */
  yaw: number;
  /** How high the viewer is above the floor's level, radians. A quarter turn is straight overhead. */
  pitch: number;
  /** How far the room has risen from its plan, from 0 to 1. */
  rise: number;
  /** How much bigger than usual to draw it. The plan is smaller than the room, so can be drawn larger. */
  zoom?: number;
};

/** What the phone has asked of the room. */
export type Mood = {
  /** From 0, open, to 1, drawn. */
  curtains: number;
  /** How far the fan has turned, radians. */
  fan: number;
  /** From 1, lit, to 0, dark. */
  lights: number;
};

export const VIEW = { w: 640, h: 600 };
const UNIT = 56; // SVG units to the metre

const W = 8;
const D = 6.4;
const H = 4.2;
const T = 0.22; // thickness of a wall, and of the floor

// Top face, then the face towards the viewer, then the one to the viewer's right: light to dark.
const palette = {
  floor: ["#ffffff", "#dcd8ce", "#c2bdb2"],
  wall: ["#ffe58a", "#ffc400", "#ebb400"],
  soft: ["#ffffff", "#dcd8ce", "#c2bdb2"],
  dark: ["#3b372f", "#15130f", "#0b0a08"],
  rug: ["#2440ff", "#182fc4", "#101f8a"],
  cloth: ["#2440ff", "#2440ff", "#182fc4"],
  gold: ["#ffc400", "#e0ab00", "#b88c00"],
};
type Tone = keyof typeof palette;

// What a colour turns to with the lights out. A few things have a night of their own.
const DARK = "#0c0b09";
const DIMMED = 0.84;
const glass = { day: "#dfe5ff", night: "#1b2b8f" };
const shade = { day: ["#fffdf0", "#fff1a6", "#ffe169"], night: ["#4a463d", "#34312a", "#292621"] };
const outline = { day: "#15130f", night: "#6d675b" };
const crease = { day: "#101f8a", night: "#0b1030" };

const parse = (colour: string) => [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16));
const mix = (from: string, to: string, t: number) => {
  const [a, b] = [parse(from), parse(to)];
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(" ")})`;
};
const dimmed = (colour: string) => {
  const [a, b] = [parse(colour), parse(DARK)];
  return `#${a.map((v, i) => Math.round(v + (b[i] - v) * DIMMED).toString(16).padStart(2, "0")).join("")}`;
};

type Box = { from: Point; to: Point; tone: Tone };

// The furniture, in the order it is drawn, which is back to front for a viewer who stands in front
// of the room, above it and to its right: nothing here hides anything listed after it.
const shelf: Box = { from: [0, 0, 3.5], to: [0.62, 2.5, 5.6], tone: "soft" };
const sofa: Box[] = [
  { from: [2.2, 0, 0.35], to: [6.2, 0.85, 1.75], tone: "soft" },
  { from: [2.2, 0.85, 0.35], to: [6.2, 1.75, 0.8], tone: "soft" },
  { from: [2.2, 0.85, 0.8], to: [2.65, 1.3, 1.75], tone: "soft" },
  { from: [5.75, 0.85, 0.8], to: [6.2, 1.3, 1.75], tone: "soft" },
];
const lamp = { at: [7.3, 0.8] as const, foot: 0.3, pole: 2.45, shade: 0.37, top: 3.15 };
const table: Box = { from: [3.95, 0, 2.95], to: [5.75, 0.5, 4.05], tone: "dark" };
const stool: Box = { from: [6.05, 0, 4.2], to: [6.9, 0.55, 5.05], tone: "gold" };
const rug = { from: [1.7, 2.2] as const, to: [7.1, 5.5] as const };
const pane = { from: [2.75, 1.75] as const, to: [5.65, 3.45] as const };
const rail = { from: 2.25, to: 6.15, at: 3.72, drop: 1.45, open: 0.55, drawn: 1.9, pleats: 5 };
const fan = { at: [2.7, 2.75] as const, level: 3.75, reach: 1.25 };

export type Shape = { d: string; fill: string; stroke: string; width: number };

/** Everything to draw, back to front. The list is always the same length, in the same order. */
export function drawRoom({ yaw, pitch, rise, zoom = 1 }: View, { curtains, fan: turned, lights }: Mood): Shape[] {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  const [flat, up] = [Math.sin(pitch), Math.cos(pitch) * rise];
  const unit = UNIT * zoom;
  // The room turns about the middle of its floor, and is framed about the middle of its height.
  const place = ([x, y, z]: Point) => {
    const [dx, dz] = [x - W / 2, z - D / 2];
    const across = dx * cos - dz * sin;
    const toward = dx * sin + dz * cos;
    return `${(VIEW.w / 2 + across * unit).toFixed(1)} ${(VIEW.h / 2 + (toward * flat - (y - H / 2) * up) * unit).toFixed(1)}`;
  };
  const closed = (points: Point[]) => `M${points.map(place).join("L")}Z`;
  const open = (...lines: Point[][]) => lines.map((points) => `M${points.map(place).join("L")}`).join("");

  const night = 1 - lights;
  const lit = (day: string, dark = dimmed(day)) => (night ? mix(day, dark, night) : day);
  const edge = lit(outline.day, outline.night);
  const shapes: Shape[] = [];
  const face = (points: Point[], fill: string) => shapes.push({ d: closed(points), fill, stroke: edge, width: 1.6 });
  const lines = (d: string, stroke = edge, width = 1.6) => shapes.push({ d, fill: "none", stroke, width });
  // A box shows three of its faces: the top, the one towards the viewer and the one to their right.
  const box = ([x0, y0, z0]: Point, [x1, y1, z1]: Point, [top, front, side]: string[]) => {
    face([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], top);
    face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], front);
    face([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], side);
  };
  const solid = ({ from, to, tone }: Box) => box(from, to, palette[tone].map((colour) => lit(colour)));
  const round = (x: number, y: number, z: number, r: number, sides = 10) =>
    Array.from({ length: sides }, (_, i): Point => {
      const a = (i / sides) * 2 * Math.PI;
      return [x + r * Math.cos(a), y, z + r * Math.sin(a)];
    });

  // The floor and the two walls. On the plan the back wall is a bar across the top, with the
  // three dots of a browser window on it.
  solid({ from: [0, -T, 0], to: [W, 0, D], tone: "floor" });
  solid({ from: [-T, 0, -T], to: [W, H, 0], tone: "wall" });
  solid({ from: [-T, 0, 0], to: [0, H, D], tone: "wall" });
  for (const x of [0.22, 0.62, 1.02]) face(round(x, H, -T / 2, 0.075, 8), lit(outline.day, outline.night));

  // The window, and the curtains on their rail. Drawn, each one covers half of it.
  const [left, low] = pane.from;
  const [right, high] = pane.to;
  face([[left, low, 0.02], [right, low, 0.02], [right, high, 0.02], [left, high, 0.02]], lit(glass.day, glass.night));
  const [middle, bar] = [(left + right) / 2, low + (high - low) * 0.62];
  lines(open([[middle, low, 0.02], [middle, high, 0.02]], [[left, bar, 0.02], [right, bar, 0.02]]));
  lines(open([[rail.from, rail.at, 0.1], [rail.to, rail.at, 0.1]]), edge, 3);
  const width = rail.open + (rail.drawn - rail.open) * curtains;
  for (const [from, to] of [[rail.from + 0.05, rail.from + 0.05 + width], [rail.to - 0.05 - width, rail.to - 0.05]]) {
    face([[from, rail.drop, 0.1], [to, rail.drop, 0.1], [to, rail.at, 0.1], [from, rail.at, 0.1]], lit(palette.cloth[0]));
    const folds = Array.from({ length: rail.pleats }, (_, i): Point[] => {
      const x = from + ((i + 1) / (rail.pleats + 1)) * (to - from);
      return [[x, rail.drop + 0.08, 0.1], [x, rail.at - 0.08, 0.1]];
    });
    lines(open(...folds), lit(crease.day, crease.night), 1.4);
  }

  // The rug, with a line round it just inside its edge.
  const [rx0, rz0] = rug.from;
  const [rx1, rz1] = rug.to;
  face([[rx0, 0.02, rz0], [rx1, 0.02, rz0], [rx1, 0.02, rz1], [rx0, 0.02, rz1]], lit(palette.rug[0]));
  const inset = 0.22;
  lines(
    closed([[rx0 + inset, 0.02, rz0 + inset], [rx1 - inset, 0.02, rz0 + inset], [rx1 - inset, 0.02, rz1 - inset], [rx0 + inset, 0.02, rz1 - inset]]),
    lit("#ffffff"),
    1.4,
  );

  // The shelves by the wall, the sofa under the window with its three cushions, the table and a stool.
  solid(shelf);
  const [sx, sz0, sz1] = [shelf.to[0], shelf.from[2], shelf.to[2]];
  lines(open(...[0.62, 1.25, 1.88].map((y): Point[] => [[sx, y, sz0], [sx, y, sz1]])));
  sofa.forEach(solid);
  const [seat, back] = sofa;
  const cushions = [1, 2].map((i) => back.from[0] + 0.45 + (i * (back.to[0] - back.from[0] - 0.9)) / 3);
  lines(open(...cushions.map((x): Point[] => [[x, seat.to[1], back.to[2]], [x, seat.to[1], seat.to[2]], [x, 0.18, seat.to[2]]])));
  // The lamp beyond the sofa's far end: a foot, a pole and a shade.
  const [lx, lz] = lamp.at;
  face(round(lx, 0.04, lz, lamp.foot), lit(palette.dark[0]));
  lines(open([[lx, 0.04, lz], [lx, lamp.pole, lz]]), edge, 4);
  box(
    [lx - lamp.shade, lamp.pole, lz - lamp.shade],
    [lx + lamp.shade, lamp.top, lz + lamp.shade],
    shade.day.map((colour, i) => lit(colour, shade.night[i])),
  );

  solid(table);
  solid(stool);

  // The fan hangs clear of the furniture and is drawn last, being the highest thing in the room: a
  // rose on the ceiling, a rod, four blades and a hub.
  const [fx, fz] = fan.at;
  face(round(fx, H, fz, 0.2, 8), lit(palette.dark[0]));
  lines(open([[fx, fan.level, fz], [fx, H, fz]]), edge, 3);
  for (let i = 0; i < 4; i++) {
    const a = turned + (i * Math.PI) / 2;
    const [ax, az] = [Math.cos(a), Math.sin(a)];
    const at = (along: number, aside: number): Point => [fx + ax * along - az * aside, fan.level, fz + az * along + ax * aside];
    face([at(0.2, -0.13), at(fan.reach, -0.27), at(fan.reach + 0.08, 0), at(fan.reach, 0.27), at(0.2, 0.13)], lit(palette.dark[0]));
  }
  face(round(fx, fan.level, fz, 0.26), lit(palette.gold[0]));

  return shapes;
}
