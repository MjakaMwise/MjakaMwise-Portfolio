# MjakaMwise Portfolio

Personal site of Marshall Israel, built with Next.js, Tailwind CSS and Motion.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## Change the content

- `lib/site.ts`: name, contact links, the statement, projects, tools and volunteering. A contact
  link left empty is hidden.
- `app/assets/work/`: project screenshots.

Every project belongs to an act of the story, set by its `act` in `lib/site.ts`: `web`, `space`
or `robot`. A new web project joins the others on the device that stays put. The other two acts
are each built around their one project (`app/MyUI/ActSpace.tsx` and `app/MyUI/ActRobot.tsx`), so
a second project there needs a place made for it.

## The story

The page is told by scrolling. Some scenes pin to the window and play as you scroll through them:

1. **Cover** (`Cover.tsx`). The portrait comes apart, its dots spread until the page is ink, and
   the statement lights up a word at a time.
2. **Work**, in three acts:
   - *Web apps* (`ActWeb.tsx`). A device frame shows whichever web app is being read and turns into
     a phone for the phone app.
   - *3D scenes* (`ActSpace.tsx`). A floor plan stands up into a room. The scroll then draws its
     curtains, spins its fan and kills its lights, which takes the whole window dark, and the real
     scene's screenshot takes over at the end. The three buttons do the same by hand.
   - *Robots* (`ActRobot.tsx`). The arm starts small, inside a simulator window. It grows out onto
     a bench that is ruled and measured around it, then writes an M, working out its joint angles
     as it goes.
3. **Toolkit** (`Toolkit.tsx`). The stack comes apart into its three layers.
4. **Contact** (`Contact.tsx`). The cover run backwards: ink breaks into dots that fly back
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
the way through the scene, and `REAL` is where the screenshot of the real project takes over. A
visitor can press a switch too, and the scroll takes it back as it passes.

## The arm

The arm in the third act (`app/MyUI/Blueprint.tsx`) is moved by `lib/arm.ts`, which has the
equations from [robotic-arm-ik-arduino](https://github.com/MjakaMwise/robotic-arm-ik-arduino). The
letter it writes is `LETTER` at the top of `Blueprint.tsx`, in millimetres from the arm's shoulder.

Its entrance is set just below that: `ENTER` is the share of the scene it takes, `SMALL` and
`SCREEN` are the size of the arm and of the simulator window it starts in, and the pairs that
follow say when the arm grows, the window fades and the bench is ruled.
