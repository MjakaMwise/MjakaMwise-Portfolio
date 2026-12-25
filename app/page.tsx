import { About } from "./MyUI/About";
import { Contact } from "./MyUI/Contact";
import { Cover } from "./MyUI/Cover";
import { NavBar } from "./MyUI/Navbar";
import { Rail } from "./MyUI/Rail";
import { Work } from "./MyUI/Work";

export default function Home() {
  return (
    <>
      <NavBar />
      <Rail />
      <main>
        <Cover />
        <Work />
        <About />
      </main>
      <Contact />
    </>
  );
}
