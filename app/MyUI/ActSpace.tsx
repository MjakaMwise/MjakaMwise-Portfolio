"use client";
import { useMotionValueEvent, useScroll, useSpring } from "motion/react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { roomShots, shotOf, stateInWords } from "@/lib/room-shots";
import { link } from "@/lib/remote";
import { projects } from "@/lib/site";
import { isStory, onStoryChange } from "@/lib/story";
import { cn } from "@/lib/utils";
import { ActHeading } from "./ActHeading";
import { Halftone } from "./Halftone";
import { Remote } from "./Remote";
import { Room } from "./Room";

const room = projects.find((p) => p.act === "space")!;
// How a tap on the phone reaches the room.
const route = ["Phone", "Firebase", "3D scene"];
// What the phone can ask of the room, and how far through the scene's scroll each is asked.
const asks = [
  { name: "Draw curtains", at: 0.42 },
  { name: "Spin fan", at: 0.55 },
  { name: "Kill lights", at: 0.68 },
];
// From here to the end, the drawing gives way to a picture of the real room. The pictures are
// fetched a little before that, so the first is there when it is wanted.
const REAL = 0.86;
// The remote comes up once the room has stood up.
const HANDS_ON = 0.3;
// What a phone can ask of the room, as the smart home's own remote names it: which switch, and on or off.
const heard: Record<string, [ask: number, on: string]> = { curtain1: [0, "close"], curtain2: [0, "close"], fan: [1, "on"], light: [2, "night"] };
const NEAR = 0.6;
const shotNames = Object.keys(roomShots);

/**
 * The 3D scene. As a story its room is a drawing that starts as a flat plan, like a web page, and
 * stands up as you scroll. Then the scroll works the phone: the curtains draw, the fan spins and
 * the lights go out, on the page as well as in the room. It ends on a picture of the real thing,
 * set the same way, which goes on obeying the switches. Plain, there is the picture and the write-up.
 */
