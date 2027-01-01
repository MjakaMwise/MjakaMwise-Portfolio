import { builds, type Group, groups, more, projects, tiles } from "./site";

/** What a project, a build and an entry have in common, which is all a row of the list needs. */
type Source = {
  id: string;
  group: Group;
  kind: string;
  title: string;
  summary: string;
  tech: string[];
  live?: string;
  liveLabel?: string;
  /** Missing where the repository is private. */
  code?: string;
};

/** One row of the full list. */
export type Listed = Source & {
  /** Told in full on the home page, where an element has this row's id. */
  story: boolean;
  /** Its place on the list, from 1. */
  number: number;
};

const row = ({ id, group, kind, title, summary, tech, live, liveLabel, code }: Source, story: boolean) => ({
  id,
  group,
  kind,
  title,
  summary,
  tech,
  live,
  liveLabel,
  code,
  story,
});

// On the home page: the robot's and the room's own scenes, and whatever has a tile.
const onHome = new Set([...projects.filter((p) => p.act !== "web").map((p) => p.id), ...tiles.order]);
const everything = [...projects, ...builds, ...more].map((item) => row(item, onHome.has(item.id)));

// An id is an address on the page, and so is a heading's key. Two things that share one stop the
// build here, which is better than a link that lands on the wrong row.
const taken = new Set<string>(Object.keys(groups));
for (const { id } of everything) {
  if (taken.has(id)) throw new Error(`lib/site.ts: "${id}" is used as an id twice, or is also a heading of the full list.`);
  taken.add(id);
}

/**
 * All the work on the site as one list, under the headings in `groups` and in their order. Under a
 * heading, what the story tells comes first, and after that everything keeps the order it has in
 * lib/site.ts. The rows are numbered straight through.
 */
export const catalogue = (Object.keys(groups) as Group[])
  .map((id) => ({ id, ...groups[id], rows: everything.filter((item) => item.group === id).sort((a, b) => Number(b.story) - Number(a.story)) }))
  .filter((group) => group.rows.length > 0)
  .map((group, g, all) => {
    const before = all.slice(0, g).reduce((sum, earlier) => sum + earlier.rows.length, 0);
    return { ...group, rows: group.rows.map((item, i): Listed => ({ ...item, number: before + i + 1 })) };
  });

/** How many pieces of work there are, and how many of them the story tells. */
export const total = everything.length;
export const told = everything.filter((item) => item.story).length;
