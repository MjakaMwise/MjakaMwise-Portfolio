"use client";
import { useScroll, useSpring } from "motion/react";
import { useRef } from "react";
import { links, projects } from "@/lib/site";
import { ActHeading } from "./ActHeading";
import { Blueprint } from "./Blueprint";
import { ProjectText } from "./ProjectText";

const arm = projects.find((p) => p.act === "robot")!;

/**
 * The robot. As a story the drawing holds still on its sheet while the scroll brings the arm out of
 * its simulator's window, then works it.
 */
export function ActRobot() {
  const scene = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: scene, offset: ["start start", "end end"] });
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 28, restDelta: 0.0005 });

  return (
    <div id="robot" className="on-dark scroll-mt-16 bg-[var(--blue)] text-white">
      <ActHeading act="robot" tone="blue" />
      <div ref={scene} data-scene className="relative story:h-[300vh]">
        <div className="sheet story:sticky story:top-0 story:h-screen story:overflow-hidden">
          <div
            id={arm.id}
            data-at="0"
            className="wrap grid scroll-mt-28 items-center gap-x-14 gap-y-6 py-14 story:h-svh story:grid-rows-[minmax(0,1fr)_auto] story:pt-20 story:pb-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] story:lg:grid-rows-1 story:lg:pt-24 story:lg:pb-10"
          >
            <Blueprint progress={progress} className="mx-auto aspect-[560/480] w-full max-w-[44rem] story:aspect-auto story:h-full story:max-h-[min(100%,36rem)] lg:order-2 story:lg:max-h-[min(100%,40rem)]" />
            <div>
              <ProjectText project={arm} dark />
              <p className="label mt-6 hidden text-white/70 [@media(hover:hover)]:block">Move your mouse over the drawing to steer it</p>
            </div>
          </div>
        </div>
      </div>
      <p className="wrap py-20 text-xl leading-relaxed sm:py-24 sm:text-2xl sm:leading-relaxed">
        <span className="block max-w-[44ch]">
          There’s more, including a{" "}
          <a className="link font-semibold" href="https://github.com/MjakaMwise/Hand-Gesture-Mouse-Controller">
            mouse you control with hand gestures
          </a>
          . Everything public is on{" "}
          <a className="link font-semibold" href={links.github}>
            my GitHub
          </a>
          .
        </span>
      </p>
    </div>
  );
}
