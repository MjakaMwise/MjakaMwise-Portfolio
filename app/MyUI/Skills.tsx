import Link from "next/link";
import { counts } from "@/lib/skills";
import { links } from "@/lib/site";
import { Halftone } from "./Halftone";
import { SkillOrb } from "./SkillOrb";

/** The toolkit's own page, at /toolkit: the orb's whole story, then the ways on. */
export function Skills() {
  return (
    <>
      <main className="on-dark bg-[var(--ink)] text-white">
        <SkillOrb />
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
