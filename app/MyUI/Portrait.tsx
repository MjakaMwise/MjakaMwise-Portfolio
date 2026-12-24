"use client";
import Image, { type StaticImageData } from "next/image";
import { useEffect, useRef, useState } from "react";
import data from "@/app/assets/Mash001-dots.png";
import drawing from "@/app/assets/Mash001-dots.svg";
import { site } from "@/lib/site";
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

const smoothstep = (t: number) => {
  const c = Math.min(Math.max(t, 0), 1);
  return c * c * (3 - 2 * c);
};

/**
 * The portrait as a bust made of dots. They breathe, rings run through them, they give way under
 * the pointer, and the bust turns to face it. Falls back to the same dots holding still.
 */
export function Portrait({ className }: { className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const el = canvas.current;
    const frame = el?.parentElement;
    if (!el || !frame || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cancelled = false;
    let stop = () => {};

    const start = async () => {
      // Without WebGL there is no use fetching three.js, which is big and complains when it finds none.
      if (!el.getContext("webgl2", { antialias: true })) return;
      const { createPortraitScene } = await import("./portrait-scene");
      if (cancelled) return;
      const scene = await createPortraitScene(el, { dots: data.src, aspect: still.width / still.height });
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

        scene.render({ yaw, pitch, time, life: smoothstep(time / WARM_UP) });
        raf = requestAnimationFrame(tick);
      };
      const watcher = new IntersectionObserver(([entry]) => {
        cancelAnimationFrame(raf);
        if (entry.isIntersecting) raf = requestAnimationFrame(tick);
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
      watcher.observe(frame);
      sizer.observe(el);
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
  }, []);

  return (
    <div className={className}>
      <Image
        src={still}
        alt={`${site.name} winking with tongue out, drawn in dots`}
        priority
        unoptimized
        className={cn("block w-full select-none", live && "opacity-0")}
        draggable={false}
      />
      {/* Bigger than the picture on three sides, in whole pixels so the two line up exactly. */}
      <canvas
        ref={canvas}
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute top-[-64px] left-[-112px] h-[calc(100%+64px)] w-[calc(100%+224px)]",
          !live && "invisible",
        )}
      />
    </div>
  );
}
