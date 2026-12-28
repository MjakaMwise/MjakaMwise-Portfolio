import {
  siArduino,
  siCplusplus,
  siCss,
  siFirebase,
  siHtml5,
  siJavascript,
  siMediapipe,
  siNextdotjs,
  siPostgresql,
  siPython,
  siReact,
  siReactquery,
  siRust,
  siSupabase,
  siTailwindcss,
  siTanstack,
  siThreedotjs,
  siTypescript,
  siVite,
} from "simple-icons";

/**
 * A tool's logo, as the path of a 24 by 24 drawing, from the Simple Icons set. A tool that has none
 * there is left out, and is shown by its first letter. The logos belong to their projects.
 */
export const logos: Record<string, string> = {
  TypeScript: siTypescript.path,
  React: siReact.path,
  "Tailwind CSS": siTailwindcss.path,
  JavaScript: siJavascript.path,
  "Next.js": siNextdotjs.path,
  CSS: siCss.path,
  HTML: siHtml5.path,
  "TanStack Query": siReactquery.path,
  "TanStack Start": siTanstack.path,
  Vite: siVite.path,
  "Three.js": siThreedotjs.path,
  Supabase: siSupabase.path,
  PostgreSQL: siPostgresql.path,
  Firebase: siFirebase.path,
  Rust: siRust.path,
  MediaPipe: siMediapipe.path,
  Python: siPython.path,
  "C++": siCplusplus.path,
  Arduino: siArduino.path,
};
