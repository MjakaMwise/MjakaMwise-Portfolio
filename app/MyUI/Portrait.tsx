"use client";
import { type MotionValue, useMotionValue, useMotionValueEvent } from "motion/react";
import Image, { type StaticImageData } from "next/image";
import { type FocusEvent, type RefObject, useEffect, useRef, useState } from "react";
import data from "@/app/assets/Mash001-dots.png";
import drawing from "@/app/assets/Mash001-dots.svg";
import { site } from "@/lib/site";
import { chapterTop, isStory } from "@/lib/story";
import { cn } from "@/lib/utils";

const still: StaticImageData = drawing;

// How far the bust turns to face the pointer, and how far it sways when left alone. Radians.
const TURN = { yaw: 0.26, pitch: 0.1 };
const SWAY = { yaw: 0.1, pitch: 0.03 };
// Where the face is in the picture, as fractions of its width and height.
const FACE = { x: 0.45, y: 0.35 };
// Time without the pointer moving before the sway sets in, and before rings start up by themselves. ms.
const REST = 1000;
const QUIET = 2500;
// A pointer crossing the picture leaves rings behind: one for every stretch this long, as a fraction
// of the picture's width, at least this many ms apart.
const WAKE = { stretch: 0.12, gap: 240, strength: 0.5 };
// Seconds for the dots to start breathing once they come alive.
const WARM_UP = 1.2;
// The bust comes apart with the scroll, which arrives in jolts. It follows this far behind, ms.
const FOLLOW = 110;

const smoothstep = (t: number) => {
  const c = Math.min(Math.max(t, 0), 1);
  return c * c * (3 - 2 * c);
};

export type PortraitHandle = {
  picture: RefObject<HTMLImageElement | null>;
  canvas: RefObject<HTMLCanvasElement | null>;
  /** Whether the live dots have taken over from the still picture. */
  live: boolean;
  /** How far apart the bust is on screen right now, from 0 to 1. Follows what was asked for. */
  shown: MotionValue<number>;
};

/**
 * The portrait as a bust made of dots. They breathe, rings run through them, they give way under
 * the pointer, and the bust turns to face it. Falls back to the same dots holding still.
 *
 * It is drawn in two parts, which the caller places: the picture, where the bust stands, and a
 * canvas that takes the picture in. As a story, `apart` takes the bust to pieces: at 0 it is whole,
 * and at 1 its dots have spread over the canvas and covered it in ink.
 */
