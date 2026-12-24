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

## The 3D portrait

The portrait in the hero is the photo wrapped over a depth map, so it can turn to face the
cursor: about 14° each way. From the front it is exactly the photo. Visitors who ask for
reduced motion, or whose browser has no WebGL, get the plain photo. The component is
`app/MyUI/Portrait.tsx`, and it draws with Three.js in `app/MyUI/portrait-scene.ts`.

If you change the photo, which must be a PNG with a transparent background, rebuild its depth map:

```bash
pip install onnxruntime pillow numpy
```

```bash
curl -LO https://github.com/fabio-sim/Depth-Anything-ONNX/releases/download/v2.0.0/depth_anything_v2_vits_dynamic.onnx
```

```bash
python scripts/portrait-depth.py app/assets/Mash001.png depth_anything_v2_vits_dynamic.onnx app/assets/Mash001-depth.png
```

The depth model is Depth Anything V2 Small, and it runs on your own machine.

The arm in the hero (`app/MyUI/RobotArm.tsx`) uses the equations from
[robotic-arm-ik-arduino](https://github.com/MjakaMwise/robotic-arm-ik-arduino).
