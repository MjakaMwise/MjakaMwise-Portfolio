// The page of a picture: the stage's canvas filling whatever box the page is given, the overlay kept over it, and the
// tour played on a loop in real time. Nothing surrounds the picture and nothing is put over it but its own labels.
// Drag to turn the camera, pinch or turn the wheel to come closer or go further off, double-click to give the camera
// back; left alone for IDLE seconds the tour's own camera returns by itself. The arrow keys, + and - do the same,
// 0 gives the camera back and the space bar stops and starts the tour.
// Inside another page the wheel and an up-and-down swipe are left to that page, which they scroll: there the wheel
// zooms only with Ctrl or the command key held, which is also what a pinch on a trackpad sends, and the keys act only
// for someone who has come to the picture with the keyboard.
// Someone who has asked their system for less motion gets a still picture, and a click or the space bar starts it.
import {warmComposer} from 'teardown-kit/warm.js';

/** Seconds of quiet before the tour's camera takes over again, and seconds it takes to get there. */
const IDLE = 12;
const BACK = 1.4;
/** How far the visitor may zoom: times the tour's own distance. */
const NEAR = 0.4;
const FAR = 2.2;
// What a machine that cannot hold the frame rate steps down through: the antialiasing, the ambient occlusion, the
// shadow map and how many pixels are drawn. A touch screen starts at the third.
const TIERS = [
  {samples: 8, ao: true, shadow: 4096, px: 5.2e6},
  {samples: 4, ao: false, shadow: 2048, px: 3.0e6},
  {samples: 2, ao: false, shadow: 1024, px: 1.4e6},
  {samples: 2, ao: false, shadow: 1024, px: 0.6e6},
];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
const smoother = (x) => {
  const u = clamp(x, 0, 1);
  return u * u * u * (u * (u * 6 - 15) + 10);
};

const CSS = `
html,body{background:#ebe6dd;overflow:hidden}
#app{overflow:hidden}
#gl{touch-action:none;cursor:grab;outline:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
.framed #gl{touch-action:pan-y}
#gl.drag{cursor:grabbing}
#gl:focus-visible{outline:2px solid #2440ff;outline-offset:-4px}
`;

/**
 * o: {createStage({canvas}), createOverlay(app), makePicture(stage, overlay) -> draw(t, look), duration: the tour's
 *     length in seconds, still: the moment shown to someone who has asked for less motion, label: the picture in
 *     words, for a screen reader, ready(stage): a promise for whatever must load before the first frame}
 */
