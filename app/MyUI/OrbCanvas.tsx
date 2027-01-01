"use client";
import type { MotionValue } from "motion/react";
import { useEffect, useRef } from "react";
import { isStory, onStoryChange } from "@/lib/story";

// The stage is wide from this many px: the orb is then set to the left, with the words beside it.
const WIDE = 1024;
// Where the orb's middle is, as shares of the stage, and how big it is against the stage's shorter side.
const NARROW = { x: 0.5, y: 0.34, radius: 0.19, w: 0.84, h: 0.3 };
const BESIDE = { x: 0.3, y: 0.52, radius: 0.2, w: 0.44, h: 0.5 };
// How far from a step, in steps, the dots start to leave the orb, and how far they have arrived.
const LEAVE = 0.5;
const ARRIVE = 0.12;
// The share of the way to where it is going that a dot covers in a frame. Small is slow.
const EASE = 0.028;

/** What the orb draws at a step: a logo if there is one, else the word. Neither, and it stays the orb. */
export type Mark = { word?: string; logo?: string };
/** Where the orb's middle is in its canvas and how big, and the share of the canvas a drawing may take. */
export type Frame = { x: number; y: number; radius: number; w: number; h: number };

const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(Math.max((value - from) / (to - from), 0), 1);
  return t * t * (3 - 2 * t);
};
// The same shuffle every time, so a dot always goes to the same part of a word.
function shuffled<T>(list: T[]) {
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * An orb of dots that turns, and that takes itself apart to draw a logo or write a word. `marks` has
 * one for each step of a scroll and `place` says which step the scroll is at, fractions included: between
 * two words the dots go back to being the orb. A step with no word is the orb. `frame` places the
 * orb in a canvas that isn't the toolkit's stage.
 *
 * It draws only while it is in view. On the plain page it is the orb, held still.
 */
export function OrbCanvas({ marks, place, frame: set, className = "orb-canvas" }: { marks: Mark[]; place: MotionValue<number>; frame?: Frame; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const face = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx || !face.current) return;
    const family = getComputedStyle(face.current).fontFamily;
    let w = 0;
    let h = 0;
    let count = 0;
    let sphere: Float32Array = new Float32Array(0);
    let at: Float32Array = new Float32Array(0);
    let late: Float32Array = new Float32Array(0);
    let shapes: ({ points: Float32Array; dot: number } | null)[] = [];
    let frame = 0;
    let seen = false;
    let stopped = false;

    const lay = () => set ?? (w >= WIDE ? BESIDE : NARROW);

    // Ink on a hidden canvas as dots: keep the points of a grid that land on it.
    const dots = (pad: HTMLCanvasElement, pen: CanvasRenderingContext2D) => {
      const ink = pen.getImageData(0, 0, pad.width, pad.height).data;
      const left = w * lay().x - pad.width / 2;
      const top = h * lay().y - pad.height / 2;
      // The finest grid that needs no more dots than there are.
      for (let grid = 3; grid < 40; grid += 0.5) {
        const found: [number, number][] = [];
        for (let y = grid / 2; y < pad.height; y += grid) {
          for (let x = grid / 2; x < pad.width; x += grid) {
            if (ink[(Math.floor(y) * pad.width + Math.floor(x)) * 4 + 3] > 128) found.push([left + x, top + y]);
          }
        }
        if (found.length > count) continue;
        if (found.length === 0) return null;
        const order = shuffled(found);
        const points = new Float32Array(count * 2);
        for (let i = 0; i < count; i++) {
          points[i * 2] = order[i % order.length][0];
          points[i * 2 + 1] = order[i % order.length][1];
        }
        return { points, dot: Math.max(grid * 0.4, 1.2) };
      }
      return null;
    };
    const paper = (width: number, height: number) => {
      const pad = document.createElement("canvas");
      pad.width = Math.ceil(width);
      pad.height = Math.ceil(height);
      const pen = pad.getContext("2d", { willReadFrequently: true });
      return pen ? { pad, pen } : null;
    };

    // A logo is a path on a 24 by 24 square.
    const logo = (path: string) => {
      const side = Math.min(w * lay().w, h * lay().h, 560);
      const sheet = paper(side, side);
      if (!sheet) return null;
      sheet.pen.scale(side / 24, side / 24);
      sheet.pen.fill(new Path2D(path));
      return dots(sheet.pad, sheet.pen);
    };

    const write = (word: string) => {
      // A long name takes two lines: at its space, or on a narrow stage where its second capital is.
      const cut = word.includes(" ") ? " " : /(?<=[a-z])(?=[A-Z])/;
      const lines = word.length > 8 ? word.split(cut).slice(0, 2) : [word];
      const boxW = Math.min(w * lay().w, 1120);
      const boxH = h * lay().h * 0.8;
      const measure = paper(1, 1);
      if (!measure) return null;
      let size = 200;
      measure.pen.font = `900 ${size}px ${family}`;
      const widest = Math.max(...lines.map((line) => measure.pen.measureText(line).width));
      size = Math.floor(Math.min((size * boxW) / widest, boxH / (lines.length * 0.98)));
      const sheet = paper(boxW, size * lines.length * 0.98 + size * 0.3);
      if (!sheet) return null;
      sheet.pen.font = `900 ${size}px ${family}`;
      sheet.pen.textAlign = "center";
      sheet.pen.textBaseline = "alphabetic";
      lines.forEach((line, i) => sheet.pen.fillText(line, sheet.pad.width / 2, size * 0.95 + i * size * 0.98));
      return dots(sheet.pad, sheet.pen);
    };

    const build = () => {
      const box = el.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      w = box.width;
      h = box.height;
      el.width = Math.round(w * ratio);
      el.height = Math.round(h * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      // Fewer dots on a small canvas, or they run together.
      // A canvas that isn't shown has no size, and nothing to draw.
      count = w < 2 || h < 2 ? 0 : w < 200 ? 300 : w < 700 ? 1000 : 1700;
      // Points spread evenly over a ball.
      sphere = new Float32Array(count * 3);
      late = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        const y = 1 - (2 * (i + 0.5)) / count;
        const ring = Math.sqrt(1 - y * y);
        const turn = i * 2.399963;
        sphere.set([Math.cos(turn) * ring, y, Math.sin(turn) * ring], i * 3);
        late[i] = ((i * 7919) % 1000) / 1000;
      }
      at = new Float32Array(count * 2).fill(Number.NaN);
      shapes = marks.map((mark) => (!count ? null : mark.logo ? logo(mark.logo) : mark.word ? write(mark.word) : null));
    };

    const draw = (time: number) => {
      const story = isStory();
      const now = story ? place.get() * (marks.length - 1) : 0;
      const step = Math.min(Math.max(Math.round(now), 0), marks.length - 1);
      const shape = shapes[step];
      const formed = shape ? 1 - smooth(ARRIVE, LEAVE, Math.abs(now - step)) : 0;
      const radius = Math.min(w, h) * lay().radius;
      const spin = story ? time * 0.00011 : 0.6;
      const [cos, sin] = [Math.cos(spin), Math.sin(spin)];
      const [tiltC, tiltS] = [Math.cos(0.38), Math.sin(0.38)];
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < count; i++) {
        const [sx, sy, sz] = [sphere[i * 3], sphere[i * 3 + 1], sphere[i * 3 + 2]];
        const x = sx * cos + sz * sin;
        const depth = sz * cos - sx * sin;
        const y = sy * tiltC - depth * tiltS;
        const z = sy * tiltS + depth * tiltC;
        const near = 1 / (1.9 - z * 0.55);
        let tx = w * lay().x + x * radius * near * 1.9;
        let ty = h * lay().y + y * radius * near * 1.9;
        // Each dot leaves a little after the one before it.
        const mine = shape ? smooth(0, 1, formed * 2 - late[i]) : 0;
        if (shape) {
          tx += (shape.points[i * 2] - tx) * mine;
          ty += (shape.points[i * 2 + 1] - ty) * mine;
        }
        if (Number.isNaN(at[i * 2]) || !story) at.set([tx, ty], i * 2);
        at[i * 2] += (tx - at[i * 2]) * EASE;
        at[i * 2 + 1] += (ty - at[i * 2 + 1]) * EASE;
        const orbDot = 0.7 + (z + 1) * 0.75;
        const size = orbDot + ((shape?.dot ?? orbDot) - orbDot) * mine;
        // White on the orb, dimmer at the back; marigold in a word.
        ctx.globalAlpha = 0.28 + (z + 1) * 0.36 + (1 - (0.28 + (z + 1) * 0.36)) * mine;
        ctx.fillStyle = mine > 0.5 ? "#ffc400" : "#fff";
        ctx.beginPath();
        ctx.arc(at[i * 2], at[i * 2 + 1], size, 0, 6.2832);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const loop = (time: number) => {
      draw(time);
      frame = seen && isStory() ? requestAnimationFrame(loop) : 0;
    };
    const wake = () => {
      if (!frame && !stopped) frame = requestAnimationFrame(loop);
    };
    const rebuild = () => {
      build();
      wake();
    };
    const watch = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      if (seen) wake();
    });
    const sized = new ResizeObserver(rebuild);
    // The words are written in the page's own display face, so wait for it.
    const start = () => {
      if (stopped) return;
      build();
      watch.observe(el);
      sized.observe(el);
    };
    document.fonts.load(`900 80px ${family}`).then(start, start);
    const stopStory = onStoryChange(wake);
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      watch.disconnect();
      sized.disconnect();
      stopStory();
    };
  }, [marks, place, set]);

  return (
    <>
      <span ref={face} aria-hidden="true" className="display sr-only" />
      <canvas ref={canvas} aria-hidden="true" className={className} />
    </>
  );
}
