import {
  LinearFilter,
  Mesh,
  MirroredRepeatWrapping,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  TextureLoader,
  Vector3,
  WebGLRenderer,
} from "three";

export type PortraitScene = {
  /** Draw the bust turned by these angles, in radians. At zero it is exactly the photo. */
  render(yaw: number, pitch: number): void;
  /** Call when the canvas or its parent box may have moved or changed size. */
  resize(): void;
  dispose(): void;
};

export type PortraitLook = {
  /** How far the nearest point stands out from the farthest, in photo heights. */
  relief: number;
  /** Distance of the viewer, in photo heights. Closer exaggerates the perspective. */
  distance: number;
  /** The point the bust turns about: across and down the photo (0 to 1), then its depth (0 far, 1 near). */
  pivot: [number, number, number];
};

export type PortraitOptions = {
  /** Cut-out portrait with a transparent background. */
  photo: string;
  /** Its depth map from scripts/portrait-depth.py: white is near. */
  depth: string;
  /** Photo width divided by height. */
  aspect: number;
  look?: Partial<PortraitLook>;
};

export const defaultLook: PortraitLook = {
  relief: 0.5,
  distance: 2.6,
  pivot: [0.45, 0.5, 0.35],
};

// The chest carries on below the photo, so no gap opens at the bottom when the bust turns.
const SKIRT = 0.15;
const ROWS_PER_HEIGHT = 200;

const vertexShader = /* glsl */ `
  uniform sampler2D uDepth;
  uniform float uAspect;
  uniform float uRelief;
  uniform float uDistance;
  uniform vec3 uPivot;
  varying vec2 vUv;

  void main() {
    vUv = vec2(position.x / uAspect + 0.5, position.y + 0.5);
    float z = texture2D(uDepth, vUv).r * uRelief;
    // Move each point along its line of sight, so head-on the photo is unchanged.
    vec3 point = vec3(position.xy * (1.0 - z / uDistance), z);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(point - uPivot, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uPhoto;
  varying vec2 vUv;

  void main() {
    vec4 texel = texture2D(uPhoto, vUv);
    if (texel.a < 0.01) discard;
    gl_FragColor = texel;
  }
`;

/**
 * The photo sits where the canvas's parent box is. Make the canvas bigger than that box to give
 * the bust room to turn into.
 */
export async function createPortraitScene(
  canvas: HTMLCanvasElement,
  { photo, depth, aspect, look }: PortraitOptions,
): Promise<PortraitScene> {
  const { relief, distance, pivot } = { ...defaultLook, ...look };
  const loader = new TextureLoader();
  const [photoMap, depthMap] = await Promise.all([loader.loadAsync(photo), loader.loadAsync(depth)]);

  photoMap.premultiplyAlpha = true;
  photoMap.wrapT = MirroredRepeatWrapping;
  depthMap.minFilter = LinearFilter;
  depthMap.generateMipmaps = false;

  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  photoMap.anisotropy = renderer.capabilities.getMaxAnisotropy();

  const fov = (2 * Math.atan(0.5 / distance) * 180) / Math.PI;
  const camera = new PerspectiveCamera(fov, aspect, distance - relief - 0.5, distance + 1);
  camera.position.z = distance;

  const rows = Math.round(ROWS_PER_HEIGHT * (1 + SKIRT));
  const geometry = new PlaneGeometry(aspect, 1 + SKIRT, Math.round(ROWS_PER_HEIGHT * aspect), rows);
  geometry.translate(0, -SKIRT / 2, 0);

  const centre = new Vector3((pivot[0] - 0.5) * aspect, 0.5 - pivot[1], pivot[2] * relief);
  const material = new ShaderMaterial({
    uniforms: {
      uPhoto: { value: photoMap },
      uDepth: { value: depthMap },
      uAspect: { value: aspect },
      uRelief: { value: relief },
      uDistance: { value: distance },
      uPivot: { value: centre },
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    premultipliedAlpha: true,
  });

  const bust = new Mesh(geometry, material);
  bust.position.copy(centre);
  bust.rotation.order = "YXZ";
  bust.frustumCulled = false;
  const scene = new Scene();
  scene.add(bust);

  let yaw = 0;
  let pitch = 0;
  const draw = () => {
    bust.rotation.set(pitch, yaw, 0);
    renderer.render(scene, camera);
  };

  const resize = () => {
    const frame = canvas.parentElement?.getBoundingClientRect();
    const view = canvas.getBoundingClientRect();
    if (!frame?.width || !view.width) return;
    // Measure in pixels of the drawing buffer, on the grid the browser snaps both boxes to. Then
    // the canvas is shown unscaled, and the bust lands on the photo exactly.
    const scale = Math.min(window.devicePixelRatio, 2);
    const px = (length: number) => Math.round(length * scale);
    const [left, top] = [px(view.left), px(view.top)];
    const [width, height] = [px(view.right) - left, px(view.bottom) - top];
    if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false);
    // The camera frames the photo; the canvas shows that view plus whatever surrounds it.
    camera.setViewOffset(
      px(frame.right) - px(frame.left),
      px(frame.bottom) - px(frame.top),
      left - px(frame.left),
      top - px(frame.top),
      width,
      height,
    );
    draw();
  };
  resize();

  return {
    render(nextYaw, nextPitch) {
      yaw = nextYaw;
      pitch = nextPitch;
      draw();
    },
    resize,
    dispose() {
      geometry.dispose();
      material.dispose();
      photoMap.dispose();
      depthMap.dispose();
      renderer.dispose();
    },
  };
}
