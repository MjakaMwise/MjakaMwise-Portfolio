import type { StaticImageData } from "next/image";
import chemLab from "@/app/assets/builds/chem-lab.jpg";
import president from "@/app/assets/builds/president.jpg";
import snake from "@/app/assets/builds/snake.jpg";
import study from "@/app/assets/builds/study.jpg";
import afya from "@/app/assets/work/afya.jpg";
import arm from "@/app/assets/work/arm.jpg";
import fahamu from "@/app/assets/work/fahamu.jpg";
import home from "@/app/assets/work/home/open-day-still.jpg";
import simlab from "@/app/assets/work/simlab.jpg";

/** Everything personal on the site lives in this file. */
export const site = {
  name: "Marshall Israel",
  handle: "MjakaMwise",
  role: "Full-stack developer",
  location: "Nairobi, Kenya",
  description:
    "Marshall Israel (MjakaMwise) is a full-stack developer in Nairobi who builds web apps, 3D scenes and robots.",
};

/** Leave a value empty and its link is hidden across the site. */
export const links = {
  github: "https://github.com/MjakaMwise",
  email: "",
  linkedin: "",
  instagram: "",
  whatsapp: "", // e.g. https://wa.me/2547XXXXXXXX
};

/**
 * The cover's line, "I build web apps, 3D scenes and the occasional robot", is also the contents
 * page of the work: it comes round three times, and each time one phrase of it is lit.
 */
export const acts = {
  web: {
    phrase: "web apps",
    title: "Web apps",
    lead: "It started with web pages. These three are about everyday life in Kenya: who governs you, where students learn science, and how a family pays for care.",
  },
  space: {
    phrase: "3D scenes",
    title: "3D scenes",
    lead: "Then I wanted the screen to have depth.",
  },
  robot: {
    phrase: "the occasional robot",
    title: "The occasional robot",
    lead: "And then the code left the screen.",
  },
};

export type Act = keyof typeof acts;

export type Project = {
  id: string;
  act: Act;
  title: string;
  summary: string;
  tech: string[];
  image: StaticImageData;
  alt: string;
  /** Phone screenshots are shown whole instead of cropped to fill. */
  phone?: boolean;
  live?: string;
  code: string;
};

export const projects: Project[] = [
  {
    id: "fahamu-kenya",
    act: "web",
    title: "Fahamu Kenya",
    summary:
      "Who governs you, and what are they paid? Fahamu maps Kenya’s government from the President to the village elder: all 47 counties, 349 MPs, official salary figures, the constitution, and a quiz to test what you learned.",
    tech: ["React", "TypeScript", "Tailwind CSS", "TanStack Query"],
    image: fahamu,
    alt: "Fahamu Kenya home page with the headline Know Who Governs You",
    live: "https://fahamu-kenya.vercel.app",
    code: "https://github.com/MjakaMwise/Fahamu-Kenya",
  },
  {
    id: "simlab-kenya",
    act: "web",
    title: "SIM-Lab Kenya",
    summary:
      "The website for a Mombasa science lab that gets students out of the textbook and into hands-on STEM programmes.",
    tech: ["React", "TypeScript", "Express", "PostgreSQL"],
    image: simlab,
    alt: "SIM-Lab Kenya home page over a photo of students in a workshop",
    live: "https://simlab-kenya.vercel.app",
    code: "https://github.com/MjakaMwise/SimlabKenya",
  },
  {
    id: "afya-pochi",
    act: "web",
    title: "Afya Pochi",
    summary:
      "An interactive prototype where families earn points for vaccines and check-ups, then spend them on healthcare. Parents and clinic staff each get their own portal.",
    tech: ["React", "TypeScript", "Zustand"],
    image: afya,
    alt: "Afya Pochi parent app showing a wellness points balance and family health score",
    phone: true,
    live: "https://afya-pochi.vercel.app",
    code: "https://github.com/MjakaMwise/Afya-Pochi",
  },
  {
    id: "robotic-arm",
    act: "robot",
    title: "Robotic arm",
    summary:
      "Give it a point in space and it works out the joint angles to get there. Arduino firmware for a two-joint arm, plus a simulator that runs in the browser.",
    tech: ["Arduino", "C++", "Inverse kinematics"],
    image: arm,
    alt: "Browser simulator showing a two-joint arm reaching a target with live angle readouts",
    code: "https://github.com/MjakaMwise/robotic-arm-ik-arduino",
  },
  {
    id: "smart-home",
    act: "space",
    title: "3D smart home",
    summary:
      "A living room you control from your phone. Draw the curtains, spin the fan or kill the lights, and the 3D scene on your computer follows in real time.",
    tech: ["Three.js", "Firebase", "JavaScript"],
    image: home,
    alt: "3D living room with marigold walls, a white sofa under a window with blue curtains, a blue rug, a ceiling fan and a lamp",
    code: "https://github.com/MjakaMwise/Smart-Home-Three-JS-Project",
  },
];

/** The rest of the work: smaller builds, shown as a row of cards after the three acts. */
export const bench = {
  title: "Also on the bench",
  lead: "Not everything fits in three acts. These are the smaller builds: a lab, two games, a study aid and a few tools.",
};

export type Build = {
  id: string;
  /** What sort of thing it is, in a word or two. */
  kind: string;
  title: string;
  summary: string;
  tech: string[];
  /** A screenshot, or else the name of one of the drawings in BenchArt.tsx. */
  image?: StaticImageData;
  art?: "hand" | "arm" | "terminal";
  alt: string;
  /** The part of a screenshot to keep when its frame isn't the picture's shape. The top, if unsaid. */
  keep?: "center" | "left";
  /** Somewhere to try it, and what to call the link. */
  live?: string;
  liveLabel?: string;
  code: string;
};

