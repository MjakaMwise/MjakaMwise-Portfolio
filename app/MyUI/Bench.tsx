"use client";
import { motion, useMotionValueEvent, useScroll, useSpring } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { type CSSProperties, type FocusEvent, useRef, useState } from "react";
import { bench, builds, links } from "@/lib/site";
import { chapterTop, isStory } from "@/lib/story";
import { BenchArt } from "./BenchArt";
import { Halftone } from "./Halftone";

const last = builds.length - 1;
const two = (count: number) => String(count).padStart(2, "0");

/**
 * The smaller builds, as cards in a row along a bench. As a story the row is longer than the window
 * and the scroll slides it past, a rule under it keeping count; each card holds still, whole, at its
 * own point in the scroll. Plain, the cards are a grid.
 *
 * The sheet is the window at its tallest. The stage inside it is the part a phone always shows,
 * whatever its toolbars are doing, and the cards are fitted to that.
 *
 * `total` is how many projects the full list at /projects has, for the line that ends the bench.
 */
export function Bench({ total }: { total: number }) {
  const scene = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: scene, offset: ["start start", "end end"] });
  const progress = useSpring(scrollYProgress, { stiffness: 180, damping: 30, restDelta: 0.0005 });
  const [active, setActive] = useState(0);
  useMotionValueEvent(progress, "change", (value) => setActive(Math.round(value * last)));

  // The keyboard can reach a card that is off to one side of the window, and the browser's own way of
  // bringing a link into view would slide its card out again. So go to where that card holds still.
  const bringIn = (e: FocusEvent<HTMLElement>) => {
    const card = e.target.closest<HTMLElement>("[data-at]");
    if (!card || !isStory() || !e.target.matches(":focus-visible")) return;
    if (sheet.current) sheet.current.scrollLeft = 0;
    const top = chapterTop(card);
    if (Math.abs(window.scrollY - top) > 1) window.scrollTo({ top, behavior: "instant" });
  };

  return (
    <div id="more" className="bench scroll-mt-16 bg-[var(--marigold)]">
      <Halftone dot="var(--ink)" />
      <div className="wrap pt-16 pb-10 sm:pt-24 sm:pb-14">
        <p className="label">And {builds.length} more</p>
        <h2 className="display mt-5 text-[clamp(2.5rem,6.6vw,5.75rem)]">{bench.title}</h2>
        <p className="mt-7 max-w-[48ch] text-xl leading-relaxed text-pretty sm:text-2xl sm:leading-relaxed">{bench.lead}</p>
      </div>

      <div ref={scene} data-scene className="bench-scene relative" style={{ "--n": builds.length } as CSSProperties}>
        <div ref={sheet} onFocus={bringIn} className="bench-sheet story:sticky story:top-0 story:h-screen">
          <div className="bench-stage">
            <p aria-hidden="true" className="bench-count label plain:hidden">
              <span>
                <b>{two(active + 1)}</b> / {two(builds.length)}
              </span>
              <span data-on={active === 0}>Keep scrolling →</span>
            </p>
            <motion.ol className="bench-row" style={{ "--p": progress } as CSSProperties}>
              {builds.map((build, i) => (
                <li key={build.id} id={build.id} data-at={(i / last).toFixed(4)} data-on={i === active} className="build scroll-mt-28">
                  <article>
                    <div className="build-art" data-art={build.art}>
                      {build.image ? (
                        <Image src={build.image} alt={build.alt} sizes="(min-width: 480px) 416px, 90vw" className="build-shot" style={{ objectPosition: build.keep }} />
                      ) : (
                        <BenchArt name={build.art ?? "terminal"} label={build.alt} />
                      )}
                    </div>
                    <div className="build-words">
                      <p className="label text-[var(--muted-ink)]">{build.kind}</p>
                      <h3 className="display-sm">{build.title}</h3>
                      <p className="build-summary">{build.summary}</p>
                      <p className="build-tech label text-[var(--muted-ink)]">{build.tech.join(" · ")}</p>
                      <p className="build-links">
                        {build.live && (
                          <a className="link" href={build.live}>
                            {build.liveLabel ?? "Visit site"}
                            <span className="sr-only">: {build.title}</span>
                          </a>
                        )}
                        <a className="link" href={build.code}>
                          View code<span className="sr-only"> for {build.title}</span>
                        </a>
                        {build.teardown && (
                          <a className="link" href={`#${build.teardown}`}>
                            Taken apart<span className="sr-only">: {build.title}</span>
                          </a>
                        )}
                      </p>
                    </div>
                  </article>
                  <span aria-hidden="true" className="build-number label">
                    {two(i + 1)}
                  </span>
                </li>
              ))}
            </motion.ol>
          </div>
        </div>
      </div>

      <p className="wrap pt-14 pb-20 text-xl leading-relaxed text-pretty sm:pt-16 sm:pb-24 sm:text-2xl sm:leading-relaxed">
        There is more than fits in a story:{" "}
        <Link className="link font-semibold" href="/projects">
          all {total} projects are on one list
        </Link>
        . Everything public is on{" "}
        <a className="link font-semibold" href={links.github}>
          my GitHub
        </a>
        .
      </p>
    </div>
  );
}
