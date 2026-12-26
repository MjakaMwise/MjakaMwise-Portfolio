// Records a machine's tour as the film the site serves.
//   SKILL_DIR=/path/to/teardown node record.mjs <name> [runs at once, 4 unless given]
// publish.mjs builds teardown-out/dist/<name>-film.html. This draws every frame of it in headless Chromium at
// 1920 x 1080 and 30 frames a second, joins the runs and writes
//   teardown-out/<name>-1080.mp4     the master
//   ../public/teardown/<name>.mp4    1280 x 720, silent
//   ../public/teardown/<name>.jpg    its first frame, as a poster
// render(t) is a pure function of time, so the runs can draw different stretches of the tour at the same moment.
// Needs ffmpeg. Without a GPU a frame takes a few seconds.
import {execFileSync, spawn} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const FPS = 30;
const here = path.dirname(fileURLToPath(import.meta.url));
const kit = process.env.SKILL_DIR && path.resolve(process.env.SKILL_DIR);
const [name, runsArg] = process.argv.slice(2);
if (!kit || !name || !fs.existsSync(path.join(here, 'teardown-out', 'dist', `${name}-film.html`))) {
  console.log('SKILL_DIR=/path/to/teardown node record.mjs <name>, after publish.mjs has built the film page.');
  process.exit(2);
}
const ffmpeg = process.env.FFMPEG || 'ffmpeg';
const {DURATION} = await import(pathToFileURL(path.join(here, `${name}-shared`, 'script.js')));
const frames = Math.round(DURATION * FPS);
const runs = Math.max(1, Math.min(16, Number(runsArg) || 4));
const work = path.join(here, 'teardown-out', `${name}-runs`);
fs.rmSync(work, {recursive: true, force: true});
fs.mkdirSync(work, {recursive: true});

const t0 = Date.now();
const pieces = Array.from({length: runs}, (_, k) => {
  const a = Math.round((frames * k) / runs);
  const b = Math.round((frames * (k + 1)) / runs);
  return {file: path.join(work, `${String(k).padStart(2, '0')}.mp4`), from: a / FPS, to: b / FPS, n: b - a};
});
console.log(`${name}: ${frames} frames (${(frames / FPS).toFixed(2)} s) in ${runs} runs`);
await Promise.all(
  pieces.map(
    (p) =>
      new Promise((done, fail) => {
        const args = [path.join(kit, 'sims', 'capture.mjs'), `${name}-film`, '--size', '1280x720', '--dpr', '1.5', '--fps', String(FPS), '--crf', '14', '--from', p.from.toFixed(6), '--to', p.to.toFixed(6), '--out', p.file];
        const run = spawn(process.execPath, args, {cwd: here, stdio: ['ignore', 'ignore', 'inherit']});
        run.on('error', fail);
        run.on('exit', (code) => (code === 0 ? done() : fail(new Error(`a run ended with code ${code}`))));
      }),
  ),
);
console.log(`drawn in ${((Date.now() - t0) / 60000).toFixed(1)} min`);

const list = path.join(work, 'list.txt');
fs.writeFileSync(list, pieces.map((p) => `file '${p.file.replace(/'/g, "'\\''")}'`).join('\n') + '\n');
const master = path.join(here, 'teardown-out', `${name}-1080.mp4`);
const quiet = ['-loglevel', 'error', '-y'];
execFileSync(ffmpeg, [...quiet, '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', master], {stdio: 'inherit'});
const out = path.join(here, '..', 'public', 'teardown');
fs.mkdirSync(out, {recursive: true});
const small = 'scale=1280:720:flags=lanczos';
execFileSync(ffmpeg, [...quiet, '-i', master, '-an', '-vf', small, '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(out, `${name}.mp4`)], {stdio: 'inherit'});
execFileSync(ffmpeg, [...quiet, '-i', master, '-frames:v', '1', '-vf', small, '-q:v', '3', path.join(out, `${name}.jpg`)], {stdio: 'inherit'});
const mb = (f) => `${(fs.statSync(f).size / 1048576).toFixed(1)} MB`;
console.log(`teardown-out/${name}-1080.mp4  ${mb(master)}\npublic/teardown/${name}.mp4  ${mb(path.join(out, `${name}.mp4`))}\npublic/teardown/${name}.jpg  ${Math.round(fs.statSync(path.join(out, `${name}.jpg`)).size / 1024)} KB`);