export const builds: Build[] = [
  {
    id: "chemistry-lab",
    kind: "Web app",
    title: "Virtual Chemistry Lab",
    summary:
      "A chemistry bench in the browser. Bring two reagents together and it shows what a real lab would: the equation, the pH, what you’d see and the safety warnings. It has guided experiments, timed challenges and a free sandbox.",
    tech: ["React", "TypeScript", "Zustand", "PWA"],
    image: chemLab,
    keep: "left",
    alt: "Virtual lab bench after mixing lead nitrate and potassium iodide: two beakers of products, with the equation and a pH gauge below them",
    code: "https://github.com/MjakaMwise/SImlabVirtualLab",
  },
  {
    id: "president-for-a-day",
    kind: "Game",
    title: "President for a Day",
    summary:
      "You run Kenya’s blue economy for a day. Twenty decisions about fishing, tourism, oil, plastic and coral reefs each move four meters: Economy, People, Health and Ecology. A card then explains what your choice does in the real world.",
    tech: ["React", "TypeScript", "Vite", "Vitest"],
    image: president,
    alt: "The game’s first decision, about overfishing along the Mombasa coast, with three options and four meters",
    code: "https://github.com/MjakaMwise/Blue-Economy-Presidential-Decision-Game",
  },
  {
    id: "hand-mouse",
    kind: "Computer vision",
    title: "Hand-gesture mouse",
    summary:
      "Work your computer with a hand in front of the webcam: point to move, pinch to click, thumbs-up to scroll. Python with MediaPipe, plus a Rust version that needs no Python. It started from Harishkumar’s open-source Virtual-Mouse.",
    tech: ["Python", "MediaPipe", "OpenCV", "Rust"],
    art: "hand",
    alt: "Drawing of a hand as the tracker sees it: 21 points joined by lines, with the index fingertip moving the pointer and a pinch making a click",
    code: "https://github.com/MjakaMwise/Hand-Gesture-Mouse-Controller",
  },
  {
    id: "bluetooth-arm",
    kind: "Robot firmware",
    title: "Bluetooth arm",
    summary:
      "The start of a plastic-sorting robot: ESP32 firmware for an arm with three joints and a gripper. Send it a point over Bluetooth and it works out the joint angles, then glides there.",
    tech: ["ESP32", "C++", "Bluetooth", "Inverse kinematics"],
    art: "arm",
    alt: "Side view of a three-joint arm reaching the point it was sent, with the command and the angles the firmware works out",
    code: "https://github.com/MjakaMwise/PLATIC-WASTE-SORTING-ROBOTIC-ARM",
  },
  {
    id: "study-companion",
    kind: "Study aid",
    title: "IAR 600 Study Companion",
    summary:
      "Revision for an industrial automation and robotics course: 91 flashcards on a spaced-repetition schedule, quizzes, and a converter between decimal, binary and hexadecimal. Progress is kept in the browser.",
    tech: ["React", "TypeScript", "Tailwind CSS"],
    image: study,
    alt: "Study dashboard showing flashcards mastered, quiz average, study time and the course modules",
    code: "https://github.com/MjakaMwise/IAR",
  },
  {
    id: "ssh-setup",
    kind: "Command line",
    title: "ssh-setup",
    summary:
      "A menu that sets up SSH keys from end to end: make a key on your computer, paste it on the server, and never edit authorized_keys by hand. It keeps a dated copy of the file before every change.",
    tech: ["Bash", "OpenSSH"],
    art: "terminal",
    alt: "Terminal showing the tool’s client menu: generate a new SSH key, list existing keys, or go back",
    code: "https://github.com/MjakaMwise/ssh-setup",
  },
  {
    id: "snake",
    kind: "Game",
    title: "Snake",
    summary:
      "The classic, in plain HTML, CSS and JavaScript with nothing to install. It speeds up as the snake grows, keeps your best score, and takes swipes on a phone.",
    tech: ["JavaScript", "Canvas", "CSS"],
    image: snake,
    keep: "center",
    alt: "Snake game in play: a green snake eight squares long heading for a red square, with the score above the board",
    live: "https://mjakamwise.github.io/VJSnake-Game/",
    liveLabel: "Play it",
    code: "https://github.com/MjakaMwise/VJSnake-Game",
  },
];

/** What the page says once the portrait has come apart. */
export const origin = {
  // One entry to a line.
  statement: ["I like", "knowing how", "things work"],
  story:
    "I’m a self-taught developer. Curiosity took me from web pages to robotics, 3D printing and interfaces you control with your hands, and I still move between the screen and the workbench.",
};

/** The stack, from the top layer down. */
export const toolkit = [
  { area: "On the web", tools: "React, Next.js, TypeScript, Tailwind CSS, Three.js" },
  { area: "Behind it", tools: "Node, Express, PostgreSQL, Firebase" },
  { area: "On the bench", tools: "Arduino, C++, Python, MediaPipe, 3D printing" },
];

export const community = {
  story: "I’ve volunteered with three organisations, building things for them and teaching digital literacy along the way.",
  places: ["Hatua Network", "IOMe Innovation Hub", "Swahilipot Hub Foundation"],
};

/** The stops along the page, in order. Each id is an element's. */
export const chapters = [
  { id: "top", label: "Hello" },
  { id: "story", label: "Why" },
  { id: "web", label: "Web apps" },
  { id: "space", label: "3D scenes" },
  { id: "robot", label: "Robots" },
  { id: "more", label: "More builds" },
  { id: "about", label: "Toolkit" },
  { id: "contact", label: "Contact" },
];
