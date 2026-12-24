# MjakaMwise Portfolio

Personal site of Marshall Israel, built with Next.js, Tailwind CSS and Motion.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## Change the content

- `lib/site.ts`: name, contact links, projects and tools. A contact link left empty is hidden.
- `app/assets/work/`: project screenshots.
- `app/MyUI/About.tsx`: bio.

## The dot portrait

The portrait in the hero is the photo redrawn as a dot matrix: one dot for every cell of a grid,
bigger where the photo is darker. The dots sit on a 3D shape of the bust, so it turns to face the
cursor, about 15° each way. They also breathe, part under the cursor, and send out a ring when it
crosses them or clicks. Visitors who ask for reduced motion, or whose browser has no WebGL, get the
same dots holding still. The component is `app/MyUI/Portrait.tsx`, and it draws with Three.js in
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

Behind the dots the bust is filled with the hero's yellow, so the arm passes behind it rather than
showing through. If you change the hero's background, change `PAPER` in `scripts/portrait-dots.py`
and `paper` in `app/MyUI/portrait-scene.ts` to match, and run the last command again.

The arm in the hero (`app/MyUI/RobotArm.tsx`) uses the equations from
[robotic-arm-ik-arduino](https://github.com/MjakaMwise/robotic-arm-ik-arduino).
