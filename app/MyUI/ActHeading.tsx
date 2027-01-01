"use client";
import { motion, useScroll, useSpring, useTransform } from "motion/react";
import { type CSSProperties, type ReactNode, useRef } from "react";
import { type Act, actOrder, acts } from "@/lib/site";
import { cn } from "@/lib/utils";

// The last phrase starts on the second line and finishes on the third.
const [opening, ...closing] = acts.robot.phrase.split(" ");

const tones = {
  light: { dim: "text-[var(--ink)]/20", lit: "text-[var(--ink)]", marker: "var(--marigold)", lead: "" },
  marigold: { dim: "text-[var(--ink)]/25", lit: "text-[var(--ink)]", marker: "#fff", lead: "" },
  blue: { dim: "text-white/35", lit: "text-white", marker: "var(--ink)", lead: "text-white/90" },
};

/**
 * Opens an act of the work. The cover's line comes round again, set as three lines with all but
 * this act's phrase dimmed, and a stroke of marker runs under that phrase as the heading scrolls
 * up the window.
 */
export function ActHeading({ act, tone = "light" }: { act: Act; tone?: keyof typeof tones }) {
  const box = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: box, offset: ["start 0.85", "start 0.3"] });
  const eased = useSpring(scrollYProgress, { stiffness: 160, damping: 30 });
  const draw = useTransform(eased, (value) => `${Math.round(value * 1000) / 10}%`);
  const { dim, lit, marker, lead } = tones[tone];

  const phrase = (id: Act, words: ReactNode) =>
    id === act ? (
      <motion.span className={cn("marker", lit)} style={{ "--draw": draw, "--marker": marker } as CSSProperties}>
        {words}
      </motion.span>
    ) : (
      words
    );

  return (
    <div ref={box} className="wrap act-heading pt-24 pb-14 sm:pt-32 sm:pb-20">
      <p className="label">
        {String(actOrder.indexOf(act) + 1).padStart(2, "0")} / {String(actOrder.length).padStart(2, "0")}
      </p>
      {/* Read out, the heading is the act's name. The line is there to be looked at. */}
      <h2 aria-label={acts[act].title} className={cn("display mt-5", dim)}>
        <span aria-hidden="true">
          <span className="block whitespace-nowrap">I build {phrase("web", acts.web.phrase)},</span>
          <span className="block whitespace-nowrap">
            {phrase("space", acts.space.phrase)} and {phrase("robot", opening)}
          </span>
          <span className="block whitespace-nowrap">{phrase("robot", closing.join(" "))}.</span>
        </span>
      </h2>
      <p className={cn("mt-8 max-w-[48ch] text-xl leading-relaxed text-pretty sm:text-2xl sm:leading-relaxed", lead)}>
        {acts[act].lead}
      </p>
    </div>
  );
}
