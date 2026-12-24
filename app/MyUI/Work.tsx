import { ActRobot } from "./ActRobot";
import { ActSpace } from "./ActSpace";
import { ActWeb } from "./ActWeb";

/** The work, in the three acts the cover's line promised: web apps, 3D scenes and the occasional robot. */
export function Work() {
  return (
    <section id="work" className="scroll-mt-16 bg-white">
      <div className="halftone" style={{ "--dot": "var(--ink)" } as React.CSSProperties} />
      <ActWeb />
      <ActSpace />
      <div className="halftone halftone-up" style={{ "--dot": "var(--blue)" } as React.CSSProperties} />
      <ActRobot />
    </section>
  );
}
