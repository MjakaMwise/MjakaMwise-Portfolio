// The arm's stage: a pale studio over a bench mat ruled in centimetres (the sketch's own X and Y axes drawn on it),
// soft shadows, ambient occlusion kept off the mat. frame(state, cam) poses the arm and draws one frame.
// Scene units are centimetres. The sketch's frame (X forward, Y left, Z up) sits in the scene as (x, z, -y).
// The picture is composed on the frame of ../shared/frame.js; resize() fits that frame into a box of any shape.
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {Pass} from 'three/addons/postprocessing/Pass.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {fitOf, FOCAL, FRAME} from '../shared/frame.js';
import {buildArm, toScene} from './arm.js';
import {FW} from './firmware.js';

const V3 = THREE.Vector3;
export const COL = {bg: '#f4efe6', ground: '#f0eadf', rule: '#b8ac96', print: '#a2967f', shadow: '#4d4130', accent: '#2440ff', stop: '#e2452c'};
const REACH = FW.UPPER_ARM + FW.FOREARM;

const GROUND_VERT = /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const GROUND_FRAG = /* glsl */ `uniform vec3 uG; uniform vec3 uL; uniform vec3 uBg; uniform vec3 uC; varying vec3 vW;
  // a ruled line at every whole number of c, half width w (in the units of c), one pixel of blur
  float rule(float c, float w){
    float d = abs(fract(c - 0.5) - 0.5);
    float a = max(fwidth(c), 1e-5);
    return 1.0 - smoothstep(w, w + a * 1.3, d);
  }
  void main(){
    // the sketch's frame on the bench: X forward, Y left, in cm
    vec2 p = vec2(vW.x, -vW.z);
    float r = length(p);
    float mat = 1.0 - smoothstep(14.5, 21.0, r);
    float fine = rule(p.x, 0.012) + rule(p.y, 0.012);
    fine *= 1.0 - smoothstep(0.06, 0.2, max(fwidth(p.x), fwidth(p.y)));
    float bold = rule(p.x / 5.0, 0.006) + rule(p.y / 5.0, 0.006);
    // the two axes, heavier on the side the arm works on
    float ax = (1.0 - smoothstep(0.035, 0.035 + fwidth(p.y) * 1.3, abs(p.y))) * (0.45 + 0.55 * step(0.0, p.x));
    float ay = (1.0 - smoothstep(0.035, 0.035 + fwidth(p.x) * 1.3, abs(p.x))) * (0.45 + 0.55 * step(0.0, p.y));
    float m = clamp(0.2 * fine + 0.42 * bold, 0.0, 0.5);
    m = max(m, 0.85 * max(ax, ay)) * mat;
    vec3 col = mix(uG, uL, m);
    float d = length(vW.xz - uC.xz);
    gl_FragColor = vec4(mix(col, uBg, smoothstep(26.0, 80.0, d)), 1.0);
  }`;

