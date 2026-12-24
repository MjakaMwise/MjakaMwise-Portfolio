import { toolkit } from "@/lib/site";

export function About() {
  return (
    <section id="about" className="scroll-mt-16 bg-[var(--ink)] py-20 text-white sm:py-28">
      <div className="wrap grid gap-14 lg:grid-cols-[1.25fr_1fr] lg:gap-20">
        <div>
          <h2 className="display text-[clamp(2.5rem,6vw,5rem)] text-[var(--marigold)]">
            I like knowing how things work
          </h2>
          <div className="mt-8 max-w-[60ch] space-y-5 text-lg leading-relaxed text-pretty">
            <p>
              I’m a self-taught developer. Curiosity took me from web pages to
              robotics, 3D printing and interfaces you control with your hands,
              and I still move between the screen and the workbench.
            </p>
            <p>
              I’ve volunteered with Hatua Network, IOMe Innovation Hub and
              Swahilipot Hub Foundation, building things for them and teaching
              digital literacy along the way.
            </p>
          </div>
        </div>
        <dl className="self-end">
          {toolkit.map(({ area, tools }) => (
            <div key={area} className="border-t border-white/25 py-6">
              <dt className="display-sm text-2xl">{area}</dt>
              <dd className="mt-2 text-lg leading-relaxed text-white/80">{tools}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
