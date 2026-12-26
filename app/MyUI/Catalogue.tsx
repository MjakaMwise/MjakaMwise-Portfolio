import Link from "next/link";
import type { CSSProperties } from "react";
import { catalogue, type Listed, told, total } from "@/lib/catalogue";
import { links, site } from "@/lib/site";
import { Halftone } from "./Halftone";

const two = (count: number) => String(count).padStart(2, "0");
const projects = (count: number) => `${count} ${count === 1 ? "project" : "projects"}`;

/**
 * The full list, at /projects: every piece of work on the site as a numbered row, a line each and
 * no pictures. It opens on a rule with a tick for every project, which is also the way to a
 * heading. What the story tells in full has its title marked, and a link back to where it is told.
 *
 * Nothing here is pinned, so the page reads the same in both layouts.
 */
export function Catalogue() {
  return (
    <>
      <main>
        <header className="index-cover bg-[var(--marigold)]">
          <div className="wrap">
            <p className="label index-in">
              {projects(total)} · {catalogue.length} kinds · {told} in the story
            </p>
            <h1 className="display index-title index-in">All of it</h1>
            <p className="index-lead index-in">
              The story tells {told} of these in full: they are the ones marked in yellow. This is everything, a line each, sorted by
              what it is. Some are live, some keep their code private, and some are screens still waiting for a back end. Each one
              says which.
            </p>
            <Tally />
          </div>
        </header>

        <div className="bg-white pb-8 sm:pb-16">
          <Halftone dot="var(--marigold)" />
          {catalogue.map((group, g) => (
            <section key={group.id} id={group.id} aria-labelledby={`${group.id}-title`} className="wrap index-group">
              <header className="index-head">
                <p className="label">
                  {two(g + 1)} / {two(catalogue.length)}
                </p>
                <h2 id={`${group.id}-title`} className="display">
                  {group.title}
                </h2>
                <p className="index-note">{group.lead}</p>
                <p className="label text-[var(--muted-ink)]">{projects(group.rows.length)}</p>
              </header>
              <ol className="index-rows">
                {group.rows.map((item) => (
                  <Row key={item.id} item={item} />
                ))}
              </ol>
            </section>
          ))}
        </div>
      </main>

      <footer className="bg-[var(--marigold)]">
        <Halftone dot="#fff" />
        <div className="wrap pt-10 pb-20 sm:pt-14 sm:pb-28">
          <h2 className="display text-[clamp(2.5rem,6.6vw,5.75rem)]">That’s all of it</h2>
          <p className="mt-7 max-w-[44ch] text-xl leading-relaxed text-pretty sm:text-2xl sm:leading-relaxed">
            The story has the longer telling, with pictures, of {told} of them. Everything public is on my GitHub.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/" className="btn btn-solid">
              Back to the story
            </Link>
            <Link href="/#contact" className="btn btn-line">
              Get in touch
            </Link>
            <a href={links.github} className="btn btn-line">
              GitHub
            </a>
          </div>
          <p className="label mt-10 max-w-[34ch] leading-relaxed">
            {site.name}, also known as {site.handle}. {site.location}.
          </p>
        </div>
      </footer>
    </>
  );
}

/**
 * The rule across the top: a tick for every project and a long one where a kind begins, with the
 * count and the name under it. Each stretch is a link to its heading. On a narrow window the
 * stretches are stacked, one kind to a line.
 */
function Tally() {
  return (
    <nav aria-label="Kinds of project" className="tally index-in">
      <ol>
        {catalogue.map((group) => (
          <li key={group.id} style={{ "--n": group.rows.length } as CSSProperties}>
            <a href={`#${group.id}`}>
              <span aria-hidden="true" className="tally-ticks">
                {group.rows.map((item) => (
                  <i key={item.id} style={{ "--i": item.number } as CSSProperties} />
                ))}
              </span>
              <b className="label">{two(group.rows.length)}</b>
              <span className="label">
                {group.title}
                <span className="sr-only">, {projects(group.rows.length)}</span>
              </span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function Row({ item }: { item: Listed }) {
  const { id, number, kind, title, summary, tech, live, liveLabel, code, story } = item;
  return (
    <li id={id} className="index-row scroll-mt-24">
      <span aria-hidden="true" className="index-number label">
        {two(number)}
      </span>
      <article>
        <p className="label text-[var(--muted-ink)]">{kind}</p>
        <h3 className="display-sm index-name">
          <span className={story ? "index-told" : undefined}>{title}</span>
        </h3>
        <p className="index-summary">{summary}</p>
        <p className="label index-tech text-[var(--muted-ink)]">{tech.join(" · ")}</p>
        <p className="index-links">
          {story && (
            <Link className="link" href={`/#${id}`}>
              See it in the story<span className="sr-only">: {title}</span>
            </Link>
          )}
          {live && (
            <a className="link" href={live}>
              {liveLabel ?? "Visit site"}
              <span className="sr-only">: {title}</span>
            </a>
          )}
          {code ? (
            <a className="link" href={code}>
              View code<span className="sr-only"> for {title}</span>
            </a>
          ) : (
            <span className="label index-private">
              Code is private<span className="sr-only">: {title}</span>
            </span>
          )}
        </p>
      </article>
    </li>
  );
}
