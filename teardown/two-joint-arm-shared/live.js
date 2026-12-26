// TWO-JOINT IK ARM, the page you drive: the film's arm, bench and console in real time. Nobody sends this arm
// commands, so the page keeps one machine running on the board's clock (script.js), and whatever a visitor does is
// done to that machine: five views, seven display modes, an orbit you drag and a zoom on the wheel or a pinch, the
// board's reset, a pause, a point of their own written into the loop's table, and the other way of putting the
// elbow's link on its horn that the wiring notes describe. Left alone it plays the film's script as an auto tour
// with the operator's pointer, set against the passes of loop(); a click, drag, wheel or key hands control to the
// visitor, and 25 s of quiet puts the sketch back as written and hands it back.
//
// Two things here a real board cannot do without an upload: a point is added to the table while the loop runs, and
// the pause stops the board's clock. Changing the elbow's offset is shown as the upload it would be: the board
// resets, and the link is taken off its horn and put back the other way while setup() runs.
import {warmComposer} from 'teardown-kit/warm.js';
import {BENCH, C, createConsole, SLIDERS} from './console.js';
import {camAt, fontsReady, judge, makeConsoleFrame, makeCursor, POINT0, toRad, VIEW_FN} from './film.js';
import {FW} from './firmware.js';
import {AS_WRITTEN, DISPLAY, DISPLAY0, displayAt, extend, LAP, LAPS, machineAt, makeRun, reachEase, solve, ss, steadyRun, viewAt, VIEWS, WHAT_IF} from './script.js';
import {createArmStage} from './stage.js';

const W = 1600;
const H = 900;
const IDLE = 25;
/** The board's clock against the page's while SLOW is on. */
const SLOW = 0.25;
/** The sketch's own waypoints: a visitor's point is the one after them. */
const N = FW.WAYPOINTS.length;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
const asWritten = (o) => o[0] === AS_WRITTEN[0] && o[1] === AS_WRITTEN[1];

const CSS = `
html,body{background:linear-gradient(${BENCH.top},${BENCH.bottom});overflow:hidden}
#app{overflow:hidden}
.deck{position:absolute;left:0;top:0;width:${W}px;height:${H}px;transform-origin:0 0}
#gl{touch-action:none;cursor:grab}
#gl.drag{cursor:grabbing}
.bt{pointer-events:auto;cursor:pointer;user-select:none;-webkit-user-select:none;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.bt:hover{filter:brightness(.96)}
.hit{position:absolute;pointer-events:auto;cursor:ew-resize;touch-action:none}
.tourchip{position:absolute;left:860px;top:43px;transform:translateX(-50%);display:flex;align-items:center;gap:8px;height:24px;padding:0 12px;border:1px solid ${C.faint};border-radius:4px;background:#fffefb;color:${C.ink};font:700 9px 'JetBrains Mono',monospace;letter-spacing:1.4px;white-space:nowrap;cursor:pointer;pointer-events:auto;user-select:none;-webkit-user-select:none}
.tourchip:hover{filter:brightness(.97)}
.tourchip i{display:block;width:6px;height:6px;border-radius:50%;background:${C.ac}}
.tourchip.on i{animation:tourblink 1.2s steps(2) infinite}
@keyframes tourblink{50%{opacity:.15}}
.turn{position:fixed;left:0;right:0;bottom:18px;text-align:center;font:600 12px/1.4 'JetBrains Mono',monospace;letter-spacing:1px;color:${C.mute};text-transform:uppercase;display:none}
@media (orientation:portrait) and (max-width:820px){.turn{display:block}}
`;