// the reach limit as a soap bubble: bright at the silhouette, nearly clear face on
const SHELL_VERT = /* glsl */ `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const SHELL_FRAG = /* glsl */ `uniform vec3 uCol; uniform float uA; varying vec3 vN; varying vec3 vV;
  void main(){ float f = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 2.2); gl_FragColor = vec4(uCol, uA * (0.07 + 0.55 * f)); }`;

export function createArmStage({canvas}) {
  const renderer = new THREE.WebGLRenderer({canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'});
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  // the light never moves, so the shadow map is redrawn only when the arm does (frame() asks for it)
  renderer.shadowMap.autoUpdate = false;
  let shadowKey = '';
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COL.bg);
  const camera = new THREE.PerspectiveCamera(28, 16 / 9, 2, 600);
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, {type: THREE.HalfFloatType, samples: 8}));
  composer.addPass(new RenderPass(scene, camera));
  const gtao = new GTAOPass(scene, camera, 4, 4);
  gtao.output = GTAOPass.OUTPUT.Default;
  gtao.blendIntensity = 0.85;
  gtao.updateGtaoMaterial({radius: 0.7, distanceExponent: 1.4, thickness: 5, scale: 1.0, samples: 16, distanceFallOff: 1.0, screenSpaceRadius: false});
  gtao.updatePdMaterial({lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16});
  class Toggle extends Pass {
    constructor(fn) {
      super();
      this.needsSwap = false;
      this.fn = fn;
    }
    render() {
      this.fn();
    }
  }
  // the mat, its shadow catcher and the see-through overlays stay out of the occlusion pass
  const flat = [];
  const flatVis = (v) => () => {
    for (const o of flat) o.visible = v && o.userData.on !== false;
  };
  composer.addPass(new Toggle(flatVis(false)));
  composer.addPass(gtao);
  composer.addPass(new Toggle(flatVis(true)));
  composer.addPass(new OutputPass());

  {
    const env = new THREE.Scene();
    env.background = new THREE.Color('#e8e1d3');
    const box = (w, h, pos, k) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(1, 0.985, 0.96).multiplyScalar(k), side: THREE.DoubleSide}));
      m.position.copy(pos);
      m.lookAt(0, 0, 0);
      env.add(m);
    };
    box(12, 12, new V3(0, 14, -2), 2.4);
    box(3, 14, new V3(-12, 4, -6), 3.0);
    box(3, 14, new V3(12, 4, 4), 2.0);
    box(18, 2, new V3(0, 2, -14), 1.5);
    const g = new THREE.Mesh(new THREE.CircleGeometry(40, 32), new THREE.MeshBasicMaterial({color: '#dcd3c2', side: THREE.DoubleSide}));
    g.rotation.x = -Math.PI / 2;
    g.position.y = -2;
    env.add(g);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.02).texture;
    scene.environmentIntensity = 0.9;
    pm.dispose();
  }
  // the key light comes over the camera's left shoulder, so shadows fall behind and to the right
  const SUN_DIR = new V3(-0.5, 0.8, -0.33).normalize();
  const sun = new THREE.DirectionalLight('#fff7ec', 2.3);
  sun.castShadow = true;
  const EXT = 18;
  Object.assign(sun.shadow.camera, {left: -EXT, right: EXT, top: EXT, bottom: -EXT, near: 5, far: 220});
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.radius = 10;
  sun.shadow.blurSamples = 20;
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.02;
  sun.target.position.set(0, 4, 2);
  sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, 90);
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight('#fffaf2', '#d8cfbd', 0.65));

  const groundMat = new THREE.ShaderMaterial({
    vertexShader: GROUND_VERT,
    fragmentShader: GROUND_FRAG,
    uniforms: {uG: {value: new THREE.Color(COL.ground)}, uL: {value: new THREE.Color(COL.rule)}, uBg: {value: new THREE.Color(COL.bg)}, uC: {value: new V3()}},
    toneMapped: false,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), groundMat);
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  const shade = new THREE.Mesh(
    new THREE.PlaneGeometry(2000, 2000),
    new THREE.ShadowMaterial({color: COL.shadow, opacity: 0.3, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8}),
  );
  shade.rotation.x = -Math.PI / 2;
  shade.receiveShadow = true;
  shade.renderOrder = 2;
  scene.add(shade);
  flat.push(ground, shade);

  // ------------------------------------------------------------ the mat's printing: the axis names, 5 and 10 cm
  // Lettering lies flat on the bench and reads upright from above with X up the page, so the arm hides it like any
  // other print. Drawn once the page's fonts have loaded (printMat).
  const printMat = () => {
    const lie = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V3(0, 0, 1), new V3(1, 0, 0), new V3(0, 1, 0)));
    const print = (text, x, y, h) => {
      const px = 112;
      const font = `700 ${px}px "JetBrains Mono", ui-monospace, monospace`;
      const c = document.createElement('canvas');
      let g = c.getContext('2d');
      g.font = font;
      c.width = Math.ceil(g.measureText(text).width) + 24;
      c.height = Math.round(px * 1.3);
      g = c.getContext('2d');
      g.font = font;
      g.textBaseline = 'middle';
      g.textAlign = 'center';
      g.fillStyle = '#fff';
      g.fillText(text, c.width / 2, c.height / 2 + px * 0.05);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry((h * 1.3 * c.width) / c.height, h * 1.3),
        new THREE.MeshBasicMaterial({map: tex, color: COL.print, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4}),
      );
      m.quaternion.copy(lie);
      toScene([x, y, 0.004], m.position);
      m.renderOrder = 1;
      scene.add(m);
      flat.push(m);
    };
    print('+X', 11.5, -1.05, 0.95);
    print('+Y', -1.0, 11.6, 0.95);
    for (const d of [5, 10]) {
      print(`${d}`, d, -0.62, 0.62);
      print(`${d}`, -0.62, d, 0.62);
    }
  };

  const arm = buildArm();
  scene.add(arm.root);

  // ------------------------------------------------------------ the reach limit: 10 cm from the shoulder joint
  // The half the base servo can face (Y >= 0), cut off at the bench.
  const shellMat = new THREE.ShaderMaterial({vertexShader: SHELL_VERT, fragmentShader: SHELL_FRAG, uniforms: {uCol: {value: new THREE.Color(COL.accent)}, uA: {value: 0}}, transparent: true, depthWrite: false, side: THREE.DoubleSide});
  const reach = new THREE.Group();
  reach.position.set(0, FW.BASE_HEIGHT, 0);
  const cut = Math.acos(-FW.BASE_HEIGHT / REACH); // where the sphere meets the bench
  const shell = new THREE.Mesh(new THREE.SphereGeometry(REACH, 72, 36, Math.PI, Math.PI, 0, cut), shellMat);
  shell.renderOrder = 6;
  reach.add(shell);
  const lineMat = new THREE.LineBasicMaterial({color: COL.accent, transparent: true, opacity: 0, depthWrite: false});
  const arc = (pts) => {
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat);
    l.renderOrder = 7;
    reach.add(l);
  };
  // meridians at base angles 0, 45, 90, 135 and 180 degrees, and the rim on the bench
  for (const deg of [0, 45, 90, 135, 180]) {
    const a = (deg * Math.PI) / 180;
    arc(Array.from({length: 49}, (_, i) => toScene([REACH * Math.sin((i / 48) * cut) * Math.cos(a), REACH * Math.sin((i / 48) * cut) * Math.sin(a), REACH * Math.cos((i / 48) * cut)])));
  }
  const rim = Math.sqrt(REACH * REACH - FW.BASE_HEIGHT * FW.BASE_HEIGHT);
  arc(Array.from({length: 73}, (_, i) => toScene([rim * Math.cos((i / 72) * Math.PI), rim * Math.sin((i / 72) * Math.PI), -FW.BASE_HEIGHT + 0.03])));
  reach.userData.on = false;
  reach.visible = false;
  scene.add(reach);
  flat.push(reach);

  // ------------------------------------------------------------ the target of an IK command
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), new THREE.MeshBasicMaterial({color: COL.accent, toneMapped: false}));
  ball.userData.on = false;
  ball.visible = false;
  scene.add(ball);
  flat.push(ball);

  // the box in CSS px, how many of them one px of the frame takes, and half the box in the frame's px
  const size = {w: FRAME.w, h: FRAME.h, fit: 1, kx: FRAME.w / 2, ky: FRAME.h / 2};
  const resize = (w, h, pr) => {
    size.w = w;
    size.h = h;
    size.fit = fitOf(w, h);
    size.kx = w / 2 / size.fit;
    size.ky = h / 2 / size.fit;
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = (2 * Math.atan(size.ky / FOCAL) * 180) / Math.PI;
    camera.updateProjectionMatrix();
  };

  /** Puts the camera where cam says and draws nothing: project() and rows() then answer for that camera. */
  const aim = (cam) => {
    camera.position.set(cam.tx + cam.d * Math.cos(cam.el) * Math.sin(cam.az), cam.ty + cam.d * Math.sin(cam.el), cam.tz + cam.d * Math.cos(cam.el) * Math.cos(cam.az));
    camera.lookAt(cam.tx, cam.ty, cam.tz);
    if (cam.sx || cam.sy) camera.setViewOffset(size.w, size.h, -(cam.sx ?? 0) * size.fit, -(cam.sy ?? 0) * size.fit, size.w, size.h);
    else if (camera.view) camera.clearViewOffset();
    camera.updateMatrixWorld();
  };
  /**
   * st: {angles: four servo angles in degrees, explode 0..1, xray 0..1, reach 0..1,
   *      target: null or {p: [x, y, z] in the sketch's frame, ok, o: 0..1}}
   * cam: {tx, ty, tz (scene cm), az, el (radians), d, sx, sy (px of the frame the picture is shifted by)}
   */
  const frame = (st, cam) => {
    arm.update(st);
    const key = `${(st.angles ?? FW.HOME).map((a) => a.toFixed(3)).join()}|${(st.explode ?? 0).toFixed(4)}|${(st.xray ?? 0) > 0.001}`;
    if (key !== shadowKey) {
      shadowKey = key;
      renderer.shadowMap.needsUpdate = true;
    }
    const ro = st.reach ?? 0;
    reach.userData.on = ro > 0.01;
    reach.visible = reach.userData.on;
    shellMat.uniforms.uA.value = ro;
    lineMat.opacity = 0.42 * ro;
    const tg = st.target;
    ball.userData.on = !!tg && tg.o > 0.01;
    ball.visible = ball.userData.on;
    if (ball.visible) {
      toScene(tg.p, ball.position);
      ball.material.color.set(tg.ok ? COL.accent : COL.stop);
      ball.scale.setScalar(tg.o);
    }
    aim(cam);
    groundMat.uniforms.uC.value.set(cam.tx, 0, cam.tz);
    composer.render();
  };
  // ------------------------------------------------------------ where the arm is on screen, for placing labels
  const solids = [];
  arm.root.traverse((o) => {
    if (!o.isMesh) return;
    if (o.isInstancedMesh) o.computeBoundingBox();
    else if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    solids.push(o);
  });
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const vp = new THREE.Matrix4();
  const mvp = new THREE.Matrix4();
  const c4 = new THREE.Vector4();
  const cs = new Float32Array(16);
  /**
   * The arm's left and right edge on the frame, in `n` rows `step` px tall from y0: {min, max}, each one x per row
   * (Infinity and -Infinity where the row is empty). From every part's box, as the camera sees it where frame() or
   * aim() last put it.
   */
  const rows = (y0, n, step) => {
    const min = new Float32Array(n).fill(Infinity);
    const max = new Float32Array(n).fill(-Infinity);
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    for (const o of solids) {
      const b = o.isInstancedMesh ? o.boundingBox : o.geometry.boundingBox;
      mvp.multiplyMatrices(vp, o.matrixWorld);
      let front = true;
      for (let i = 0; i < 8 && front; i++) {
        c4.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z, 1).applyMatrix4(mvp);
        front = c4.w > 0.01;
        cs[i * 2] = FRAME.w / 2 + (c4.x / c4.w) * size.kx;
        cs[i * 2 + 1] = FRAME.h / 2 - (c4.y / c4.w) * size.ky;
      }
      if (!front) continue;
      for (const [a, c] of EDGES) {
        const ax = cs[a * 2];
        const ay = cs[a * 2 + 1];
        const bx = cs[c * 2];
        const by = cs[c * 2 + 1];
        // a sample in every row the edge crosses
        const k = Math.max(1, Math.ceil(Math.abs(by - ay) / (step * 0.5)));
        for (let j = 0; j <= k; j++) {
          const r = Math.floor((ay + ((by - ay) * j) / k - y0) / step);
          if (r < 0 || r >= n) continue;
          const x = ax + ((bx - ax) * j) / k;
          if (x < min[r]) min[r] = x;
          if (x > max[r]) max[r] = x;
        }
      }
    }
    return {min, max};
  };

  const pv = new V3();
  /** A scene point on the frame, in the frame's px, or null behind the camera. */
  const project = (x, y, z) => {
    pv.set(x, y, z).project(camera);
    if (pv.z > 1) return null;
    return [FRAME.w / 2 + pv.x * size.kx, FRAME.h / 2 - pv.y * size.ky];
  };
  /** The same for a point in the sketch's frame. */
  const projectFw = (p) => project(p[0], p[2], -p[1]);
  const setQuality = ({samples, ao, shadow}) => {
    if (samples !== undefined)
      for (const t of [composer.renderTarget1, composer.renderTarget2]) {
        t.samples = samples;
        t.dispose();
      }
    if (ao !== undefined) gtao.enabled = ao;
    if (shadow !== undefined) {
      sun.shadow.mapSize.set(shadow, shadow);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      shadowKey = '';
    }
  };
  return {renderer, scene, camera, arm, composer, gtao, sun, resize, frame, aim, project, projectFw, rows, printMat, size, setQuality};
}
