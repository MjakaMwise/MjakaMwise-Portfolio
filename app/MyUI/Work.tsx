import Image from "next/image";
import { links, projects, type Project } from "@/lib/site";
import { cn } from "@/lib/utils";

const spans = ["lg:col-span-12", "lg:col-span-7", "lg:col-span-5", "lg:col-span-5", "lg:col-span-7"];

function Card({ project, className, lead }: { project: Project; className?: string; lead?: boolean }) {
  const { title, summary, tech, image, alt, phone, live, code } = project;
  return (
    <article id={project.id} className={cn("scroll-mt-28", lead && "lg:grid lg:grid-cols-[1.7fr_1fr] lg:items-end lg:gap-10", className)}>
      <div
        className={cn(
          "relative overflow-hidden rounded-xl border-2 border-[var(--ink)]",
          lead ? "aspect-[16/10]" : "aspect-[16/11] lg:aspect-auto lg:h-[25rem]",
          phone && "bg-[#1f9d70]",
        )}
      >
        {phone ? (
          <Image src={image} alt={alt} sizes="280px" className="absolute top-10 left-1/2 w-[min(17rem,62%)] -translate-x-1/2 rounded-t-3xl border-x-[6px] border-t-[6px] border-[var(--ink)]" />
        ) : (
          <Image src={image} alt={alt} fill sizes="(min-width: 1024px) 760px, 100vw" className="object-cover object-top" />
        )}
      </div>
      <div className={cn("mt-5", lead && "lg:mt-0")}>
        <h3 className={cn("display-sm", lead ? "text-4xl sm:text-5xl" : "text-3xl")}>{title}</h3>
        <p className="mt-3 max-w-[58ch] text-lg leading-relaxed text-pretty">{summary}</p>
        <p className="mt-3 text-[var(--muted-ink)]">{tech.join(", ")}</p>
        <p className="mt-4 flex gap-6 font-semibold">
          {live && <a className="link" href={live}>Visit site<span className="sr-only">: {title}</span></a>}
          <a className="link" href={code}>View code<span className="sr-only"> for {title}</span></a>
        </p>
      </div>
    </article>
  );
}

export function Work() {
  return (
    <section id="work" className="scroll-mt-16 bg-white py-20 sm:py-28">
      <div className="wrap">
        <h2 className="display text-[clamp(2.5rem,6vw,5rem)]">Things I’ve built</h2>
        <div className="mt-12 grid gap-x-10 gap-y-16 lg:grid-cols-12 lg:gap-y-20">
          {projects.map((p, i) => (
            <Card key={p.id} project={p} lead={i === 0} className={spans[i] ?? "lg:col-span-6"} />
          ))}
        </div>
        <p className="mt-16 max-w-[58ch] text-lg leading-relaxed">
          There’s more, including a{" "}
          <a className="link font-semibold" href="https://github.com/MjakaMwise/Hand-Gesture-Mouse-Controller">
            mouse you control with hand gestures
          </a>
          . Everything public is on{" "}
          <a className="link font-semibold" href={links.github}>my GitHub</a>.
        </p>
      </div>
    </section>
  );
}
