"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { teardown, teardowns, type Teardown } from "@/lib/site";
import { Halftone } from "./Halftone";

// Narrower than this, px, the names beside the parts are too small to read, so the film plays instead.
const ROOM = 1024;

/**
 * One arm, taken apart. Where there is room it is the picture itself, which the visitor can turn;
 * on a small screen it is the film of the same tour. Neither is fetched until the visitor is near.
 */
function Figure({ item }: { item: Teardown }) {
  const frame = useRef<HTMLDivElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const seen = useRef(false);
  // What the frame holds: the poster until the visitor is near, then the picture or the film.
  const [show, setShow] = useState<"poster" | "picture" | "film">("poster");
  const [still, setStill] = useState(false);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const roomy = matchMedia(`(min-width: ${ROOM}px)`);
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    let near = false;
    const decide = () => {
      setStill(calm.matches);
      if (near) setShow(roomy.matches ? "picture" : "film");
    };
    // Near enough to fetch it.
    const approach = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near = true;
        decide();
        approach.disconnect();
      },
      { rootMargin: "60% 0px" },
    );
    approach.observe(el);
    // The film plays only while it is in view.
    const watch = new IntersectionObserver(
      ([entry]) => {
        seen.current = entry.intersectionRatio >= 0.25;
        const video = film.current;
        if (!video || calm.matches) return;
        if (seen.current) video.play().catch(() => {});
        else video.pause();
      },
      { threshold: [0, 0.25] },
    );
    watch.observe(el);
    roomy.addEventListener("change", decide);
    calm.addEventListener("change", decide);
    return () => {
      approach.disconnect();
      watch.disconnect();
      roomy.removeEventListener("change", decide);
      calm.removeEventListener("change", decide);
    };
  }, []);

  // A film that arrives while already in view has to be started by hand.
  useEffect(() => {
    if (show === "film" && !still && seen.current) film.current?.play().catch(() => {});
  }, [show, still]);

  const page = `/teardown/${item.file}.html`;
  return (
    <figure id={item.id} className="teardown scroll-mt-20">
      <div ref={frame} className="teardown-frame">
        <Image src={`/teardown/${item.file}.jpg`} alt={item.alt} width={1280} height={720} sizes="(min-width: 1320px) 1240px, 94vw" className="teardown-poster" />
        {show === "picture" && <iframe src={page} title={item.frameTitle} loading="lazy" className="teardown-live" />}
        {show === "film" && (
          <video
            ref={film}
            src={`/teardown/${item.file}.mp4`}
            poster={`/teardown/${item.file}.jpg`}
            aria-label={item.alt}
            muted
            loop
            playsInline
            preload="none"
            controls={still}
            className="teardown-live"
          />
        )}
      </div>
      <figcaption className="teardown-words">
        <div>
          <p className="label text-white/70">{item.kind}</p>
          <h3 className="display-sm mt-3 text-3xl sm:text-5xl">{item.title}</h3>
        </div>
        <div>
          <p className="max-w-[58ch] text-lg leading-relaxed text-pretty sm:text-xl sm:leading-relaxed">{item.summary}</p>
          <p className="mt-4 max-w-[62ch] text-base leading-relaxed text-pretty text-white/70">{item.note}</p>
          <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-lg font-semibold">
            <a className="link" href={page}>
              Open it full screen<span className="sr-only">: {item.title}, taken apart</span>
            </a>
            <a className="link" href={item.code}>
              View code<span className="sr-only"> for {item.title}</span>
            </a>
          </p>
        </div>
      </figcaption>
    </figure>
  );
}

/** The two arms again, each as a model that takes itself apart. */
export function Teardowns() {
  return (
    <div id="teardowns" className="on-dark scroll-mt-16 bg-[var(--ink)] text-white">
      <Halftone dot="var(--blue)" />
      <div className="wrap pt-16 pb-20 sm:pt-24 sm:pb-28">
        <p className="label text-white/70">{teardown.label}</p>
        <h2 className="display mt-5 text-[clamp(2.5rem,6.6vw,5.75rem)]">{teardown.title}</h2>
        <p className="mt-7 max-w-[52ch] text-xl leading-relaxed text-pretty sm:text-2xl sm:leading-relaxed">{teardown.lead}</p>
        <p className="label mt-6 hidden text-white/70 lg:block">{teardown.hint}</p>
        <div className="mt-12 grid gap-20 sm:mt-16 sm:gap-28">
          {teardowns.map((item) => (
            <Figure key={item.id} item={item} />
          ))}
        </div>
      </div>
    </div>
  );
}
