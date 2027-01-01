import { total } from "@/lib/catalogue";
import { About, Community } from "./MyUI/About";
import { Contact } from "./MyUI/Contact";
import { Cover } from "./MyUI/Cover";
import { NavBar } from "./MyUI/Navbar";
import { Rail } from "./MyUI/Rail";
import { Tiles } from "./MyUI/Tiles";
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
        {/* The count is worked out here, on the server, so the full list's words stay out of the tiles' script. */}
        <Tiles total={total} />
        <Community />
      </main>
      <Contact />
    </>
  );
}
