// Builds the pictures with the teardown kit and puts the pages where the site serves them.
//   SKILL_DIR=/path/to/teardown node publish.mjs
// The kit is https://github.com/elvarofficial/teardown with `npm install` run in it. For each machine this writes
//   ../public/teardown/<name>.html   the picture as a page, with a title and a description
// and, once,
//   ../public/teardown/NOTICE.txt    the licences of the code and fonts the pages carry
// It leaves the film pages in teardown-out/dist/<name>-film.html for recording (README.md).
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const MACHINES = [
  {
    name: 'bluetooth-arm',
    title: 'Bluetooth robotic arm, taken apart',
    description: "A four-servo ESP32 arm, modelled from its firmware: it takes the sketch's own commands, solves the inverse kinematics, refuses a point out of reach, and opens up its shoulder servo.",
  },
  {
    name: 'two-joint-arm',
    title: 'Two-joint arm on inverse kinematics, taken apart',
    description: "A two-servo Arduino arm, modelled from its sketch: it runs the sketch's five waypoints, draws each solve and where the tip lands, shows what the servos can reach, and opens up its elbow servo.",
  },
];

const here = path.dirname(fileURLToPath(import.meta.url));
const kit = process.env.SKILL_DIR && path.resolve(process.env.SKILL_DIR);
if (!kit || !fs.existsSync(path.join(kit, 'sims', 'build.mjs')) || !fs.existsSync(path.join(kit, 'node_modules', 'three'))) {
  console.log('Set SKILL_DIR to a clone of https://github.com/elvarofficial/teardown in which npm install has run.');
  process.exit(2);
}
const out = path.join(here, '..', 'public', 'teardown');
fs.mkdirSync(out, {recursive: true});
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const kb = (f) => `${Math.round(fs.statSync(path.join(out, f)).size / 1024)} KB`;

for (const {name, title, description} of MACHINES) {
  for (const folder of [name, `${name}-film`]) execFileSync(process.execPath, [path.join(kit, 'sims', 'build.mjs'), path.join(here, folder)], {cwd: here, stdio: 'inherit'});
  const built = fs.readFileSync(path.join(here, 'teardown-out', 'dist', `${name}.html`), 'utf8');
  const plain = `<title>${name}</title>`;
  if (built.split(plain).length !== 2) throw new Error(`expected one ${plain} in the built page`);
  const head = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    '<meta property="og:type" content="website">',
    '<meta name="theme-color" content="#ebe6dd">',
    '<!-- Carries three.js and the teardown kit (MIT) and the Inter and JetBrains Mono fonts (SIL OFL 1.1): see NOTICE.txt beside this page. -->',
  ].join('\n');
  fs.writeFileSync(path.join(out, `${name}.html`), built.split(plain).join(head));
  console.log(`public/teardown/${name}.html  ${kb(`${name}.html`)}`);
}

const part = (name, what, file) => `${'='.repeat(78)}\n${name}\n${what}\n${'='.repeat(78)}\n\n${fs.readFileSync(path.join(kit, file), 'utf8').trim()}\n`;
const pages = MACHINES.map((m) => `${m.name}.html`).join(' and ');
const notice = [
  `${pages} in this folder each carry the following code and fonts, built into the one file.\n`,
  part('three.js', 'The 3D library. https://threejs.org', 'node_modules/three/LICENSE'),
  part('teardown', 'The kit the pages are built with. https://github.com/elvarofficial/teardown', 'LICENSE'),
  part('JetBrains Mono', 'The typeface of the labels. https://github.com/JetBrains/JetBrainsMono', 'node_modules/@fontsource/jetbrains-mono/LICENSE'),
  part('Inter', "Put into every page by the kit's build; the pictures set no text in it. https://github.com/rsms/inter", 'node_modules/@fontsource-variable/inter/LICENSE'),
].join('\n');
fs.writeFileSync(path.join(out, 'NOTICE.txt'), notice);
console.log(`public/teardown/NOTICE.txt  ${kb('NOTICE.txt')}`);
