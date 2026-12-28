"use client";
import { motion, useMotionValueEvent, useScroll, useSpring, useTransform } from "motion/react";
import Link from "next/link";
import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { counts, shelves, type Skill, skills, ties, together } from "@/lib/skills";
import { links } from "@/lib/site";
import { isStory } from "@/lib/story";
import { Halftone } from "./Halftone";

const two = (count: number) => String(count).padStart(2, "0");
const most = skills[0];

// The ring is drawn on a square this wide. A tool is a spoke of dots, one dot for each project.
const SIZE = 1000;
const MID = SIZE / 2;
const INNER = 250;
const PITCH = 13;
const DOT = 4.7;
// Dots side by side in a spoke.
const ACROSS = 2;
// Spokes left empty between one layer and the next.
const GAP = 1.6;
// In a story, a tool lists this many of its projects and counts the rest.
const SHOWN = 10;

// Round the ring: a layer at a time, each layer's most used tool first.
const ring = shelves.flatMap((shelf) => [...shelf.stories, ...shelf.once]);
const slots = ring.length + shelves.length * GAP;
const spokes = (() => {
  let slot = 0;
  return shelves.flatMap((shelf) => {
    const mine = [...shelf.stories, ...shelf.once].map((skill) => ({ skill, angle: (slot++ / slots) * 360 }));
    slot += GAP;
    return mine;
  });
})();
const angleOf = Object.fromEntries(spokes.map(({ skill, angle }) => [skill.slug, angle]));
const point = (angle: number, radius: number) => {
  const turn = (angle * Math.PI) / 180;
  return [MID + Math.cos(turn) * radius, MID + Math.sin(turn) * radius];
};
const tip = (skill: Skill) => INNER + Math.ceil(skill.projects.length / ACROSS) * PITCH;
const layerTone = { web: "var(--marigold)", behind: "#fff", bench: "var(--blue)" };

// The steps of the story: the ring whole, the pairs, each tool with two projects or more, then the rest.
const told = shelves.flatMap((shelf) => shelf.stories);
const steps = [{ id: "ring" }, { id: "pairs" }, ...told.map((skill) => ({ id: skill.slug, skill })), { id: "once" }];
const LAST = steps.length - 1;
const stepOf = Object.fromEntries(steps.map((step, i) => [step.id, i]));
const once = shelves.flatMap((shelf) => shelf.once);
// Which way the ring faces at each step: the step's tool is turned to three o'clock.
const facing = steps.map((step) => ("skill" in step && step.skill ? angleOf[step.skill.slug] : step.id === "once" ? angleOf[once[0].slug] : 0));

/**
 * The toolkit, at /toolkit: every tool the projects name, round one ring. A tool is a spoke of dots,
 * a dot for each project that used it, and a line joins two tools that share a project. As a story
 * the ring holds still in the window and turns to each tool in its turn. Plain, the ring is a
 * picture and the tools are told one after another under it.
 */
