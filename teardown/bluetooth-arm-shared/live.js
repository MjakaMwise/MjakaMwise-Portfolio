// BLUETOOTH ROBOTIC ARM, the page you drive: the film's arm, bench and console in real time. Every button sends the
// line it shows, the terminal takes any line the sketch would, and the target sliders make an IK line of their own;
// each goes through the same firmware port (firmware.js) and the same guard (clearance.js) as the tour's. Six views,
// eight display modes, an orbit you drag and a zoom on the wheel or a pinch. Left alone it plays the film's script
// as an auto tour with the operator's pointer, looped; a click, drag, wheel or key hands control to the visitor, and
// 25 s of quiet sends the arm home and hands it back.
import {warmComposer} from 'teardown-kit/warm.js';
import {BENCH, C, createConsole, SLIDERS} from './console.js';
import {camAt, fontsReady, makeConsoleFrame, makeCursor, presetOf, toRad, VIEW_FN} from './film.js';
import {BANNER, FW} from './firmware.js';
import {composeLine, DISPLAY, displayAt, DURATION, foldOne, logTail, PRESETS, reachEase, SLOW, ss, stateAt, TOUR, TYPE, viewAt, VIEWS, wayHome} from './script.js';
import {createArmStage} from './stage.js';

const W = 1600;
const H = 900;
const IDLE = 25;
/** Lines that may wait behind the one being carried out; the sketch's serial buffer is not endless either. */
const QUEUE = 3;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
const atHome = (a) => a.every((v, i) => v === FW.HOME[i]);