export function ActSpace() {
  const scene = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: scene, offset: ["start start", "end end"] });
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 28, restDelta: 0.0005 });

  // How many of the asks the scroll has got to, which of them have been turned over by hand since,
  // and how many times anything has been asked at all.
  const [reached, setReached] = useState(0);
  const [turned, setTurned] = useState(() => asks.map(() => false));
  const [sent, setSent] = useState(0);
  const [real, setReal] = useState(false);
  const [near, setNear] = useState(false);
  const [hands, setHands] = useState(false);
  const reachedNow = useRef(0);
  // The pictures of the real room wanted so far, the latest last, and those that have arrived.
  const [wanted, setWanted] = useState<string[]>([]);
  const [arrived, setArrived] = useState<string[]>([]);

  useMotionValueEvent(scrollYProgress, "change", (value) => {
    const story = isStory();
    const now = story ? asks.filter((ask) => value >= ask.at).length : 0;
    if (now !== reached) {
      // The scroll takes back whichever switch it has just passed.
      const [from, to] = [Math.min(now, reached), Math.max(now, reached)];
      setTurned((was) => was.map((flag, i) => (i >= from && i < to ? false : flag)));
      setReached(now);
      setSent((count) => count + 1);
    }
    setReal(story && value >= REAL);
    setNear(story && value >= NEAR);
    setHands(value >= HANDS_ON);
  });
  useEffect(() => {
    reachedNow.current = reached;
  }, [reached]);
  // A phone sets a switch, whatever the scroll has done with it.
  useEffect(
    () =>
      link.hear((item, name) => {
        if (!heard[item]) return;
        const [ask, on] = heard[item];
        setTurned((was) => was.map((flag, i) => (i === ask ? (name === on) !== i < reachedNow.current : flag)));
        setSent((count) => count + 1);
      }),
    [],
  );

  // Plain, there is no drawing to ask anything of.
  useEffect(
    () =>
      onStoryChange(() => {
        if (isStory()) return;
        setReached(0);
        setTurned(asks.map(() => false));
        setReal(false);
      }),
    [],
  );

  const done = asks.map((_, i) => i < reached !== turned[i]);
  const [curtains, fan, dark] = done;
  const shot = shotOf({ curtains, fan, dark });
  useEffect(() => {
    if (near) setWanted((was) => (was.at(-1) === shot ? was : [...was.filter((name) => name !== shot), shot]));
  }, [near, shot]);

  const press = (i: number) => {
    setTurned((was) => was.map((flag, j) => (j === i ? !flag : flag)));
    setSent((count) => count + 1);
  };

  return (
    <div id="space" className="scroll-mt-16">
      <ActHeading act="space" />
      <div ref={scene} data-scene className="relative story:h-[300vh]">
        <div
          data-dark={dark || undefined}
          className={cn("room-stage story:sticky story:top-0 story:h-screen story:overflow-hidden", dark && "on-dark")}
        >
          <div
            id={room.id}
            data-at="0"
            className="wrap grid scroll-mt-28 items-center gap-x-16 gap-y-10 plain:pb-24 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] plain:lg:pb-36 story:h-svh story:grid-rows-[minmax(0,1fr)_auto] story:gap-y-4 story:pt-20 story:pb-5 story:lg:grid-rows-1 story:lg:pt-24 story:lg:pb-10"
          >
            <div className="room-view relative min-h-0 plain:hidden story:h-full">
              <Room progress={progress} asked={{ curtains, fan, dark }} className="room-drawing size-full" data-off={real} />
              <figure className="room-real" data-on={real}>
                {/* The latest picture lies over the one before, which shows until it has arrived. */}
                <div role="img" aria-label={`${room.alt}: ${stateInWords({ curtains, fan, dark })}`} className="room-real-frame">
                  {shotNames
                    .filter((name) => wanted.includes(name))
                    .map((name) => (
                      <Image
                        key={name}
                        src={roomShots[name]}
                        alt=""
                        loading="eager"
                        sizes="(min-width: 1024px) 720px, 100vw"
                        className="shot"
                        style={{ zIndex: wanted.indexOf(name) }}
                        data-on={arrived.includes(name) && wanted.indexOf(name) >= wanted.length - 2}
                        onLoad={() => setArrived((was) => (was.includes(name) ? was : [...was, name]))}
                      />
                    ))}
                </div>
                <figcaption className="label">The real scene</figcaption>
              </figure>
            </div>
            <div className="pr-3 story:hidden">
              <div className="relative aspect-[16/10] overflow-hidden rounded-xl border-2 border-[var(--ink)] shadow-[0.75rem_0.75rem_0_var(--blue)]">
                <Image src={room.image} alt={room.alt} fill sizes="(min-width: 1024px) 720px, 100vw" className="object-cover" />
              </div>
            </div>

            <div>
              <h3 className="display-sm text-3xl sm:text-5xl">{room.title}</h3>
              <p className="mt-4 max-w-[52ch] text-lg leading-relaxed text-pretty sm:text-xl sm:leading-relaxed story:max-sm:mt-3 story:max-sm:text-base story:max-sm:leading-normal">
                {room.summary}
              </p>
              <p className="label mt-5 opacity-65 story:max-sm:hidden">{room.tech.join(" · ")}</p>
              <Remote kind="home" on={hands} className="mt-6 plain:hidden story:max-sm:mt-3">
                <div className="flex flex-wrap gap-2" role="group" aria-label="The phone’s controls">
                  {asks.map((ask, i) => (
                    <button key={ask.name} type="button" aria-pressed={done[i]} onClick={() => press(i)} className="ask label">
                      {ask.name}
                    </button>
                  ))}
                </div>
                <p className="label mt-3 opacity-65 max-sm:hidden">Keep scrolling, or press them yourself</p>
              </Remote>
              <p className="mt-6 text-lg font-semibold story:max-sm:mt-3">
                <a className="link" href={room.code}>
                  View code<span className="sr-only"> for {room.title}</span>
                </a>
              </p>
              <ol
                key={sent}
                aria-label="How a tap reaches the room"
                className="label mt-9 flex max-w-md items-center gap-3 story:max-lg:hidden story:[@media(max-height:700px)]:hidden"
              >
                {route.flatMap((stop, i) => [
                  i > 0 && <li key={`${stop}-wire`} aria-hidden="true" className="wire" />,
                  <li key={stop} className="rounded-full border-2 border-current px-3 py-1.5 whitespace-nowrap">
                    {stop}
                  </li>,
                ])}
              </ol>
            </div>
          </div>
        </div>
      </div>
      {/* The ink of what comes next comes up out of whatever this scene ended on. */}
      <Halftone up dot="var(--ink)" className={cn("transition-colors duration-700", dark && "story:bg-[var(--ink)]")} />
    </div>
  );
}
