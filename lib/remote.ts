/**
 * The link between this site on a computer and its remote on a phone. It is the smart home's own:
 * the same Firebase database, under the same rules, which accept only the names of an item and of
 * a command, never code. A room code that nobody can guess ties one computer to one phone.
 *
 *   rooms/<code>/commands/<item> = { name, at }     what the phone asks for
 *   rooms/<code>/viewer          = { seen }         the computer saying it is there
 *
 * The rules know the smart home's items and nothing else, so the arm borrows one of them: the
 * phone's arrows are sent as the `view` item's left, right, top and back, and `start` sends the
 * arm home. The database's address and keys are not copied here. They are read from the smart
 * home's own page, so there is one place to change them.
 */
import type { Database } from "firebase/database";

const CONFIG = "https://mjakamwise.github.io/Smart-Home-Three-JS-Project/firebase-config.js";
// A database of your own, or the emulator's, in place of the smart home's.
const OTHER = process.env.NEXT_PUBLIC_REMOTE_DB;
// The computer says it is there this often, ms, and a phone takes it to be gone after three misses.
const BEAT = 25_000;
export const GONE = BEAT * 3;

export type Kind = "arm" | "home";
/** What the arm's remote can ask, and the name each goes by in the database. */
export const armMoves = { left: "left", right: "right", up: "top", down: "back", home: "start" } as const;
export type ArmMove = keyof typeof armMoves;
/** What the home's remote can ask: each switch, and the items and names for on and off. */
export const homeSwitches = {
  curtains: { items: ["curtain1", "curtain2"], on: "close", off: "open" },
  fan: { items: ["fan"], on: "on", off: "off" },
  dark: { items: ["light"], on: "night", off: "day" },
} as const;
export type HomeSwitch = keyof typeof homeSwitches;

export const codeWorks = (code: string) => /^[a-z0-9-]{4,40}$/.test(code);
/** A code that nobody can guess, without letters and digits that look alike. */
export function newCode() {
  const signs = "abcdefghjkmnpqrstuvwxyz23456789";
  const code = Array.from(crypto.getRandomValues(new Uint8Array(10)), (n) => signs[n % signs.length]);
  return `${code.slice(0, 5).join("")}-${code.slice(5).join("")}`;
}

let opening: Promise<{ db: Database; fire: typeof import("firebase/database") }> | undefined;
/** The database, opened the first time it is wanted. Nothing of Firebase is fetched before that. */
function open() {
  return (opening ??= (async () => {
    const text = await (await fetch(CONFIG)).text();
    const config = Object.fromEntries([...text.matchAll(/(\w+):\s*"([^"]+)"/g)].map(([, key, value]) => [key, value]));
    if (!config.databaseURL) throw new Error("The remote's settings could not be read.");
    if (OTHER) config.databaseURL = OTHER;
    const [{ initializeApp }, fire] = await Promise.all([import("firebase/app"), import("firebase/database")]);
    return { db: fire.getDatabase(initializeApp(config, "remote")), fire };
  })().catch((error) => {
    opening = undefined;
    throw error;
  }));
}

/**
 * On the computer: wait for what a phone asks of this room. Only what is asked after this is
 * heard. Returns how to stop.
 */
export async function listen(code: string, heard: (item: string, name: string) => void) {
  const { db, fire } = await open();
  const beat = () => fire.set(fire.ref(db, `rooms/${code}/viewer`), { seen: fire.serverTimestamp() }).catch(() => {});
  beat();
  const beating = window.setInterval(beat, BEAT);
  let last: Record<string, number> | null = null;
  const stop = fire.onValue(fire.ref(db, `rooms/${code}/commands`), (snapshot) => {
    const now: Record<string, { name?: string; at?: number }> = snapshot.val() ?? {};
    const was = last;
    last = Object.fromEntries(Object.entries(now).map(([item, command]) => [item, command.at ?? 0]));
    if (!was) return;
    for (const [item, command] of Object.entries(now)) {
      // A write is seen twice, first with this device's guess at the time: wait for the server's.
      if (command.name && (command.at ?? 0) > (was[item] ?? 0)) heard(item, command.name);
    }
  });
  return () => {
    window.clearInterval(beating);
    stop();
    fire.set(fire.ref(db, `rooms/${code}/viewer`), { seen: 0 }).catch(() => {});
  };
}

/** On the phone: ask for something. */
export async function send(code: string, item: string, name: string) {
  const { db, fire } = await open();
  await fire.set(fire.ref(db, `rooms/${code}/commands/${item}`), { name, at: fire.serverTimestamp() });
}

/** On the phone: whether a computer is listening to this room. Returns how to stop. */
export async function watch(code: string, tell: (there: boolean) => void) {
  const { db, fire } = await open();
  let seen = 0;
  let offset = 0;
  const say = () => tell(seen > 0 && Date.now() + offset - seen < GONE);
  const stops = [
    fire.onValue(fire.ref(db, ".info/serverTimeOffset"), (snapshot) => {
      offset = snapshot.val() ?? 0;
      say();
    }),
    fire.onValue(fire.ref(db, `rooms/${code}/viewer/seen`), (snapshot) => {
      seen = snapshot.val() ?? 0;
      say();
    }),
  ];
  const checking = window.setInterval(say, 5000);
  return () => {
    window.clearInterval(checking);
    stops.forEach((stop) => stop());
  };
}

const hearers = new Set<(item: string, name: string) => void>();
let room: string | undefined;
let linked: Promise<() => void> | undefined;
/** This page's own room: one code and one listener, shared by the arm and the home. */
export const link = {
  /** The code, kept for the life of the tab so that a reload doesn't cut the phone off. */
  code() {
    if (room) return room;
    try {
      const kept = sessionStorage.getItem("remote-room");
      room = kept && codeWorks(kept) ? kept : newCode();
      sessionStorage.setItem("remote-room", room);
    } catch {
      room = newCode();
    }
    return room;
  },
  hear(heard: (item: string, name: string) => void) {
    hearers.add(heard);
    return () => void hearers.delete(heard);
  },
  /** Start listening, once. */
  start() {
    return (linked ??= listen(link.code(), (item, name) => hearers.forEach((heard) => heard(item, name))).catch((error) => {
      linked = undefined;
      throw error;
    }));
  },
};
