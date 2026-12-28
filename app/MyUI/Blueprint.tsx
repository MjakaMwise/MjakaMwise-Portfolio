"use client";
import type { MotionValue } from "motion/react";
import { useEffect, useRef } from "react";
import { FARTHEST, L1, L2, NEAREST, solveIK } from "@/lib/arm";
import { armRemote } from "@/lib/arm-remote";
import { isStory } from "@/lib/story";
import { cn } from "@/lib/utils";

const UNIT = 2; // SVG units per mm
const VIEW = { w: 560, h: 480 };
const SHOULDER = { x: 110, y: 430 };
const FLOOR = 20; // the gripper stays this far above the bench, mm
const RAD = Math.PI / 180;

type Point = [x: number, y: number];

// What the arm writes, in mm from its shoulder: an M. It waits to one side before, and after.
const LETTER: Point[] = [
  [50, 40],
  [50, 140],
  [95, 80],
  [140, 140],
  [140, 40],
];
const BEFORE: Point = [18, 172];
const AFTER: Point = [8, 196];

// The scene opens on the arm as its simulator has it: this small, in a window, its gripper held
// here. Over this share of the scene's scroll it leaves the screen.
const ENTER = 0.24;
const SMALL = 0.5;
const PARKED: Point = [105, 112];
const SCREEN = { x: 44, y: 266, w: 218, h: 200, bar: 24 };
// What happens when in that, as shares of it: the arm grows to full size, unfolding as it does; its
// window fades behind it; the bench's axes are ruled; its reach is swept; the measurements appear.
const GROW = [0.1, 0.68];
const FADE = [0.3, 0.58];
const RULE = [0.42, 0.8];
const SWEEP = [0.55, 0.95];
const NOTE = [0.8, 1];
// Shares of the rest spent reaching the letter, and leaving it.
const APPROACH = 0.1;
const LEAVE = 0.1;

const strokes = LETTER.slice(1).map(([x, y], i) => Math.hypot(x - LETTER[i][0], y - LETTER[i][1]));
const written = strokes.reduce((sum, stroke) => sum + stroke, 0);

const mix = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const ease = (t: number) => t * t * (3 - 2 * t);
/** How far a value is through a stretch, from 0 to 1. */
const through = (t: number, [from, to]: number[]) => Math.min(Math.max((t - from) / (to - from), 0), 1);
const onSheet = ([x, y]: Point): Point => [SHOULDER.x + x * UNIT, SHOULDER.y - y * UNIT];
const places = (n: number) => `${n < 0 ? "−" : ""}${Math.abs(n).toFixed(1)}`;

/**
 * Where the gripper should be this far through the scene, how much of the letter is written, and
 * how far the arm has come out of its screen.
 */
function script(progress: number): { at: Point; ink: number; out: number } {
  if (progress < ENTER) {
    const out = progress / ENTER;
    return { at: mix(PARKED, BEFORE, ease(through(out, [GROW[0], 1]))), ink: 0, out };
  }
  const writing = (progress - ENTER) / (1 - ENTER);
  if (writing <= APPROACH) return { at: mix(BEFORE, LETTER[0], ease(writing / APPROACH)), ink: 0, out: 1 };
  if (writing >= 1 - LEAVE) return { at: mix(LETTER[4], AFTER, ease((writing - 1 + LEAVE) / LEAVE)), ink: 1, out: 1 };
  const ink = (writing - APPROACH) / (1 - APPROACH - LEAVE);
  let left = ink * written;
  const stroke = strokes.findIndex((length) => (left <= length ? true : ((left -= length), false)));
  return { at: mix(LETTER[stroke], LETTER[stroke + 1], left / strokes[stroke]), ink, out: 1 };
}

// An arc about a centre, between two angles in degrees, measured anticlockwise from the right.
function arc(cx: number, cy: number, r: number, from: number, to: number) {
  const end = (angle: number) => `${(cx + r * Math.cos(angle * RAD)).toFixed(1)} ${(cy - r * Math.sin(angle * RAD)).toFixed(1)}`;
  return `M${end(from)}A${r} ${r} 0 ${Math.abs(to - from) > 180 ? 1 : 0} ${to > from ? 0 : 1} ${end(to)}`;
}