const CSS = `
html,body{background:linear-gradient(${BENCH.top},${BENCH.bottom});overflow:hidden}
#app{overflow:hidden}
.deck{position:absolute;left:0;top:0;width:${W}px;height:${H}px;transform-origin:0 0}
#gl{touch-action:none;cursor:grab}
#gl.drag{cursor:grabbing}
.bt{pointer-events:auto;cursor:pointer;user-select:none;-webkit-user-select:none;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.bt:hover{filter:brightness(.96)}
.hit{position:absolute;pointer-events:auto;cursor:ew-resize;touch-action:none}
.entry{position:absolute;pointer-events:auto;box-sizing:border-box;border:0;outline:0;border-radius:0;background:transparent;margin:0;padding:0;font:600 10.4px/22px 'JetBrains Mono',monospace;color:${C.ink};caret-color:${C.ac}}
.entry::placeholder{color:${C.mute};font-weight:500;letter-spacing:.5px;opacity:1}
.tourchip{position:absolute;left:912px;top:43px;transform:translateX(-50%);display:flex;align-items:center;gap:8px;height:24px;padding:0 12px;border:1px solid ${C.faint};border-radius:4px;background:#fffefb;color:${C.ink};font:700 9px 'JetBrains Mono',monospace;letter-spacing:1.4px;white-space:nowrap;cursor:pointer;pointer-events:auto;user-select:none;-webkit-user-select:none}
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
  // the terminal's own line: anything typed here goes to the firmware as it stands
  const entry = document.createElement('input');
  entry.className = 'entry';
  entry.type = 'text';
  entry.maxLength = 40;
  entry.autocomplete = 'off';
  entry.autocapitalize = 'off';
  entry.spellcheck = false;
  entry.setAttribute('aria-label', 'A line to send to the arm');
  Object.assign(entry.style, {left: `${ui.PROMPT.x + 21}px`, top: `${ui.PROMPT.y}px`, width: `${ui.PROMPT.w - 27}px`, height: `${ui.PROMPT.h}px`});
  // a touch screen would open its keyboard over the console: there the buttons and the sliders do the sending
  if (touch) entry.style.display = 'none';
  ui.root.appendChild(entry);
  const note = document.createElement('div');
  note.className = 'turn';
  note.textContent = 'Turn your phone sideways for the full console';
  document.body.appendChild(note);

  // ------------------------------------------------------------ state
  let T = 0;
  let view = 'hero';
  let viewAt0 = 0;
  const disp = Object.fromEntries(DISPLAY.map((k) => [k, {on: 0, t: -9}]));
  const off = {az: 0, el: 0, k: 1};
  let cam = null;
  // the pointers down on the stage: one orbits, two zoom
  const pts = new Map();
  let pinch = 0;
  let ring = {t: -9, x: 0, y: 0};
  let lastInput = 0;
  const eased = (k, dur) => {
    const d = disp[k];
    const x = ss(d.t, d.t + dur, T);
    return d.on ? x : 1 - x;
  };
  const pulse = (k) => (ring = {t: T, x: ui.spots[k][0], y: ui.spots[k][1]});

  // The visitor's session: lines in page time, which begins as the tour's own up to the moment they took over.
  const live = {start: {angles: FW.HOME, log: []}, run: []};
  // The tour. Its first round opens on the sketch's greeting, a later one on whatever the terminal then held.
  const AP = {on: true, waiting: false, t0: 0, loop: 0, start: {angles: FW.HOME, log: BANNER.map((s) => ({k: 'out', s}))}};
  const tourStart = () => (AP.loop > 0 ? TOUR.start : AP.start);
  const tourTime = () => {
    const c = T - AP.t0;
    AP.loop = Math.floor(c / DURATION);
    return c - AP.loop * DURATION;
  };
  // the target sliders as drawn, and the visitor's own setting of them until a line replaces it
  let knobs = null;
  let own = null;

  /** One more line for the arm. typed: the visitor typed it, so the page does not type it again. */
  const push = (line, typed = false) => {
    if (live.run.filter((e) => e.tSend > T).length >= QUEUE) return false;
    live.run.push(foldOne(live.run, {t: typed ? T - TYPE : T, line, rate: disp.realtime.on ? 1 : SLOW}, live.start));
    // a long session folds its oldest lines into where it began, terminal and all
    if (live.run.length > 30) {
      const cut = live.run.length - 12;
      live.start = {angles: live.run[cut].a0, log: logTail(stateAt(live.run.slice(0, cut), 1e9, live.start).log)};
      live.run = live.run.slice(cut);
    }
    return true;
  };
  const takeOver = () => {
    lastInput = T;
    AP.waiting = false;
    if (!AP.on) return;
    const cyc = tourTime();
    const shift = T - cyc;
    AP.on = false;
    live.start = tourStart();
    live.run = [];
    for (const e of TOUR.events) if (e.t <= cyc) live.run.push(foldOne(live.run, {...e, t: e.t + shift}, live.start));
    const [t0, v] = viewAt(cyc);
    view = v;
    viewAt0 = shift + t0;
    Object.assign(off, {az: 0, el: 0, k: 1});
  };
  const send = (line, typed = false) => {
    takeOver();
    own = null;
    return push(line, typed);
  };
  /** s: the visitor's session as it stands. The tour's terminal and motion clock carry on from it. */
  const beginTour = (s) => {
    Object.assign(AP, {on: true, waiting: false, t0: T, loop: 0, start: {angles: FW.HOME, log: logTail(s.log), move: s.move}});
    Object.assign(off, {az: 0, el: 0, k: 1});
    own = null;
    entry.value = '';
    entry.blur();
  };
  /** The tour starts from home, so the arm is sent there first, by lines the guard lets through. */
  const comeHome = () => {
    const last = live.run[live.run.length - 1];
    if (last && last.tEnd + 0.6 > T) return;
    const s = stateAt(live.run, T, live.start);
    if (atHome(s.written)) return beginTour(s);
    const plan = wayHome(s.written);
    entry.value = '';
    // no clear way home from here: the tour begins anyway, on a cut
    if (!plan || !plan.every((line) => push(line))) beginTour(s);
  };

  tourChip.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    lastInput = T;
    if (AP.on || AP.waiting) takeOver();
    else AP.waiting = true;
  });
  addEventListener('pointerdown', (e) => {
    if (e.target !== tourChip && !tourChip.contains(e.target)) takeOver();
    if (e.target !== entry) entry.blur();
  });

  // ------------------------------------------------------------ controls
  for (const k of Object.keys(PRESETS))
    ui.btn[k].addEventListener('click', () => {
      entry.value = '';
      if (send(PRESETS[k])) pulse(k);
    });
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
  ui.btn.send.addEventListener('click', () => {
    if (!knobs) return;
    takeOver();
    const v = (own ? own.v : knobs).map((x, i) => (i === 3 ? Math.round(x) : Math.round(x * 10) / 10));
    entry.value = '';
    // the knobs stay where they were put while the terminal takes the line
    if (push(composeLine(v))) {
      pulse('send');
      own = {v, until: T + 0.6};
    }
  });
  entry.addEventListener('keydown', (e) => {
    lastInput = T;
    e.stopPropagation();
    if (e.key === 'Escape') entry.blur();
    if (e.key !== 'Enter') return;
    const line = entry.value.trim();
    if (line && send(line, true)) entry.value = '';
  });
  entry.addEventListener('focus', takeOver);
  ui.SL.forEach((sl, i) => {
    const step = SLIDERS[i][3];
    const d = document.createElement('div');
    d.className = 'hit';
    Object.assign(d.style, {left: `${sl.x - 9}px`, top: `${sl.y - 12}px`, width: `${sl.w + 18}px`, height: '24px'});
    const move = (e) => {
      if (!knobs) return;
      const [x] = toStage(e.clientX, e.clientY);
      const v = clamp(Math.round((sl.lo + clamp((x - sl.x) / sl.w, 0, 1) * (sl.hi - sl.lo)) / step) * step, sl.lo, sl.hi);
      if (!own || own.until < Infinity) own = {v: knobs.map((q, j) => clamp(Math.round(q / SLIDERS[j][3]) * SLIDERS[j][3], SLIDERS[j][1], SLIDERS[j][2])), until: Infinity};
      own.v[i] = v;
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
  const KEYS = {1: 'hero', 2: 'side', 3: 'top', 4: 'gripper', 5: 'board', 6: 'servo', h: 'home', s: 'status', l: 'labels', t: 'triangle', r: 'reach', p: 'trace', e: 'exploded', x: 'xray', o: 'orbit', f: 'realtime', enter: 'send'};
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
  let hint = null;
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

    if (!AP.on) {
      if (!AP.waiting && T - lastInput > IDLE) AP.waiting = true;
      if (AP.waiting) comeHome();
    }
    let s;
    let cyc = 0;
    let cursor;
    let preset;
    if (AP.on) {
      cyc = tourTime();
      s = stateAt(TOUR.run, cyc, tourStart());
      // the tour's toggles land in the state the visitor drives, so a takeover keeps them
      const want = displayAt(cyc);
      for (const k of DISPLAY)
        if (disp[k].on !== want[k]) {
          disp[k].on = want[k];
          disp[k].t = T;
        }
      const [t0, v] = viewAt(cyc);
      view = v;
      viewAt0 = T - (cyc - t0);
      cursor = tourCursor(cyc);
      preset = presetOf(TOUR.run, cyc);
    } else {
      s = stateAt(live.run, T, live.start);
      preset = presetOf(live.run, T);
      cursor = {x: -99, y: -99, press: false, ring: Math.max(0, 1 - (T - ring.t) / 0.55), ringX: ring.x, ringY: ring.y};
    }
    const since = T - viewAt0;
    const e = {labels: eased('labels', 0.5) * ss(1.1, 1.7, since), triangle: eased('triangle', 0.5), trace: eased('trace', 0.4), explode: eased('exploded', 0.9), xray: eased('xray', 0.7)};
    const [reach, back] = reachEase(disp.reach.on, T - disp.reach.t);
    const q = {e: e.explode, r: back};
    let tgt;
    if (AP.on) tgt = camAt(cyc, s, q);
    else {
      tgt = VIEW_FN[view](since, s, T, q);
      tgt.az += off.az + (disp.orbit.on ? 14 * (T - disp.orbit.t) : 0);
      tgt.el = clamp(tgt.el + off.el, 2, 88.5);
      tgt.d *= off.k;
    }
    if (!cam) cam = {...tgt};
    const k = 1 - Math.exp(-dt / (AP.on ? 0.18 : pts.size ? 0.1 : 0.45));
    cam.az += wrap(tgt.az - cam.az) * k;
    for (const key of ['tx', 'ty', 'tz', 'el', 'd', 'sx', 'sy']) cam[key] += (tgt[key] - cam[key]) * k;

    // the knobs follow the session, or the visitor's hand while it is on them
    if (own && T > own.until) own = null;
    if (!knobs || AP.on) knobs = [...s.sliders];
    else {
      const to = own ? own.v : s.sliders;
      const kk = 1 - Math.exp(-dt / 0.09);
      knobs = knobs.map((v, i) => v + (to[i] - v) * kk);
    }

    st.frame({angles: s.angles, explode: e.explode, xray: e.xray, reach, target: s.marker}, toRad(cam));
    const typing = s.typing !== null;
    const focused = document.activeElement === entry;
    // the lightest tier redraws the panels on every other frame
    if (tier < 2 || frames % 2 === 0 || frames < 3)
      frameConsole(T, {
        s,
        view,
        display: Object.fromEntries(DISPLAY.map((x) => [x, disp[x].on])),
        eased: e,
        cursor,
        rate: AP.on ? SLOW : disp.realtime.on ? 1 : SLOW,
        preset,
        sliders: AP.on ? undefined : knobs,
        caret: focused || !(AP.on || typing) ? false : undefined,
      });
    else ui.pointer(cursor);
    const ask = touch || AP.on || typing || focused || entry.value ? '' : 'type a line, Enter sends';
    if (ask !== hint) entry.placeholder = hint = ask;
    const chip = AP.on ? 'on' : AP.waiting ? 'home' : 'off';
    if (chip !== chipKey) {
      chipKey = chip;
      tourChip.classList.toggle('on', chip !== 'off');
      tourChip.innerHTML = chip === 'on' ? '<i></i>AUTO TOUR · CLICK TO TAKE OVER' : chip === 'home' ? '<i></i>GOING HOME · THE TOUR FOLLOWS' : '▶ RESUME THE TOUR';
    }
    // a page that embeds this one swaps its poster for the canvas on this
    if (!window.SIM_SHOWN) {
      window.SIM_SHOWN = true;
      dispatchEvent(new Event('simframe'));
    }
    requestAnimationFrame(frame);
  };
  // the mat's lettering waits for the typeface; every shader compiles off the main thread before the first frame
  fontsReady()
    .then(() => {
      st.printMat();
      return warmComposer(st.renderer, st.composer, st.scene, st.camera);
    })
    .catch(() => {})
    .then(() => {
      last = performance.now();
      requestAnimationFrame(frame);
    });
  window.LIVE = {
    st,
    AP,
    live,
    send,
    takeOver,
    get T() {
      return T;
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
    get state() {
      return AP.on ? stateAt(TOUR.run, tourTime(), tourStart()) : stateAt(live.run, T, live.start);
    },
  };
}
