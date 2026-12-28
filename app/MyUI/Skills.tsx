import Link from "next/link";
import type { CSSProperties } from "react";
import { counts, shelves, type Skill, skills, together } from "@/lib/skills";
import { links } from "@/lib/site";
import { Halftone } from "./Halftone";

const two = (count: number) => String(count).padStart(2, "0");
const projects = (count: number) => `${count} ${count === 1 ? "project" : "projects"}`;
const most = skills[0];

/**
 * The toolkit, at /toolkit, worked out from the projects. Every tool used twice or more has a story
 * of its own: how much of the work it is in, what it built, and the tools it is used beside. Nothing
 * here is written by hand but the three layers, so a new project changes the page by being listed.
 */
export function Skills() {
  return (
    <>
      <main>
        <header className="index-cover on-dark bg-[var(--blue)] text-white">
          <div className="wrap">
            <p className="label index-in">
              {counts.tools} tools · {projects(counts.projects)} · counted, not claimed
            </p>
            <h1 className="display index-title skill-title index-in">Made with</h1>
            <p className="index-lead index-in">
              Every tool here is named by a project on this site, and the numbers are counts of those projects. Each tool has its
              own story: how much of the work it is in, what it built, and what it is used beside.
            </p>
            <nav aria-label="Tools, most used first" className="skill-cloud index-in">
              {skills
                .filter((skill) => skill.projects.length > 1)
                .map((skill) => (
                  <a key={skill.slug} href={`#${skill.slug}`}>
                    {skill.name} <b>{skill.projects.length}</b>
                  </a>
                ))}
            </nav>
          </div>
        </header>

        <div className="bg-white pb-8 sm:pb-16">
          <Halftone dot="var(--blue)" />
          <section aria-labelledby="together-title" className="wrap index-group">
            <header className="index-head">
              <p className="label">How they go together</p>
              <h2 id="together-title" className="display">
                Used side by side
              </h2>
              <p className="index-note">
                The pairs that share the most projects. {most.name} is in {most.projects.length} of the {counts.projects}, so most
                things here are built on it.
              </p>
            </header>
            <ol className="skill-pairs">
              {together.map(({ a, b, shared }) => (
                <li key={a.slug + b.slug} style={{ "--share": shared / most.projects.length } as CSSProperties}>
                  <span className="display-sm">
                    <a href={`#${a.slug}`}>{a.name}</a> + <a href={`#${b.slug}`}>{b.name}</a>
                  </span>
                  <i aria-hidden="true" />
                  <b className="label">{projects(shared)}</b>
                </li>
              ))}
            </ol>
          </section>

          {shelves.map((shelf, s) => (
            <section key={shelf.id} id={`layer-${shelf.id}`} aria-labelledby={`layer-${shelf.id}-title`} className="wrap index-group">
              <header className="index-head">
                <p className="label">
                  {two(s + 1)} / {two(shelves.length)}
                </p>
                <h2 id={`layer-${shelf.id}-title`} className="display">
                  {shelf.area}
                </h2>
                <p className="index-note">{shelf.lead}</p>
                <p className="label text-[var(--muted-ink)]">{shelf.stories.length + shelf.once.length} tools</p>
              </header>
              <ol className="index-rows">
                {shelf.stories.map((skill) => (
                  <Story key={skill.slug} skill={skill} />
                ))}
              </ol>
              {shelf.once.length > 0 && (
                <div className="skill-once">
                  <h3 className="label">Used once</h3>
                  <ul>
                    {shelf.once.map((skill) => (
                      <li key={skill.slug} id={skill.slug} className="scroll-mt-24">
                        <b>{skill.name}</b> in <Built item={skill.projects[0]} />
                      </li>
                    ))}
                    {shelf.extra.map((name) => (
                      <li key={name}>
                        <b>{name}</b>, which no repository shows
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          ))}
        </div>
      </main>

      <footer className="bg-[var(--marigold)]">
        <Halftone dot="#fff" />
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
    <Link className="link" href={item.story ? `/#${item.id}` : `/projects#${item.id}`}>
      <span className={item.story ? "index-told" : undefined}>{item.title}</span>
    </Link>
  );
}

function Story({ skill }: { skill: Skill }) {
  const { slug, name, projects: built, home, pairs } = skill;
  const share = Math.round((built.length / counts.projects) * 100);
  return (
    <li id={slug} className="index-row scroll-mt-24">
      <span aria-hidden="true" className="index-number label">
        {two(built.length)}
      </span>
      <article>
        <p className="label text-[var(--muted-ink)]">
          {projects(built.length)} · {share}% of the work
        </p>
        <h3 className="display-sm index-name">{name}</h3>
        <i aria-hidden="true" className="skill-bar" style={{ "--share": built.length / most.projects.length } as CSSProperties} />
        <p className="index-summary">
          {name} is in {built.length} of the {counts.projects} projects
          {home.count === built.length ? `, all of them under ${home.title}` : `, ${home.count} of them under ${home.title}`}.
        </p>
        <p className="skill-line">
          <span className="label text-[var(--muted-ink)]">It built</span>
          <span className="skill-built">
            {built.map((item) => (
              <Built key={item.id} item={item} />
            ))}
          </span>
        </p>
        <p className="skill-line">
          <span className="label text-[var(--muted-ink)]">Most often beside</span>
          <span className="skill-beside">
            {pairs.map((pair) => (
              <a key={pair.slug} href={`#${pair.slug}`}>
                {pair.name} <b>{pair.shared}</b>
              </a>
            ))}
          </span>
        </p>
      </article>
    </li>
  );
}
