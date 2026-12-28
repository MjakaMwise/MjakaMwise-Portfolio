"use client";
import { useMotionValueEvent, useScroll, useSpring } from "motion/react";
import Link from "next/link";
import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { logos } from "@/lib/logos";
import { counts, shelves, type Skill } from "@/lib/skills";
import { isStory } from "@/lib/story";
import { type Mark, OrbCanvas } from "./OrbCanvas";

const two = (count: number) => String(count).padStart(2, "0");
// A tool names this many of its projects and counts the rest, and this many tools it is used beside.
const NAMED = 3;
const BESIDE = 3;
// On the home page: this many tools of each layer, the most used first.
const HOME = { web: 4, behind: 2, bench: 2 };

const every = shelves.flatMap((shelf) => shelf.stories);
const few = shelves.flatMap((shelf) => shelf.stories.slice(0, HOME[shelf.id]));
const once = shelves.flatMap((shelf) => shelf.once);
const areaOf = Object.fromEntries(shelves.map((shelf) => [shelf.id, shelf.area]));

/**
 * The toolkit, told by an orb of dots. As a story the orb holds still in the window, and at each
 * step of the scroll it comes apart and draws a tool's logo, or writes its name if it has none. The
 * tool's name, its logo and what it built are beside it. Plain, the orb is a picture and the tools are a list.
 *
 * On the home page (`short`) it tells a few tools and ends on the way to the rest. At /toolkit it
 * tells every tool used twice or more, then lists the ones used once.
 */
export function SkillOrb({ short }: { short?: boolean }) {
  const told = short ? few : every;
  const last = short ? "more" : "once";
  const ids = useMemo(() => ["orb", ...told.map((skill) => skill.slug), last], [told, last]);
  const marks = useMemo<Mark[]>(
    () => [
      {},
      ...told.map((skill) => (logos[skill.name] ? { logo: logos[skill.name] } : { word: skill.name })),
      { word: short ? `+${counts.tools - told.length}` : `+${once.length}` },
    ],
    [told, short],
  );
  const end = ids.length - 1;

  const scene = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: scene, offset: ["start start", "end end"] });
  const place = useSpring(scrollYProgress, { stiffness: 32, damping: 20, restDelta: 0.0002 });
  const [active, setActive] = useState(0);
  useMotionValueEvent(scrollYProgress, "change", (value) => setActive(isStory() ? Math.round(value * end) : 0));

  const go = useCallback(
    (id: string) => {
      const el = scene.current;
      const step = ids.indexOf(id);
      if (!el || step < 0) return false;
      if (!isStory()) document.getElementById(id)?.scrollIntoView();
      else {
        const top = el.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({ top: top + (step / end) * (el.offsetHeight - window.innerHeight), behavior: "smooth" });
      }
      return true;
    },
    [ids, end],
  );
  // A link to one tool, such as /toolkit#tool-react, opens the story at that tool.
  useEffect(() => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!short && id) requestAnimationFrame(() => go(id));
  }, [go, short]);

  return (
    <div ref={scene} data-scene className="orb-scene" style={{ "--steps": ids.length } as CSSProperties}>
      <div className="orb-stage">
        <OrbCanvas marks={marks} place={place} />

        <section id={short ? undefined : "orb"} className="orb-panel" data-on={active === 0}>
          <p className="label text-white/70">
            {short ? "Toolkit" : `${counts.tools} tools · ${counts.projects} projects`}
          </p>
          {short ? <h2 className="display orb-title">Made with</h2> : <h1 className="display orb-title">Made with</h1>}
          <p className="orb-lead">
            {short
              ? "The tools behind the work, counted from the projects themselves."
              : "Every tool my projects name, counted from the projects themselves."}
          </p>
          <p className="label orb-hint plain:hidden">Scroll, and the orb draws them</p>
        </section>

        {told.map((skill, i) => (
          <Tool key={skill.slug} skill={skill} count={`${two(i + 1)} / ${two(told.length)}`} on={ids[active] === skill.slug} go={go} id={!short} />
        ))}

        <section id={short ? undefined : "once"} className="orb-panel" data-on={active === end}>
          {short ? (
            <>
              <h3 className="orb-name">{counts.tools - told.length} more tools</h3>
              <p className="orb-count">
                <b>{counts.tools}</b> in all, across {counts.projects} projects
              </p>
              <p className="orb-line">
                <Link className="orb-link" href="/toolkit">
                  See every tool, and what each one built
                </Link>
              </p>
            </>
          ) : (
            <>
              <h2 className="orb-name">{once.length} more, used once</h2>
              <p className="orb-count">Each used by one project</p>
              <p className="orb-line orb-once">
                {once.map((skill) => (
                  <span key={skill.slug} id={skill.slug}>
                    {skill.name}
                  </span>
                ))}
                {shelves.flatMap((shelf) => shelf.extra.map((name) => <span key={name}>{name}</span>))}
              </p>
            </>
          )}
        </section>

        <ol aria-hidden="true" className="orb-rule plain:hidden">
          {ids.map((id, i) => (
            <li key={id} data-on={i === active} data-past={i < active} />
          ))}
        </ol>
      </div>
    </div>
  );
}

/** One tool's turn. The orb writes its name; this is the line under it. */
function Tool({ skill, count, on, go, id }: { skill: Skill; count: string; on: boolean; go: (id: string) => boolean; id: boolean }) {
  const { slug, name, layer, projects: built, pairs } = skill;
  const rest = built.length - NAMED;
  // Told in the story first: those are the ones a visitor has just seen.
  const named = [...built].sort((a, b) => Number(b.story) - Number(a.story)).slice(0, NAMED);
  return (
    <section id={id ? slug : undefined} className="orb-panel" data-on={on}>
      <p className="label orb-step text-white/70">
        {count} · {areaOf[layer]}
      </p>
      <h3 className="orb-name">
        <span aria-hidden="true" className="orb-logo">
          {logos[name] ? (
            <svg viewBox="0 0 24 24">
              <path d={logos[name]} />
            </svg>
          ) : (
            name[0]
          )}
        </span>
        {name}
      </h3>
      <p className="orb-count">
        <b>{built.length}</b> of {counts.projects} projects
      </p>
      <p className="orb-line">
        Built{" "}
        {named.map((item, i) => (
          <span key={item.id}>
            {i > 0 && ", "}
            <Link className="orb-link" href={item.story ? `/#${item.id}` : `/projects#${item.id}`}>
              {item.title}
            </Link>
          </span>
        ))}
        {rest > 0 && (
          <>
            {" "}
            and{" "}
            <Link className="orb-link" href="/projects">
              {rest} more
            </Link>
          </>
        )}
        .
      </p>
      <p className="orb-line orb-beside">
        Most often with{" "}
        {pairs.slice(0, BESIDE).map((pair, i) => (
          <span key={pair.slug}>
            {i > 0 && ", "}
            <button type="button" className="orb-link" onClick={() => go(pair.slug) || go("once") || go("more")}>
              {pair.name}
            </button>
          </span>
        ))}
        .
      </p>
    </section>
  );
}
