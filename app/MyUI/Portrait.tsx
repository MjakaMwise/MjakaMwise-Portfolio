"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import depth from "@/app/assets/Mash001-depth.png";
import photo from "@/app/assets/Mash001.png";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

// How far the bust turns to face the pointer, and how far it drifts when left alone. Radians.
const TURN = { yaw: 0.24, pitch: 0.09 };
const DRIFT = { yaw: 0.1, pitch: 0.03 };
// Where the face is in the photo, as fractions of its width and height.
const FACE = { x: 0.45, y: 0.35 };
// Time without the pointer moving before the drift sets in, ms.
const REST = 1000;

const smoothstep = (t: number) => {
  const c = Math.min(Math.max(t, 0), 1);
  return c * c * (3 - 2 * c);
};

/** The portrait as a 3D bust that turns to face the pointer. Falls back to the plain photo. */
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
      const scene = await createPortraitScene(el, {
        photo: photo.src,
        depth: depth.src,
        aspect: photo.width / photo.height,
      });
      if (cancelled) return scene.dispose();

      let yaw = 0;
      let pitch = 0;
      const ahead = { yaw: 0, pitch: 0 };
      let aim = ahead;
      let moved = performance.now();
      let last = moved;
      let raf = 0;

      const onPointer = (e: PointerEvent) => {
        const box = frame.getBoundingClientRect();
        // tanh eases off with distance, so the far side of the page doesn't pin the bust sideways.
        aim = {
          yaw: TURN.yaw * Math.tanh((e.clientX - box.left - box.width * FACE.x) / box.height),
          pitch: TURN.pitch * Math.tanh((e.clientY - box.top - box.height * FACE.y) / box.height),
        };
        moved = performance.now();
      };
      // The mouse left the page, or a finger lifted: face forward again, which is the photo itself.
      const onLeave = () => {
        aim = ahead;
      };
      const onResize = () => scene.resize();
      const tick = (now: number) => {
        const ease = 1 - Math.exp(-Math.min(now - last, 50) / 160);
        last = now;
        // The drift shrinks the further the bust is already turned, so the two never add up past TURN.
        const idle = smoothstep((now - moved - REST) / 2000);
        const sway = (aimed: number, turn: number, drift: number, period: number) =>
          aimed + idle * drift * (1 - Math.abs(aimed) / turn) * Math.sin(now / period);
        yaw += (sway(aim.yaw, TURN.yaw, DRIFT.yaw, 1300) - yaw) * ease;
        pitch += (sway(aim.pitch, TURN.pitch, DRIFT.pitch, 1900) - pitch) * ease;
        scene.render(yaw, pitch);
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
    // No WebGL, or a file failed to load: the photo stays.
    start().catch(() => {});

    return () => {
      cancelled = true;
      stop();
    };
  }, []);

  return (
    <div className={className}>
      <Image
        src={photo}
        alt={`${site.name} winking with tongue out`}
        priority
        unoptimized
        className={cn("block w-full select-none", live && "opacity-0")}
        draggable={false}
      />
      {/* Bigger than the photo on three sides, in whole pixels so the two line up exactly. */}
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
