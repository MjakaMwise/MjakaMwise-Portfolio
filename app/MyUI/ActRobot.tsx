"use client";
import { useMotionValueEvent, useScroll, useSpring } from "motion/react";
import { useRef, useState } from "react";
import { projects } from "@/lib/site";
import { ActHeading } from "./ActHeading";
import { Blueprint } from "./Blueprint";
import { ProjectText } from "./ProjectText";
import { Remote } from "./Remote";

const arm = projects.find((p) => p.act === "robot")!;
// The arm can be taken over between these shares of the scene's scroll: once it is out of its
// simulator, and until the scene is about to leave.
const HANDS_ON = [0.24, 0.985];

/**
 * The robot. As a story the drawing holds still on its sheet while the scroll brings the arm out of
 * its simulator's window, then works it.
 */
export function ActRobot() {
  const scene = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: scene, offset: ["start start", "end end"] });
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 28, restDelta: 0.0005 });
  // Plain, there is no scene, and the arm is always there to be moved.
  const [reached, setReached] = useState(false);
  useMotionValueEvent(scrollYProgress, "change", (value) => setReached(value >= HANDS_ON[0] && value <= HANDS_ON[1]));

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
              <ProjectText project={arm} dark className="arm-words" />
              <Remote kind="arm" on={reached} className="mt-6 story:max-sm:mt-3" />
              <p className="label mt-4 hidden text-white/70 [@media(hover:hover)]:block story:[@media(max-height:760px)]:hidden">Or move your mouse over the drawing</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
