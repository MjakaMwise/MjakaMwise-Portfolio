import { links, site } from "@/lib/site";

const channels = [
  { label: "Email", href: links.email && `mailto:${links.email}` },
  { label: "WhatsApp", href: links.whatsapp },
  { label: "LinkedIn", href: links.linkedin },
  { label: "Instagram", href: links.instagram },
  { label: "GitHub", href: links.github },
].filter((c) => c.href);

export function Contact() {
  return (
    <footer id="contact" className="scroll-mt-16 bg-[var(--marigold)] pt-20 pb-8 sm:pt-28">
      <div className="wrap">
        <h2 className="display max-w-[12ch] text-[clamp(2.75rem,8vw,7rem)]">Let’s build something</h2>
        <p className="mt-6 max-w-[44ch] text-xl leading-snug font-medium text-pretty">
          Got a project, a question or a robot that won’t behave? Come and say
          hello.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          {channels.map((c, i) => (
            <a key={c.label} href={c.href} className={i === 0 ? "btn btn-solid" : "btn btn-line"}>
              {c.label}
            </a>
          ))}
        </div>
        <p className="mt-20 flex flex-wrap justify-between gap-x-8 gap-y-2 border-t-2 border-[var(--ink)] pt-5 font-medium">
          <span>{site.name}, also known as {site.handle}</span>
          <span>{site.location}</span>
        </p>
      </div>
    </footer>
  );
}
