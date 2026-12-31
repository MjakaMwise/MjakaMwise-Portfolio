"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { type ArmMove, armMoves, codeWorks, type HomeSwitch, homeSwitches, type Kind, send, watch } from "@/lib/remote";
import { Hold } from "./Hold";

const kinds: { kind: Kind; name: string }[] = [
  { kind: "arm", name: "Robot arm" },
  { kind: "home", name: "Smart home" },
];
const arrows: { move: ArmMove; name: string; d: string }[] = [
  { move: "up", name: "Up", d: "M12 5l7 9H5z" },
  { move: "left", name: "Left", d: "M5 12l9-7v14z" },
  { move: "right", name: "Right", d: "M19 12l-9 7V5z" },
  { move: "down", name: "Down", d: "M12 19l-7-9h14z" },
];
const switches: { name: HomeSwitch; text: string }[] = [
  { name: "curtains", text: "Draw curtains" },
  { name: "fan", text: "Spin fan" },
  { name: "dark", text: "Kill lights" },
];

/**
 * The remote, on a phone. Its address carries the room's code and which of the two it starts on.
 * It sends the names of commands and nothing else: see lib/remote.ts.
 */
export function RemotePad() {
  const query = useSearchParams();
  const code = (query.get("r") ?? "").toLowerCase();
  const works = codeWorks(code);
  const [kind, setKind] = useState<Kind>(query.get("k") === "home" ? "home" : "arm");
  const [there, setThere] = useState<boolean>();
  const [failed, setFailed] = useState(false);
  const [on, setOn] = useState<Record<HomeSwitch, boolean>>({ curtains: false, fan: false, dark: false });

  useEffect(() => {
    if (!works) return;
    let stop: (() => void) | undefined;
    let live = true;
    watch(code, setThere).then(
      (stopping) => (live ? (stop = stopping) : stopping()),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
      stop?.();
    };
  }, [code, works]);

  const ask = (item: string, name: string) =>
    send(code, item, name).then(
      () => setFailed(false),
      () => setFailed(true),
    );
  const flip = (name: HomeSwitch) => {
    const next = !on[name];
    setOn({ ...on, [name]: next });
    const { items, on: yes, off } = homeSwitches[name];
    items.forEach((item) => ask(item, next ? yes : off));
  };

  if (!works) {
    return (
      <div className="remote-pad">
        <p className="label">Remote</p>
        <h1 className="display-sm text-3xl">No screen to control</h1>
        <p>Open the portfolio on a computer, scroll to the robot arm or the smart home, choose “Your phone” and scan the code there.</p>
        <Link className="link font-semibold" href="/">
          Go to the portfolio
        </Link>
      </div>
    );
  }

  return (
    <div className="remote-pad" data-dark={(kind === "home" && on.dark) || undefined}>
      <p className="label">MjakaMwise · Remote</p>
      <div className="remote-tabs" role="group" aria-label="What to control">
        {kinds.map((each) => (
          <button key={each.kind} type="button" className="label" aria-pressed={kind === each.kind} onClick={() => setKind(each.kind)}>
            {each.name}
          </button>
        ))}
      </div>
      <p className="label remote-there" role="status" data-there={failed ? "failed" : there}>
        {failed ? "Not sent. Check your connection" : there === undefined ? "Looking for the screen" : there ? "The screen is listening" : "No screen is open. Scan the code again"}
      </p>

      {kind === "arm" ? (
        <div className="pad" role="group" aria-label="Move the arm">
          {arrows.map(({ move, name, d }) => (
            <Hold key={move} aria-label={name} className="pad-key" style={{ gridArea: move }} every={170} act={() => ask("view", armMoves[move])}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d={d} />
              </svg>
            </Hold>
          ))}
          <button type="button" className="pad-key pad-home label" style={{ gridArea: "home" }} onClick={() => ask("view", armMoves.home)}>
            Home
          </button>
        </div>
      ) : (
        <div className="remote-switches" role="group" aria-label="The room’s switches">
          {switches.map(({ name, text }) => (
            <button key={name} type="button" aria-pressed={on[name]} onClick={() => flip(name)}>
              <span className="display-sm">{text}</span>
              <span className="label">{on[name] ? "On" : "Off"}</span>
            </button>
          ))}
        </div>
      )}
      <p className="remote-hint">{kind === "arm" ? "Hold an arrow and watch the arm on the big screen. Home gives it back to the page." : "Tap a switch and the room on the big screen does it."}</p>
    </div>
  );
}
