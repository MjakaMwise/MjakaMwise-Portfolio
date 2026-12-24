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
2. **Work**, in three acts (`ActWeb.tsx`, `ActSpace.tsx`, `ActRobot.tsx`). A device frame shows
   whichever web app is being read and turns into a phone for the phone app. The 3D scene swings
   round to face you. The arm writes an M, working out its joint angles as it goes.
3. **Toolkit** (`Toolkit.tsx`). The stack comes apart into its three layers.
4. **Contact** (`Contact.tsx`). The cover run backwards: ink breaks into dots that fly back
   together as the portrait.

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

Behind the dots the bust is filled with the cover's yellow, so the arm passes behind it rather than
showing through. If you change the cover's background, change `PAPER` in `scripts/portrait-dots.py`
and `paper` in `app/MyUI/portrait-scene.ts` to match, and run the last command again.

## The arm

Both arms, the one on the cover (`app/MyUI/RobotArm.tsx`) and the drawing in the third act
(`app/MyUI/Blueprint.tsx`), are moved by `lib/arm.ts`, which has the equations from
[robotic-arm-ik-arduino](https://github.com/MjakaMwise/robotic-arm-ik-arduino). The letter the
drawing writes is `LETTER` at the top of `Blueprint.tsx`, in millimetres from the arm's shoulder.