export function Skills() {
  const scene = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: scene, offset: ["start start", "end end"] });
  const [active, setActive] = useState(0);
  useMotionValueEvent(scrollYProgress, "change", (value) => setActive(isStory() ? Math.round(value * LAST) : 0));
  const at = useSpring(scrollYProgress, { stiffness: 90, damping: 22, restDelta: 0.0002 });
  const turn = useTransform(at, (value) => {
    const place = Math.min(Math.max(value, 0), 1) * LAST;
    const from = Math.floor(place);
    const to = Math.min(from + 1, LAST);
    return -(facing[from] + (facing[to] - facing[from]) * (place - from));
  });
  const upright = useTransform(turn, (value) => -value);

  const go = useCallback((id: string) => {
    const el = scene.current;
    const step = stepOf[id];
    if (!el || step === undefined) return;
    if (!isStory()) return document.getElementById(id)?.scrollIntoView();
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + (step / LAST) * (el.offsetHeight - window.innerHeight), behavior: "smooth" });
  }, []);
  // A link to one tool, such as /toolkit#tool-react, opens the story at that tool.
  useEffect(() => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (id in stepOf) requestAnimationFrame(() => go(id));
  }, [go]);

  const current = steps[active];
  const lit = useMemo(() => {
    const on = new Map<string, number>();
    if ("skill" in current && current.skill) {
      on.set(current.skill.slug, 0);
      current.skill.pairs.forEach((pair) => on.set(pair.slug, pair.shared));
    } else if (current.id === "pairs") {
      together.forEach(({ a, b }) => [a, b].forEach((skill) => on.set(skill.slug, 0)));
    } else if (current.id === "once") {
      once.forEach((skill) => on.set(skill.slug, 0));
    }
    return on;
  }, [current]);
  const mine = "skill" in current && current.skill ? current.skill.slug : null;
  const tied = (a: string, b: string) => {
    if (mine) return (a === mine && lit.has(b)) || (b === mine && lit.has(a));
    return current.id === "pairs" && together.some((pair) => pair.a.slug === a && pair.b.slug === b);
  };

  return (
    <>
      <main className="ring-page on-dark bg-[var(--ink)] text-white">
        <div ref={scene} data-scene className="ring-scene" style={{ "--steps": steps.length } as CSSProperties}>
          <div className="ring-stage">
            <div className="ring-figure" data-quiet={active === 0}>
              <motion.div className="ring-turn" style={{ rotate: turn }}>
                <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={`A ring of ${counts.tools} tools. Each is a row of dots, one for every project that used it, with lines between tools used together.`}>
                  <g fill="none" strokeLinecap="round">
                    {ties.map(({ a, b, shared }) => {
                      const [x1, y1] = point(angleOf[a], INNER - 22);
                      const [x2, y2] = point(angleOf[b], INNER - 22);
                      return (
                        <path
                          key={a + b}
                          className="ring-tie"
                          data-on={tied(a, b)}
                          d={`M${x1.toFixed(1)} ${y1.toFixed(1)}Q${MID} ${MID} ${x2.toFixed(1)} ${y2.toFixed(1)}`}
                          strokeWidth={0.8 + shared * 0.55}
                        />
                      );
                    })}
                  </g>
                  {spokes.map(({ skill, angle }) => (
                    <g
                      key={skill.slug}
                      className="ring-spoke"
                      data-on={lit.has(skill.slug)}
                      data-me={skill.slug === mine}
                      transform={`rotate(${angle.toFixed(2)} ${MID} ${MID})`}
                      onClick={() => go(skill.projects.length > 1 ? skill.slug : "once")}
                    >
                      <rect x={MID + INNER - 16} y={MID - 14} width={tip(skill) - INNER + 24} height={28} fill="transparent" />
                      <circle cx={MID + INNER - 14} cy={MID} r={3} fill={layerTone[skill.layer]} className="ring-root" />
                      {skill.projects.map((item, i) => (
                        <circle key={item.id} cx={MID + INNER + Math.floor(i / ACROSS) * PITCH} cy={MID + ((i % ACROSS) - (ACROSS - 1) / 2) * PITCH} r={DOT} />
                      ))}
                    </g>
                  ))}
                  {spokes.map(({ skill, angle }) => {
                    const [x, y] = point(angle, tip(skill) + 30);
                    const shared = lit.get(skill.slug);
                    return (
                      <g key={skill.slug} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} className="ring-name" data-on={current.id !== "once" && lit.has(skill.slug) && skill.slug !== mine}>
                        <motion.g style={{ rotate: upright, transformBox: "fill-box", transformOrigin: "center" }}>
                          <text textAnchor="middle" dominantBaseline="middle">
                            {skill.name}
                            {shared ? <tspan className="ring-shared"> {shared}</tspan> : null}
                          </text>
                        </motion.g>
                      </g>
                    );
                  })}
                </svg>
              </motion.div>
              <p aria-hidden="true" className="ring-hub">
                <b className="display">{mine ? (current as { skill: Skill }).skill.projects.length : current.id === "once" ? once.length : counts.tools}</b>
                <span className="label">{mine ? `of ${counts.projects} projects` : current.id === "once" ? "used once" : "tools"}</span>
              </p>
            </div>

            <div className="ring-words">
              <section id="ring" className="ring-panel" data-on={active === 0}>
                <p className="label text-white/70">
                  {counts.tools} tools · {counts.projects} projects
                </p>
                <h1 className="display ring-title">Made with</h1>
                <p className="ring-lead">
                  Every tool my projects name, round one ring. A dot is a project that used the tool, and a line joins two tools that
                  share one. Nothing here is claimed: it is counted.
                </p>
                <p className="label ring-hint plain:hidden">Scroll, and the ring turns to each tool</p>
              </section>

              <section id="pairs" className="ring-panel" data-on={active === 1}>
                <p className="label text-white/70">How they go together</p>
                <h2 className="display ring-name-big">Side by side</h2>
                <p className="ring-lead">
                  {most.name} is in {most.projects.length} of the {counts.projects} projects, so most of the rest hangs off it. These
                  pairs share the most.
                </p>
                <ol className="ring-beside">
                  {together.slice(0, 6).map(({ a, b, shared }) => (
                    <li key={a.slug + b.slug} style={{ "--share": shared / most.projects.length } as CSSProperties}>
                      <span>
                        {a.name} + {b.name}
                      </span>
                      <b>{shared}</b>
                    </li>
                  ))}
                </ol>
              </section>

              {told.map((skill, i) => (
                <Story key={skill.slug} skill={skill} place={i + 1} on={steps[active].id === skill.slug} go={go} />
              ))}

              <section id="once" className="ring-panel" data-on={active === LAST}>
                <p className="label text-white/70">The short spokes</p>
                <h2 className="display ring-name-big">Used once</h2>
                <p className="ring-lead">{once.length} tools that one project needed, and what it was.</p>
                <ul className="ring-once">
                  {once.map((skill) => (
                    <li key={skill.slug} id={skill.slug}>
                      <b>{skill.name}</b> <Built item={skill.projects[0]} />
                    </li>
                  ))}
                  {shelves.flatMap((shelf) =>
                    shelf.extra.map((name) => (
                      <li key={name}>
                        <b>{name}</b> <span className="text-white/60">no repository shows it</span>
                      </li>
                    )),
                  )}
                </ul>
              </section>
            </div>

            <ol aria-hidden="true" className="ring-rule plain:hidden">
              {steps.map((step, i) => (
                <li key={step.id} data-on={i === active} data-past={i < active} />
              ))}
            </ol>
          </div>
        </div>
      </main>

      <footer className="bg-[var(--marigold)]">
        <Halftone dot="var(--ink)" />
        <div className="wrap pt-10 pb-20 sm:pt-14 sm:pb-28">
          <h2 className="display text-[clamp(2.5rem,6.6vw,5.75rem)]">That’s the kit</h2>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/" className="btn btn-solid">
              Back to the story
            </Link>
            <Link href="/projects" className="btn btn-line">
              All {counts.projects} projects
            </Link>
            <a href={links.github} className="btn btn-line">
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}

