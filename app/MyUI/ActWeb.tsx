"use client";
import { useMotionValueEvent, useScroll } from "motion/react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { projects } from "@/lib/site";
import { cn } from "@/lib/utils";
import { ActHeading } from "./ActHeading";
import { ProjectText } from "./ProjectText";

const sites = projects.filter((p) => p.act === "web");
const host = (url?: string) => (url ? new URL(url).host : "");

/**
 * The web apps. As a story, one device stays put while their write-ups scroll past it: it shows
 * whichever is being read, and turns from a browser window into a phone for the one that is a
 * phone app. Plain, each write-up carries its own picture.
 */
export function ActWeb() {
  const steps = useRef<(HTMLLIElement | null)[]>([]);
  const [active, setActive] = useState(0);
  const { scrollY } = useScroll();

  // The one being read is the last to have crossed a line across the window: the middle, where the
  // device is beside the words, and lower down where it is above them.
  const read = useCallback(() => {
    const line = window.innerHeight * (window.innerWidth >= 1024 ? 0.6 : 0.8);
    let reading = 0;
    steps.current.forEach((step, i) => {
      if (step && step.getBoundingClientRect().top <= line) reading = i;
    });
    setActive(reading);
  }, []);
  useMotionValueEvent(scrollY, "change", read);
  useEffect(() => {
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, [read]);

  const shown = sites[active];

  return (
    <div id="web" className="scroll-mt-16">
      <ActHeading act="web" />
      <div className="wrap story:lg:grid story:lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] story:lg:gap-x-16">
        <div className="sticky top-0 z-10 bg-white pt-20 pb-5 plain:hidden lg:col-start-2 lg:row-start-1 lg:h-screen lg:self-start lg:py-[15vh]">
          {/* Above the words it takes no more than its share of the window, however wide that is. */}
          <div className="easel aspect-[16/11] max-h-[40svh] w-full lg:aspect-auto lg:h-full lg:max-h-none">
            <div className="device" data-shape={shown.phone ? "phone" : "browser"}>
              <div className="device-bar">
                <i />
                <i />
                <i />
                <span className="label ml-2 truncate normal-case">{host(shown.live)}</span>
              </div>
              <div className="device-screen">
                {sites.map((site, i) => (
                  <Image
                    key={site.id}
                    src={site.image}
                    alt={site.alt}
                    aria-hidden={i !== active}
                    sizes="(min-width: 1024px) 720px, 100vw"
                    className="shot"
                    data-on={i === active}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        <ol className="grid gap-y-16 pb-20 story:gap-y-0 story:pb-[4vh] lg:col-start-1 lg:row-start-1 plain:lg:gap-y-24 plain:lg:pb-28 story:lg:py-[11vh]">
          {sites.map((site, i) => (
            <li
              key={site.id}
              id={site.id}
              ref={(el) => {
                steps.current[i] = el;
              }}
              className={cn(
                "scroll-mt-28 story:flex story:min-h-[58vh] story:flex-col story:justify-center story:transition-opacity story:duration-500 story:sm:min-h-[max(46vh,20rem)] story:lg:min-h-[78vh]",
                "plain:lg:grid plain:lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] plain:lg:items-center plain:lg:gap-x-16",
                i !== active && "story:opacity-30",
              )}
            >
              <div
                className={cn(
                  "relative mb-6 aspect-[16/10] overflow-hidden rounded-xl border-2 border-[var(--ink)] story:hidden lg:mb-0",
                  site.phone && "bg-[#1f9d70]",
                )}
              >
                {site.phone ? (
                  <Image src={site.image} alt={site.alt} sizes="280px" className="absolute top-10 left-1/2 w-[min(17rem,62%)] -translate-x-1/2 rounded-t-3xl border-x-[6px] border-t-[6px] border-[var(--ink)]" />
                ) : (
                  <Image src={site.image} alt={site.alt} fill sizes="(min-width: 1024px) 760px, 100vw" className="object-cover object-top" />
                )}
              </div>
              <ProjectText project={site} count={`${i + 1} of ${sites.length}`} />
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
