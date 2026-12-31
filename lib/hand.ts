/**
 * A hand in front of the camera, as the place of its index fingertip. The pictures never leave
 * the device: MediaPipe's hand tracker runs in the page. Its code and its model are fetched, from
 * the addresses below, only when a visitor turns the camera on.
 */
// Keep in step with the version of @mediapipe/tasks-vision in package.json.
const VERSION = "1.5.0";
const WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`;
const MODEL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const INDEX_TIP = 8;

/**
 * Turn the camera on and follow a hand. `found` is told where the fingertip is, as shares of the
 * picture from its top left, mirrored so that moving right goes right; or null when no hand shows.
 * Returns how to stop, which also turns the camera off.
 */
export async function followHand(video: HTMLVideoElement, found: (tip: { x: number; y: number } | null) => void) {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: 640, height: 480 }, audio: false });
  let stopped = false;
  let frame = 0;
  const stop = () => {
    stopped = true;
    cancelAnimationFrame(frame);
    stream.getTracks().forEach((track) => track.stop());
    video.srcObject = null;
  };
  try {
    video.srcObject = stream;
    await video.play();
    const { FilesetResolver, HandLandmarker } = await import("@mediapipe/tasks-vision");
    const tracker = await HandLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(WASM), {
      baseOptions: { modelAssetPath: MODEL },
      runningMode: "VIDEO",
      numHands: 1,
    });
    let seenAt = -1;
    const look = () => {
      if (stopped) return tracker.close();
      if (video.readyState >= 2 && video.currentTime !== seenAt) {
        seenAt = video.currentTime;
        const hand = tracker.detectForVideo(video, performance.now()).landmarks[0];
        found(hand ? { x: 1 - hand[INDEX_TIP].x, y: hand[INDEX_TIP].y } : null);
      }
      frame = requestAnimationFrame(look);
    };
    look();
  } catch (error) {
    stop();
    throw error;
  }
  return stop;
}
