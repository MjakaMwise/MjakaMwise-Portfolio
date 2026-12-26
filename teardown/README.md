# Teardown: Bluetooth robotic arm

The source of two things the site serves from `public/teardown/`:

| File | What it is |
|---|---|
| `bluetooth-arm.html` | The arm as one offline page you can drive: send it commands, watch the inverse kinematics solve, take it apart. |
| `bluetooth-arm.mp4`, `bluetooth-arm.jpg` | A 44 s silent film of the page's own tour (1280 × 720, 30 frames a second, 3.7 MB) that loops without a jump, and its first frame as a poster. |
| `NOTICE.txt` | The licences of the code and fonts built into the page. |

Both are built with the [teardown](https://github.com/elvarofficial/teardown) kit from the code in this folder.

## What is real and what is not

The page answers commands with a port of the arm's firmware, `RoboticArmControl.ino` from
[PLATIC-WASTE-SORTING-ROBOTIC-ARM](https://github.com/MjakaMwise/PLATIC-WASTE-SORTING-ROBOTIC-ARM). The pins, the
pulse widths, the HOME pose, the one-degree-every-5-ms glide, the reach test and every line the terminal prints come
from that sketch, and `check/sketch.mjs` compares the port with the sketch itself, line for line.

The rest is drawn, not measured:

- **Link lengths.** Base height, upper arm and forearm are 5 cm each because the sketch says so, and the sketch
  calls those numbers placeholders. The built arm's lengths are not in the repository.
- **Parts.** The plates, the claw, the turntable and the inside of the servo are generic hobby-arm shapes. The gear
  train is labelled "as drawn" for that reason.
- **Which way the joints turn.** Shoulder 90° level and elbow 0° straight is what the firmware's arithmetic means.
  Whether the real servos are mounted that way has not been checked on the arm.
- **The "Reached" position.** The port follows the sketch with the fix that makes `forwardKinematics()` undo
  `inverseKinematics()` (commit `a53ad00` of the arm repository, not yet on its `main`). The sketch on `main`
  prints another position after "OK: Reached".
- **The guard.** The page refuses a move that would put the drawn arm through the bench or through itself, and says
  so in the terminal. The firmware has no such check and would send the move.
- **Speed.** Moves play at a fifth of their real speed unless REAL TIME is on.

Nothing here has been tried against the real arm.

## Layout

```
bluetooth-arm-shared/
  firmware.js    the sketch as arithmetic: IK, FK, the command parser, the glide. No three.js.
  dims.js        every drawn dimension, in centimetres
  clearance.js   the guard: does a pose, or the path to it, hit the bench or the arm itself
  script.js      the tour as a list of operator moves, and a session as a pure function of time
  arm.js         the geometry, built from code
  stage.js       studio, lights, shadows, camera
  console.js     the panels round the stage
  film.js        the tour, drawn as render(t)
  live.js        the same arm in real time: buttons, typed lines, sliders, orbit, auto tour
bluetooth-arm/        entry of the page you drive
bluetooth-arm-film/   entry of the film, and its timeline of beats
check/                the checks below
publish.mjs           builds both pages and writes public/teardown/
```

## Rebuild

```bash
git clone https://github.com/elvarofficial/teardown && (cd teardown && npm install)
```

```bash
SKILL_DIR=/path/to/that/clone node publish.mjs
```

That writes `public/teardown/bluetooth-arm.html` and `NOTICE.txt`, and leaves the film page in
`teardown-out/dist/bluetooth-arm-film.html`.

## Record the film again

Recording draws every frame in headless Chromium and needs `ffmpeg`. Without a GPU it takes about two seconds a
frame, so 1,326 frames. The first command records a 1920 × 1080 master, the other two make the files the site serves.

```bash
node "$SKILL_DIR/sims/capture.mjs" bluetooth-arm-film --size 1600x900 --dpr 1.2 --fps 30 --crf 14 --out teardown-out/film.mp4
```

```bash
ffmpeg -y -i teardown-out/film.mp4 -an -vf scale=1280:720:flags=lanczos -c:v libx264 -preset slow -crf 23 -pix_fmt yuv420p -movflags +faststart ../public/teardown/bluetooth-arm.mp4
```

```bash
ffmpeg -y -i teardown-out/film.mp4 -frames:v 1 -vf scale=1280:720:flags=lanczos -q:v 3 ../public/teardown/bluetooth-arm.jpg
```

`render(t)` is a pure function of time, so the film can also be recorded in pieces with `--from` and `--to`, several
at once, and joined with ffmpeg's concat. Before trusting a new recording, read frames of it:
`node "$SKILL_DIR/sheet.mjs" --video ../public/teardown/bluetooth-arm.mp4 --timeline bluetooth-arm-film/timeline.json`.

## Checks

Run from this folder.

| Command | What it shows |
|---|---|
| `node check/sketch.mjs /path/to/RoboticArmControl.ino` | The port and the sketch give the same replies, angles and move times for about 276,000 lines. Needs `g++`. |
| `node check/tour.mjs` | The guard lets every line of the tour through, and the tour ends exactly where it starts: pose, terminal, sliders and motion clock. Takes about a minute. |
| `node check/home.mjs` | From every pose a visitor can reach, there is a guard-clear way back to HOME for the tour to resume from. |
| `node check/timeline.mjs --check` | `bluetooth-arm-film/timeline.json` matches the script. Without `--check` it rewrites the file. |

## On the site

```html
<a href="/teardown/bluetooth-arm.html">
  <video src="/teardown/bluetooth-arm.mp4" poster="/teardown/bluetooth-arm.jpg" autoplay muted loop playsinline></video>
</a>
```

The page is a fixed 1600 × 900 console that scales to fit the window. It is made for a laptop or a desktop screen.
On a phone held sideways it plays, orbits under a finger and zooms under a pinch, but its buttons are small; held
upright it asks to be turned. The film is the version for a phone.
