import { total } from "@/lib/catalogue";
import { ActRobot } from "./ActRobot";
import { ActSpace } from "./ActSpace";
import { ActWeb } from "./ActWeb";
import { Bench } from "./Bench";
import { Halftone } from "./Halftone";
import { Teardowns } from "./Teardowns";

/**
 * The work, in the three acts the cover's line promised: web apps, 3D scenes and the occasional
 * robot. Then both arms taken apart, and the bench, with everything smaller.
 */
export function Work() {
  return (
    <section id="work" className="scroll-mt-16 bg-white">
      <Halftone dot="var(--ink)" />
      <ActWeb />
      <ActSpace />
      <ActRobot />
      <Teardowns />
      {/* The count is worked out here, on the server, so the list's own words stay out of the bench's script. */}
      <Bench total={total} />
    </section>
  );
}
