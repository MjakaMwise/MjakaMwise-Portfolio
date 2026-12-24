"use client";
import { motion, useScroll, useSpring, useTransform } from "motion/react";
import Image from "next/image";
import { useRef } from "react";
import { projects } from "@/lib/site";
import { ActHeading } from "./ActHeading";
import { ProjectText } from "./ProjectText";

const room = projects.find((p) => p.act === "space")!;
// How a tap on the phone reaches the room.
const route = ["Phone", "Firebase", "3D scene"];

/** The 3D scene. Its picture comes in turned away, and swings round to face you as it reaches the middle of the window. */
export function ActSpace() {
  const box = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: box, offset: ["start end", "center center"] });
  const eased = useSpring(scrollYProgress, { stiffness: 120, damping: 26 });
  const rotateY = useTransform(eased, [0, 1], [-38, 0]);
  const rotateX = useTransform(eased, [0, 1], [18, 0]);
  const scale = useTransform(eased, [0, 1], [0.8, 1]);

  return (
    <div id="space" className="scroll-mt-16 overflow-x-clip">
      <ActHeading act="space" />
      <div
        ref={box}
        id={room.id}
        className="wrap grid scroll-mt-28 items-center gap-x-16 gap-y-10 pb-24 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:pb-36"
      >
        <div className="pr-3 [perspective:1400px]">
          <motion.div
            data-scrub
            style={{ rotateX, rotateY, scale }}
            className="relative aspect-[16/10] overflow-hidden rounded-xl border-2 border-[var(--ink)] shadow-[0.75rem_0.75rem_0_var(--blue)]"
          >
            <Image src={room.image} alt={room.alt} fill sizes="(min-width: 1024px) 720px, 100vw" className="object-cover" />
          </motion.div>
        </div>
        <div>
          <ProjectText project={room} />
          <ol aria-label="How a tap reaches the room" className="label mt-9 flex max-w-md items-center gap-3">
            {route.flatMap((stop, i) => [
              i > 0 && <li key={`${stop}-wire`} aria-hidden="true" className="wire" />,
              <li key={stop} className="rounded-full border-2 border-[var(--ink)] px-3 py-1.5 whitespace-nowrap">
                {stop}
              </li>,
            ])}
          </ol>
        </div>
      </div>
    </div>
  );
}
