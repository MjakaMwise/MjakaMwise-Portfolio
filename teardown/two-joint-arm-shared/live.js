// TWO-JOINT IK ARM, the page: the picture alone, filling whatever box it is given, with the tour playing on a loop in
// real time. ../shared/page.js is the page; this says what it shows.
import {runPicture} from '../shared/page.js';
import {fontsReady, makePicture} from './film.js';
import {createOverlay} from './overlay.js';
import {DURATION, tourPass} from './script.js';
import {createArmStage} from './stage.js';

export const runLive = () =>
  runPicture({
    createStage: createArmStage,
    createOverlay,
    makePicture,
    duration: DURATION,
    // holding at the second waypoint, with the parts named
    still: tourPass(1).t0 / 1000 + 1.6,
    label:
      'A 3D model of a two-joint robotic arm on a bench, driven by an Arduino Uno. It moves between five waypoints on a loop while the camera shows its parts, the triangle its sketch solves, what its servos can reach, the inside of its elbow servo, its wiring and its parts pulled apart. Drag to turn the camera.',
    ready: fontsReady,
  });