const letter = `M${LETTER.map((point) => onSheet(point).join(" ")).join("L")}`;
const ticks = [50, 100, 150, 200];

/**
 * The robotic arm as a working drawing. It starts small, in the window of its simulator. The
 * scene's scroll brings it out of that onto a bench, then moves its gripper through the letter M:
 * the same equations as the real arm turn that into two joint angles, and the drawing shows them.
 * A mouse over the sheet takes the gripper instead.
 */
export function Blueprint({ progress, className }: { progress: MotionValue<number>; className?: string }) {
  const sheet = useRef<SVGSVGElement>(null);
  const screen = useRef<SVGGElement>(null);
  const body = useRef<SVGGElement>(null);
  const axes = useRef<SVGGElement>(null);
  const scale = useRef<SVGGElement>(null);
  const far = useRef<SVGPathElement>(null);
  const near = useRef<SVGPathElement>(null);
  const notes = useRef<SVGGElement>(null);
  const carried = useRef<SVGPathElement>(null);
  const upper = useRef<SVGGElement>(null);
  const fore = useRef<SVGGElement>(null);
  const trail = useRef<SVGPathElement>(null);
  const first = useRef<SVGPathElement>(null);
  const second = useRef<SVGPathElement>(null);
  const firstName = useRef<SVGTextElement>(null);
  const secondName = useRef<SVGTextElement>(null);
  const drops = useRef<SVGPathElement>(null);
  const tip = useRef<SVGCircleElement>(null);
  const readout = useRef<HTMLDListElement>(null);

  useEffect(() => {
    const svg = sheet.current;
    if (!svg) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Plain, there is no scene to scroll through: the letter is written and the arm stands clear.
    const scripted = () => script(isStory() ? progress.get() : 1);
    let at = scripted().at;
    let mouse: Point | null = null;
    let steer = 0;
    let last = 0;
    let frame = 0;
    let shown = NaN;

    // How far out of its screen the arm is: its size, and how much of the bench is drawn under it.
    const stage = (out: number) => {
      if (out === shown) return;
      shown = out;
      const size = SMALL + (1 - SMALL) * ease(through(out, GROW));
      body.current?.setAttribute("transform", `translate(${(SHOULDER.x * (1 - size)).toFixed(2)} ${(SHOULDER.y * (1 - size)).toFixed(2)}) scale(${size.toFixed(4)})`);
      const fade = (el: Element | null, opacity: number) => {
        el?.setAttribute("opacity", opacity.toFixed(3));
        el?.setAttribute("visibility", opacity > 0 ? "visible" : "hidden");
      };
      fade(screen.current, 1 - through(out, FADE));
      const ruled = ease(through(out, RULE));
      axes.current?.querySelectorAll("path").forEach((line) => (line.style.strokeDashoffset = String(1 - ruled)));
      fade(axes.current, ruled > 0 ? 1 : 0);
      fade(scale.current, through(out, [RULE[0] + 0.24, RULE[1] + 0.1]));
      const swept = ease(through(out, SWEEP));
      far.current?.setAttribute("d", arc(SHOULDER.x, SHOULDER.y, FARTHEST * UNIT, -2, -2 + 106 * swept));
      near.current?.setAttribute("d", arc(SHOULDER.x, SHOULDER.y, NEAREST * UNIT, 0, 180 * swept));
      fade(far.current, swept > 0 ? 1 : 0);
      fade(near.current, swept > 0 ? 1 : 0);
      const noted = through(out, NOTE);
      fade(notes.current, noted);
      fade(carried.current, noted);
      if (readout.current) readout.current.style.opacity = noted.toFixed(3);
    };

    const draw = (ink: number, out: number) => {
      stage(out);
      const { t1, t2 } = solveIK(at[0], at[1]);
      const elbow = onSheet([L1 * Math.cos(t1 * RAD), L1 * Math.sin(t1 * RAD)]);
      const reach: Point = [
        L1 * Math.cos(t1 * RAD) + L2 * Math.cos((t1 + t2) * RAD),
        L1 * Math.sin(t1 * RAD) + L2 * Math.sin((t1 + t2) * RAD),
      ];
      const [x, y] = onSheet(reach);
      upper.current?.setAttribute("transform", `translate(${SHOULDER.x} ${SHOULDER.y}) rotate(${(-t1).toFixed(2)})`);
      fore.current?.setAttribute("transform", `translate(${L1 * UNIT} 0) rotate(${(-t2).toFixed(2)})`);
      first.current?.setAttribute("d", arc(SHOULDER.x, SHOULDER.y, 58, 0, t1));
      second.current?.setAttribute("d", arc(elbow[0], elbow[1], 40, t1, t1 + t2));
      const name = (el: SVGTextElement | null, cx: number, cy: number, r: number, angle: number) => {
        el?.setAttribute("x", (cx + r * Math.cos(angle * RAD)).toFixed(1));
        el?.setAttribute("y", (cy - r * Math.sin(angle * RAD) + 4).toFixed(1));
      };
      name(firstName.current, SHOULDER.x, SHOULDER.y, 76, t1 / 2);
      name(secondName.current, elbow[0], elbow[1], 58, t1 + t2 / 2);
      drops.current?.setAttribute("d", `M${SHOULDER.x} ${y.toFixed(1)}H${x.toFixed(1)}V${SHOULDER.y}`);
      tip.current?.setAttribute("cx", x.toFixed(1));
      tip.current?.setAttribute("cy", y.toFixed(1));
      if (trail.current) {
        trail.current.style.strokeDashoffset = String(1 - ink);
        trail.current.style.opacity = ink > 0 ? "1" : "0";
      }
      const values = [`${places(reach[0])} mm`, `${places(reach[1])} mm`, `${places(t1)}°`, `${places(t2)}°`];
      readout.current?.querySelectorAll("dd").forEach((cell, i) => (cell.textContent = values[i]));
    };

    const tick = (now: number) => {
      const step = Math.min(now - last, 50);
      last = now;
      const { at: goal, ink, out } = scripted();
      // The arm can't be steered until it is out of its screen. A remote comes before the mouse.
      const held = out < 1 ? null : (armRemote.get() ?? mouse);
      steer += ((held ? 1 : 0) - steer) * (1 - Math.exp(-step / 140));
      const want = held ? mix(goal, held, steer) : mix(goal, at, steer);
      const k = 1 - Math.exp(-step / 70);
      at = [at[0] + (want[0] - at[0]) * k, at[1] + (want[1] - at[1]) * k];
      const settled = (held ? steer > 0.998 : steer < 0.002) && Math.hypot(want[0] - at[0], want[1] - at[1]) < 0.05;
      if (settled) at = held ?? goal;
      armRemote.report(at);
      draw(ink, out);
      frame = settled ? 0 : requestAnimationFrame(tick);
    };
    const show = () => {
      const { at: goal, ink, out } = scripted();
      // With less motion asked for, the arm steps straight to where a remote puts it.
      if (reduced) at = (out < 1 ? null : armRemote.get()) ?? goal;
      armRemote.report(at);
      draw(ink, out);
    };
    const wake = () => {
      if (reduced) return show();
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || reduced) return;
      const box = svg.getBoundingClientRect();
      const x = (((e.clientX - box.left) / box.width) * VIEW.w - SHOULDER.x) / UNIT;
      const y = (SHOULDER.y - ((e.clientY - box.top) / box.height) * VIEW.h) / UNIT;
      mouse = [x, Math.max(y, FLOOR)];
      wake();
    };
    const onLeave = () => {
      mouse = null;
      wake();
    };

    show();
    const unsubscribe = progress.on("change", wake);
    const unhand = armRemote.on(wake);
    svg.addEventListener("pointermove", onMove);
    svg.addEventListener("pointerleave", onLeave);
    return () => {
      unsubscribe();
      unhand();
      svg.removeEventListener("pointermove", onMove);
      svg.removeEventListener("pointerleave", onLeave);
      cancelAnimationFrame(frame);
    };
  }, [progress]);

  const [restX, restY] = onSheet(AFTER);
  const rest = solveIK(...AFTER);

  return (
    <div className={cn("relative flex flex-col", className)}>
      <svg
        ref={sheet}
        viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
        role="img"
        aria-label="Drawing of a two-joint robotic arm that climbs out of a simulator window and writes the letter M, with its joint angles marked"
        className="block min-h-0 w-full flex-1 overflow-visible"
        fill="none"
        stroke="#fff"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* The bench, the two axes it is measured along, and how far the arm can and can't reach. */}
        <g ref={axes} strokeWidth={1.5} strokeOpacity={0.55}>
          <path pathLength={1} strokeDasharray="1 1" d={`M${SHOULDER.x} ${SHOULDER.y}H${VIEW.w - 12}`} />
          <path pathLength={1} strokeDasharray="1 1" d={`M${SHOULDER.x} ${SHOULDER.y}H28`} />
          <path pathLength={1} strokeDasharray="1 1" d={`M${SHOULDER.x} ${SHOULDER.y}V14`} />
        </g>
        <g strokeWidth={1.5} strokeOpacity={0.55} strokeDasharray="2 7">
          <path ref={far} d={arc(SHOULDER.x, SHOULDER.y, FARTHEST * UNIT, -2, 104)} />
          <path ref={near} d={arc(SHOULDER.x, SHOULDER.y, NEAREST * UNIT, 0, 180)} />
        </g>
        <g ref={scale}>
          <g strokeWidth={1.5} strokeOpacity={0.55}>
            {ticks.map((mm) => (
              <path key={mm} d={`M${SHOULDER.x + mm * UNIT} ${SHOULDER.y}v7M${SHOULDER.x} ${SHOULDER.y - mm * UNIT}h-7`} />
            ))}
          </g>
          <g className="font-mono" fill="#fff" fillOpacity={0.7} stroke="none" fontSize={11}>
            {ticks.map((mm) => (
              <text key={mm} x={SHOULDER.x + mm * UNIT} y={SHOULDER.y + 23} textAnchor="middle">
                {mm}
              </text>
            ))}
            {ticks.map((mm) => (
              <text key={mm} x={SHOULDER.x - 13} y={SHOULDER.y - mm * UNIT + 4} textAnchor="end">
                {mm}
              </text>
            ))}
            <text x={VIEW.w - 12} y={SHOULDER.y + 23} textAnchor="end">
              mm
            </text>
          </g>
        </g>

        {/* The screen the arm starts on: a window of its simulator, with a light to say it is running. */}
        <g ref={screen} opacity={0} visibility="hidden">
          <rect x={SCREEN.x} y={SCREEN.y} width={SCREEN.w} height={SCREEN.h} rx={9} fill="rgb(9 16 92 / 0.45)" />
          <path d={`M${SCREEN.x} ${SCREEN.y + SCREEN.bar}h${SCREEN.w}`} strokeWidth={1.5} />
          <path d={`M${SCREEN.x + 14} ${SHOULDER.y}H${SCREEN.x + SCREEN.w - 14}`} strokeWidth={1} strokeOpacity={0.5} />
          {[0, 1, 2].map((i) => (
            <circle key={i} cx={SCREEN.x + 14 + i * 10} cy={SCREEN.y + SCREEN.bar / 2} r={2.5} fill="#fff" stroke="none" />
          ))}
          <text
            className="font-mono"
            x={SCREEN.x + SCREEN.w - 24}
            y={SCREEN.y + SCREEN.bar / 2 + 3.5}
            textAnchor="end"
            fontSize={9.5}
            letterSpacing="0.14em"
            fill="#fff"
            stroke="none"
          >
            SIMULATOR
          </text>
          <circle className="running" cx={SCREEN.x + SCREEN.w - 13} cy={SCREEN.y + SCREEN.bar / 2} r={3} fill="var(--marigold)" stroke="none" />
        </g>

        {/* The letter, faint where it is planned. Where the gripper is, dropped onto each axis, and the two angles that put it there. */}
        <g ref={notes}>
          <path d={letter} strokeOpacity={0.4} strokeDasharray="1 8" />
          <path ref={drops} strokeWidth={1.5} strokeDasharray="5 6" strokeOpacity={0.7} d={`M${SHOULDER.x} ${restY}H${restX}V${SHOULDER.y}`} />
          <path ref={first} stroke="var(--marigold)" d={arc(SHOULDER.x, SHOULDER.y, 58, 0, rest.t1)} />
          <path ref={second} stroke="var(--marigold)" />
          <g className="font-mono" fill="var(--marigold)" stroke="none" fontSize={15} fontWeight={600} textAnchor="middle">
            <text ref={firstName}>θ₁</text>
            <text ref={secondName}>θ₂</text>
          </g>
        </g>
        {/* And solid where it is written. */}
        <path
          ref={trail}
          d={letter}
          pathLength={1}
          stroke="var(--marigold)"
          strokeWidth={7}
          strokeLinecap="butt"
          strokeDasharray="1 1"
          style={{ strokeDashoffset: 0 }}
        />

        {/* The arm itself, which is all of the drawing that changes size. */}
        <g ref={body}>
          <path d={`M${SHOULDER.x - 46} ${SHOULDER.y + 40}L${SHOULDER.x - 28} ${SHOULDER.y}H${SHOULDER.x + 28}L${SHOULDER.x + 46} ${SHOULDER.y + 40}Z`} fill="var(--blue)" />
          <g ref={upper} transform={`translate(${SHOULDER.x} ${SHOULDER.y}) rotate(${-rest.t1})`}>
            {/* Carried on past the elbow, the upper arm's line is what the second angle is measured from. */}
            <path ref={carried} d={`M${L1 * UNIT} 0h78`} strokeWidth={1.5} strokeDasharray="5 6" strokeOpacity={0.7} />
            <path d={`M0 -17L${L1 * UNIT} -12V12L0 17Z`} fill="var(--blue)" />
            <g ref={fore} transform={`translate(${L1 * UNIT} 0) rotate(${-rest.t2})`}>
              <path d={`M0 -12L${L2 * UNIT - 22} -7V7L0 12Z`} fill="var(--blue)" />
              <path d={`M${L2 * UNIT - 22} -12V12M${L2 * UNIT - 22} -10L${L2 * UNIT - 8} -16L${L2 * UNIT + 4} -8M${L2 * UNIT - 22} 10L${L2 * UNIT - 8} 16L${L2 * UNIT + 4} 8`} strokeWidth={3.5} />
              <circle r={13} fill="var(--marigold)" stroke="var(--ink)" />
              <circle r={3} fill="var(--ink)" stroke="none" />
            </g>
            <circle r={18} fill="var(--marigold)" stroke="var(--ink)" />
            <circle r={4} fill="var(--ink)" stroke="none" />
          </g>
          <circle ref={tip} cx={restX} cy={restY} r={5} fill="#fff" stroke="var(--ink)" strokeWidth={1.5} />
        </g>
      </svg>

      {/* A strip under a small drawing. Over a big one, a box in the corner the arm can't reach. */}
      <dl
        ref={readout}
        aria-hidden="true"
        className="label mt-3 grid flex-none grid-cols-[11fr_11fr_9fr_9fr] gap-x-2 normal-case tabular-nums max-sm:text-[min(0.72rem,2.9vw)] sm:absolute sm:top-0 sm:right-0 sm:mt-0 sm:grid-cols-[auto_auto] sm:gap-x-3 sm:gap-y-1 sm:border-2 sm:border-white/80 sm:bg-[var(--blue)] sm:px-3 sm:py-2"
      >
        {["x", "y", "θ₁", "θ₂"].map((name) => (
          <div key={name} className="flex gap-1.5 sm:contents">
            <dt className="text-[var(--marigold)]">{name}</dt>
            <dd className="whitespace-nowrap sm:min-w-[9ch] sm:text-right">&nbsp;</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
