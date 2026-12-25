import type { StaticImageData } from "next/image";
import drawnDayFan from "@/app/assets/work/home/drawn-day-fan.jpg";
import drawnDayStill from "@/app/assets/work/home/drawn-day-still.jpg";
import drawnNightFan from "@/app/assets/work/home/drawn-night-fan.jpg";
import drawnNightStill from "@/app/assets/work/home/drawn-night-still.jpg";
import openDayFan from "@/app/assets/work/home/open-day-fan.jpg";
import openDayStill from "@/app/assets/work/home/open-day-still.jpg";
import openNightFan from "@/app/assets/work/home/open-night-fan.jpg";
import openNightStill from "@/app/assets/work/home/open-night-still.jpg";

/** What can be asked of the room: its curtains drawn, its fan spinning, its lights out. */
export type RoomState = { curtains: boolean; fan: boolean; dark: boolean };

/**
 * Screenshots of the real 3D room, one for every way those three can be set. Each is the project's
 * own page, so its switches along the bottom show the same setting.
 */
export const roomShots: Record<string, StaticImageData> = {
  "open-day-still": openDayStill,
  "open-day-fan": openDayFan,
  "drawn-day-still": drawnDayStill,
  "drawn-day-fan": drawnDayFan,
  "open-night-still": openNightStill,
  "open-night-fan": openNightFan,
  "drawn-night-still": drawnNightStill,
  "drawn-night-fan": drawnNightFan,
};

/** The name of the screenshot that shows the room in a state. */
export const shotOf = ({ curtains, fan, dark }: RoomState) =>
  `${curtains ? "drawn" : "open"}-${dark ? "night" : "day"}-${fan ? "fan" : "still"}`;

/** That state in words, for whoever can't see the screenshot. */
export const stateInWords = ({ curtains, fan, dark }: RoomState) =>
  `curtains ${curtains ? "drawn" : "open"}, fan ${fan ? "spinning" : "still"}, ${dark ? "lights out" : "lights on"}`;
