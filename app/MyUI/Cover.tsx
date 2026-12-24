"use client";
import { type MotionValue, motion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import { acts, origin, site } from "@/lib/site";
import { cn } from "@/lib/utils";
import { PortraitCanvas, PortraitPicture, useCovered, usePortrait } from "./Portrait";
import { RobotArm } from "./RobotArm";

// The scene's scroll runs from 0 to 1, and these are its beats.
const APART = [0.05, 0.6]; // the portrait comes apart, and its dots cover the page in ink
const WORDS = [0.6, 0.82]; // on the ink, the statement lights up a word at a time
const STORY = [0.8, 0.92]; // then the paragraph under it

// The statement's lines as words, each numbered by its place in the whole.
const lines = origin.statement.map((line) => line.split(" "));
const count = lines.flat().length;
const places = lines.map((line, i) => line.map((_, j) => lines.slice(0, i).flat().length + j));

function Word({ progress, index, children }: { progress: MotionValue<number>; index: number; children: string }) {
  const span = (WORDS[1] - WORDS[0]) / count;
  const from = WORDS[0] + index * span;
  const opacity = useTransform(progress, [from, from + span], [0.14, 1]);
  return (
    <motion.span data-scrub style={{ opacity }}>
      {children}
    </motion.span>
  );
}

/**
 * The opening scene. It starts as the cover: the name, the arm and the portrait. Scrolling takes
 * the portrait apart, and its dots spread and grow until the page is ink. What I do it for is
 * written on that. Plain, the two halves simply follow one another.
 */
export function Cover() {
  const scene = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: scene, offset: ["start start", "end end"] });
  const apart = useTransform(scrollYProgress, APART, [0, 1]);
  const portrait = usePortrait(apart);
  const { shown, live } = portrait;

  const { covered, uncover } = useCovered(portrait, apart);

  // The dots do the covering. This sheet of ink only takes over once they have run together,
  // unless there are no live dots, when it has to do the whole job by fading in.
  const ink = useTransform(shown, (value) => (live ? (value >= 0.99 ? 1 : 0) : Math.min(Math.max(value * 2 - 0.5, 0), 1)));
  const statement = useTransform(shown, [0.85, 0.99], [0, 1]);
  const cue = useTransform(scrollYProgress, [0, 0.03], [1, 0]);
  const story = useTransform(scrollYProgress, STORY, [0, 1]);
  const rise = useTransform(story, [0, 1], [16, 0]);

  return (
    <section ref={scene} data-scene className="relative story:h-[300vh]">
      <div className="relative bg-[var(--marigold)] story:sticky story:top-0 story:h-screen story:overflow-hidden">
        <div
          id="top"
          data-at="0"
          onFocus={uncover}
          className={cn("relative overflow-hidden story:h-full", covered && "story:pointer-events-none")}
        >
          <div className="wrap cover">
            <div className="relative z-10 self-center lg:pb-16">
              <h1 className="display text-[clamp(3.1rem,8.4vw,7.75rem)]">
                Marshall
                <br />
                Israel
              </h1>
              <p className="mt-6 max-w-[34ch] text-xl leading-snug font-medium text-pretty sm:text-2xl">
                {site.role} in Nairobi. I build {acts.web.phrase}, {acts.space.phrase} and {acts.robot.phrase}.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a href="#work" className="btn btn-solid">See my work</a>
                <a href="#contact" className="btn btn-line">Get in touch</a>
              </div>
            </div>
            <div className="cover-cell">
              <div className="cover-visual">
                <RobotArm className="absolute inset-0 h-full w-full overflow-visible" />
                <div className="absolute right-0 bottom-0 w-[61%]">
                  <PortraitPicture portrait={portrait} />
                </div>
              </div>
            </div>
          </div>
          {/* Over the whole cover, words included: that is how far the dots spread. */}
          <PortraitCanvas portrait={portrait} className="z-20" />
          <motion.p
            data-scrub
            style={{ opacity: cue }}
            className="label absolute bottom-7 left-[max(1.25rem,calc(50%-40rem))] z-10 hidden items-center gap-3 plain:hidden lg:flex"
          >
            <span className="scroll-cue" aria-hidden="true" />
            Scroll
          </motion.p>
        </div>

        <div
          id="story"
          data-at="0.92"
          className={cn("relative z-30 text-white story:absolute story:inset-0", !covered && "story:pointer-events-none")}
        >
          <motion.div data-scrub style={{ opacity: ink }} className="absolute inset-0 bg-[var(--ink)]" />
          <motion.div
            data-scrub
            style={{ opacity: statement }}
            className="wrap statement relative flex flex-col justify-center py-20 sm:py-28 story:h-svh story:py-24"
          >
            <h2 className="display text-[var(--marigold)]">
              {lines.map((line, i) => (
                <span key={i} className="block whitespace-nowrap">
                  {line.map((word, j) => (
                    <span key={j}>
                      {j > 0 && " "}
                      <Word progress={scrollYProgress} index={places[i][j]}>
                        {word}
                      </Word>
                    </span>
                  ))}
                </span>
              ))}
            </h2>
            <motion.p
              data-scrub
              style={{ opacity: story, y: rise }}
              className="mt-8 max-w-[52ch] text-xl leading-relaxed text-pretty text-white/85 sm:text-2xl sm:leading-relaxed"
            >
              {origin.story}
            </motion.p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
