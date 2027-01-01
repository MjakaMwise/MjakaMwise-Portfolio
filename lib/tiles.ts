import type { StaticImageData } from "next/image";
import { builds, more, projects, shots, tiles } from "./site";

/** A project as its tile on the home page needs it, whichever list in lib/site.ts it is from. */
export type Tile = {
  id: string;
  kind: string;
  title: string;
  summary: string;
  tech: string[];
  image?: StaticImageData;
  alt: string;
  /** A phone's screenshot, shown whole. */
  phone?: boolean;
  keep?: "center" | "left";
  /** The name of a drawing in BenchArt.tsx, where there is no screenshot. */
  art?: "hand" | "arm" | "terminal";
  live?: string;
  liveLabel?: string;
  /** Missing where the repository is private. */
  code?: string;
  teardown?: string;
};

const sources: Tile[] = [
  ...projects,
  ...builds,
  ...more.map((entry) => ({ ...entry, ...(shots[entry.id] ?? { alt: "" }) })),
];

/** The tiles, in the order lib/site.ts gives. An id that names nothing stops the build. */
export const tileList: Tile[] = tiles.order.map((id) => {
  const found = sources.find((item) => item.id === id);
  if (!found) throw new Error(`lib/site.ts: tiles.order names "${id}", which is no project, build or entry.`);
  return found;
});
