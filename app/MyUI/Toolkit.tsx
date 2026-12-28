"use client";
import { motion, useScroll, useSpring, useTransform } from "motion/react";
import { type CSSProperties, useRef } from "react";
import Link from "next/link";
import { counts, toolkit } from "@/lib/skills";
import { isStory } from "@/lib/story";

const VIEW = { w: 750, h: 660 };
// A layer is a square slab, this far from its middle to an edge, seen from above one corner.
const HALF = 120;
const THICK = 16;
const ISO = "matrix(0.866 0.5 -0.866 0.5 0 0)";
const CORNER = { x: 0.866 * 2 * HALF, y: HALF };
const MIDDLE = { x: 228, y: VIEW.h / 2 - THICK / 2 };
// Layers sit this far apart closed, and this much further taken apart.
const CLOSED = 24;
const OPENED = 164;
// Where a layer's name is written, and how many characters fit on a line of it.
const TEXT = { x: 500, width: 28 };
// The share of a pinned scene's scroll that the taking apart is done by.
const DONE = 0.7;

// Top face, then the two sides that show, light to dark.
const faces = [
  ["var(--marigold)", "#c79900", "#9a7600"],
  ["#fff", "#cdc9c0", "#a5a198"],
  ["var(--blue)", "#182fc4", "#101f8a"],
];

// What is drawn on each layer, on the flat, before it is laid down: a page, a rack of servers, a circuit.
const drawings = [
  <g key="web" fill="var(--ink)">
    <rect x={-HALF} y={-HALF} width={2 * HALF} height={34} fillOpacity={0.16} />
    {[0, 1, 2].map((i) => (
      <circle key={i} cx={-98 + i * 17} cy={-103} r={5} />
    ))}
    <rect x={-96} y={-62} width={132} height={17} rx={3} />
    <rect x={-96} y={-34} width={176} height={7} rx={3} fillOpacity={0.45} />
    <rect x={-96} y={-19} width={140} height={7} rx={3} fillOpacity={0.45} />
    <rect x={-96} y={10} width={86} height={78} rx={8} fill="#fff" />
    <rect x={6} y={10} width={86} height={78} rx={8} fillOpacity={0.16} />
  </g>,
  <g key="behind" fill="none" stroke="var(--ink)" strokeWidth={3}>
    {[0, 1, 2].map((i) => (
      <g key={i} transform={`translate(0 ${-92 + i * 64})`}>
        <rect x={-96} width={192} height={48} rx={9} />
        <circle cx={-72} cy={24} r={6} fill="var(--ink)" stroke="none" />
        <circle cx={-52} cy={24} r={6} fill="var(--ink)" fillOpacity={0.3} stroke="none" />
        <path d="M10 17h62M10 31h40" />
      </g>
    ))}
  </g>,
  <g key="bench" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
    <rect x={-34} y={-34} width={68} height={68} rx={6} fill="#fff" stroke="none" />
    <path d="M-34 -16H-70V-84M-34 16H-88V60M34 -16H84V-64M34 16H62V84M-16 -34V-92M16 34V72H-30" />
    {[
      [-70, -84],
      [-88, 60],
      [84, -64],
      [62, 84],
      [-16, -92],
      [-30, 72],
    ].map(([x, y]) => (
      <circle key={`${x} ${y}`} cx={x} cy={y} r={7} fill="#fff" stroke="none" />
    ))}
  </g>,
];

// Break a line of text where it would pass a width in characters, at a space.
function wrap(text: string, width: number) {
  return text.split(" ").reduce<string[]>((lines, word) => {
    const last = lines.length - 1;
    if (last >= 0 && lines[last].length + word.length < width) lines[last] += ` ${word}`;
    else lines.push(word);
    return lines;
  }, []);
}

let wide: MediaQueryList | undefined;
// Whether the scene is pinned to the window: as a story, where there is room for it side by side.
const pinned = () => isStory() && (wide ??= window.matchMedia("(min-width: 64rem)")).matches;

/**
 * The toolkit as a stack of three layers, which scrolling takes apart. Each layer, once clear of
 * the others, is named along with what it is made of. On a wide window the scene pins while that
 * happens. On a narrow one the stack comes apart as it passes, and the names are listed under it.
 */