export function usePortrait(apart?: MotionValue<number>): PortraitHandle {
  const picture = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);
  const shown = useMotionValue(0);

  // Until the dots are live there is nothing to ease, so what's shown is what's asked for.
  useEffect(() => {
    if (!apart || live) return;
    const follow = (value: number) => shown.set(isStory() ? value : 0);
    follow(apart.get());
    return apart.on("change", follow);
  }, [apart, live, shown]);

  useEffect(() => {
    const el = canvas.current;
    const frame = picture.current;
    if (!el || !frame || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cancelled = false;
    let stop = () => {};

    const start = async () => {
      // Without WebGL there is no use fetching three.js, which is big and complains when it finds none.
      if (!el.getContext("webgl2", { antialias: false, depth: false, stencil: false })) return;
      const { createPortraitScene } = await import("./portrait-scene");
      if (cancelled) return;
      const scene = await createPortraitScene(el, frame, { dots: data.src, aspect: still.width / still.height });
      if (cancelled) return scene.dispose();

      let yaw = 0;
      let pitch = 0;
      const ahead = { yaw: 0, pitch: 0 };
      let aim = ahead;
      // Where the pointer is, in fractions across and down the picture, and how hard it presses.
      let at = FACE;
      let pressing = 0;
      let press = 0;
      let wake = { ...FACE, when: 0 };
      // Seconds the dots have been alive. It stops while they are off screen.
      let time = 0;
      let nextRing = 4;
      let moved = performance.now();
      let last = moved;
      let raf = 0;
      const asked = () => (apart && isStory() ? Math.min(Math.max(apart.get(), 0), 1) : 0);
      let spread = asked();
      let drawn = -1;

      const onPointer = (e: PointerEvent) => {
        const box = frame.getBoundingClientRect();
        const now = performance.now();
        at = { x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height };
        // tanh eases off with distance, so the far side of the page doesn't pin the bust sideways.
        aim = {
          yaw: TURN.yaw * Math.tanh(((at.x - FACE.x) * box.width) / box.height),
          pitch: TURN.pitch * Math.tanh(at.y - FACE.y),
        };
        pressing = 1;
        moved = now;

        const over = at.x > 0 && at.x < 1 && at.y > 0 && at.y < 1;
        const travelled = Math.hypot(at.x - wake.x, ((at.y - wake.y) * box.height) / box.width);
        if (over && e.type === "pointerdown") {
          scene.ripple(at.x, at.y, 1, time);
          wake = { ...at, when: now };
        } else if (over && travelled > WAKE.stretch && now - wake.when > WAKE.gap) {
          scene.ripple(at.x, at.y, WAKE.strength, time);
          wake = { ...at, when: now };
        }
      };
      // The mouse left the page, or a finger lifted: let go, and face forward again.
      const onLeave = () => {
        aim = ahead;
        pressing = 0;
      };
      const onResize = () => scene.resize();
      const tick = (now: number) => {
        const step = Math.min(now - last, 50);
        last = now;
        time += step / 1000;

        // The sway shrinks the further the bust is already turned, so the two never add up past TURN.
        const idle = smoothstep((now - moved - REST) / 2000);
        const sway = (aimed: number, turn: number, drift: number, period: number) =>
          aimed + idle * drift * (1 - Math.abs(aimed) / turn) * Math.sin(now / period);
        const ease = 1 - Math.exp(-step / 160);
        yaw += (sway(aim.yaw, TURN.yaw, SWAY.yaw, 1300) - yaw) * ease;
        pitch += (sway(aim.pitch, TURN.pitch, SWAY.pitch, 1900) - pitch) * ease;

        press += (pressing - press) * (1 - Math.exp(-step / 120));
        scene.press(at.x, at.y, press);

        // Left alone, a ring sets off from somewhere on the bust every few seconds.
        if (time > nextRing) {
          if (now - moved > QUIET) scene.ripple(0.2 + 0.6 * Math.random(), 0.15 + 0.75 * Math.random(), 0.8, time);
          nextRing = time + 3.5 + 2.5 * Math.random();
        }

        const target = asked();
        spread += (target - spread) * (1 - Math.exp(-step / FOLLOW));
        if (Math.abs(target - spread) < 0.0005) spread = target;
        shown.set(spread);
        // Once the ink has covered the canvas, each frame is the same as the last.
        if (spread < 1 || drawn < 1) scene.render({ yaw, pitch, time, life: smoothstep(time / WARM_UP), apart: spread });
        drawn = spread;
        raf = requestAnimationFrame(tick);
      };
      const watcher = new IntersectionObserver(([entry]) => {
        cancelAnimationFrame(raf);
        if (!entry.isIntersecting) return;
        // Coming back into view, the bust is as the scroll has it, with no catching up to do.
        spread = asked();
        last = performance.now();
        raf = requestAnimationFrame(tick);
      });
      const sizer = new ResizeObserver(onResize);
      const onLost = () => {
        stop();
        setLive(false);
      };

      stop = () => {
        stop = () => {};
        cancelAnimationFrame(raf);
        watcher.disconnect();
        sizer.disconnect();
        window.removeEventListener("pointermove", onPointer);
        window.removeEventListener("pointerdown", onPointer);
        window.removeEventListener("resize", onResize);
        document.documentElement.removeEventListener("pointerleave", onLeave);
        el.removeEventListener("webglcontextlost", onLost);
        scene.dispose();
      };
      // The dots wake with a ring from the face. Until it sets off, they are the still picture exactly.
      scene.ripple(FACE.x, FACE.y, 1.2, 0.4);
      raf = requestAnimationFrame(tick);
      watcher.observe(el);
      sizer.observe(el);
      sizer.observe(frame);
      window.addEventListener("pointermove", onPointer, { passive: true });
      window.addEventListener("pointerdown", onPointer, { passive: true });
      window.addEventListener("resize", onResize);
      document.documentElement.addEventListener("pointerleave", onLeave);
      el.addEventListener("webglcontextlost", onLost);
      setLive(true);
    };
    // No WebGL, or a file failed to load: the still picture stays.
    start().catch(() => {});

    return () => {
      cancelled = true;
      stop();
    };
  }, [apart, shown]);

  return { picture, canvas, live, shown };
}

/**
 * For what lies under the canvas, which the ink hides once the bust is more than half apart. Says
 * whether it is hidden, when it shouldn't be clicked, and gives a handler for its onFocus: if the
 * keyboard goes there all the same, the page scrolls to where the scene shows it.
 */
export function useCovered({ shown }: PortraitHandle, apart: MotionValue<number>) {
  const [covered, setCovered] = useState(false);
  useMotionValueEvent(shown, "change", (value) => setCovered(value > 0.5));
  // This goes by the scroll and not by what is drawn, because off screen nothing is being drawn.
  const uncover = (e: FocusEvent<HTMLElement>) => {
    if (isStory() && apart.get() > 0.5) window.scrollTo({ top: chapterTop(e.currentTarget), behavior: "smooth" });
  };
  return { covered, uncover };
}

/** Where the bust stands, and the still picture of it. Pass `decorative` when the page has shown it already. */
export function PortraitPicture({
  portrait,
  decorative,
  className,
}: {
  portrait: PortraitHandle;
  decorative?: boolean;
  className?: string;
}) {
  return (
    <Image
      ref={portrait.picture}
      src={still}
      alt={decorative ? "" : `${site.name} winking with tongue out, drawn in dots`}
      priority={!decorative}
      unoptimized
      className={cn("block w-full select-none", portrait.live && "opacity-0", className)}
      draggable={false}
    />
  );
}

/** What the live dots are drawn on. Give it a box that takes in the picture, and all the dots may spread over. */
export function PortraitCanvas({ portrait, className }: { portrait: PortraitHandle; className?: string }) {
  return (
    <canvas
      ref={portrait.canvas}
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 size-full", !portrait.live && "invisible", className)}
    />
  );
}
