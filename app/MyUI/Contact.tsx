"use client";
import { motion, useScroll, useTransform } from "motion/react";
import { type CSSProperties, useRef } from "react";
import { links, site } from "@/lib/site";
import { cn } from "@/lib/utils";
import { PortraitCanvas, PortraitPicture, useCovered, usePortrait } from "./Portrait";
import { RobotArm } from "./RobotArm";

const channels = [
  { label: "Email", href: links.email && `mailto:${links.email}` },
  { label: "WhatsApp", href: links.whatsapp },
  { label: "LinkedIn", href: links.linkedin },
  { label: "Instagram", href: links.instagram },
  { label: "GitHub", href: links.github },
].filter((c) => c.href);

// How far through the scene's scroll the portrait is back together.
const WHOLE = 0.7;

/**
 * The closing scene, and the opening one run backwards: it arrives as a page of ink, which breaks
 * into dots that fly back together as the portrait. Plain, it is the foot of the page.
 */
export function Contact() {
  const scene = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: scene, offset: ["start start", "end end"] });
  const apart = useTransform(scrollYProgress, [0.04, WHOLE], [1, 0]);
  const portrait = usePortrait(apart);
  const { shown, live } = portrait;
  const { covered, uncover } = useCovered(portrait, apart);
  // As on the cover: a sheet of ink for when the dots have run together, or aren't there to do it.
  const ink = useTransform(shown, (value) => (live ? (value >= 0.99 ? 1 : 0) : Math.min(Math.max(value * 2 - 0.5, 0), 1)));

  return (
    <footer ref={scene} data-scene className="relative story:h-[210vh]">
      <div className="relative overflow-hidden bg-[var(--marigold)] story:sticky story:top-0 story:h-screen">
        {/* As a story it arrives as ink, which is the colour of what came before. Plain, it needs an edge. */}
        <div className="halftone story:hidden" style={{ "--dot": "var(--ink)" } as CSSProperties} />
        <div
          id="contact"
          data-at="1"
          onFocus={uncover}
          className={cn("wrap cover scroll-mt-16", covered && "story:pointer-events-none")}
        >
          <div className="relative z-10 self-center pb-4 lg:pb-16">
            <h2 className="display max-w-[11ch] text-[min(clamp(2.75rem,7.6vw,7rem),(100vw-2.5rem)/7.7)]">Let’s build something</h2>
            <p className="mt-6 max-w-[36ch] text-xl leading-snug font-medium text-pretty sm:text-2xl">
              Got a project, a question or a robot that won’t behave? Come and say hello.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {channels.map((c, i) => (
                <a key={c.label} href={c.href} className={i === 0 ? "btn btn-solid" : "btn btn-line"}>
                  {c.label}
                </a>
              ))}
            </div>
            <p className="label mt-8 max-w-[34ch] leading-relaxed">
              {site.name}, also known as {site.handle}. {site.location}.
            </p>
          </div>
          <div className="cover-cell">
            <div className="cover-visual">
              <RobotArm className="absolute inset-0 h-full w-full overflow-visible" />
              <div className="absolute right-0 bottom-0 w-[61%]">
                <PortraitPicture portrait={portrait} decorative />
              </div>
            </div>
          </div>
        </div>
        <PortraitCanvas portrait={portrait} className="z-20" />
        <motion.div style={{ opacity: ink }} className="pointer-events-none absolute inset-0 z-20 bg-[var(--ink)] plain:hidden" />
      </div>
    </footer>
  );
}
