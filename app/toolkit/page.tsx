import type { Metadata } from "next";
import { counts } from "@/lib/skills";
import { site } from "@/lib/site";
import { NavBar } from "../MyUI/Navbar";
import { Skills } from "../MyUI/Skills";

const title = `Toolkit | ${site.name}`;
const description = `The ${counts.tools} tools behind ${counts.projects} projects by ${site.name} (${site.handle}): what each one built, and which ones are used together.`;

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: "website" },
};

export default function Toolkit() {
  return (
    <>
      <NavBar />
      <Skills />
    </>
  );
}
