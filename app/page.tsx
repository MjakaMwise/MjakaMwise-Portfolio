import { About } from "./MyUI/About";
import { Contact } from "./MyUI/Contact";
import { Hero } from "./MyUI/Hero";
import { NavBar } from "./MyUI/Navbar";
import { Work } from "./MyUI/Work";

export default function Home() {
  return (
    <>
      <NavBar />
      <main>
        <Hero />
        <Work />
        <About />
      </main>
      <Contact />
    </>
  );
}