export function runPicture({createStage, createOverlay, makePicture, duration, still = 0, label, ready}) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  // inside another page that page scrolls, and the picture must not take its wheel or its swipe
  const framed = window.self !== window.top;
  document.documentElement.classList.toggle('framed', framed);
  const app = document.getElementById('app');
  const canvas = document.createElement('canvas');
  canvas.id = 'gl';
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', label);
  app.appendChild(canvas);
  const st = createStage({canvas});
  const ov = createOverlay(app);
  const draw = makePicture(st, ov);

  // ------------------------------------------------------------ the box, and how well it is drawn
  let tier = matchMedia('(pointer: coarse)').matches ? 2 : 0;
  let fitted = '';
  let dirty = true;
  const fit = () => {
    const w = app.clientWidth;
    const h = app.clientHeight;
    const dpr = Math.min(devicePixelRatio || 1, 3);
    const key = [w, h, tier, dpr].join();
    if (!w || !h || key === fitted) return;
    fitted = key;
    // never more pixels than the screen has, nor than the tier allows
    st.resize(w, h, clamp(Math.sqrt(TIERS[tier].px / (w * h)), 0.5, dpr));
    ov.place(w, h, st.size.fit);
    // a canvas is emptied when its size changes: once the picture is up it is drawn again at once, not a frame late
    if (window.SIM_SHOWN) paint();
    else dirty = true;
  };
  const applyTier = () => {
    const {samples, ao, shadow} = TIERS[tier];
    st.setQuality({samples, ao, shadow});
    fitted = '';
    fit();
  };
  applyTier();
  addEventListener('resize', fit);
  new ResizeObserver(fit).observe(app);
  // nothing is drawn while the picture is out of sight
  let seen = true;
  new IntersectionObserver((list) => {
    seen = list[list.length - 1].isIntersecting;
  }).observe(canvas);

  // ------------------------------------------------------------ the tour's clock, and the visitor's camera
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let T = calm ? still : 0;
  let playing = !calm;
  let clock = 0; // seconds the page has been in sight
  // the visitor's turn of the camera, added to the tour's: degrees round and up, and times as far away
  const look = {az: 0, el: 0, k: 1};
  let held = false;
  let back = null;
  let lastInput = -Infinity;
  const touched = () => {
    held = true;
    back = null;
    lastInput = clock;
    dirty = true;
  };
  const giveBack = () => {
    if (held && !back) back = {t0: clock, az: wrap(look.az), el: look.el, k: Math.log(look.k)};
  };
  const zoom = (by) => {
    look.k = clamp(look.k * by, NEAR, FAR);
    touched();
  };
  const turn = (az, el) => {
    look.az += az;
    look.el = clamp(look.el + el, -60, 80);
    touched();
  };

  // the pointers down on the picture: one turns the camera, two zoom
  const pts = new Map();
  let pinch = 0;
  let from = [0, 0];
  let dragged = false;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    pinch = 0;
    from = [e.clientX, e.clientY];
    dragged = false;
    canvas.classList.add('drag');
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    const q = [e.clientX, e.clientY];
    pts.set(e.pointerId, q);
    if (pts.size === 1) {
      // a press that hardly moves is a click, and a finger that is about to scroll the page has not turned anything
      if (!dragged && Math.hypot(q[0] - from[0], q[1] - from[1]) < 4) return;
      dragged = true;
      // the whole width of the box is most of the way round
      turn((-(q[0] - p[0]) * 240) / st.size.w, ((q[1] - p[1]) * 130) / st.size.h);
    } else if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      dragged = true;
      if (pinch && d > 1) zoom(pinch / d);
      pinch = d;
    }
  });
  const lift = (e) => {
    if (!pts.delete(e.pointerId)) return;
    pinch = 0;
    if (!pts.size) canvas.classList.remove('drag');
    lastInput = clock;
  };
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('lostpointercapture', lift);
  canvas.addEventListener('click', () => {
    if (!dragged && !playing) {
      playing = true;
      dirty = true;
    }
  });
  canvas.addEventListener('dblclick', giveBack);
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (framed && !e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      // a wheel reports lines or pixels; a pinch on a trackpad comes as small steps with Ctrl held
      const step = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
      zoom(Math.exp(clamp(step, -240, 240) * (e.ctrlKey ? 0.01 : 0.0014)));
    },
    {passive: false},
  );
  const KEYS = {
    ArrowLeft: () => turn(-8, 0),
    ArrowRight: () => turn(8, 0),
    ArrowUp: () => turn(0, 6),
    ArrowDown: () => turn(0, -6),
    '+': () => zoom(1 / 1.15),
    '=': () => zoom(1 / 1.15),
    '-': () => zoom(1.15),
    0: giveBack,
    Escape: giveBack,
    ' ': () => {
      playing = !playing;
      dirty = true;
    },
  };
  addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || !KEYS[e.key]) return;
    // inside another page these keys scroll that page, unless the keyboard itself has brought the focus here
    if (framed && !canvas.matches(':focus-visible')) return;
    e.preventDefault();
    KEYS[e.key]();
  });

  // ------------------------------------------------------------ the frame
  const paint = () => {
    dirty = false;
    draw(T, held ? look : null);
    // a page that embeds this one can swap its poster for the picture on this
    if (!window.SIM_SHOWN) {
      window.SIM_SHOWN = true;
      dispatchEvent(new Event('simframe'));
    }
  };
  let last = performance.now();
  let away = false;
  const perf = {n: 0, sum: 0, slow: 0, age: 0};
  const frame = (now) => {
    const real = (now - last) / 1000;
    last = now;
    requestAnimationFrame(frame);
    if (!seen || document.hidden) {
      away = true;
      return;
    }
    // the tour keeps real time down to four frames a second, and below that it slows
    const dt = clamp(real, 0, 0.25);
    clock += dt;
    if (playing) T = (T + dt) % duration;
    // A machine that cannot hold the frame rate steps down a tier: on half a second of frames that average over
    // 22 ms, twice running once the page has settled. Three frames over 100 ms each are enough. The first frame
    // back in sight says nothing about the machine.
    if (away) {
      away = false;
      Object.assign(perf, {n: 0, sum: 0});
    } else if (playing && tier < TIERS.length - 1) {
      perf.age += dt;
      if (perf.age > 0.6) {
        perf.sum += dt;
        perf.n++;
        const mean = perf.sum / perf.n;
        if ((perf.sum >= 0.5 && perf.n >= 6) || (perf.n >= 3 && mean > 0.1)) {
          perf.slow = mean > 0.022 ? perf.slow + 1 : 0;
          perf.sum = 0;
          perf.n = 0;
          if (perf.slow >= (perf.age < 6 ? 1 : 2)) {
            tier++;
            applyTier();
            Object.assign(perf, {age: 0, slow: 0});
          }
        }
      }
    }
    // the camera goes back to the tour's once the visitor has let it be
    if (held && !back && !pts.size && clock - lastInput > IDLE) giveBack();
    if (back) {
      const u = smoother((clock - back.t0) / BACK);
      look.az = back.az * (1 - u);
      look.el = back.el * (1 - u);
      look.k = Math.exp(back.k * (1 - u));
      if (u >= 1) {
        held = false;
        back = null;
      }
      dirty = true;
    }
    if (playing || dirty) paint();
  };
  // every shader compiles off the main thread before the first frame
  Promise.resolve(ready?.(st))
    .then(() => warmComposer(st.renderer, st.composer, st.scene, st.camera))
    .catch(() => {})
    .then(() => {
      last = performance.now();
      requestAnimationFrame(frame);
    });

  // for the checks, and for a page that embeds this one
  window.PICTURE = {
    st,
    look,
    duration,
    get t() {
      return T;
    },
    set t(v) {
      T = ((v % duration) + duration) % duration;
      dirty = true;
    },
    get playing() {
      return playing;
    },
    set playing(v) {
      playing = !!v;
      dirty = true;
    },
    get held() {
      return held;
    },
    get tier() {
      return tier;
    },
    /** As if nothing had been touched for s seconds. */
    rest(s) {
      lastInput -= s;
    },
  };
}
