import type { Metadata } from "next";
import { total } from "@/lib/catalogue";
import { site } from "@/lib/site";
import { Catalogue } from "../MyUI/Catalogue";
import { NavBar } from "../MyUI/Navbar";

const title = `All projects | ${site.name}`;
const description = `All ${total} projects by ${site.name} (${site.handle}), a line each: robots, web apps, school and business systems, and sites for others.`;

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: "website" },
};

export default function Projects() {
  return (
    <>
      <NavBar />
      <Catalogue />
    </>
  );
}
