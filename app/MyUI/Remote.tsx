"use client";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { armRemote } from "@/lib/arm-remote";
import { followHand } from "@/lib/hand";
import { armMoves, type Kind, link } from "@/lib/remote";
import { cn } from "@/lib/utils";
import { Hold } from "./Hold";
import { Qr } from "./Qr";

type Mode = "screen" | "phone" | "camera";
const names: Record<Mode, string> = { screen: "On screen", phone: "Your phone", camera: "Camera" };
// How far one press on the page moves the gripper, mm, and one from a phone, which come less often.
const STEP = 7;
const PHONE_STEP = 16;
// The part of the camera's picture that covers the whole of the arm's bench, as shares of it, and
// the bench itself, mm from the shoulder.
const SEEN = [0.15, 0.85];
const BENCH = { x: [-40, 200], y: [200, 24] };
const across = (share: number, [from, to]: number[]) => from + (to - from) * Math.min(Math.max((share - SEEN[0]) / (SEEN[1] - SEEN[0]), 0), 1);

const arrows = [
  { name: "Up", area: "up", by: [0, 1], d: "M12 5l7 9H5z" },
  { name: "Left", area: "left", by: [-1, 0], d: "M5 12l9-7v14z" },
  { name: "Right", area: "right", by: [1, 0], d: "M19 12l-9 7V5z" },
  { name: "Down", area: "down", by: [0, -1], d: "M12 19l-7-9h14z" },
];

/** Arrows for the arm, and a button that gives it back to the scroll. */
function ArmPad() {
  return (
    <div className="pad" role="group" aria-label="Move the arm">
      {arrows.map(({ name, area, by, d }) => (
        <Hold key={name} aria-label={name} className="pad-key" style={{ gridArea: area }} every={70} act={() => armRemote.nudge(by[0] * STEP, by[1] * STEP)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={d} />
          </svg>
        </Hold>
      ))}
      <button type="button" className="pad-key pad-home label" style={{ gridArea: "home" }} onClick={() => armRemote.set(null)}>
        Home
      </button>
    </div>
  );
}

/** A code to scan, and whether a phone has been heard from. */
function PhoneLink({ kind }: { kind: Kind }) {
  const [address, setAddress] = useState("");
  const [state, setState] = useState<"waiting" | "linked" | "failed">("waiting");
  useEffect(() => {
    setAddress(`${location.origin}/remote?k=${kind}&r=${link.code()}`);
    let live = true;
    link.start().catch(() => live && setState("failed"));
    const unhear = link.hear(() => setState("linked"));
    return () => {
      live = false;
      unhear();
    };
  }, [kind]);
  return (
    <div className="phone-link">
      {address ? <Qr text={address} className="qr" /> : <span className="qr" />}
      <div>
        <p>Scan this with your phone’s camera. Your phone becomes the remote.</p>
        <p className="label mt-2" role="status" data-state={state}>
          {state === "linked" ? "Phone connected" : state === "failed" ? "The remote can’t be reached" : "Waiting for a phone"}
        </p>
      </div>
    </div>
  );
}

/** The camera, and a hand in front of it: the arm's gripper goes where the index finger points. */
function HandLink() {
  const video = useRef<HTMLVideoElement>(null);
  const stop = useRef<() => void>(undefined);
  const [state, setState] = useState<"off" | "starting" | "looking" | "found" | "failed">("off");
  const end = () => {
    stop.current?.();
    stop.current = undefined;
    armRemote.set(null);
  };
  useEffect(() => end, []);
  const start = async () => {
    if (!video.current) return;
    setState("starting");
    try {
      let live = true;
      const stopping = await followHand(video.current, (tip) => {
        if (!live) return;
        setState(tip ? "found" : "looking");
        if (tip) armRemote.set([across(tip.x, BENCH.x), across(tip.y, BENCH.y)]);
      });
      stop.current = () => {
        live = false;
        stopping();
      };
    } catch {
      setState("failed");
    }
  };
  const on = state === "looking" || state === "found";
  return (
    <div className="hand-link">
      <video ref={video} muted playsInline aria-label="Your camera" data-on={on} />
      <div>
        {on ? (
          <p role="status">{state === "found" ? "Got your hand. Point, and the arm follows your fingertip." : "Hold a hand up to the camera."}</p>
        ) : (
          <p>Hold up a hand and the arm follows your fingertip. The picture never leaves this device.</p>
        )}
        {state === "failed" && (
          <p className="mt-2" role="alert">
            The camera or the hand tracker didn’t start.
          </p>
        )}
        <button
          type="button"
          className="ask label mt-3"
          aria-pressed={on}
          disabled={state === "starting"}
          onClick={() => {
            if (on) {
              end();
              setState("off");
            } else start();
          }}
        >
          {on ? "Camera on" : state === "starting" ? "Starting" : "Turn camera on"}
        </button>
      </div>
    </div>
  );
}

/**
 * The remote for a scene: ways to take it over yourself. On the page; from a phone that scans a
 * code; and, for the arm, with a hand in front of the camera. It comes up when the scene has got
 * to the part that can be worked. `children` are the on-screen controls of a scene that brings
 * its own.
 */
export function Remote({ kind, on, children, className }: { kind: Kind; on: boolean; children?: ReactNode; className?: string }) {
  const [mode, setMode] = useState<Mode>("screen");
  const modes: Mode[] = kind === "arm" ? ["screen", "phone", "camera"] : ["screen", "phone"];

  // A phone's arrows move the arm, whichever of the ways is showing.
  useEffect(() => {
    if (kind !== "arm") return;
    return link.hear((item, name) => {
      if (item !== "view") return;
      if (name === armMoves.home) return armRemote.set(null);
      const by = { [armMoves.left]: [-1, 0], [armMoves.right]: [1, 0], [armMoves.up]: [0, 1], [armMoves.down]: [0, -1] }[name];
      if (by) armRemote.nudge(by[0] * PHONE_STEP, by[1] * PHONE_STEP);
    });
  }, [kind]);
  // Out of its scene, the arm goes back to the scroll.
  useEffect(() => {
    if (kind === "arm" && !on) armRemote.set(null);
  }, [kind, on]);

  return (
    <div className={cn("remote", className)} data-on={on} inert={!on}>
      <div className="remote-tabs" role="group" aria-label={kind === "arm" ? "Ways to move the arm yourself" : "Ways to work the room yourself"}>
        <span className="label" aria-hidden="true">
          Remote
        </span>
        {modes.map((name) => (
          <button key={name} type="button" className="label" data-mode={name} aria-pressed={mode === name} onClick={() => setMode(name)}>
            {names[name]}
          </button>
        ))}
      </div>
      <div className="remote-body">
        {mode === "screen" && (children ?? <ArmPad />)}
        {mode === "phone" && <PhoneLink kind={kind} />}
        {mode === "camera" && on && <HandLink />}
      </div>
    </div>
  );
}
