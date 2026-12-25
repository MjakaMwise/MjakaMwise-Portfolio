"use client";
import { useScroll } from "motion/react";
import { type CSSProperties, useEffect, useRef } from "react";
import { isStory, onStoryChange } from "@/lib/story";
import { cn } from "@/lib/utils";

// Rows of dots in the band. The CSS draws this many.
const ROWS = 8;
// How the dots thin out along the band is a power curve: this late as the band comes into the
// window, and this early by the time it leaves.
const LATE = 3.2;
const EARLY = 0.45;

/**
 * A band of dots between one colour and the next. `dot` is the colour that is ending, drawn over
 * the one that is starting; with `up` it is the other way about. As a story the dots change size
 * as the band crosses the window, so the new colour eats into the old as you scroll. Plain, they
 * thin out evenly and hold still.
 */
export function Halftone({ dot, up, className }: { dot: string; up?: boolean; className?: string }) {
  const band = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: band, offset: ["start end", "end start"] });

  useEffect(() => {
    const el = band.current;
    if (!el) return;
    const set = () => {
      const story = isStory();
      const crossed = up ? 1 - scrollYProgress.get() : scrollYProgress.get();
      const power = LATE * (EARLY / LATE) ** crossed;
      for (let row = 0; row < ROWS; row++) {
        if (story) el.style.setProperty(`--s${row}`, (1 - (row / ROWS) ** power).toFixed(3));
        else el.style.removeProperty(`--s${row}`);
      }
    };
    set();
    const stops = [scrollYProgress.on("change", set), onStoryChange(set)];
    return () => stops.forEach((stop) => stop());
  }, [scrollYProgress, up]);

  return <div ref={band} aria-hidden="true" className={cn("halftone", up && "halftone-up", className)} style={{ "--dot": dot } as CSSProperties} />;
}