/** A project's name, as a link to where it is: in the story if it is told there, else on the full list. */
function Built({ item }: { item: Skill["projects"][number] }) {
  return (
    <Link className="ring-built" data-told={item.story} href={item.story ? `/#${item.id}` : `/projects#${item.id}`}>
      {item.title}
    </Link>
  );
}

/** One tool's turn: how much of the work it is in, what it built, and what it is used beside. */
function Story({ skill, place, on, go }: { skill: Skill; place: number; on: boolean; go: (id: string) => void }) {
  const { slug, name, layer, projects: built, home, pairs } = skill;
  const area = shelves.find((shelf) => shelf.id === layer)!.area;
  const rest = built.length - SHOWN;
  return (
    <section id={slug} className="ring-panel" data-on={on}>
      <p className="label text-white/70">
        {two(place)} / {two(told.length)} · {area}
      </p>
      <h2 className="display ring-name-big">{name}</h2>
      <p className="ring-lead">
        In {built.length} of the {counts.projects} projects
        {home.count === built.length ? `, all of them under ${home.title}` : `, ${home.count} of them under ${home.title}`}.
      </p>
      <div className="ring-cols">
        <div>
          <h3 className="label text-white/70">It built</h3>
          <ul className="ring-list">
            {built.map((item) => (
              <li key={item.id}>
                <Built item={item} />
              </li>
            ))}
            {built.length > 4 && (
              <li className="ring-rest" data-wide={rest > 0}>
                <Link className="ring-built" href="/projects">
                  and more, on the full list
                </Link>
              </li>
            )}
          </ul>
        </div>
        <div>
          <h3 className="label text-white/70">Most often beside</h3>
          <ol className="ring-beside">
            {pairs.map((pair) => (
              <li key={pair.slug} style={{ "--share": pair.shared / built.length } as CSSProperties}>
                <button type="button" onClick={() => go(pair.slug in stepOf ? pair.slug : "once")}>
                  {pair.name}
                </button>
                <b>{pair.shared}</b>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
