import { ActRobot } from "./ActRobot";
import { ActSpace } from "./ActSpace";
import { Halftone } from "./Halftone";
import { Teardowns } from "./Teardowns";

/**
 * The work that gets a scene of its own: the robotic arm first, then the smart home, then both
 * arms taken apart. The toolkit and the rest of the projects follow it on the page.
 */
export function Work() {
  return (
    <section id="work" className="scroll-mt-16 bg-white">
      {/* The cover ended on ink, and the robot's sheet is blue. */}
      <Halftone dot="var(--ink)" className="bg-[var(--blue)]" />
      <ActRobot />
      <Halftone dot="var(--blue)" />
      <ActSpace />
      <Teardowns />
    </section>
  );
}
