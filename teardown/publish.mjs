// Builds the two pages with the teardown kit and puts the one you drive where the site serves it.
//   SKILL_DIR=/path/to/teardown node publish.mjs
// The kit is https://github.com/elvarofficial/teardown with `npm install` run in it. This writes
//   ../public/teardown/bluetooth-arm.html   the interactive page, with a title and a description
//   ../public/teardown/NOTICE.txt           the licences of the code and fonts the page carries
// and leaves the film page in teardown-out/dist/bluetooth-arm-film.html for recording (README.md).
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const TITLE = 'Bluetooth robotic arm: a teardown you can drive';
const DESCRIPTION = "Drive a four-servo ESP32 arm in the browser: send the firmware's own commands, watch the inverse kinematics solve, and open up the shoulder servo.";

const here = path.dirname(fileURLToPath(import.meta.url));
const kit = process.env.SKILL_DIR && path.resolve(process.env.SKILL_DIR);
if (!kit || !fs.existsSync(path.join(kit, 'sims', 'build.mjs')) || !fs.existsSync(path.join(kit, 'node_modules', 'three'))) {
  console.log('Set SKILL_DIR to a clone of https://github.com/elvarofficial/teardown in which npm install has run.');
  process.exit(2);
}
for (const name of ['bluetooth-arm', 'bluetooth-arm-film']) execFileSync(process.execPath, [path.join(kit, 'sims', 'build.mjs'), path.join(here, name)], {cwd: here, stdio: 'inherit'});

const built = fs.readFileSync(path.join(here, 'teardown-out', 'dist', 'bluetooth-arm.html'), 'utf8');
const title = '<title>bluetooth-arm</title>';
if (built.split(title).length !== 2) throw new Error(`expected one ${title} in the built page`);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const head = [
  `<title>${esc(TITLE)}</title>`,
  `<meta name="description" content="${esc(DESCRIPTION)}">`,
  `<meta property="og:title" content="${esc(TITLE)}">`,
  `<meta property="og:description" content="${esc(DESCRIPTION)}">`,
  '<meta property="og:type" content="website">',
  '<meta name="theme-color" content="#ebe6dd">',
  '<!-- Carries three.js and the teardown kit (MIT) and the Inter and JetBrains Mono fonts (SIL OFL 1.1): see NOTICE.txt beside this page. -->',
].join('\n');
const out = path.join(here, '..', 'public', 'teardown');
fs.mkdirSync(out, {recursive: true});
fs.writeFileSync(path.join(out, 'bluetooth-arm.html'), built.split(title).join(head));

const part = (name, what, file) => `${'='.repeat(78)}\n${name}\n${what}\n${'='.repeat(78)}\n\n${fs.readFileSync(path.join(kit, file), 'utf8').trim()}\n`;
const notice = [
  'bluetooth-arm.html in this folder carries the following code and fonts, built into the one file.\n',
  part('three.js', 'The 3D library. https://threejs.org', 'node_modules/three/LICENSE'),
  part('teardown', 'The kit the page is built with. https://github.com/elvarofficial/teardown', 'LICENSE'),
  part('Inter', 'The typeface of the headings and numbers. https://github.com/rsms/inter', 'node_modules/@fontsource-variable/inter/LICENSE'),
  part('JetBrains Mono', 'The typeface of the labels and the terminal. https://github.com/JetBrains/JetBrainsMono', 'node_modules/@fontsource/jetbrains-mono/LICENSE'),
].join('\n');
fs.writeFileSync(path.join(out, 'NOTICE.txt'), notice);
const kb = (f) => `${Math.round(fs.statSync(path.join(out, f)).size / 1024)} KB`;
console.log(`public/teardown/bluetooth-arm.html  ${kb('bluetooth-arm.html')}\npublic/teardown/NOTICE.txt  ${kb('NOTICE.txt')}`);
