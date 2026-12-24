import {
  Color,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  SRGBColorSpace,
  Scene,
  ShaderMaterial,
  TextureLoader,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from "three";

export type PortraitScene = {
  /**
   * Draw the dots with the bust turned by these angles, in radians, as they are at this time, in
   * seconds. Life is how much they breathe: at 0 they hold still, and turned by nothing, with no
   * ripple passing and nothing pressing, that is exactly the static picture.
   *
   * Apart takes the bust to pieces. From 0 its dots leave, the edges first and the face last, and
   * fly to places in a lattice that fills the canvas. Then they grow, from the bust outwards, until
   * at 1 they have run together and the canvas is solid ink.
   */
  render(view: { yaw: number; pitch: number; time: number; life: number; apart: number }): void;
  /** Press on the dots at a point, given as fractions across and down the picture. Strength 0 lets go. */
  press(x: number, y: number, strength: number): void;
  /** Send a ring out through the dots from a point, starting at this time. */
  ripple(x: number, y: number, strength: number, time: number): void;
  /** Call when the canvas or the picture's box may have changed while nothing is being drawn. */
  resize(): void;
  dispose(): void;
};

export type PortraitLook = {
  /** How far the nearest point stands out from the farthest, in picture heights. */
  relief: number;
  /** Distance of the viewer, in picture heights. Closer exaggerates the perspective. */
  distance: number;
  /** The point the bust turns about: across and down the picture (0 to 1), then its depth (0 far, 1 near). */
  pivot: [number, number, number];
  /** Where the face is, across and down the picture. It is the last part to come apart. */
  face: [number, number];
  ink: string;
  /** The colour of the page. The bust is filled with it behind the dots, so nothing shows through the gaps. */
  paper: string;
};

export type PortraitOptions = {
  /**
   * From scripts/portrait-dots.py: one pixel per dot. Red is the dot's size, green how near it is,
   * blue how much of its cell the person covers.
   */
  dots: string;
  /** Width of the picture divided by its height. */
  aspect: number;
  look?: Partial<PortraitLook>;
};

export const defaultLook: PortraitLook = {
  relief: 0.5,
  distance: 2.6,
  pivot: [0.45, 0.5, 0.35],
  face: [0.45, 0.35],
  ink: "#15130f",
  paper: "#ffc400",
};

// The chest carries on below the picture, so no gap opens at the bottom when the bust turns.
const SKIRT = 0.15;
const RIPPLES = 6;
const RIPPLE_LIFE = 1.8;
// How fast the two breathing waves run, in radians a second.
const WAVE_RATES = [1.7, 1.1];

// Where the bust's surface is. Shared by the dots and by the sheet behind them, so the two stay together.
const surface = /* glsl */ `
  uniform sampler2D uDots;
  uniform vec2 uGrid;               // columns and rows
  uniform float uPitch;             // size of a cell, where the picture's height is 1
  uniform float uAspect;
  uniform float uRelief;
  uniform float uDistance;
  uniform vec3 uPivot;

  // Where to read a cell from the picture's data. Below the bottom edge the rows repeat in a mirror.
  vec2 address(vec2 cell) {
    return (vec2(cell.x, cell.y < 0.0 ? -1.0 - cell.y : cell.y) + 0.5) / uGrid;
  }

  vec4 lookup(vec2 cell) {
    return texture2D(uDots, address(cell));
  }

  // A cell's centre, from the point the bust turns about. Each is moved along its line of sight,
  // so head-on the picture is unchanged.
  vec3 place(vec2 cell, float near) {
    vec2 onPicture = (cell + 0.5) * uPitch - vec2(0.5 * uAspect, 0.5);
    float z = near * uRelief;
    return vec3(onPicture * (1.0 - z / uDistance), z) - uPivot;
  }

  // Coming apart. Up to FLIGHT the dots are on their way to the lattice, setting off over the
  // first STAGGER of that.
  const float FLIGHT = 0.62;
  const float STAGGER = 0.55;
  uniform float uApart;
  uniform vec2 uFace;               // in cells from the picture's bottom left
  uniform float uFar;               // the farthest cell from there

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 corner = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(corner), hash(corner + vec2(1.0, 0.0)), f.x),
      mix(hash(corner + vec2(0.0, 1.0)), hash(corner + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  // How far the dot of a cell has got on its way to the lattice, from 0 to 1. The edges of the
  // bust leave first and the face last, in patches rather than a clean line.
  float gone(vec2 cell) {
    float fromFace = min(distance(cell, uFace) / uFar, 1.0);
    float turn = 0.55 * (1.0 - fromFace) + 0.45 * noise(cell * 0.12);
    float t = clamp((uApart / FLIGHT - STAGGER * turn) / (1.0 - STAGGER), 0.0, 1.0);
    return t * t * t * (t * (6.0 * t - 15.0) + 10.0);
  }
`;

// Lengths are in cells of the dot grid, times in seconds.
const vertexShader = /* glsl */ `
  #define RIPPLES ${RIPPLES}
  const float BREATHE = 0.1;        // how much the dots swell and shrink as the slow waves pass
  const float DRIFT = 0.15;         // and how far the waves carry them
  const vec2 WAVE_A = vec2(0.21, 0.13);
  const vec2 WAVE_B = vec2(-0.11, 0.24);
  const float RIPPLE_SPEED = 30.0;
  const float RIPPLE_WIDTH = 2.4;
  const float RIPPLE_LIFE = ${RIPPLE_LIFE.toFixed(2)};
  const float RIPPLE_DIP = 0.45;    // dots shrink by this much as a ring passes
  const float RIPPLE_PUSH = 0.5;    // and are nudged outwards this far
  const float PRESS_REACH = 7.5;
  const float PRESS_DIP = 0.6;      // dots under the pointer shrink by this much
  const float PRESS_RIM = 0.06;     // those around it grow by this much
  const float PRESS_PART = 0.45;    // and they step aside this far
  const float SWELL = 0.52;         // how far apart the bust is when the lattice starts to grow
  const float FRONT = 0.8;          // width of the growing front, as a share of the canvas
  const float LATTICE_DOT = 0.42;   // a dot in the lattice, in places, before it grows
  const float LATTICE_FULL = 1.62;  // and once it has run into its neighbours
  const float ARC = 0.22;           // how far a dot swings out on its way, as a share of the way

  attribute vec2 cell;              // column, and row counted up from the picture's bottom edge
  attribute vec2 fate;              // its place in the lattice, and a number of its own from 0 to 1
  uniform vec4 uLattice;            // places across and down the canvas, then the size of one, px
  uniform vec2 uSource;             // where the growing spreads from, px
  uniform float uReach;             // the farthest corner of the canvas from there, px
  uniform vec2 uViewport;           // the drawing buffer, px
  uniform vec2 uOrigin;             // the picture's bottom left corner in it, px
  uniform float uCell;              // size of a cell in it, px
  uniform vec2 uWaves;              // how far along the two breathing waves are
  uniform float uLife;
  uniform vec3 uPress;              // where, in cells from the picture's bottom left, and how hard
  uniform vec4 uRipples[RIPPLES];   // where, how long ago it started, and how strongly
  varying vec2 vOffset;             // from the dot's centre, px
  varying float vRadius;            // px, before the surface's tilt squashes it
  varying vec4 vFlatten;            // undoes that squash: takes a step on screen back onto the surface
  ${surface}

  void main() {
    vec4 texel = lookup(cell);
    float size = texel.r;
    vec2 slope = vec2(
      lookup(cell + vec2(1.0, 0.0)).g - lookup(cell - vec2(1.0, 0.0)).g,
      lookup(cell + vec2(0.0, 1.0)).g - lookup(cell - vec2(0.0, 1.0)).g
    ) * uRelief / (2.0 * uPitch);

    vec4 clip = projectionMatrix * modelViewMatrix * vec4(place(cell, texel.g), 1.0);
    vec2 spot = ((clip.xy / clip.w * 0.5 + 0.5) * uViewport - uOrigin) / uCell;

    // A step across the surface as it shows on screen. Where the surface tilts away these shorten,
    // and the dot, which lies on it, is squashed from a circle into an ellipse.
    mat3 turn = mat3(modelViewMatrix);
    mat2 tilt = mat2(turn[0].xy + turn[2].xy * slope.x, turn[1].xy + turn[2].xy * slope.y);

    // Breathing: two slow waves cross the grid, swelling the dots and carrying them along a little.
    vec2 phase = vec2(dot(cell, WAVE_A), dot(cell, WAVE_B)) - uWaves;
    vec2 wave = uLife * vec2(0.6, 0.4);
    float swell = BREATHE * dot(wave, sin(phase));
    vec2 push = DRIFT * (wave.x * cos(phase.x) * normalize(WAVE_A) + wave.y * cos(phase.y) * normalize(WAVE_B));

    // Ripples: a ring of light that spreads through the dots, shrinking and nudging them as it passes.
    for (int i = 0; i < RIPPLES; i++) {
      vec4 ripple = uRipples[i];
      float age = ripple.z;
      if (ripple.w <= 0.0 || age <= 0.0 || age >= RIPPLE_LIFE) continue;
      vec2 fromCentre = spot - ripple.xy;
      float away = length(fromCentre);
      float x = (away - RIPPLE_SPEED * age) / RIPPLE_WIDTH;
      float fade = 1.0 - age / RIPPLE_LIFE;
      float crest = ripple.w * smoothstep(0.0, 0.12, age) * fade * exp(-0.5 * x * x);
      swell -= RIPPLE_DIP * crest;
      push += fromCentre / max(away, 0.001) * (RIPPLE_PUSH * crest);
    }

    // The pointer presses a dimple into the dots: under it they shrink, around it they bunch up,
    // and they part to make room. None moves a whole cell, so the picture keeps its shape.
    vec2 fromPress = (spot - uPress.xy) / PRESS_REACH;
    float t = dot(fromPress, fromPress);
    swell += uPress.z * (PRESS_RIM * 2.718 * t * exp(-t) - PRESS_DIP * exp(-2.0 * t));
    push += fromPress * (uPress.z * PRESS_PART * 1.414 * exp(0.5 - t));

    size *= max(1.0 + swell, 0.0);
    spot += push;

    // Coming apart: the dot leaves for its place in the lattice, swinging out a little on the way.
    float away = gone(cell);
    float seat = mod(fate.x, uLattice.x * uLattice.y);
    float line = floor((seat + 0.5) / uLattice.x);
    vec2 slot = (vec2(seat - line * uLattice.x, line) + 0.5) * uLattice.zw;
    vec2 home = uOrigin + spot * uCell;
    vec2 way = slot - home;
    vec2 at = home + way * away + vec2(-way.y, way.x) * ((fate.y - 0.5) * ARC * sin(3.14159 * away));

    // There, the dots grow in a front that spreads from the bust, and the same slow waves cross them.
    float front = clamp((uApart - SWELL) / (1.0 - SWELL), 0.0, 1.0) * (1.0 + FRONT);
    float grown = smoothstep(0.0, 1.0, (front - distance(slot, uSource) / uReach) / FRONT);
    vec2 latticePhase = vec2(dot(slot / uLattice.zw, WAVE_A), dot(slot / uLattice.zw, WAVE_B)) * 2.0 - uWaves;
    float latticeSize = mix(LATTICE_DOT * (1.0 + 1.5 * BREATHE * dot(wave, sin(latticePhase))), LATTICE_FULL, grown);
    float diameter = mix(size * uCell, latticeSize * max(uLattice.z, uLattice.w), away);
    // A cell with no dot has one appear in its place in the lattice, to fill it.
    if (texel.r <= 0.0) {
      at = slot;
      diameter *= smoothstep(0.55, 1.0, away);
    }
    // In the lattice the dots face the viewer, whichever way the bust is turned.
    tilt = mat2(mix(tilt[0], vec2(1.0, 0.0), away), mix(tilt[1], vec2(0.0, 1.0), away));

    vRadius = 0.5 * diameter;
    mat2 flatten = inverse(tilt);
    vFlatten = vec4(flatten[0], flatten[1]);
    // The square has to hold the whole ellipse, and a pixel of soft edge.
    vec2 reach = vec2(length(vec2(tilt[0].x, tilt[1].x)), length(vec2(tilt[0].y, tilt[1].y)));
    vOffset = position.xy * (vRadius * reach + 1.0);
    gl_Position = vec4((at + vOffset) / uViewport * 2.0 - 1.0, 0.0, 1.0);
    // No dot goes nowhere.
    if (diameter <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uInk;
  varying vec2 vOffset;
  varying float vRadius;
  varying vec4 vFlatten;

  // How much of a sample's quarter of the pixel the dot covers.
  float covered(float radius, vec2 at) {
    mat2 flatten = mat2(vFlatten.xy, vFlatten.zw);
    vec2 onSurface = flatten * (vOffset + at);
    float away = length(onSurface);
    // How fast that distance grows per pixel, which turns it into a distance on screen.
    float rate = length(onSurface * flatten) / max(away, 0.0001);
    return clamp((radius - away) / max(rate, 0.0001) * 2.0 + 0.5, 0.0, 1.0);
  }

  void main() {
    // Four samples to the pixel keep small dots crisp. A dot smaller than a sample fades rather than disappears.
    float radius = max(vRadius, 0.25);
    float cover = 0.25 * (
      covered(radius, vec2(0.125, 0.375)) + covered(radius, vec2(-0.375, 0.125)) +
      covered(radius, vec2(0.375, -0.125)) + covered(radius, vec2(-0.125, -0.375))
    ) * vRadius * vRadius / (radius * radius);
    if (cover <= 0.0) discard;
    gl_FragColor = vec4(uInk * cover, cover);
  }
`;

// The sheet behind the dots: the bust's own surface, filled with the colour of the page.
const sheetVertexShader = /* glsl */ `
  uniform vec2 uFirst;              // the sheet's first column and row
  uniform vec2 uSpan;               // and how many of each it spans
  varying vec2 vAddress;
  varying vec2 vCell;
  ${surface}

  void main() {
    vec2 cell = uFirst + uv * uSpan;
    vAddress = address(cell);
    vCell = cell;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(place(cell, lookup(cell).g), 1.0);
  }
`;

const sheetFragmentShader = /* glsl */ `
  uniform vec3 uPaper;
  varying vec2 vAddress;
  varying vec2 vCell;
  ${surface}

  void main() {
    // Blue fades from 1 inside the person to 0 outside. Halfway is the outline, softened by a pixel.
    float cover = texture2D(uDots, vAddress).b;
    float soft = max(fwidth(cover), 0.001);
    float alpha = smoothstep(0.5 - soft, 0.5 + soft, cover);
    // The picture ends half a cell past its first and last columns.
    alpha *= step(-0.5, vCell.x) * step(vCell.x, uGrid.x - 0.5);
    // Where the dots have left, the sheet goes with them.
    alpha *= 1.0 - smoothstep(0.0, 0.3, gone(vCell));
    if (alpha <= 0.0) discard;
    gl_FragColor = vec4(uPaper * alpha, alpha);
  }
`;

// A small generator of numbers from 0 to 1, the same every time, so the dots always fly the same way.
function sequence(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The picture sits where the given box is, which the canvas has to take in. Whatever else the
 * canvas covers is room for the bust to turn into, and for its dots to spread over.
 */
export async function createPortraitScene(
  canvas: HTMLCanvasElement,
  picture: HTMLElement,
  { dots, aspect, look }: PortraitOptions,
): Promise<PortraitScene> {
  const { relief, distance, pivot, face, ink, paper } = { ...defaultLook, ...look };
  const data = await new TextureLoader().loadAsync(dots);
  // Read at a cell's centre this gives the cell as it is; in between, a blend, which the sheet's outline wants.
  data.minFilter = data.magFilter = LinearFilter;
  data.generateMipmaps = false;
  const columns: number = data.image.width;
  const rows: number = data.image.height;
  const pitch = aspect / columns;

  // The shaders soften their own edges and nothing is sorted by depth, so the canvas, which can be
  // the size of the window, needs neither of the buffers that would do those.
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, depth: false, stencil: false });
  const fov = (2 * Math.atan(0.5 / distance) * 180) / Math.PI;
  const camera = new PerspectiveCamera(fov, aspect, distance - relief - 0.5, distance + 1);
  camera.position.z = distance;

  // One small square for every cell, the skirt's included. The shader makes each one a dot.
  const below = Math.ceil(SKIRT / pitch);
  const count = columns * (rows + below);
  const cells = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    cells[2 * i] = i % columns;
    cells[2 * i + 1] = Math.floor(i / columns) - below;
  }
  // Each dot is dealt a place in the lattice, so that leaving the bust they scatter over the whole canvas.
  const random = sequence(columns * rows);
  const fates = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) fates[2 * i] = i;
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [fates[2 * i], fates[2 * j]] = [fates[2 * j], fates[2 * i]];
  }
  for (let i = 0; i < count; i++) fates[2 * i + 1] = random();
  const square = new PlaneGeometry(2, 2);
  const geometry = new InstancedBufferGeometry();
  geometry.index = square.index;
  geometry.setAttribute("position", square.getAttribute("position"));
  geometry.setAttribute("cell", new InstancedBufferAttribute(cells, 2));
  geometry.setAttribute("fate", new InstancedBufferAttribute(fates, 2));
  geometry.instanceCount = count;

  const centre = new Vector3((pivot[0] - 0.5) * aspect, 0.5 - pivot[1], pivot[2] * relief);
  // The shaders write colours as they are, so hand them over as written rather than linearised.
  const raw = (colour: string) => {
    const { r, g, b } = new Color(colour).getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace);
    return new Vector3(r, g, b);
  };
  const shape = {
    uDots: { value: data },
    uGrid: { value: new Vector2(columns, rows) },
    uPitch: { value: pitch },
    uAspect: { value: aspect },
    uRelief: { value: relief },
    uDistance: { value: distance },
    uPivot: { value: centre },
    uApart: { value: 0 },
    uFace: { value: new Vector2() },
    uFar: { value: 1 },
  };
  const uniforms = {
    ...shape,
    uViewport: { value: new Vector2(1, 1) },
    uOrigin: { value: new Vector2() },
    uCell: { value: 1 },
    uWaves: { value: new Vector2() },
    uLife: { value: 0 },
    uPress: { value: new Vector3() },
    // A new Vector4 ends in 1, which here would be a ripple at full strength.
    uRipples: { value: Array.from({ length: RIPPLES }, () => new Vector4(0, 0, 0, 0)) },
    uInk: { value: raw(ink) },
    uLattice: { value: new Vector4(1, 1, 1, 1) },
    uSource: { value: new Vector2() },
    uReach: { value: 1 },
  };
  // Both layers are painted straight onto the page, the sheet first, with no depth to sort out.
  const flat = { transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false };
  const material = new ShaderMaterial({ uniforms, vertexShader, fragmentShader, ...flat });
  const beads = new Mesh(geometry, material);

  // The sheet reaches a cell past the dots on every side, and down to the end of the skirt.
  const sheet = new PlaneGeometry(1, 1, columns + 1, rows + below + 1);
  const sheetMaterial = new ShaderMaterial({
    uniforms: {
      ...shape,
      uFirst: { value: new Vector2(-1, -below - 1) },
      uSpan: { value: new Vector2(columns + 1, rows + below + 1) },
      uPaper: { value: raw(paper) },
    },
    vertexShader: sheetVertexShader,
    fragmentShader: sheetFragmentShader,
    ...flat,
  });
  const backing = new Mesh(sheet, sheetMaterial);
  backing.renderOrder = -1;

  const bust = new Group();
  bust.add(backing, beads);
  bust.position.copy(centre);
  bust.rotation.order = "YXZ";
  beads.frustumCulled = backing.frustumCulled = false;
  const scene = new Scene();
  scene.add(bust);

  const draw = () => renderer.render(scene, camera);
  // Fractions across and down the picture, to cells from its bottom left.
  const toCells = (x: number, y: number) => [x * columns, ((1 - y) * columns) / aspect] as const;
  shape.uFace.value.set(...toCells(face[0], face[1]));
  shape.uFar.value = Math.max(
    ...[0, columns].flatMap((x) => [-below, rows].map((y) => Math.hypot(x - shape.uFace.value.x, y - shape.uFace.value.y))),
  );
  const started = new Array<number>(RIPPLES).fill(0);
  let next = 0;

  // The drawing as last fitted: the buffer's size, then the picture's edges in it.
  const fitted = new Float64Array(6);
  // Fits the drawing to the two boxes as they are now. Says whether anything had changed.
  const fit = () => {
    const frame = picture.getBoundingClientRect();
    const view = canvas.getBoundingClientRect();
    if (!frame.width || !view.width) return false;

    // The browser snaps every edge of both boxes to the screen's pixels, so measure on that grid:
    // then the dots land on the static picture exactly. Each edge is snapped where it stands in the
    // window, as the browser does it, because the gap between two edges can snap to a pixel more or
    // less depending on where they are. The drawing buffer has a pixel for each of the screen's, up
    // to two to a CSS pixel, and past that the same sums come out in fractions of its own.
    const ratio = window.devicePixelRatio;
    const snap = (edge: number) => Math.round(edge * ratio) / ratio;
    const scale = Math.min(ratio, 2);
    const [x, y] = [snap(view.left), snap(view.top)];
    const [wide, high] = [snap(view.right) - x, snap(view.bottom) - y];
    const [width, height] = [Math.round(wide * scale), Math.round(high * scale)];
    const [sx, sy] = [width / wide, height / high];
    const [left, right] = [(snap(frame.left) - x) * sx, (snap(frame.right) - x) * sx];
    const [top, bottom] = [(snap(frame.top) - y) * sy, (snap(frame.bottom) - y) * sy];
    const now = [width, height, left, top, right, bottom];
    if (now.every((value, i) => Math.abs(value - fitted[i]) < 0.001)) return false;
    fitted.set(now);

    const [across, down] = [right - left, bottom - top];
    if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false);
    // The camera frames the picture; the canvas shows that view plus whatever surrounds it.
    camera.setViewOffset(across, down, -left, -top, width, height);
    uniforms.uViewport.value.set(width, height);
    uniforms.uOrigin.value.set(left, height - bottom);
    uniforms.uCell.value = across / columns;

    // The lattice: square places, as small as the dots can fill, stretched a touch to end at the edges.
    let size = Math.sqrt((width * height) / count);
    const places = () => Math.ceil(width / size) * Math.ceil(height / size);
    while (places() > count) size *= 1.01;
    const [columnsOfPlaces, rowsOfPlaces] = [Math.ceil(width / size), Math.ceil(height / size)];
    uniforms.uLattice.value.set(columnsOfPlaces, rowsOfPlaces, width / columnsOfPlaces, height / rowsOfPlaces);
    const source = uniforms.uSource.value;
    source.set(left + face[0] * across, height - bottom + (1 - face[1]) * down);
    uniforms.uReach.value = Math.max(
      ...[0, width].flatMap((x) => [0, height].map((y) => Math.hypot(x - source.x, y - source.y))),
    );
    return true;
  };
  const resize = () => {
    if (fit()) draw();
  };
  fit();
  draw();

  return {
    render({ yaw, pitch, time, life, apart }) {
      // The picture can move without anything changing size, when the text above it reflows, say.
      fit();
      bust.rotation.set(pitch, yaw, 0);
      // Ages and angles are worked out here, where numbers stay exact however long the page is open.
      const along = (rate: number) => (rate * time) % (2 * Math.PI);
      uniforms.uWaves.value.set(along(WAVE_RATES[0]), along(WAVE_RATES[1]));
      uniforms.uRipples.value.forEach((ripple, i) => (ripple.z = time - started[i]));
      uniforms.uLife.value = life;
      shape.uApart.value = apart;
      draw();
    },
    press(x, y, strength) {
      uniforms.uPress.value.set(...toCells(x, y), strength);
    },
    ripple(x, y, strength, time) {
      uniforms.uRipples.value[next].set(...toCells(x, y), 0, strength);
      started[next] = time;
      next = (next + 1) % RIPPLES;
    },
    resize,
    dispose() {
      geometry.dispose();
      square.dispose();
      material.dispose();
      sheet.dispose();
      sheetMaterial.dispose();
      data.dispose();
      renderer.dispose();
    },
  };
}
