import type { StaticImageData } from "next/image";
import afya from "@/app/assets/work/afya.jpg";
import arm from "@/app/assets/work/arm.jpg";
import fahamu from "@/app/assets/work/fahamu.jpg";
import home from "@/app/assets/work/home.jpg";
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
    alt: "3D living room with sofas, a dining table, a ceiling fan and curtains",
    code: "https://github.com/MjakaMwise/Smart-Home-Three-JS-Project",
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
  { id: "about", label: "Toolkit" },
  { id: "contact", label: "Contact" },
];
