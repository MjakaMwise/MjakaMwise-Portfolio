// BLUETOOTH ROBOTIC ARM, the page: the picture alone, filling whatever box it is given, with the tour playing on a
// loop. ../shared/page.js is the page; this says what it shows.
import {runPicture} from '../shared/page.js';
import {fontsReady, makePicture} from './film.js';
import {createOverlay} from './overlay.js';
import {DURATION} from './script.js';
import {createArmStage} from './stage.js';

export const runLive = () =>
  runPicture({
    createStage: createArmStage,
    createOverlay,
    makePicture,
    duration: DURATION,
    // at home, with the parts named
    still: 3,
    label:
      'A 3D model of a four-servo robotic arm on a bench, driven by an ESP32 over Bluetooth. It reaches for a target, is refused one beyond its reach, works its gripper and goes home, on a loop, while the camera shows its parts, the triangles its sketch solves, its reach, its parts pulled apart and the inside of its shoulder servo. Drag to turn the camera.',
    // the mat's lettering is printed once the typeface has loaded
    ready: (st) => fontsReady().then(() => st.printMat()),
  });
