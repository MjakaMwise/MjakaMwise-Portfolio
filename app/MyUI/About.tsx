import { community } from "@/lib/site";
import { Halftone } from "./Halftone";
import { Reveal } from "./Reveal";
import { SkillOrb } from "./SkillOrb";

/** The toolkit, told by the orb. It follows the ink of the arms taken apart, so nothing parts them. */
export function About() {
  return (
    <section id="about" className="scroll-mt-16 bg-[var(--ink)] text-white">
      <SkillOrb short />
    </section>
  );
}

/** Where the work is passed on. It closes the page, after the tiles. */
export function Community() {
  return (
    <section className="bg-[var(--ink)] text-white">
      <Halftone dot="var(--marigold)" />
      <div className="wrap grid gap-x-20 gap-y-10 pt-16 pb-24 sm:pb-32 lg:grid-cols-[1fr_1.2fr]">
        <h2 className="display text-[clamp(2.5rem,6.6vw,5.75rem)] text-[var(--marigold)] lg:col-span-2">And I pass it on</h2>
        <p className="max-w-[40ch] text-xl leading-relaxed text-pretty sm:text-2xl sm:leading-relaxed">{community.story}</p>
        <ul>
          {community.places.map((place, i) => (
            <Reveal key={place} as="li" delay={i * 0.12} className="display-sm border-t border-white/25 py-6 text-[clamp(1.6rem,3.4vw,2.6rem)] last:border-b">
              {place}
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