export function runLive() {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  // #app is the window. The console is a fixed 1600 x 900 deck inside it, scaled to fit: kept in a box that clips,
  // the deck never widens the page, which a phone would answer by zooming the whole page out.
  const app = document.getElementById('app');
  const deck = document.createElement('div');
  deck.className = 'deck';
  app.appendChild(deck);
  const canvas = document.createElement('canvas');
  canvas.id = 'gl';
  deck.appendChild(canvas);
  const st = createArmStage({canvas});
  const ui = createConsole(deck);
  const tourCursor = makeCursor(ui);
  const frameConsole = makeConsoleFrame(ui, st);

  // ------------------------------------------------------------ quality tiers
  const TIERS = [
    {samples: 8, ao: true, shadow: 4096, pr: 2},
    {samples: 4, ao: false, shadow: 2048, pr: 1.5},
    {samples: 2, ao: false, shadow: 1024, pr: 1},
  ];
  const touch = matchMedia('(pointer: coarse)').matches;
  const light = touch || Math.min(app.clientWidth, app.clientHeight) < 700;
  let tier = light ? 2 : 0;
  let scale = 1;
  let fitted = '';
  const fit = () => {
    // the window as the page is laid out in it, so a pinch that zooms the page leaves the deck where it is
    const w = app.clientWidth;
    const h = app.clientHeight;
    const key = [w, h, tier, devicePixelRatio].join();
    if (!w || !h || key === fitted) return;
    fitted = key;
    scale = Math.min(w / W, h / H);
    deck.style.transform = `translate(${(w - W * scale) / 2}px, ${(h - H * scale) / 2}px) scale(${scale})`;
    st.resize(W, H, clamp((devicePixelRatio || 1) * scale, 0.75, TIERS[tier].pr));
  };
  const applyTier = () => {
    const {samples, ao, shadow} = TIERS[tier];
    st.setQuality({samples, ao, shadow});
    fit();
  };
  applyTier();
  addEventListener('resize', fit);
  new ResizeObserver(fit).observe(app);
  const toStage = (cx, cy) => {
    const r = deck.getBoundingClientRect();
    return [(cx - r.left) / scale, (cy - r.top) / scale];
  };

  const tourChip = document.createElement('div');
  tourChip.className = 'tourchip';
  ui.root.appendChild(tourChip);
  const note = document.createElement('div');
  note.className = 'turn';
  note.textContent = 'Turn your phone sideways for the full console';
  document.body.appendChild(note);

  // ------------------------------------------------------------ state
  /** The page's time, s. */
  let T = 0;
  /** The board's clock, ms. A millionth of a millisecond on, as in the film: loop() has just taken up waypoint 0. */
  let M = 1e-6;
  // the machine: the loop long since under way, the sketch as written
  let run = steadyRun();
  let paused = false;
  // link 2 on its way to being put on its horn the other way: {seg: the setup() it happens during, from: the
  // elbow's offset before}
  let mount = null;
  let view = 'arm';
  let viewAt0 = 0;
  const disp = Object.fromEntries(DISPLAY.map((k) => [k, {on: DISPLAY0[k] ?? 0, t: -9}]));
  const off = {az: 0, el: 0, k: 1};
  let cam = null;
  // the pointers down on the stage: one orbits, two zoom
  const pts = new Map();
  let pinch = 0;
  let ring = {t: -9, x: 0, y: 0};
  let lastInput = 0;
  // the visitor's point: where its sliders stand, whether it is in the loop's table, whether they have touched it
  const point = {v: [...POINT0], inLoop: false, touched: false};
  let knobs = [...POINT0];
  // The tour. Its three laps are counted from the board's time m0, at which a lap of the loop began.
  const AP = {on: true, waiting: false, m0: 0};
  const eased = (k, dur) => {
    const d = disp[k];
    const x = ss(d.t, d.t + dur, T);
    return d.on ? x : 1 - x;
  };
  const pulse = (k) => (ring = {t: T, x: ui.spots[k][0], y: ui.spots[k][1]});
  /** The machine now. The run is planned a pass at a time, and only the passes the panels still read are kept. */
  const machine = () => {
    extend(run, M);
    if (run.segs.length > 48) run.segs.splice(0, run.segs.length - 16);
    return machineAt(run, M);
  };

  // ------------------------------------------------------------ the tour against the loop
  /** Which of the run's passes began the lap in progress: the latest that took up waypoint 0. -1 if none has yet. */
  const lapStart = (i) => {
    for (let j = i; j >= 0; j--) if (run.segs[j].kind === 'pass' && run.segs[j].index === 0) return j;
    return -1;
  };
  /** When the lap in progress began, if it is a lap of the sketch as written so far and will be to its end; else null. */
  const lapAsWritten = (i) => {
    if (!asWritten(run.offsets) || run.table.length !== N) return null;
    const j = lapStart(i);
    if (j < 0 || i - j >= N) return null;
    for (let k = j; k <= i; k++) if (run.segs[k].index !== k - j || !asWritten(run.segs[k].offsets)) return null;
    return run.segs[j].t0;
  };
  /** Seconds into the tour: which of its laps this is by the board's clock, and how far the machine is into it. */
  const tourTime = (s) => {
    const j = lapStart(s.i);
    if (j < 0) return 0;
    const seg0 = run.segs[j];
    const lap = Math.round((seg0.t0 - AP.m0) / LAP);
    return ((((lap % LAPS) + LAPS) % LAPS) * LAP + clamp(s.m - seg0.t0, 0, LAP - 1e-3)) / 1000;
  };

  // ------------------------------------------------------------ what a visitor does to the machine
  const removePoint = () => {
    run.table.length = N;
    point.inLoop = false;
  };
  const addPoint = () => {
    run.table.push([...point.v]);
    point.inLoop = true;
    // its turn comes after the last of the sketch's own, also when that one is already under way
    const cur = run.segs[run.segs.length - 1];
    if (cur.kind === 'pass' && cur.index === N - 1 && run.next === 0) run.next = N;
  };
  /** The board is reset, as the button or an upload does it: setup() runs again, with these two offsets built in. */
  const flash = (offsets) => {
    const s = machine();
    run = makeRun({t0: M, boot: true, from: s.horn, offsets, table: run.table, next: 0});
  };
  /** The sketch built with other offsets. Link 2 has to come off its horn for that, so a point of the visitor's goes too. */
  const setFirmware = (offsets) => {
    const from = run.offsets[1];
    if (point.inLoop) removePoint();
    flash(offsets);
    mount = {seg: run.segs[0], from};
  };
  const takeOver = () => {
    lastInput = T;
    AP.waiting = false;
    if (!AP.on) return;
    // the machine carries on as it is; the view and the display stay where the tour had them
    AP.on = false;
    knobs = [...point.v];
    Object.assign(off, {az: 0, el: 0, k: 1});
  };
  const beginTour = (m0) => {
    Object.assign(AP, {on: true, waiting: false, m0});
    Object.assign(off, {az: 0, el: 0, k: 1});
    point.v = [...POINT0];
    point.touched = false;
  };
  /** Puts the sketch back as written, and starts the tour again once the lap in progress is one of the sketch's own. */
  const comeBack = (s) => {
    paused = false;
    if (disp.slow.on) Object.assign(disp.slow, {on: 0, t: T});
    if (point.inLoop) removePoint();
    if (!asWritten(run.offsets)) {
      if (!mount) setFirmware(AS_WRITTEN);
      return;
    }
    const m0 = lapAsWritten(s.i);
    if (m0 !== null) beginTour(m0);
  };

  tourChip.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    lastInput = T;
    if (AP.on || AP.waiting) takeOver();
    else AP.waiting = true;
  });
  addEventListener('pointerdown', (e) => {
    if (e.target !== tourChip && !tourChip.contains(e.target)) takeOver();
  });

  // ------------------------------------------------------------ controls
  for (const v of VIEWS)
    ui.btn[v].addEventListener('click', () => {
      takeOver();
      pulse(v);
      view = v;
      viewAt0 = T;
      Object.assign(off, {az: 0, el: 0, k: 1});
    });
  for (const k of DISPLAY)
    ui.btn[k].addEventListener('click', () => {
      takeOver();
      pulse(k);
      disp[k].on = disp[k].on ? 0 : 1;
      disp[k].t = T;
    });
  ui.btn.reset.addEventListener('click', () => {
    takeOver();
    // not while the link is off its horn
    if (mount) return;
    flash(run.offsets);
    pulse('reset');
  });
  ui.btn.pause.addEventListener('click', () => {
    takeOver();
    paused = !paused;
    pulse('pause');
  });
  ui.btn.whatif.addEventListener('click', () => {
    takeOver();
    if (mount) return;
    setFirmware(asWritten(run.offsets) ? WHAT_IF : AS_WRITTEN);
    pulse('whatif');
  });
  ui.btn.add.addEventListener('click', () => {
    takeOver();
    if (point.inLoop) {
      removePoint();
      pulse('add');
      return;
    }
    point.touched = true;
    // the page's own guard: the moves to the point and on from it, tried on the drawn arm
    const to = (i) => solve(i, run.table[i], run.offsets).to;
    if (!judge(point.v, run.offsets, to(N - 1), to(0)).ok) return;
    addPoint();
    pulse('add');
  });
  ui.SL.forEach((sl, i) => {
    const step = SLIDERS[i][3];
    const d = document.createElement('div');
    d.className = 'hit';
    Object.assign(d.style, {left: `${sl.x - 9}px`, top: `${sl.y - 12}px`, width: `${sl.w + 18}px`, height: '24px'});
    const move = (e) => {
      const [x] = toStage(e.clientX, e.clientY);
      const v = clamp(Math.round((sl.lo + clamp((x - sl.x) / sl.w, 0, 1) * (sl.hi - sl.lo)) / step) * step, sl.lo, sl.hi);
      // a point that is moved is another point: it comes out of the loop until it is added again
      if (point.inLoop && v !== point.v[i]) removePoint();
      point.v[i] = v;
      point.touched = true;
      knobs[i] = v;
      lastInput = T;
    };
    d.addEventListener('pointerdown', (e) => {
      takeOver();
      d.setPointerCapture(e.pointerId);
      const up = () => {
        d.removeEventListener('pointermove', move);
        d.removeEventListener('pointerup', up);
        d.removeEventListener('pointercancel', up);
      };
      d.addEventListener('pointermove', move);
      d.addEventListener('pointerup', up);
      d.addEventListener('pointercancel', up);
      move(e);
    });
    ui.root.appendChild(d);
  });
  const KEYS = {1: 'arm', 2: 'plane', 3: 'shoulder', 4: 'elbow', 5: 'board', l: 'labels', g: 'targets', t: 'triangle', r: 'reach', e: 'exploded', x: 'xray', s: 'slow', p: 'pause', ' ': 'pause'};
  addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = KEYS[e.key.toLowerCase()];
    if (!k) return;
    ui.btn[k].click();
    e.preventDefault();
  });
  const spread = () => {
    const [a, b] = [...pts.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  canvas.addEventListener('pointerdown', (e) => {
    pts.set(e.pointerId, {x: e.clientX, y: e.clientY});
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('drag');
    pinch = pts.size === 2 ? spread() : 0;
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    Object.assign(p, {x: e.clientX, y: e.clientY});
    lastInput = T;
    if (pts.size === 1) {
      off.az -= (dx / scale) * 0.3;
      off.el = clamp(off.el + (dy / scale) * 0.2, -40, 70);
    } else if (pinch > 0) {
      const now = Math.max(spread(), 1);
      off.k = clamp((off.k * pinch) / now, 0.4, 2.2);
      pinch = now;
    }
  });
  const endDrag = (e) => {
    pts.delete(e.pointerId);
    pinch = 0;
    if (!pts.size) canvas.classList.remove('drag');
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      takeOver();
      off.k = clamp(off.k * Math.exp(e.deltaY * 0.0012), 0.4, 2.2);
    },
    {passive: false},
  );

  // ------------------------------------------------------------ the frame
  let last = performance.now();
  let frames = 0;
  let chipKey = '';
  let mine = null;
  const perf = {n: 0, sum: 0, slow: 0, age: 0};
  const frame = (now) => {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    T += dt;
    frames++;
    // a machine that cannot hold the frame rate steps down a tier, twice at most
    if (tier < TIERS.length - 1) {
      perf.age += dt;
      if (perf.age > 0.6) {
        perf.sum += dt;
        perf.n++;
        if (perf.sum >= 0.5 && perf.n >= 6) {
          perf.slow = perf.sum / perf.n > 0.022 ? perf.slow + 1 : 0;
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

    // the board's clock: the tour is shown in real time
    const rate = !AP.on && disp.slow.on ? SLOW : 1;
    if (!paused) M += dt * 1000 * rate;
    let s = machine();
    if (!AP.on) {
      if (!AP.waiting && T - lastInput > IDLE) AP.waiting = true;
      if (AP.waiting) {
        comeBack(s);
        s = machine();
      }
    }
    let cyc = 0;
    let cursor;
    if (AP.on) {
      cyc = tourTime(s);
      // the tour's toggles land in the state the visitor drives, so a takeover keeps them
      const want = displayAt(cyc);
      for (const k of DISPLAY) if (disp[k].on !== want[k]) Object.assign(disp[k], {on: want[k], t: T});
      const [t0, v] = viewAt(cyc);
      view = v;
      viewAt0 = T - (cyc - t0);
      cursor = tourCursor(cyc);
      // the sliders go back to where they rest
      const kk = 1 - Math.exp(-dt / 0.09);
      knobs = knobs.map((v0, i) => v0 + (POINT0[i] - v0) * kk);
    } else cursor = {x: -99, y: -99, press: false, ring: Math.max(0, 1 - (T - ring.t) / 0.55), ringX: ring.x, ringY: ring.y};

    const since = T - viewAt0;
    const e = {labels: eased('labels', 0.5) * ss(1.1, 1.7, since), targets: eased('targets', 0.4), triangle: eased('triangle', 0.5), explode: eased('exploded', 0.9), xray: eased('xray', 0.7)};
    const [reach, back] = reachEase(disp.reach.on, T - disp.reach.t);
    const q = {e: e.explode, r: back, x: e.xray};
    let tgt;
    if (AP.on) tgt = camAt(cyc, s, q);
    else {
      tgt = VIEW_FN[view](since, s, T, q);
      tgt.az += off.az;
      tgt.el = clamp(tgt.el + off.el, 2, 88.5);
      tgt.d *= off.k;
    }
    if (!cam) cam = {...tgt};
    const k = 1 - Math.exp(-dt / (AP.on ? 0.18 : pts.size ? 0.1 : 0.45));
    cam.az += wrap(tgt.az - cam.az) * k;
    for (const key of ['tx', 'ty', 'tz', 'el', 'd', 'sx', 'sy']) cam[key] += (tgt[key] - cam[key]) * k;

    // After a change of firmware the servos are sent home, and there the link comes forward off its horn, turns to
    // where the new offset wants it and goes back on, all inside the delay(1500) of setup().
    let lift = 0;
    let drawn = run.offsets;
    if (mount && s.seg !== mount.seg) mount = null;
    if (mount) {
      const u = s.m - mount.seg.tb.home;
      lift = ss(150, 500, u) * (1 - ss(1000, 1350, u));
      drawn = [run.offsets[0], mount.from + (run.offsets[1] - mount.from) * ss(500, 1000, u)];
    }

    st.frame({servo: s.horn, offset: drawn, explode: e.explode, xray: e.xray, lift, tx: s.tx}, toRad(cam));
    // the lightest tier redraws the panels on every other frame
    if (tier < 2 || frames % 2 === 0 || frames < 3)
      mine = frameConsole(T, {
        ms: s,
        run,
        view,
        display: Object.fromEntries(DISPLAY.map((x) => [x, disp[x].on])),
        eased: e,
        reach,
        cursor,
        rate,
        sliders: knobs,
        point: {inLoop: point.inLoop, draft: point.touched && !AP.on},
        board: {paused, reset: s.seg.kind === 'boot'},
        drawn,
      });
    else ui.pointer(cursor);
    const chip = AP.on ? 'on' : AP.waiting ? 'wait' : 'off';
    if (chip !== chipKey) {
      chipKey = chip;
      tourChip.classList.toggle('on', chip !== 'off');
      tourChip.innerHTML = chip === 'on' ? '<i></i>AUTO TOUR · CLICK TO TAKE OVER' : chip === 'wait' ? '<i></i>THE TOUR FOLLOWS AT WAYPOINT A' : '▶ RESUME THE TOUR';
    }
    // a page that embeds this one swaps its poster for the canvas on this
    if (!window.SIM_SHOWN) {
      window.SIM_SHOWN = true;
      dispatchEvent(new Event('simframe'));
    }
    requestAnimationFrame(frame);
  };
  // the panels wait for the typeface; every shader compiles off the main thread before the first frame
  fontsReady()
    .then(() => warmComposer(st.renderer, st.composer, st.scene, st.camera))
    .catch(() => {})
    .then(() => {
      last = performance.now();
      requestAnimationFrame(frame);
    });
  // for the checks that drive the page in a browser
  window.LIVE = {
    st,
    AP,
    point,
    takeOver,
    /** As if nobody had touched the page for `s` seconds. */
    rest: (s) => (lastInput = T - s),
    get T() {
      return T;
    },
    get M() {
      return M;
    },
    get run() {
      return run;
    },
    get state() {
      return machine();
    },
    get tier() {
      return tier;
    },
    get view() {
      return view;
    },
    get display() {
      return Object.fromEntries(DISPLAY.map((x) => [x, disp[x].on]));
    },
    get paused() {
      return paused;
    },
    get mounting() {
      return !!mount;
    },
    get mine() {
      return mine;
    },
  };
}
