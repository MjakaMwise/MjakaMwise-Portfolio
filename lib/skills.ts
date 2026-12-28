import { catalogue, type Listed, total } from "./catalogue";
import { groups, type Layer, layers, placed } from "./site";

/** Another tool, and how many projects use both. */
export type Pair = { slug: string; name: string; shared: number };

/** One tool: every project that names it, and the tools it turns up beside. */
export type Skill = {
  slug: string;
  name: string;
  layer: Layer;
  projects: Listed[];
  /** The heading most of its projects are under, and how many of them. */
  home: { title: string; count: number };
  /** The tools it shares the most projects with, most first. */
  pairs: Pair[];
};

const slug = (name: string) =>
  `tool-${name
    .toLowerCase()
    .replace(/\+/g, "p")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")}`;

const rows = catalogue.flatMap((group) => group.rows);
const names = [...new Set(rows.flatMap((item) => item.tech))];
const using = (name: string) => rows.filter((item) => item.tech.includes(name));
const both = (a: string, b: string) => rows.filter((item) => item.tech.includes(a) && item.tech.includes(b)).length;

/** Every tool a project names, the most used first. A tool nobody has placed counts as the web's. */
export const skills: Skill[] = names
  .map((name): Skill => {
    const projects = using(name);
    const home = (Object.keys(groups) as (keyof typeof groups)[])
      .map((id) => ({ title: groups[id].title, count: projects.filter((item) => item.group === id).length }))
      .sort((a, b) => b.count - a.count)[0];
    const pairs = names
      .filter((other) => other !== name)
      .map((other) => ({ slug: slug(other), name: other, shared: both(name, other) }))
      .filter((pair) => pair.shared > 0)
      .sort((a, b) => b.shared - a.shared || a.name.localeCompare(b.name))
      .slice(0, 5);
    return { slug: slug(name), name, layer: placed[name] ?? "web", projects, home, pairs };
  })
  .sort((a, b) => b.projects.length - a.projects.length || a.name.localeCompare(b.name));

/** The toolkit under its three layers. A tool with two projects or more gets a story; the rest are listed. */
export const shelves = (Object.keys(layers) as Layer[]).map((id) => {
  const mine = skills.filter((skill) => skill.layer === id);
  return {
    id,
    ...layers[id],
    stories: mine.filter((skill) => skill.projects.length > 1),
    once: mine.filter((skill) => skill.projects.length === 1),
  };
});

/** The pairs of tools that share the most projects. */
export const together = skills
  .flatMap((a, i) => skills.slice(i + 1).map((b) => ({ a, b, shared: both(a.name, b.name) })))
  .filter((pair) => pair.shared > 2)
  .sort((x, y) => y.shared - x.shared)
  .slice(0, 8);

/** The home page's three layers: the most used tools of each, and anything kept by hand. */
export const toolkit = shelves.map(({ id, area, extra }) => ({
  area,
  tools: [
    ...skills
      .filter((skill) => skill.layer === id)
      .slice(0, 6)
      .map((skill) => skill.name),
    ...extra,
  ].join(", "),
}));

export const counts = { tools: skills.length, projects: total };

/** Every pair of tools that share a project, for the lines drawn between them. */
export const ties = skills
  .flatMap((a, i) => skills.slice(i + 1).map((b) => ({ a: a.slug, b: b.slug, shared: both(a.name, b.name) })))
  .filter((tie) => tie.shared > 0);
