# Teardown: two robotic arms

The source of what the site serves from `public/teardown/`:

| File | What it is |
|---|---|
| `bluetooth-arm.html`, `two-joint-arm.html` | Each arm as a picture: one offline page with the machine on its bench and nothing round it. It plays a tour of the machine on a loop and fills whatever box it is put in. |
| `bluetooth-arm.mp4`, `two-joint-arm.mp4` | The same two tours as silent films (1280 × 720, 30 frames a second, about 44 seconds and 5 MB each) that loop without a jump. |
| `bluetooth-arm.jpg`, `two-joint-arm.jpg` | The first frame of each film, as a poster. |
| `NOTICE.txt` | The licences of the code and fonts built into the pages. |

All of it is built with the [teardown](https://github.com/elvarofficial/teardown) kit from the code in this folder.

## What a page does

A page is a picture, not a console. There is nothing to press: no buttons, no panels, no text but the names the tour
puts beside the parts and the numbers it draws into the scene.

- **It plays by itself.** The tour walks the views, names the parts, draws the solve, opens a servo and pulls the
  arm apart, then starts again.
- **The visitor can look round.** Drag to turn the camera, turn the wheel or pinch to come closer, double-click to
  give the camera back. Left alone for 12 seconds, the tour's own camera returns. The arrow keys, `+` and `-` do the
  same, `0` gives the camera back and the space bar stops and starts the tour.
- **Inside another page it does not steal the scroll.** In an `<iframe>` the wheel and an up-and-down swipe scroll
  the page that holds it; the wheel zooms only with Ctrl or ⌘ held.
- **It fits its box.** The picture is composed on a 16 to 9 frame with everything that matters in the middle six
  sevenths of the width. A box from about 3 to 2 up to any width shows it at full height, with more bench at the
  sides. A narrower box (a square, an upright phone) fits it to the width and shows more bench above and below.
- **It looks after the machine it runs on.** It draws nothing while out of sight, steps its quality down when
  frames come slowly, and shows one still to a visitor who has asked for less motion (a click starts the tour).

The names beside the parts are small: they are sized for a picture about 1,100 px wide or more. Below about 900 px
they get hard to read, and in a card-sized box or on a phone the picture shows the machine moving but the words are
too small to read.

The names hold still while the picture sways. Each is placed as the camera at rest sees the arm, in the view the
camera is on or is arriving at, and only its leader follows the part. A name moves when its part does.

## What is real and what is not

Both pictures are models built from each arm's code. Neither is a recording, and nothing here has been tried
against either real arm.

### Bluetooth arm

The picture moves with a port of the arm's firmware, `RoboticArmControl.ino` from
[PLATIC-WASTE-SORTING-ROBOTIC-ARM](https://github.com/MjakaMwise/PLATIC-WASTE-SORTING-ROBOTIC-ARM). The pins, the
pulse widths, the HOME pose, the one-degree-every-5-ms glide, the inverse kinematics and the reach test come from
that sketch. The tour sends the arm six command lines in the firmware's own format, and `check/sketch.mjs` compares
the port with the sketch itself, line for line.

The rest is drawn, not measured:

- **Link lengths.** Base height, upper arm and forearm are 5 cm each because the sketch sets all three to 5.0.
  Three equal round numbers read as starting values, not as measurements, and the built arm's lengths are not in
  the repository.
- **Parts.** The plates, the claw, the turntable and the inside of the servo are generic hobby-arm shapes. The gear
  train is labelled "as drawn" for that reason.
- **Which way the joints turn.** Shoulder 90° level and elbow 0° straight is what the firmware's arithmetic means.
  Whether the real servos are mounted that way has not been checked on the arm.
- **Speed.** Moves play at a fifth of their real speed.
- **The refused target.** The red tab reading OUT OF REACH is the picture's wording. The two distances on it are
  the ones the firmware compares before it refuses the line.
- **Collisions.** The firmware has no check against the bench or the arm itself. `check/tour.mjs` shows that the
  tour's own moves are clear of both as drawn, which says nothing about any other command.
- **The corrected sketch.** The port follows the sketch with the fix that makes `forwardKinematics()` undo
  `inverseKinematics()` (commit `a53ad00` of the arm repository, not yet on its `main`). The picture prints no
  position, so this matters only to `check/sketch.mjs`, which needs the sketch from that commit.

### Two-joint arm

The picture moves with a port of `inverse_kinematics_arm.ino` from
[robotic-arm-ik-arduino](https://github.com/MjakaMwise/robotic-arm-ik-arduino). The two link lengths (120 and
90 mm), the five waypoints, pins 9 and 10, the 41 writes of a move and the 2 second hold come from that sketch, and
the tour plays its loop in real time. `check/two-joint-arm/chip.mjs` compares the port with a record of the sketch
itself, built for an Arduino Uno's ATmega328P and run in a simulator of the chip.

- **Where the tip lands.** As written, the sketch brings the tip within 3.1 mm of waypoints A, B and C, where the
  difference is the whole degrees a servo is sent. It lands 11.7 mm off D and 69.4 mm off E, where the elbow's servo
  angle is cut back to 180°. The red tags in the picture show this. It comes from the sketch on the simulated chip,
  not from the built arm.
- **Parts.** The servo sizes follow the repository's wiring notes: an SG90 at the elbow and, of the two the notes
  allow at the shoulder, the MG996R. The stand, the shape of the links, the board, the power rail and the inside
  of the servo are a generic build drawn round the sketch's two lengths.
- **Which way the joints are mounted.** Servo angle = solved angle + 90 for both joints is the sketch's mapping. The
  region marked THE SERVOS REACH THIS follows from it. Whether the real servos are mounted that way has not been
  checked on the arm.
- **Collisions.** The sketch knows nothing of the bench or the stand. `check/two-joint-arm/tour.mjs` shows that its
  five waypoints and the moves between them are clear of both as drawn.

## Layout

```
shared/
  frame.js       the frame every picture is composed on, and how it fits a box
  overlay.js     the layer over a picture: lines drawn into the scene, and the part names with their leaders
  page.js        the page: plays the tour, lets the visitor turn and zoom, hands the camera back
bluetooth-arm-shared/, two-joint-arm-shared/
  firmware.js    the sketch as arithmetic. No three.js.
  dims.js        every drawn dimension, in centimetres
  clearance.js   does a pose, or the path to it, hit the bench or the arm itself (used by the checks)
  script.js      the tour, and the machine as a pure function of the tour's time
  arm.js         the geometry, built from code
  stage.js       studio, lights, shadows, camera
  overlay.js     what this machine draws into its scene
  film.js        the picture: draw(t)
  live.js        what the page shows
bluetooth-arm/, two-joint-arm/             entry of each page
bluetooth-arm-film/, two-joint-arm-film/   entry of each film, and its timeline of beats
check/                the Bluetooth arm's checks
check/two-joint-arm/  the two-joint arm's checks
publish.mjs           builds the pages and writes them to public/teardown/
record.mjs            records a film and writes it to public/teardown/
```

## Rebuild

```bash
git clone https://github.com/elvarofficial/teardown && (cd teardown && npm install)
```

```bash
SKILL_DIR=/path/to/that/clone node publish.mjs
```

That writes the two pages and `NOTICE.txt` to `public/teardown/`, and leaves the film pages in `teardown-out/dist/`.

## Record the films again

Recording draws every frame in headless Chromium and needs `ffmpeg`. Set `CHROMIUM` to use a browser other than
the kit's. Run `publish.mjs` first.

```bash
SKILL_DIR=/path/to/that/clone node record.mjs bluetooth-arm
```

```bash
SKILL_DIR=/path/to/that/clone node record.mjs two-joint-arm
```

Each draws its tour at 1920 × 1080 in four runs at once (a second argument sets another number), joins them, and
writes the 1280 × 720 film and its poster to `public/teardown/`. The 1080 master stays in `teardown-out/`. On four
cores without a GPU each film, about 1,300 frames, took about 12 minutes to draw. Before trusting a new recording,
read frames of it. The sheets are written beside the video, so point this at the master and not at the copy the site
serves:

```bash
node "$SKILL_DIR/sheet.mjs" --video teardown-out/bluetooth-arm-1080.mp4 --timeline bluetooth-arm-film/timeline.json
```

## Checks

Run from this folder.

| Command | What it shows |
|---|---|
| `node check/sketch.mjs /path/to/RoboticArmControl.ino` | The Bluetooth arm's port and its sketch give the same replies, angles and move times for about 276,000 lines. Needs `g++` and the sketch from commit `a53ad00`. |
| `node check/tour.mjs` | The Bluetooth arm's tour ends exactly as it begins, and its moves keep the drawn arm clear of the bench and of itself. |
| `node check/timeline.mjs --check` | `bluetooth-arm-film/timeline.json` matches the script. Without `--check` it rewrites the file. |
| `node check/two-joint-arm/chip.mjs` | The two-joint arm's port does what its sketch did on the simulated chip: every whole millimetre of a 431 mm square, every move, every printed line and the timing. |
| `node check/two-joint-arm/tour.mjs` | The two-joint arm's tour ends exactly as it begins, and the sketch's moves keep the drawn arm clear of the bench and the stand. |
| `node check/two-joint-arm/timeline.mjs --check` | `two-joint-arm-film/timeline.json` matches the script. |

`check/two-joint-arm/chip/record.mjs` makes the record `chip.mjs` reads. It needs `avr-gcc`, the Arduino AVR core,
the Servo library and `simavr`, and says so when run.

## On the site

The film, for a card or a phone:

```html
<video src="/teardown/bluetooth-arm.mp4" poster="/teardown/bluetooth-arm.jpg" autoplay muted loop playsinline></video>
```

The picture itself, where there is room for it:

```html
<iframe src="/teardown/bluetooth-arm.html" title="Bluetooth robotic arm, taken apart" loading="lazy" style="width:100%;aspect-ratio:16/9;border:0"></iframe>
```

Swap `bluetooth-arm` for `two-joint-arm`, whose title is "Two-joint arm on inverse kinematics, taken apart". The
`<iframe>` can be given any shape. A film shown with `object-fit: cover` in a 16 to 10 card loses only bench.

Nothing in the picture says it is a model, so say it beside the picture. Two captions that do:

- **Bluetooth arm.** A model built from the arm's firmware, not a recording of the arm. The link lengths are the
  sketch's default 5 cm, the parts are generic, and the moves play at a fifth of real speed.
- **Two-joint arm.** A model built from the arm's sketch, not a recording of the arm. The links are the sketch's
  120 and 90 mm, the rest of the build is generic, and it moves in real time. Red tags mark where the sketch, as
  written, lands off its target.
