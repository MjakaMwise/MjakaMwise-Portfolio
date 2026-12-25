import { ActRobot } from "./ActRobot";
import { ActSpace } from "./ActSpace";
import { ActWeb } from "./ActWeb";
import { Bench } from "./Bench";
import { Halftone } from "./Halftone";

/**
 * The work, in the three acts the cover's line promised: web apps, 3D scenes and the occasional
 * robot. Then the bench, with everything smaller.
 */
export function Work() {
  return (
    <section id="work" className="scroll-mt-16 bg-white">
      <Halftone dot="var(--ink)" />
      <ActWeb />
      <ActSpace />
      <ActRobot />
      <Bench />
    </section>
  );
}
