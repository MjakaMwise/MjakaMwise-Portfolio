"use client";
import type { MotionValue } from "motion/react";
import { useEffect, useRef } from "react";
import { type Mood, type Shape, type View, VIEW, drawRoom } from "@/lib/room";
import { isStory } from "@/lib/story";
import { cn } from "@/lib/utils";

const RAD = Math.PI / 180;
// The scene's scroll runs from 0 to 1. Over this stretch of it the plan stands up into a room,
const RISE = [0.05, 0.34];
// with the viewer coming down from overhead to this height, and round by this much. Degrees.
const PITCH = 38;
const YAW = 37;
// The plan is drawn this much bigger than the room, to fill the same space.
const PLAN = 1.26;
// From there to the end of the scene they carry on round by this much more,
const DRIFT = 13;
// and a mouse over the drawing can lean them this far either way.
const LEAN = 5;
// Turns a second, once the fan is up to speed.
const FAN = 0.85;
// How quickly the room does as it is asked: each is the time to get most of the way, ms.
const PACE = { curtains: 280, lights: 240, fan: 650, lean: 180 };

/** What has been asked of the room. */
export type Asked = { curtains: boolean; fan: boolean; dark: boolean };

const clamp = (t: number) => Math.min(Math.max(t, 0), 1);
const smooth = (t: number) => clamp(t) * clamp(t) * (3 - 2 * clamp(t));

function viewAt(progress: number, lean = 0): View {
  const stood = smooth((progress - RISE[0]) / (RISE[1] - RISE[0]));
  const on = clamp((progress - RISE[1]) / (1 - RISE[1]));
  return {
    yaw: (stood * YAW + on * DRIFT + stood * lean * LEAN) * RAD,
    pitch: (90 - stood * (90 - PITCH)) * RAD,
    rise: stood,
    zoom: PLAN + (1 - PLAN) * stood,
  };
}

const still: Mood = { curtains: 0, fan: 0.35, lights: 1 };

/**
 * The smart home's living room as a drawing that works. The scene's scroll stands it up from a
 * flat plan, and it does what it is asked: draws its curtains, spins its fan, puts out its lights.
 */
export function Room({
  progress,
  asked,
  className,
  ...rest
}: {
  progress: MotionValue<number>;
  asked: Asked;
  className?: string;
  "data-off"?: boolean;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const wanted = useRef(asked);
  const wake = useRef(() => {});

  useEffect(() => {
    wanted.current = asked;
    wake.current();
  }, [asked]);

  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const paths = Array.from(el.querySelectorAll("path"));
    const goal = () => ({ curtains: wanted.current.curtains ? 1 : 0, lights: wanted.current.dark ? 0 : 1, fan: wanted.current.fan ? 1 : 0 });
    const mood: Mood = { ...still, curtains: goal().curtains, lights: goal().lights };
    let speed = goal().fan;
    let lean = 0;
    let leaning = 0;
    let shown = NaN;
    let seen = false;
    let last = 0;
    let frame = 0;

    // Most frames move only the fan, so only what has changed is written.
    let drawn: Shape[] = [];
    const draw = () => {
      const shapes = drawRoom(viewAt(progress.get(), lean), mood);
      shapes.forEach(({ d, fill, stroke }, i) => {
        const was = drawn[i];
        if (d !== was?.d) paths[i].setAttribute("d", d);
        if (fill !== was?.fill) paths[i].setAttribute("fill", fill);
        if (stroke !== was?.stroke) paths[i].setAttribute("stroke", stroke);
      });
      drawn = shapes;
    };
    const tick = (now: number) => {
      const step = Math.min(now - last, 50);
      last = now;
      const want = goal();
      const toward = (value: number, target: number, pace: number) => {
        const next = value + (target - value) * (1 - Math.exp(-step / pace));
        return Math.abs(target - next) < 0.002 ? target : next;
      };
      mood.curtains = toward(mood.curtains, want.curtains, PACE.curtains);
      mood.lights = toward(mood.lights, want.lights, PACE.lights);
      speed = toward(speed, want.fan, PACE.fan);
      lean = toward(lean, leaning, PACE.lean);
      mood.fan = (mood.fan + (speed * FAN * 2 * Math.PI * step) / 1000) % (2 * Math.PI);
      const at = progress.get();
      const settled = at === shown && !speed && lean === leaning && mood.curtains === want.curtains && mood.lights === want.lights;
      shown = at;
      draw();
      frame = settled ? 0 : requestAnimationFrame(tick);
    };
    // Plain, the drawing isn't shown, and off screen there is nobody to draw it for.
    const start = () => {
      if (frame || !seen || !isStory()) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    const watcher = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      if (seen) return start();
      cancelAnimationFrame(frame);
      frame = 0;
    });
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const box = el.getBoundingClientRect();
      leaning = clamp((e.clientX - box.left) / box.width) * 2 - 1;
      start();
    };
    const onLeave = () => {
      leaning = 0;
      start();
    };

    wake.current = start;
    draw();
    watcher.observe(el);
    const unsubscribe = progress.on("change", start);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      wake.current = () => {};
      unsubscribe();
      watcher.disconnect();
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      cancelAnimationFrame(frame);
    };
  }, [progress]);

  return (
    <svg
      ref={svg}
      viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
      role="img"
      aria-label="Drawing of a living room with a sofa under a window, a ceiling fan and a lamp. It rises from a flat floor plan, then draws its curtains, spins its fan and goes dark."
      className={cn("block", className)}
      strokeLinejoin="round"
      strokeLinecap="round"
      {...rest}
    >
      {drawRoom(viewAt(0), still).map(({ d, fill, stroke, width }, i) => (
        <path key={i} d={d} fill={fill} stroke={stroke} strokeWidth={width} />
      ))}
    </svg>
  );
}