export function Toolkit() {
  const scene = useRef<HTMLDivElement>(null);
  const figure = useRef<HTMLDivElement>(null);
  const { scrollYProgress: through } = useScroll({ target: scene, offset: ["start start", "end end"] });
  const { scrollYProgress: passing } = useScroll({ target: figure, offset: ["start 0.85", "center 0.5"] });
  const asked = useTransform(() => {
    const [held, passed] = [through.get(), passing.get()];
    return typeof window !== "undefined" && pinned() ? Math.min(held / DONE, 1) : passed;
  });
  const explode = useSpring(asked, { stiffness: 120, damping: 26 });
  // Each layer moves from the middle one by its place in the stack times the gap between layers.
  const lift = (place: number): CSSProperties => ({
    transform: `translateY(calc(${place} * (${CLOSED}px + var(--explode) * ${OPENED}px)))`,
  });

  return (
    <div ref={scene} data-scene className="relative story:lg:h-[200vh]">
      <div className="story:lg:sticky story:lg:top-0 story:lg:h-screen story:lg:overflow-hidden">
        <motion.div
          className="wrap stack grid items-center gap-x-16 pt-16 pb-10 sm:pt-24 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] story:lg:h-svh story:lg:pt-20 story:lg:pb-8"
          style={{ "--explode": explode } as CSSProperties}
        >
          <div className="stack-title">
            <p className="label text-white/70">Toolkit</p>
            <h2 className="display mt-5 text-[var(--marigold)]">
              <span className="block whitespace-nowrap">
                The full <br className="max-lg:hidden" />
                stack,
              </span>{" "}
              taken <br className="max-lg:hidden" />
              apart
            </h2>
            <p className="mt-6 text-lg font-semibold">
              <Link className="link" href="/toolkit">
                All {counts.tools} tools, and what each one built
              </Link>
            </p>
          </div>

          <div ref={figure} className="max-lg:mt-6">
            <div className="overflow-hidden lg:overflow-visible">
              <svg
                viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
                aria-hidden="true"
                className="block w-[164%] max-w-none lg:mx-auto lg:w-[min(100%,(100svh-9rem)*750/660)]"
              >
                {/* From the bottom up, so that each layer is drawn over the one under it. */}
                {toolkit
                  .map(({ area, tools }, i) => (
                    <g key={area} style={lift(i - 1)}>
                      <g transform={`translate(${MIDDLE.x} ${MIDDLE.y})`}>
                        <path d={`M${-CORNER.x} 0L0 ${CORNER.y}v${THICK}L${-CORNER.x} ${THICK}Z`} fill={faces[i][1]} />
                        <path d={`M0 ${CORNER.y}L${CORNER.x} 0v${THICK}L0 ${CORNER.y + THICK}Z`} fill={faces[i][2]} />
                        <g transform={ISO}>
                          <rect x={-HALF} y={-HALF} width={2 * HALF} height={2 * HALF} fill={faces[i][0]} />
                          {drawings[i]}
                        </g>
                      </g>
                      <g className="stack-name max-lg:hidden" style={{ "--place": i } as CSSProperties}>
                        <path d={`M${MIDDLE.x + CORNER.x + 10} ${MIDDLE.y}H${TEXT.x - 18}`} stroke="#fff" strokeOpacity={0.5} strokeWidth={1.5} />
                        <circle cx={MIDDLE.x + CORNER.x + 10} cy={MIDDLE.y} r={4} fill="#fff" />
                        <text className="display-sm" x={TEXT.x} y={MIDDLE.y - 4} fontSize={30} fill="#fff">
                          {area}
                        </text>
                        <text x={TEXT.x} y={MIDDLE.y + 4} fontSize={18} fill="#fff" fillOpacity={0.8}>
                          {wrap(tools, TEXT.width).map((line) => (
                            <tspan key={line} x={TEXT.x} dy={25}>
                              {line}
                            </tspan>
                          ))}
                        </text>
                      </g>
                    </g>
                  ))
                  .reverse()}
              </svg>
            </div>
            <dl className="mt-4 lg:sr-only">
              {toolkit.map(({ area, tools }, i) => (
                <div key={area} className="flex gap-4 border-t border-white/25 py-5">
                  <span aria-hidden="true" className="mt-2 size-3.5 flex-none rounded-full" style={{ background: faces[i][0] }} />
                  <div>
                    <dt className="display-sm text-2xl">{area}</dt>
                    <dd className="mt-1.5 text-lg leading-relaxed text-white/80">{tools}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
