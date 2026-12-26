// Builds the sketch for an Arduino Uno, runs it in a simulator of the chip and writes down what it did: record.json.
// chip.mjs (one folder up) then compares the page's port with that record, and needs none of the tools below.
//
//   node check/two-joint-arm/chip/record.mjs <path to inverse_kinematics_arm.ino>
//
// Needs avr-gcc with avr-libc, the Arduino AVR core's sources, the Arduino Servo library's sources, simavr with its
// headers, and gcc. On Ubuntu: apt install gcc-avr avr-libc arduino-core-avr simavr libsimavr-dev libelf-dev. The
// Servo library is not packaged with the core: set SERVO_LIB to the src folder of a clone of
// github.com/arduino-libraries/Servo. ARDUINO_AVR points at another copy of the core.
import {execFileSync, spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const sketch = process.argv[2] && path.resolve(process.argv[2]);
if (!sketch || !existsSync(sketch)) {
  console.error('usage: node check/two-joint-arm/chip/record.mjs <path to inverse_kinematics_arm.ino>');
  process.exit(2);
}
const AVR = process.env.ARDUINO_AVR || '/usr/share/arduino/hardware/arduino/avr';
const CORE = path.join(AVR, 'cores/arduino');
const VARIANT = path.join(AVR, 'variants/standard');
const SERVO = process.env.SERVO_LIB;
if (!SERVO) {
  console.error('set SERVO_LIB to the src folder of a clone of github.com/arduino-libraries/Servo');
  process.exit(2);
}
for (const [what, p] of [['the Arduino core', path.join(CORE, 'Arduino.h')], ['the Servo library', path.join(SERVO, 'avr/Servo.cpp')]])
  if (!existsSync(p)) {
    console.error(`cannot find ${what} at ${p}`);
    process.exit(2);
  }
const out = path.resolve(here, '../../../teardown-out/chip');
mkdirSync(path.join(out, 'core'), {recursive: true});
const sh = (cmd, args) => execFileSync(cmd, args, {stdio: ['ignore', 'pipe', 'inherit']}).toString();

// ------------------------------------------------------------ what gets run
export const GRID = 215;
export const RANDOMS = 6000;
export const FIXED = [[150, 80], [80, 150], [180, 0], [100, 100], [60, 60], [210, 0], [211, 0], [0, 210], [126, 168], [30, 0], [29, 0], [18, 24], [0, 30], [0, 0],
  [-150, 80], [150, -80], [-60, -60], [0, -120], [300, 300], [105, 105], [148, 148], [1, 1], [21, 21], [22, 21], [-210, 0], [0, 150], [150, 0]];
export const TIMED = [[150, 80], [300, 300], [80, 150], [0, 0], [-150, 80], [100, 100], [29, 0], [60, 60], [0, -120], [200, 0], [-210, 0], [7, 136]];
const braces = (list) => list.map(([x, y]) => `{${x},${y}}`).join(',');

// ------------------------------------------------------------ build: the flags the Arduino IDE uses for an Uno
const COMMON = ['-mmcu=atmega328p', '-DF_CPU=16000000L', '-DARDUINO=10819', '-DARDUINO_AVR_UNO', '-DARDUINO_ARCH_AVR', `-I${CORE}`, `-I${VARIANT}`, `-I${SERVO}`];
const CFLAGS = ['-c', '-g', '-Os', '-w', '-std=gnu11', '-ffunction-sections', '-fdata-sections', '-flto', '-fno-fat-lto-objects'];
const CXXFLAGS = ['-c', '-g', '-Os', '-w', '-std=gnu++11', '-fpermissive', '-fno-exceptions', '-ffunction-sections', '-fdata-sections', '-fno-threadsafe-statics', '-Wno-error=narrowing', '-flto'];
console.log('building the Arduino core, the Servo library and the simulator harness');
const objs = [];
for (const file of readdirSync(CORE)) {
  const o = path.join(out, 'core', `${file}.o`);
  if (file.endsWith('.c')) sh('avr-gcc', [...CFLAGS, ...COMMON, path.join(CORE, file), '-o', o]);
  else if (file.endsWith('.cpp')) sh('avr-g++', [...CXXFLAGS, ...COMMON, path.join(CORE, file), '-o', o]);
  else if (file.endsWith('.S')) sh('avr-gcc', ['-c', '-g', '-x', 'assembler-with-cpp', '-flto', ...COMMON, path.join(CORE, file), '-o', o]);
  else continue;
  objs.push(o);
}
const coreA = path.join(out, 'core.a');
sh('avr-gcc-ar', ['rcs', coreA, ...objs]);
const servoO = path.join(out, 'servo.o');
sh('avr-g++', [...CXXFLAGS, ...COMMON, path.join(SERVO, 'avr/Servo.cpp'), '-o', servoO]);
const link = (name, src, defs = []) => {
  const o = path.join(out, `${name}.o`);
  const elf = path.join(out, `${name}.elf`);
  sh('avr-g++', [...CXXFLAGS, ...COMMON, ...defs, src, '-o', o]);
  sh('avr-gcc', ['-w', '-Os', '-g', '-flto', '-fuse-linker-plugin', '-Wl,--gc-sections', '-mmcu=atmega328p', '-o', elf, o, servoO, coreA, '-lm']);
  return elf;
};
// the sketch as the IDE builds it: nothing but Arduino.h in front
const wrapper = path.join(out, 'flashed.cpp');
writeFileSync(wrapper, `#include <Arduino.h>\n#include ${JSON.stringify(sketch)}\n`);
const elf = {flashed: link('flashed', wrapper)};
const SK = `-DSKETCH=${JSON.stringify(sketch)}`;
const drive = path.join(here, 'drive.cpp');
elf.grid = link('grid', drive, [SK, '-DMODE=1', `-DGRID=${GRID}`]);
elf.moves = link('moves', drive, [SK, '-DMODE=2']);
elf.loop = link('loop', drive, [SK, '-DMODE=3', `-DRANDOMS=${RANDOMS}`, `-DFIXED=${braces(FIXED)}`]);
elf.timed = link('timed', drive, [SK, '-DMODE=4', `-DTIMED=${braces(TIMED)}`]);
const run = path.join(out, 'run');
sh('gcc', ['-O2', '-o', run, path.join(here, 'run.c'), '-lsimavr', '-lelf', '-lm']);
const size = (e) => {
  const [text, data, bss] = sh('avr-size', [e]).trim().split('\n')[1].trim().split(/\s+/).map(Number);
  return {flash: text + data, ram: data + bss};
};
const writeAt = (e) => (sh('avr-nm', ['-C', e]).split('\n').find((l) => l.includes('Servo::write(int)')) ?? '').split(' ')[0];

// ------------------------------------------------------------ run
const simulate = (name, seconds, {console: con, watch} = {}) =>
  new Promise((resolve, reject) => {
    const args = [elf[name], String(seconds)];
    if (con) args.push(path.join(out, `${name}.con`));
    const child = spawn(run, args, {env: {...process.env, ...(watch ? {WATCH_WRITE: writeAt(elf[name])} : {})}, stdio: ['ignore', 'pipe', 'ignore']});
    const chunks = [];
    child.stdout.on('data', (c) => chunks.push(c));
    child.on('error', reject);
    child.on('close', () => resolve(Buffer.concat(chunks).toString()));
  });
console.log('running five firmwares in the simulator (a few minutes)');
const [flashedLog, , , , timedLog] = await Promise.all([
  simulate('flashed', 20, {watch: true}),
  simulate('grid', 4000, {console: true}),
  simulate('moves', 4000, {console: true}),
  simulate('loop', 4000, {console: true}),
  simulate('timed', 60, {console: true, watch: true}),
]);

// ------------------------------------------------------------ write it down
const sha = (data) => createHash('sha256').update(data).digest('hex');
const BYTE_MS = 1.144; // the simulator's serial line: 11 bit times a byte at 9615 baud
/** A timed run: the lines with the time each has left the wire, the servo writes, and the pulse width in each hold. */
function timed(log) {
  const bytes = [];
  const writes = [];
  const pulses = {9: [], 10: []};
  for (const l of log.split('\n')) {
    const p = l.split(' ');
    if (p[0] === 'U') bytes.push([+p[1] / 1000, +p[2]]);
    else if (p[0] === 'W') writes.push([+p[1] / 1000, +p[2], +p[3]]);
    else if (p[0] === 'P') pulses[p[1]].push([+p[2] / 1000, +p[3]]);
  }
  const lines = [];
  let cur = [];
  for (const [t, b] of bytes) {
    cur.push(b);
    if (b !== 10) continue;
    lines.push([Buffer.from(cur).toString('utf8').replace(/\r?\n$/, ''), +(t + BYTE_MS).toFixed(2)]);
    cur = [];
  }
  // the first object written to is the shoulder's: setup() writes it first
  const shoulder = writes[0][1];
  // a hold: 50 pulses of one width in a row (a second). Its width, and the angle last written before it began.
  const holds = [];
  [9, 10].forEach((pin, servo) => {
    const ps = pulses[pin];
    for (let i = 0; i + 50 <= ps.length; ) {
      let j = i;
      while (j + 1 < ps.length && Math.abs(ps[j + 1][1] - ps[i][1]) < 1.5) j++;
      if (j - i + 1 >= 50) {
        const mine = writes.filter((w) => (w[1] === shoulder ? 0 : 1) === servo && w[0] < ps[i][0]);
        const widths = ps.slice(i, j + 1).map((p) => p[1]).sort((a, b) => a - b);
        holds.push([pin, mine[mine.length - 1][2], widths[widths.length >> 1]]);
      }
      i = j + 1;
    }
  });
  return {lines, writes: writes.map(([t, o, v]) => [+t.toFixed(2), o === shoulder ? 0 : 1, v]), holds};
}
const gridText = readFileSync(path.join(out, 'grid.con'), 'utf8')
  .split('\r\n')
  .filter(Boolean)
  // drop the two fields of raw float bits: the board's float routines are not bit for bit IEEE, and the port's are
  .map((l) => {
    const p = l.split(' ');
    return p[2] === 'R' ? [...p.slice(0, 3), ...p.slice(5)].join(' ') : l;
  });
const loopText = readFileSync(path.join(out, 'loop.con'), 'utf8').replace(/\r\n/g, '\n');
const moves = readFileSync(path.join(out, 'moves.con'));
const version = (cmd, args, re) => (sh(cmd, args).match(re) ?? [])[1] ?? 'unknown';
const dpkg = (pkg) => {
  try {
    return sh('dpkg-query', ['-W', '-f=${Version}', pkg]);
  } catch {
    return 'unknown';
  }
};
const record = {
  about: 'What inverse_kinematics_arm.ino does on an ATmega328P, from simavr. Made by record.mjs; read by ../chip.mjs.',
  made: {
    sketch_sha256: sha(readFileSync(sketch)),
    avr_gcc: version('avr-gcc', ['--version'], /\) ([\d.]+)/),
    avr_libc: dpkg('avr-libc'),
    arduino_core: dpkg('arduino-core-avr'),
    servo_library: (readFileSync(path.join(SERVO, '../library.properties'), 'utf8').match(/^version=(.*)$/m) ?? [])[1] ?? 'unknown',
    simavr: dpkg('simavr'),
    firmware: size(elf.flashed),
  },
  grid: {half: GRID, points: gridText.length, reachable: gridText.filter((l) => l.split(' ')[2] === 'R').length, sha256: sha(gridText.join('\n'))},
  moves: {calls: moves.length / (41 * 4), steps: moves.length / 4, sha256: sha(moves)},
  loop: {fixed: FIXED, randoms: RANDOMS, passes: loopText.split('\n').filter((l) => l.startsWith('#')).length, lines: loopText.split('\n').length - 1, sha256: sha(loopText)},
  flashed: {seconds: 20, ...timed(flashedLog)},
  timed: {targets: TIMED, ...timed(timedLog)},
};
const file = path.join(here, 'record.json');
// one line per entry of the long lists, so the file reads and diffs
const json = JSON.stringify(record, (k, v) => (Array.isArray(v) && v.every((e) => !Array.isArray(e) && typeof e !== 'object') ? `@@${JSON.stringify(v)}@@` : v), 1)
  .replace(/"@@(.*?)@@"/g, (_, s) => s.replace(/\\"/g, '"').replace(/\\\\/g, '\\'));
writeFileSync(file, `${json}\n`);
console.log(`wrote ${path.relative(process.cwd(), file)}: ${record.grid.points} targets (${record.grid.reachable} in reach), ${record.moves.calls} moves, ${record.loop.passes} passes of loop(), ${record.flashed.writes.length} + ${record.timed.writes.length} timed servo writes`);
