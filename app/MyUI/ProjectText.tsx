import type { Project } from "@/lib/site";
import { cn } from "@/lib/utils";

/** A project's write-up: what it is, what it's made with, and where to find it. */
export function ProjectText({
  project,
  count,
  dark,
  className,
}: {
  project: Project;
  /** A small line over the title, such as "1 of 3". */
  count?: string;
  /** For dark backgrounds. */
  dark?: boolean;
  className?: string;
}) {
  const { title, summary, tech, live, code, teardown } = project;
  return (
    <div className={className}>
      {count && <p className={cn("label", dark ? "text-white/70" : "text-[var(--muted-ink)]")}>{count}</p>}
      <h3 className="display-sm mt-3 text-3xl sm:text-5xl">{title}</h3>
      <p className="mt-4 max-w-[52ch] text-lg leading-relaxed text-pretty sm:text-xl sm:leading-relaxed">{summary}</p>
      <p className={cn("label mt-5", dark ? "text-white/70" : "text-[var(--muted-ink)]")}>{tech.join(" · ")}</p>
      <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-lg font-semibold">
        {live && (
          <a className="link" href={live}>
            Visit site<span className="sr-only">: {title}</span>
          </a>
        )}
        <a className="link" href={code}>
          View code<span className="sr-only"> for {title}</span>
        </a>
        {teardown && (
          <a className="link" href={`#${teardown}`}>
            See it taken apart<span className="sr-only">: {title}</span>
          </a>
        )}
      </p>
    </div>
  );
}
