"use client";
import { animate, useMotionValue, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { logos } from "@/lib/logos";
import { links, tiles } from "@/lib/site";
import { isStory } from "@/lib/story";
import { tileList } from "@/lib/tiles";
import { ActHeading } from "./ActHeading";
import { BenchArt } from "./BenchArt";
import { Halftone } from "./Halftone";
import { type Frame, type Mark, OrbCanvas } from "./OrbCanvas";

// Every tool the tiles name, once. The orb's steps are these, after the orb itself.
const tools = [...new Set(tileList.flatMap((tile) => tile.tech))];
const stepOf = Object.fromEntries(tools.map((name, i) => [name, i + 1]));
// The orb in the middle of its own square.
const FRAME: Frame = { x: 0.5, y: 0.5, radius: 0.27, w: 0.74, h: 0.74 };
// How long the dots take to leave a tool and to reach the next, s, and how long a tool is held, ms.
const LEAVE = 0.7;
const ARRIVE = 0.9;
const HOLD = 2600;
// The faces of tiles that have no picture take these colours in turn.
const faces = ["var(--blue)", "var(--ink)", "#1f9d70"];
const two = (count: number) => String(count).padStart(2, "0");

/**
 * The rest of the work, as tiles: the websites built for clients first, then the tools, then the
 * rest. Beside them a panel stays in the window, where the orb's dots draw what the tile you are
 * on was made with, one tool after another. Which tile that is: the one under the pointer or
 * holding the keyboard, else the one nearest the middle of the window.
 */
export function Tiles({ total }: { total: number }) {
  const grid = useRef<HTMLOListElement>(null);
  const [scrolled, setScrolled] = useState(0);
  const [pointed, setPointed] = useState<number | null>(null);
  const [near, setNear] = useState(false);
  const [tool, setTool] = useState<string | null>(null);
  const active = pointed ?? scrolled;
  const tile = tileList[active];

  const marks = useMemo<Mark[]>(() => [{}, ...tools.map((name) => (logos[name] ? { logo: logos[name] } : { word: name }))], []);
  const step = useMotionValue(0);
  const place = useTransform(step, (value) => value / (marks.length - 1));

  // The tile nearest the middle of the window. Two in a row are as near as each other: the first has it.
  const { scrollY } = useScroll();
  const read = useCallback(() => {
    const list = grid.current;
    if (!list) return;
    const box = list.getBoundingClientRect();
    setNear(box.top < window.innerHeight && box.bottom > 0);
    const middle = window.innerHeight * 0.55;
    // The row nearest the middle of the window, and how far through the window it has come. Tiles
    // that share a row take turns as it passes: the first while it is coming, the last as it goes.
    const boxes = [...list.children].map((item) => item.getBoundingClientRect());
    let row = 0;
    boxes.forEach(({ top, height }, i) => {
      const off = Math.abs(top + height / 2 - middle);
      const least = Math.abs(boxes[row].top + boxes[row].height / 2 - middle);
      if (off < least - 1) row = i;
    });
    const mates = boxes.flatMap(({ top }, i) => (Math.abs(top - boxes[row].top) < 2 ? [i] : []));
    const through = 0.5 - (boxes[row].top + boxes[row].height / 2 - middle) / boxes[row].height;
    const best = mates[Math.min(Math.max(Math.floor(through * mates.length), 0), mates.length - 1)];
    setScrolled(best);
  }, []);
  useMotionValueEvent(scrollY, "change", read);
  useEffect(() => {
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, [read]);

  // Draw this tile's tools in turn, for as long as the tiles are in the window. Between two tools
  // the dots go back to being the orb, and it is as the orb that they skip to the next one's step.
  useEffect(() => {
    if (!near || !isStory()) return;
    let live = true;
    let moving: ReturnType<typeof animate> | undefined;
    let waiting = 0;
    const move = async (to: number, seconds: number) => {
      moving = animate(step, to, { duration: seconds, ease: "easeInOut" });
      await moving;
    };
    const run = async () => {
      for (let i = 0; live; i = (i + 1) % tile.tech.length) {
        const next = stepOf[tile.tech[i]];
        const now = Math.round(step.get());
        if (now !== next || Math.abs(step.get() - now) > 0.01) {
          await move(now + (now === marks.length - 1 ? -0.5 : 0.5), LEAVE);
          if (!live) return;
          step.set(next - 0.5);
          setTool(tile.tech[i]);
          await move(next, ARRIVE);
        } else setTool(tile.tech[i]);
        if (!live || tile.tech.length === 1) return;
        await new Promise((done) => (waiting = window.setTimeout(done, HOLD)));
      }
    };
    run();
    return () => {
      live = false;
      moving?.stop();
      window.clearTimeout(waiting);
    };
  }, [tile, near, step, marks.length]);

  return (
    <section id="more" className="tiles scroll-mt-16 bg-[var(--marigold)]">
      <Halftone dot="var(--ink)" />
      <ActHeading act="web" tone="marigold" />

      <div className="wrap tiles-body">
        {/* What the tile you are on was made with. The tile says so itself, in words, so this is for the eye. */}
        <aside className="tile-side plain:hidden" aria-hidden="true">
          <div className="tile-orb">
            <OrbCanvas marks={marks} place={place} frame={FRAME} className="tile-canvas" />
          </div>
          <div className="tile-made">
            <p className="label tile-whose">
              <b>{two(active + 1)}</b> / {two(tileList.length)} · {tile.title}
            </p>
            <p key={tool} className="tile-tool">
              {tool && (
                <span className="orb-logo">
                  {logos[tool] ? (
                    <svg viewBox="0 0 24 24">
                      <path d={logos[tool]} />
                    </svg>
                  ) : (
                    tool[0]
                  )}
                </span>
              )}
              {tool ?? "Made with"}
            </p>
            <ol className="tile-tech label">
              {tile.tech.map((name) => (
                <li key={name} data-on={name === tool}>
                  {name}
                </li>
              ))}
            </ol>
            <p className="label tile-hint">{tiles.hint}</p>
          </div>
        </aside>

        <ol ref={grid} className="tile-grid" onPointerLeave={() => setPointed(null)}>
          {tileList.map((item, i) => (
            <li
              key={item.id}
              id={item.id}
              className="tile scroll-mt-28"
              data-on={i === active}
              onPointerEnter={(e) => e.pointerType === "mouse" && setPointed(i)}
              onFocus={() => setPointed(i)}
              onBlur={() => setPointed(null)}
            >
              <article>
                <div className="build-art tile-art" data-art={item.image ? undefined : (item.art ?? "face")} data-phone={item.phone || undefined}>
                  {item.image ? (
                    <Image src={item.image} alt={item.alt} sizes="(min-width: 640px) 420px, 92vw" className="build-shot" style={{ objectPosition: item.keep }} />
                  ) : item.art ? (
                    <BenchArt name={item.art} label={item.alt} />
                  ) : (
                    <p aria-hidden="true" className="tile-face display-sm" style={{ backgroundColor: faces[i % faces.length] }}>
                      {item.title}
                    </p>
                  )}
                </div>
                <div className="tile-words">
                  <p className="label text-[var(--muted-ink)]">{item.kind}</p>
                  <h3 className="display-sm">{item.title}</h3>
                  <p className="tile-summary">{item.summary}</p>
                  <p className="label tile-with text-[var(--muted-ink)]">{item.tech.join(" · ")}</p>
                  <p className="tile-links">
                    {item.live && (
                      <a className="link" href={item.live}>
                        {item.liveLabel ?? "Visit site"}
                        <span className="sr-only">: {item.title}</span>
                      </a>
                    )}
                    {item.code ? (
                      <a className="link" href={item.code}>
                        View code<span className="sr-only"> for {item.title}</span>
                      </a>
                    ) : (
                      <span className="label text-[var(--muted-ink)]">Private repository</span>
                    )}
                    {item.teardown && (
                      <a className="link" href={`#${item.teardown}`}>
                        Taken apart<span className="sr-only">: {item.title}</span>
                      </a>
                    )}
                  </p>
                </div>
              </article>
            </li>
          ))}
        </ol>
      </div>

      <p className="wrap pt-14 pb-20 text-xl leading-relaxed text-pretty sm:pt-16 sm:pb-24 sm:text-2xl sm:leading-relaxed">
        There is more than fits here:{" "}
        <Link className="link font-semibold" href="/projects">
          all {total} projects are on one list
        </Link>
        . Everything public is on{" "}
        <a className="link font-semibold" href={links.github}>
          my GitHub
        </a>
        .
      </p>
    </section>
  );
}
