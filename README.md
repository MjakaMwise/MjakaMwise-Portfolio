# MjakaMwise Portfolio

Personal site of Marshall Israel, built with Next.js, Tailwind CSS and Motion.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## Change the content

- `lib/site.ts`: name, contact links, the statement, projects, the smaller builds, the rest of
  the work, tools and volunteering. A contact link left empty is hidden.
- `app/assets/work/`: screenshots of the projects in the three acts.
- `app/assets/builds/`: screenshots of the smaller builds.

Every project belongs to an act of the story, set by its `act` in `lib/site.ts`: `web`, `space`
or `robot`. A new web project joins the others on the device that stays put. The other two acts
are each built around their one project (`app/MyUI/ActSpace.tsx` and `app/MyUI/ActRobot.tsx`), so
a second project there needs a place made for it.

Anything else that should be shown on the home page gets a tile: put its id in `tiles.order` in
`lib/site.ts`, where the order of the tiles is set. See [The tiles](#the-tiles).

Work that only needs a line goes in `more`, which puts it on [the full list](#the-full-list) and
nowhere else.

## The story

The page is told by scrolling. Some scenes pin to the window and play as you scroll through them:

1. **Cover** (`Cover.tsx`). The portrait comes apart, its dots spread until the page is ink, and
   the statement lights up a word at a time.
2. **Work**, the two projects with a scene of their own (`Work.tsx`):
   - *The robot* (`ActRobot.tsx`). The arm starts small, inside a simulator window. It grows out
     onto a bench that is ruled and measured around it, then writes an M, working out its joint
     angles as it goes.
   - *The smart home* (`ActSpace.tsx`). A floor plan stands up into a room. The scroll then draws
     its curtains, spins its fan and kills its lights, which takes the whole window dark, and the
     real scene's screenshot takes over at the end. The three buttons do the same by hand.
   - *Taken apart* (`Teardowns.tsx`). Both arms as models that take themselves apart.
3. **Toolkit** (`About.tsx`, `SkillOrb.tsx`). An orb of dots draws the tools, one at each step.
4. **Projects** (`Tiles.tsx`). Twelve projects as tiles, with a panel beside them where the dots
   draw what the tile you are on was made with. Then where the work is passed on.
5. **Contact** (`Contact.tsx`). The cover run backwards: ink breaks into dots that fly back
   together as the portrait.

Between chapters a band of dots carries one colour into the next (`Halftone.tsx`). Its dots swell
and shrink as the band crosses the window.

The dots down the right-hand side are the chapters (`Rail.tsx`), listed as `chapters` in
`lib/site.ts`.

There are two layouts, explained at the top of `lib/story.ts`. The story is for a window at least
600px tall and a visitor who hasn't asked for reduced motion. Everyone else gets the plain page:
the same content laid out in full, with nothing pinned. In CSS, `story:` and `plain:` style one
layout or the other.

How long a pinned scene lasts is the height of its outer element, such as `story:h-[300vh]` on the
cover: three windows tall, so two windows of scrolling. What happens when within a scene is set by
the numbers at the top of its file.

## The dot portrait

The portrait on the cover is the photo redrawn as a dot matrix: one dot for every cell of a grid,
bigger where the photo is darker. The dots sit on a 3D shape of the bust, so it turns to face the
cursor, about 15° each way. They also breathe, part under the cursor, and send out a ring when it
crosses them or clicks. Scrolling takes the bust apart: its dots fly to a grid that fills the
window, then grow until they run together. Without WebGL the dots hold still and the cover fades
to ink instead. The code is `app/MyUI/Portrait.tsx`, and it draws with Three.js in
`app/MyUI/portrait-scene.ts`.

If you change the photo, which must be a PNG with a transparent background, rebuild its depth map
and then its dots:

```bash
pip install onnxruntime pillow numpy
```

```bash
curl -LO https://github.com/fabio-sim/Depth-Anything-ONNX/releases/download/v2.0.0/depth_anything_v2_vits_dynamic.onnx
```

```bash
python scripts/portrait-depth.py app/assets/Mash001.png depth_anything_v2_vits_dynamic.onnx app/assets/Mash001-depth.png
```

```bash
python scripts/portrait-dots.py app/assets/Mash001.png app/assets/Mash001-depth.png app/assets/Mash001-dots
```

The depth model is Depth Anything V2 Small, and it runs on your own machine. The number of dots
and their contrast are set at the top of `scripts/portrait-dots.py`.

Behind the dots the bust is filled with the cover's yellow, so nothing behind it shows through
the gaps. If you change the cover's background, change `PAPER` in `scripts/portrait-dots.py` and
`paper` in `app/MyUI/portrait-scene.ts` to match, and run the last command again.

## The room

The room in the second act is drawn, not photographed. `lib/room.ts` has its size, furniture and
colours, and draws it from any angle, lit or dark. `app/MyUI/Room.tsx` moves it: how far it tilts,
how fast the fan turns and how long each change takes are the numbers at the top of that file.

When the scroll flips each switch is `asks` at the top of `app/MyUI/ActSpace.tsx`, as a share of
the way through the scene, and `REAL` is where the real project takes over. A visitor can press a
switch too, and the scroll takes it back as it passes.

The real project is shown as it looks with the switches as they stand, so there are eight pictures
of it in `app/assets/work/home/`, one for each way the curtains, the fan and the lights can be
set. Each is `viewer.html` from
[Smart-Home-Three-JS-Project](https://github.com/MjakaMwise/Smart-Home-Three-JS-Project) at
1440 by 900, named for what it shows, such as `drawn-night-fan.jpg`. `lib/room-shots.ts` picks the
one to show. If the real room changes, retake all eight under the same names. Pictures are only
fetched once the scroll is near the end of the scene, and then only the ones the switches ask for.

## The arm

The arm in the third act (`app/MyUI/Blueprint.tsx`) is moved by `lib/arm.ts`, which has the
equations from [robotic-arm-ik-arduino](https://github.com/MjakaMwise/robotic-arm-ik-arduino). The
letter it writes is `LETTER` at the top of `Blueprint.tsx`, in millimetres from the arm's shoulder.

Its entrance is set just below that: `ENTER` is the share of the scene it takes, `SMALL` and
`SCREEN` are the size of the arm and of the simulator window it starts in, and the pairs that
follow say when the arm grows, the window fades and the bench is ruled.

## The toolkit

The toolkit is counted from the projects, not written by hand (`lib/skills.ts`). Every name in a
project's `tech` is a tool. It is told by an orb of dots (`app/MyUI/SkillOrb.tsx`, drawn by
`OrbCanvas.tsx`): as a story the orb holds still in the window, and at each step of the scroll its
dots come apart and draw a tool's logo, or write its name if it has no logo. Beside it are the
tool's logo and name, how many projects it is in, three of them, and what it is used beside.
Between two tools the dots are the orb again. Plain, the orb is a still picture and the tools are
a list under it. The logos are paths from the `simple-icons` package, picked in `lib/logos.ts`: a
tool not named there is shown by its first letter. How slowly the dots move is `EASE` in
`OrbCanvas.tsx`, and how much scroll a tool takes is the scene's height in `app/globals.css`.

The home page tells eight tools, the most used of each layer, and ends on a link to `/toolkit`,
which tells every tool used twice or more and then names the ones used once. A link such as
`/toolkit#tool-react` opens that page at that tool. In `lib/site.ts`, `placed` says which layer a
tool belongs to (one not named there counts as the web's), and a layer's `extra` holds what no
repository can show, such as 3D printing. Spell a tool the same way in every project, or it is
counted as two.

## The remote

The robotic arm and the smart home can be taken over by whoever is looking. Beside each is a
remote (`app/MyUI/Remote.tsx`) with a choice of ways:

- **On screen**: arrows that move the arm's gripper, and the room's three switches.
- **Your phone**: a QR code. The phone that scans it opens `/remote` (`app/MyUI/RemotePad.tsx`),
  a page that is all controls, and what is pressed there happens on the big screen.
- **Camera**, for the arm: a hand held up to the webcam. The gripper follows the index fingertip.
  MediaPipe's hand tracker runs in the page (`lib/hand.ts`), so the picture never leaves the
  device. Its code and model are fetched only when a visitor turns the camera on.

The phone reaches the screen through the smart home's own Firebase database, under that project's
rules (`lib/remote.ts`). The rules accept only the names of the smart home's commands, so the
arm's arrows are sent as its `view` commands. The database's address is read from the smart
home's published `firebase-config.js`, not copied here. Each tab gets a room code nobody can
guess, and it is the code in the QR that ties one phone to one screen. To use another database,
or the Firebase emulator, set `NEXT_PUBLIC_REMOTE_DB` to its address when building.

Whatever holds the arm's gripper that is not the scroll or the mouse goes through
`lib/arm-remote.ts`, which the drawing reads every frame.

## Taken apart

Between the robot and the bench the two arms come back as models that take themselves apart
(`app/MyUI/Teardowns.tsx`): `teardowns` in `lib/site.ts`, a figure each. A window 1024 px wide or
more gets the picture itself, `public/teardown/<file>.html` in a frame, which the visitor can
turn. A narrower one gets the film of the same tour, which plays only while it is in view. Neither
is fetched until the visitor is near, and a visitor who has asked for less motion gets the film
with controls and nothing playing. Each figure's `note` says what is modelled and what is drawn,
because nothing in the picture does. A project or a build with `teardown` set to a figure's id
gets a link to it. How the pictures are built is in `teardown/README.md`.

## The tiles

After the toolkit come the projects as tiles (`app/MyUI/Tiles.tsx`). Which projects, and in what
order, is `tiles.order` in `lib/site.ts`: a list of ids, each of a project, a build or an entry
of `more`. It starts with the websites built for clients, then the tools, then the rest. To
feature another project, add its id; to put one first, move it up.

A tile shows the project's picture. An entry of `more` has none of its own, so give it one in
`shots` in `lib/site.ts`; without one the tile's face is the project's name on a colour.

Beside the tiles a panel stays in the window. It is for the tile you are on: the one under the
pointer or holding the keyboard, else the one nearest the middle of the window, and two tiles that
share a row take turns as the row passes. The orb's dots draw that tile's tools one after another,
going back to the orb between two, with the tool's logo and name under them. How long a tool is
held is `HOLD` at the top of `Tiles.tsx`. On a small screen the panel is a strip under the menu.
Plain, there is no panel, and each tile lists its tools in words.

## The full list

`/projects` (`app/projects/page.tsx`, drawn by `app/MyUI/Catalogue.tsx`) lists everything in
`projects`, `builds` and `more` as numbered rows with no pictures. `lib/catalogue.ts` puts them
together. The menu links to it, and so does the line that ends the tiles.

- The headings are `groups` in `lib/site.ts`, in the order they come on the page. Every project,
  build and entry names its heading as `group`, and a heading with nothing under it is left out.
- Under a heading the projects come first, then the builds, then the entries from `more`, each in
  the order `lib/site.ts` has them.
- A row for something the story tells has its title marked in yellow and a link back to where it
  is told, so its `id` must be the one it has on the home page. No `id` may be used twice, and
  none may be the same as a heading's key.
- An entry in `more` needs a `kind`, a `title`, a `summary` and its `tech`. Leave `code` out where
  the repository is private and the row says "Code is private". `live` adds a link, labelled
  "Visit site" unless `liveLabel` says otherwise.

The counts on that page and at the end of the tiles are worked out from the lists, so nothing
else needs changing when one grows. The rule at the top of the page draws a tick for every row.
