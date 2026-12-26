// The arm's console, laid out at 1600 x 900: the Bluetooth terminal with the firmware's replies, the solve in the
// arm's own plane, the four servos with the pulse each one is sent, the commands, the views, the display toggles, the
// motion clock and the target sliders. Lines drawn into the scene (the triangle, the target, the tip's path, the axis
// names) go under the panels; the part labels go over them. update(s) redraws every live part from the frame's state.
import {DISPLAY, PRESETS, VIEWS} from './script.js';

export const C = {ink: '#15130f', soft: '#4d483f', mute: '#8d8678', faint: '#d8d1c3', line: '#e7e0d2', track: '#ece6d9', panel: 'rgba(253,251,247,.95)', ac: '#2440ff', stop: '#d93a22', ok: '#1f9d63'};
/** The bench as the stage renders it above the horizon and on the floor: the ground the console sits on. */
export const BENCH = {top: '#ebe6dd', bottom: '#e9e3d8'};
export const VIEW_LABEL = {hero: 'HERO', side: 'SIDE', top: 'TOP', gripper: 'GRIPPER', board: 'BOARD', servo: 'SERVO'};
export const DISPLAY_LABEL = {labels: 'LABELS', triangle: 'TRIANGLE', reach: 'REACH', trace: 'TRACE', exploded: 'EXPLODED', xray: 'X-RAY', orbit: 'ORBIT', realtime: 'REAL TIME'};
/** The target sliders: key, lowest, highest, step, unit. */
export const SLIDERS = [
  ['X', -10, 10, 0.5, 'cm'],
  ['Y', 0, 10, 0.5, 'cm'],
  ['Z', 0, 15, 0.5, 'cm'],
  ['G', 0, 130, 5, '°'],
];
const CSS = `
#app{font-family:Inter,system-ui,sans-serif;color:${C.ink};-webkit-font-smoothing:antialiased;font-variant-numeric:tabular-nums}
.ui{position:absolute;inset:0;pointer-events:none}
.mo{font-family:'JetBrains Mono',ui-monospace,monospace}
.cp{position:absolute;background:${C.panel};border:1px solid ${C.line};border-radius:6px;box-shadow:0 2px 10px rgba(70,60,40,.07)}
.ph{position:absolute;display:flex;align-items:center;gap:9px;font:700 10.5px 'JetBrains Mono',monospace;letter-spacing:1.8px}
.ph i{display:block;width:3px;height:13px;background:${C.ac}}
.pn{position:absolute;font:500 9.5px 'JetBrains Mono',monospace;color:${C.mute};letter-spacing:1px}
.sm{font:500 9px 'JetBrains Mono',monospace;letter-spacing:1.6px;color:${C.mute};text-transform:uppercase;white-space:nowrap}
.bt{position:absolute;height:23px;display:flex;align-items:center;justify-content:center;border:1px solid ${C.faint};border-radius:4px;background:#fffefb;font:700 9.4px 'JetBrains Mono',monospace;letter-spacing:1.3px;color:${C.ink};white-space:nowrap;box-sizing:border-box}
.bt.cmd{letter-spacing:.4px;font-weight:600}
.log{position:absolute;display:flex;flex-direction:column;justify-content:flex-end;overflow:hidden;font:500 9.6px/13.6px 'JetBrains Mono',monospace;color:${C.soft};-webkit-mask-image:linear-gradient(to bottom,transparent 0,#000 18px);mask-image:linear-gradient(to bottom,transparent 0,#000 18px)}
.log div{white-space:pre-wrap;word-break:break-word;flex:none}
.log .in{color:${C.ink};font-weight:700;margin-top:3px}
.log .in u{text-decoration:none;color:${C.ac};margin-right:5px}
.typed{position:absolute;white-space:pre;font:600 10.4px/22px 'JetBrains Mono',monospace;color:${C.ink}}
.typed b{display:inline-block;width:5px;height:11px;margin-left:1px;background:${C.ac};vertical-align:-1.5px}
.log .page{color:${C.stop}}
.call{position:absolute;white-space:nowrap;padding:3px 7px 4px;border-radius:3px;background:rgba(251,248,242,.8)}
.call b{display:flex;align-items:center;gap:6px;font:700 9.4px 'JetBrains Mono',monospace;letter-spacing:1.3px;color:${C.ink}}
.call b i{display:block;width:6px;height:6px;background:${C.ac}}
.call span{display:block;font:500 7.8px 'JetBrains Mono',monospace;letter-spacing:1.2px;color:${C.soft};margin-top:2px}
.cur{position:absolute;left:0;top:0;z-index:50;filter:drop-shadow(0 1px 2px rgba(0,0,0,.3))}
.ring{position:absolute;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;border:1.5px solid ${C.ac};opacity:0;z-index:49}
`;
const el = (h) => {
  const d = document.createElement('div');
  d.innerHTML = h.trim();
  return d.firstElementChild;
};
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const f1 = (v) => v.toFixed(1);
const MONO = `font-family="JetBrains Mono"`;

export function createConsole(app) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const ui = el(`<div class="ui"></div>`);
  app.appendChild(ui);
  const add = (h) => {
    const n = el(h);
    ui.appendChild(n);
    return n;
  };
  // drawn into the scene, so first: every panel covers it
  const geoSvg = add(`<svg style="position:absolute;inset:0;overflow:visible" width="1600" height="900"></svg>`);
  const panel = (x, y, w, h, title, n) => {
    add(`<div class="cp" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></div>`);
    add(`<div class="ph" style="left:${x + 14}px;top:${y + 13}px"><i></i>${title}</div>`);
    add(`<div class="pn" style="right:${1600 - x - w + 14}px;top:${y + 15}px">${n}</div>`);
  };
  const rule = (x, y, w) => add(`<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:1px;background:${C.line}"></div>`);

  // ------------------------------------------------------------ header
  // The console keeps a ground of its own round the stage: an arm that swings behind the header, the footer or a
  // column of panels fades out at the edge of the stage instead of showing in the gaps between them.
  const ground = `linear-gradient(to bottom,${BENCH.top} 0,${BENCH.top} 130px,${BENCH.bottom} 400px,${BENCH.bottom} 100%)`;
  const side = (x, w, mask) => add(`<div style="position:absolute;left:${x}px;top:0;width:${w}px;height:900px;background:${ground};-webkit-mask-image:${mask};mask-image:${mask}"></div>`);
  side(0, 352, 'linear-gradient(to right,#000 330px,transparent 352px)');
  side(1264, 336, 'linear-gradient(to right,transparent 0,#000 22px)');
  add(`<div style="position:absolute;left:0;top:0;width:1600px;height:118px;background:linear-gradient(to bottom,${BENCH.top} 0,${BENCH.top} 92px,${BENCH.top}00 118px)"></div>`);
  add(`<div style="position:absolute;left:0;top:862px;width:1600px;height:38px;background:linear-gradient(to bottom,${BENCH.bottom}00 0,${BENCH.bottom} 13px,${BENCH.bottom} 38px)"></div>`);
  add(`<div style="position:absolute;left:0;top:0;width:160px;height:89px;background:${C.ac}"></div>`);
  // the arm as a mark: base, two links, an open claw
  add(`<svg style="position:absolute;left:24px;top:20px" width="62" height="50" viewBox="0 0 62 50" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 46h22M15 46V34"/><path d="M15 34L30 10L50 20"/><path d="M50 20l8-5M50 20l6 8"/><circle cx="15" cy="34" r="3.2" fill="${C.ac}"/><circle cx="30" cy="10" r="3.2" fill="${C.ac}"/><circle cx="50" cy="20" r="3.2" fill="${C.ac}"/></svg>`);
  add(`<div class="mo" style="position:absolute;left:96px;top:37px;color:#fff;font-size:13px;font-weight:600;letter-spacing:2px">ESP32</div>`);
  add(`<div class="sm" style="position:absolute;left:182px;top:22px;letter-spacing:2.4px">THE START OF A PLASTIC-SORTING ROBOT</div>`);
  add(`<div style="position:absolute;left:181px;top:37px;font-size:33px;font-weight:700;letter-spacing:-.6px;line-height:1">Bluetooth robotic arm <span style="color:${C.ac};font-weight:400">/</span></div>`);
  add(`<div class="mo" style="position:absolute;left:182px;top:77px;font-size:11.2px;letter-spacing:2.2px;color:${C.soft}">FOUR SERVOS / INVERSE KINEMATICS / ONE LINE OF TEXT AT A TIME</div>`);
  add(`<div class="sm" style="position:absolute;right:${1600 - 1352}px;top:49px;letter-spacing:2.6px;font-size:9.6px">FIRMWARE: RoboticArmControl.ino</div>`);
  add(`<div class="mo" style="position:absolute;left:1362px;top:47px;color:${C.ac};font-size:12px;letter-spacing:-1px">//////</div>`);
  add(`<div style="position:absolute;left:1418px;top:35px;color:${C.ac};font-size:37px;font-weight:700;letter-spacing:-.8px;line-height:1">IK</div>`);
  add(`<div style="position:absolute;left:1478px;top:33px;width:1px;height:44px;background:${C.faint}"></div>`);
  add(`<div class="sm" style="position:absolute;left:1494px;top:34px;line-height:14px;letter-spacing:2.2px">BASE<br>SHOULDER<br>ELBOW</div>`);

  // ------------------------------------------------------------ 01 bluetooth terminal
  panel(28, 126, 304, 270, 'BLUETOOTH TERMINAL', '01');
  add(`<div class="mo" style="position:absolute;left:42px;top:161px;font-size:9.4px;letter-spacing:.6px;color:${C.mute};display:flex;align-items:center;gap:7px"><i style="display:block;width:7px;height:7px;border-radius:50%;background:${C.ok}"></i><span style="color:${C.ink};font-weight:700">MjakaMwise</span>SERIAL OVER BLUETOOTH</div>`);
  rule(42, 181, 276);
  const logBox = add(`<div class="log" style="left:42px;top:186px;width:276px;height:174px"></div>`);
  // the line being typed: a button's line is typed here before it is sent, and on the live page so is the visitor's
  const PROMPT = {x: 42, y: 365, w: 276, h: 22};
  add(`<div style="position:absolute;left:${PROMPT.x}px;top:${PROMPT.y}px;width:${PROMPT.w}px;height:${PROMPT.h}px;border-radius:4px;background:${C.track}"></div>`);
  add(`<div class="mo" style="position:absolute;left:${PROMPT.x + 9}px;top:${PROMPT.y + 4}px;font-size:10.4px;color:${C.ac};font-weight:700">›</div>`);
  const prompt = add(`<div class="typed" style="left:${PROMPT.x + 21}px;top:${PROMPT.y}px"></div>`);

  // ------------------------------------------------------------ 02 inverse kinematics
  panel(28, 410, 304, 230, 'INVERSE KINEMATICS', '02');
  const chip = add(`<div style="position:absolute;left:42px;top:448px;width:13px;height:24px;border-radius:2px"></div>`);
  const stTitle = add(`<div style="position:absolute;left:66px;top:446px;font-size:15px;font-weight:600;white-space:nowrap"></div>`);
  const stSub = add(`<div class="sm" style="position:absolute;left:67px;top:465px;letter-spacing:1.2px"></div>`);
  rule(42, 485, 276);
  const SCH = {x: 42, y: 492, w: 124, h: 140, k: 8.1, ox: 111, oz: 134};
  const sch = add(`<svg style="position:absolute;left:${SCH.x}px;top:${SCH.y}px" width="${SCH.w}" height="${SCH.h}"></svg>`);
  const RX = 178;
  const rowsIK = ['R = √(X²+Y²)', 'H = Z − 5', 'd = √(R²+H²)'].map((n, i) => {
    const y = 495 + i * 16;
    add(`<div class="sm" style="position:absolute;left:${RX}px;top:${y}px;letter-spacing:.8px;text-transform:none">${n}</div>`);
    return add(`<div class="mo" style="position:absolute;right:${1600 - 318}px;top:${y - 2}px;font-size:11px;font-weight:600"></div>`);
  });
  rule(RX, 546, 140);
  add(`<div class="sm" style="position:absolute;right:${1600 - 318}px;top:551px;letter-spacing:1px;font-size:7.6px">SOLVED &nbsp;→&nbsp; SENT</div>`);
  const rowsAng = ['BASE', 'SHOULDER', 'ELBOW'].map((n, i) => {
    const y = 566 + i * 16;
    add(`<div class="sm" style="position:absolute;left:${RX}px;top:${y}px;letter-spacing:1.2px">${n}</div>`);
    const a = add(`<div class="mo" style="position:absolute;right:${1600 - 284}px;top:${y - 1}px;font-size:9.6px;color:${C.mute}"></div>`);
    const b = add(`<div class="mo" style="position:absolute;right:${1600 - 318}px;top:${y - 2}px;font-size:11px;font-weight:600"></div>`);
    return {a, b};
  });
  rule(RX, 616, 140);
  add(`<div class="sm" style="position:absolute;left:${RX}px;top:622px;letter-spacing:1.2px">TIP</div>`);
  const tipVal = add(`<div class="mo" style="position:absolute;right:${1600 - 318}px;top:620px;font-size:10px;font-weight:600;white-space:nowrap"></div>`);

  // ------------------------------------------------------------ 03 servos
  panel(28, 654, 304, 206, 'SERVOS', '03');
  add(`<div class="sm" style="position:absolute;right:${1600 - 302}px;top:669px;letter-spacing:1.2px;font-size:7.6px">PULSE, 50 A SECOND</div>`);
  const BAR = {x: 116, w: 130};
  const servoRows = ['BASE', 'SHOULDER', 'ELBOW', 'GRIPPER'].map((n, i) => {
    const y = 695 + i * 40;
    add(`<div class="mo" style="position:absolute;left:42px;top:${y}px;font-size:9.4px;font-weight:700;letter-spacing:1.3px">${n}</div>`);
    add(`<div class="sm" style="position:absolute;left:42px;top:${y + 14}px;letter-spacing:1.2px;font-size:8px">GPIO ${[13, 14, 26, 27][i]}</div>`);
    add(`<div style="position:absolute;left:${BAR.x}px;top:${y + 9}px;width:${BAR.w}px;height:4px;background:${C.track};border-radius:2px"></div>`);
    for (const d of [0, 90, 180]) add(`<div style="position:absolute;left:${BAR.x + (d / 180) * BAR.w - 0.5}px;top:${y + 16}px;width:1px;height:4px;background:${C.faint}"></div>`);
    const f = add(`<div style="position:absolute;left:${BAR.x}px;top:${y + 9}px;height:4px;background:${C.ac};border-radius:2px"></div>`);
    const tick = add(`<div style="position:absolute;top:${y + 4}px;width:2px;height:14px;margin-left:-1px;background:${C.ink}"></div>`);
    const v = add(`<div class="mo" style="position:absolute;right:${1600 - 318}px;top:${y - 3}px;font-size:13px;font-weight:700"></div>`);
    const us = add(`<div class="mo" style="position:absolute;right:${1600 - 318}px;top:${y + 14}px;font-size:9px;color:${C.mute};letter-spacing:.4px"></div>`);
    return {f, tick, v, us};
  });

  // ------------------------------------------------------------ 04 system overview
  const RC = 1286;
  panel(RC, 126, 286, 190, 'SYSTEM OVERVIEW', '04');
  add(`<div class="mo" style="position:absolute;left:${RC + 14}px;top:163px;font-size:10.5px;font-weight:700;letter-spacing:1.6px">ARM FIRMWARE</div>`);
  add(`<div class="mo" style="position:absolute;left:${RC + 14}px;top:183px;width:260px;font-size:9.4px;line-height:1.75;color:${C.soft}">A phone sends one line of text over Bluetooth. The ESP32 turns a point in centimetres into three joint angles, then steps every servo one degree at a time.</div>`);
  rule(RC + 14, 259, 258);
  [['4', 'SERVOS'], ['5 ms', 'A DEGREE'], ['10 cm', 'REACH']].forEach(([v, n], i) => {
    const x = RC + 14 + i * 90;
    if (i) add(`<div style="position:absolute;left:${x - 10}px;top:269px;width:1px;height:36px;background:${C.line}"></div>`);
    add(`<div style="position:absolute;left:${x}px;top:269px;font-size:19px;font-weight:700;white-space:nowrap">${v}</div>`);
    add(`<div class="sm" style="position:absolute;left:${x}px;top:294px;letter-spacing:1.3px">${n}</div>`);
  });

  // ------------------------------------------------------------ 05 commands, 06 views, 07 display
  const btn = {};
  const btnRow = (keys, labels, x0, y, wmax, cls = '', per = 7.1, pad = 22) => {
    let x = x0;
    let yy = y;
    for (const k of keys) {
      const w = Math.round(labels[k].length * per + pad);
      if (x + w > x0 + wmax) {
        x = x0;
        yy += 31;
      }
      btn[k] = add(`<div class="bt ${cls}" style="left:${x}px;top:${yy}px;width:${w}px">${labels[k]}</div>`);
      x += w + 6;
    }
  };
  panel(RC, 330, 286, 142, 'COMMANDS', '05');
  btnRow(Object.keys(PRESETS), PRESETS, RC + 14, 367, 258, 'cmd', 6.1, 18);
  panel(RC, 486, 286, 107, 'VIEWS', '06');
  btnRow(VIEWS, VIEW_LABEL, RC + 14, 523, 258);
  panel(RC, 607, 286, 138, 'DISPLAY', '07');
  btnRow(DISPLAY, DISPLAY_LABEL, RC + 14, 644, 258);

  // ------------------------------------------------------------ 08 motion
  panel(RC, 759, 286, 101, 'MOTION', '08');
  const moNow = add(`<div style="position:absolute;left:${RC + 14}px;top:790px;font-size:22px;font-weight:700;line-height:1;white-space:nowrap"></div>`);
  const moState = add(`<div class="sm" style="position:absolute;right:${1600 - RC - 272}px;top:799px;letter-spacing:1.4px;font-weight:700"></div>`);
  add(`<div style="position:absolute;left:${RC + 14}px;top:823px;width:258px;height:3px;background:${C.track};border-radius:2px"></div>`);
  const moFill = add(`<div style="position:absolute;left:${RC + 14}px;top:823px;height:3px;background:${C.ac};border-radius:2px"></div>`);
  const moNote = add(`<div class="sm" style="position:absolute;left:${RC + 14}px;top:836px;letter-spacing:1.1px;font-size:8.2px"></div>`);

  // ------------------------------------------------------------ 09 target
  panel(430, 752, 740, 108, 'TARGET', '09');
  add(`<div class="sm" style="position:absolute;left:522px;top:766px;letter-spacing:1.5px;font-size:8.4px">CENTIMETRES FROM THE BASE &nbsp;·&nbsp; X FORWARD &nbsp;·&nbsp; Y LEFT &nbsp;·&nbsp; Z UP FROM THE BENCH</div>`);
  const SL = SLIDERS.map(([key, lo, hi, , unit], i) => {
    const x0 = 446 + i * 178;
    const tx = x0 + 19;
    const w = 92;
    if (i) add(`<div style="position:absolute;left:${x0 - 11}px;top:784px;width:1px;height:19px;background:${C.line}"></div>`);
    add(`<div class="mo" style="position:absolute;left:${x0}px;top:787px;font-size:10.5px;font-weight:700">${key}</div>`);
    add(`<div style="position:absolute;left:${tx}px;top:792px;width:${w}px;height:3px;background:${C.track};border-radius:2px"></div>`);
    const fill = add(`<div style="position:absolute;top:792px;height:3px;background:${C.ac};border-radius:2px"></div>`);
    const knob = add(`<div style="position:absolute;top:786px;width:15px;height:15px;margin-left:-7.5px;border-radius:50%;background:#fff;border:2px solid ${C.ac};box-sizing:border-box"></div>`);
    const val = add(`<div class="mo" style="position:absolute;left:${tx + w + 13}px;top:787px;font-size:10.5px;font-weight:600;white-space:nowrap"></div>`);
    return {key, lo, hi, unit, x: tx, w, y: 793, fill, knob, val};
  });
  add(`<div style="position:absolute;left:446px;top:817px;width:250px;height:27px;border-radius:4px;background:${C.track}"></div>`);
  add(`<div class="mo" style="position:absolute;left:455px;top:824px;font-size:8px;color:${C.ac};font-weight:700">›</div>`);
  const tgLine = add(`<div class="mo" style="position:absolute;left:468px;top:823px;font-size:11.4px;font-weight:600;letter-spacing:.2px;white-space:nowrap"></div>`);
  const tgNote = add(`<div class="sm" style="position:absolute;left:710px;top:826px;letter-spacing:.9px;font-size:8.2px"></div>`);
  btn.send = add(`<div class="bt" style="left:1088px;top:818px;width:66px;height:26px;border:none;background:${C.ac};color:#fff">SEND</div>`);

  // ------------------------------------------------------------ footer
  add(`<div class="sm" style="position:absolute;left:27px;top:880px;letter-spacing:1.9px">MODELLED FROM THE FIRMWARE &nbsp;·&nbsp; THE 5 cm LINKS ARE THE SKETCH'S PLACEHOLDERS, NOT THE BUILT ARM'S</div>`);
  add(`<div class="sm" style="position:absolute;right:28px;top:880px;letter-spacing:1.9px">PLATES, CLAW AND SERVO INSIDES ARE GENERIC <span style="color:${C.ac}">//////</span></div>`);

  // ------------------------------------------------------------ labels, the pointer
  const callSvg = add(`<svg data-callouts style="position:absolute;inset:0;overflow:visible" width="1600" height="900"></svg>`);
  const callG = add(`<div data-callouts style="position:absolute;inset:0"></div>`);
  const ring = add(`<div class="ring"></div>`);
  const cur = add(`<div class="cur"><svg width="22" height="22" viewBox="0 0 34 34"><path d="M4 3 L30 13.5 L17.5 17.5 L13.5 30 Z" fill="#111" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/></svg></div>`);
  const centre = (n) => {
    const r = n.getBoundingClientRect();
    const r0 = ui.getBoundingClientRect();
    const k = r0.width / 1600 || 1;
    return [(r.left - r0.left + r.width / 2) / k, (r.top - r0.top + r.height / 2) / k];
  };
  const spots = Object.fromEntries(Object.entries(btn).map(([k, n]) => [k, centre(n)]));
  const pointer = (c) => {
    cur.style.display = c.x < 0 ? 'none' : 'block';
    cur.style.transform = `translate(${(c.x - 3).toFixed(2)}px, ${(c.y - 2).toFixed(2)}px) scale(${c.press ? 0.88 : 1})`;
    ring.style.left = `${c.ringX}px`;
    ring.style.top = `${c.ringY}px`;
    ring.style.opacity = String(c.ring * 0.85);
    ring.style.transform = `scale(${(0.35 + 0.9 * (1 - c.ring)).toFixed(3)})`;
  };
  const P = (p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
  let logKey = '';
  let promptKey = '-';

  return {
    spots,
    btn,
    root: ui,
    SL,
    PROMPT,
    /**
     * s: {log, typing, caret, state: [title, sub, kind], plane, ikRows, angRows, tip, servos, move, rate, sliders, line, note,
     *     preset, view, display, geo, callouts, cursor}. film.js's makeConsoleFrame builds it.
     */
    update(s) {
      // 01 the terminal: the last lines sent and answered, and the line being typed
      {
        const lines = s.log.slice(-26);
        const key = lines.map((l) => l.k + l.s).join('\n');
        if (key !== logKey) {
          logKey = key;
          logBox.innerHTML = lines.map((l) => (l.k === 'in' ? `<div class="in"><u>›</u>${esc(l.s)}</div>` : `<div class="${l.k}">${esc(l.s)}</div>`)).join('');
        }
        const pk = (s.typing ?? '') + (s.caret ? '|' : '');
        if (pk !== promptKey) {
          promptKey = pk;
          prompt.innerHTML = esc(s.typing ?? '') + (s.caret ? '<b></b>' : '');
        }
      }
      // 02 the solve: the state, the arm's own plane, the sketch's numbers
      {
        const [title, sub, kind] = s.state;
        chip.style.background = kind === 'ok' ? C.ok : kind === 'stop' ? C.stop : C.ac;
        stTitle.textContent = title;
        stSub.textContent = sub;
        const {k, ox, oz} = SCH;
        const X = (r) => ox - r * k;
        const Y = (z) => oz - z * k;
        const pl = s.plane;
        const sh = [X(0), Y(pl.shoulderZ)];
        let h = `<line x1="2" x2="${SCH.w - 2}" y1="${oz}" y2="${oz}" stroke="${C.ink}" stroke-width="1"/>`;
        // the reach limit round the shoulder, down to the bench
        const rr = pl.reach * k;
        const a = Math.asin(pl.shoulderZ / pl.reach);
        h += `<path d="M${sh[0]} ${(sh[1] - rr).toFixed(1)}A${rr.toFixed(1)} ${rr.toFixed(1)} 0 0 0 ${(sh[0] - rr * Math.cos(a)).toFixed(1)} ${oz}" fill="none" stroke="${C.mute}" stroke-width=".9" stroke-dasharray="2.5 2.5"/>`;
        h += `<line x1="${sh[0]}" x2="${sh[0]}" y1="${oz}" y2="${sh[1]}" stroke="${C.ink}" stroke-width="3"/>`;
        if (pl.target) {
          const col = pl.target.ok ? C.ac : C.stop;
          const tx = Math.max(5, X(pl.target.r));
          const ty = Math.max(5, Y(pl.target.z));
          h += `<path d="M${P(sh)}L${tx.toFixed(1)} ${ty.toFixed(1)}" stroke="${col}" stroke-width=".9" stroke-dasharray="3 2.5" fill="none"/>`;
          h += `<path d="M${P(sh)}H${tx.toFixed(1)}V${ty.toFixed(1)}" stroke="${C.mute}" stroke-width=".8" stroke-dasharray="1.5 2.5" fill="none"/>`;
          h += `<text x="${((sh[0] + tx) / 2).toFixed(1)}" y="${(sh[1] + 9).toFixed(1)}" font-size="7.4" fill="${C.mute}" ${MONO} text-anchor="middle">R</text>`;
          h += `<text x="${(tx - 4).toFixed(1)}" y="${((sh[1] + ty) / 2 + 3).toFixed(1)}" font-size="7.4" fill="${C.mute}" ${MONO} text-anchor="end">H</text>`;
          h += `<path d="M${(tx - 4).toFixed(1)} ${ty.toFixed(1)}h8M${tx.toFixed(1)} ${(ty - 4).toFixed(1)}v8" stroke="${col}" stroke-width="1.4"/>`;
        }
        const e = [X(pl.elbow[0]), Y(pl.elbow[1])];
        const t = [X(pl.tip[0]), Y(pl.tip[1])];
        h += `<path d="M${P(sh)}L${P(e)}L${P(t)}" fill="none" stroke="${C.ink}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`;
        for (const p of [sh, e]) h += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.4" fill="#fff" stroke="${C.ink}" stroke-width="1.4"/>`;
        h += `<circle cx="${t[0].toFixed(1)}" cy="${t[1].toFixed(1)}" r="2.6" fill="${C.ac}"/>`;
        sch.innerHTML = h;
        rowsIK.forEach((n, i) => {
          n.textContent = s.ikRows[i][0];
          n.style.color = s.ikRows[i][1] ? C.stop : C.ink;
        });
        rowsAng.forEach((r, i) => {
          r.a.textContent = s.angRows[i][0];
          r.b.textContent = s.angRows[i][1];
        });
        tipVal.textContent = s.tip;
      }
      // 03 the servos: the whole degree written, the pulse that says so, the angle each is headed for
      servoRows.forEach((r, i) => {
        const {angle, to, us} = s.servos[i];
        r.f.style.width = `${((angle / 180) * BAR.w).toFixed(1)}px`;
        r.tick.style.left = `${(BAR.x + (to / 180) * BAR.w).toFixed(1)}px`;
        r.v.textContent = `${angle}°`;
        r.us.textContent = `${us} µs`;
      });
      // 05 to 07 the buttons
      const onBtn = (k, on) => {
        btn[k].style.background = on ? C.ac : '#fffefb';
        btn[k].style.color = on ? '#fff' : C.ink;
        btn[k].style.borderColor = on ? C.ac : C.faint;
      };
      for (const k of Object.keys(PRESETS)) onBtn(k, s.preset === k);
      for (const k of VIEWS) onBtn(k, s.view === k);
      for (const k of DISPLAY) onBtn(k, !!s.display[k]);
      // 08 the motion clock, in the arm's own milliseconds
      {
        const m = s.move;
        moNow.innerHTML = m ? `${Math.round(m.at)}<span class="mo" style="font-size:11px;font-weight:500;color:${C.mute}"> / ${m.ms} ms</span>` : `0<span class="mo" style="font-size:11px;font-weight:500;color:${C.mute}"> ms</span>`;
        const going = !!m && m.at < m.ms;
        moState.textContent = going ? 'MOVING' : m ? 'ARRIVED' : 'AT REST';
        moState.style.color = going ? C.ac : C.mute;
        moFill.style.width = `${(m ? (m.at / m.ms) * 258 : 0).toFixed(1)}px`;
        moNote.textContent = s.rate >= 1 ? 'ONE DEGREE EVERY 5 ms · SHOWN IN REAL TIME' : `ONE DEGREE EVERY 5 ms · SHOWN AT 1/${Math.round(1 / s.rate)} SPEED`;
      }
      // 09 the target sliders and the line they make
      SL.forEach((sl, i) => {
        const v = s.sliders[i];
        const k = Math.min(1, Math.max(0, (v - sl.lo) / (sl.hi - sl.lo)));
        const zero = Math.min(1, Math.max(0, (0 - sl.lo) / (sl.hi - sl.lo)));
        const a = Math.min(k, zero);
        sl.fill.style.left = `${(sl.x + a * sl.w).toFixed(1)}px`;
        sl.fill.style.width = `${(Math.abs(k - zero) * sl.w).toFixed(1)}px`;
        sl.knob.style.left = `${(sl.x + k * sl.w).toFixed(1)}px`;
        const vt = sl.unit === '°' ? `${Math.round(v)}°` : `${f1(v)}<span style="font-size:8px;font-weight:500;color:${C.mute};margin-left:3px">cm</span>`;
        if (vt !== sl.shown) sl.val.innerHTML = sl.shown = vt;
      });
      tgLine.textContent = s.line;
      tgNote.textContent = s.note[0];
      tgNote.style.color = s.note[1] === 'stop' ? C.stop : s.note[1] === 'ok' ? C.ok : C.mute;

      // drawn into the scene: axis names, the reach of the solve, the target, the tip's path
      {
        const g = s.geo;
        let h = '';
        if (g.trace && g.trace.pts.length > 1) h += `<polyline points="${g.trace.pts.map(P).join(' ')}" fill="none" stroke="${C.ac}" stroke-width="1.6" stroke-dasharray="1 4" stroke-linecap="round" opacity="${g.trace.o.toFixed(2)}"/>`;
        const boxes = (list) => list.map((t) => `<g transform="translate(${t.at[0].toFixed(1)} ${t.at[1].toFixed(1)})"><rect x="${(-t.w / 2).toFixed(1)}" y="-9" width="${t.w.toFixed(1)}" height="14" rx="2" fill="#fffefb" opacity=".92"/><text y="1.5" font-size="9" font-weight="700" fill="${C.ink}" ${MONO} text-anchor="middle">${t.s}</text></g>`).join('');
        if (g.plan) {
          const {O, A, F, arc, ok} = g.plan;
          h += `<g opacity="${g.plan.o.toFixed(2)}"><path d="M${P(O)}L${P(A)}L${P(F)}" fill="none" stroke="${C.soft}" stroke-width="1" stroke-dasharray="2 3"/>`;
          h += `<path d="M${P(O)}L${P(F)}" fill="none" stroke="${ok ? C.ac : C.stop}" stroke-width="1.2" stroke-dasharray="5 3"/>`;
          if (arc.length > 1) h += `<polyline points="${arc.map(P).join(' ')}" fill="none" stroke="${C.ac}" stroke-width="1.5"/>`;
          h += `${boxes(g.plan.text)}</g>`;
        }
        if (g.tri) {
          const {S, E, T, K, G, ok} = g.tri;
          const col = ok ? C.ac : C.stop;
          h += `<g opacity="${g.tri.o.toFixed(2)}"><path d="M${P(S)}L${P(K)}L${P(G)}" fill="none" stroke="${C.soft}" stroke-width="1" stroke-dasharray="2 3"/>`;
          h += `<path d="M${P(S)}L${P(G)}" fill="none" stroke="${col}" stroke-width="1.2" stroke-dasharray="5 3"/>`;
          h += `<path d="M${P(S)}L${P(E)}L${P(T)}" fill="none" stroke="${C.ac}" stroke-width="2" stroke-linejoin="round"/>`;
          for (const p of [S, E, T]) h += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.6" fill="#fff" stroke="${C.ac}" stroke-width="1.6"/>`;
          h += `${boxes(g.tri.text)}</g>`;
        }
        if (g.target) {
          const {at, foot, ok, o, text, left: away, textO = 1} = g.target;
          const col = ok ? C.ac : C.stop;
          h += `<g opacity="${o.toFixed(2)}">`;
          if (foot) h += `<path d="M${P(at)}L${P(foot)}" stroke="${col}" stroke-width="1" stroke-dasharray="2 3"/><path d="M${(foot[0] - 5).toFixed(1)} ${foot[1].toFixed(1)}h10" stroke="${col}" stroke-width="1.2"/>`;
          h += `<circle cx="${at[0].toFixed(1)}" cy="${at[1].toFixed(1)}" r="9" fill="none" stroke="${col}" stroke-width="1.4"/>`;
          h += `<path d="M${(at[0] - 14).toFixed(1)} ${at[1].toFixed(1)}h7m14 0h7M${at[0].toFixed(1)} ${(at[1] - 14).toFixed(1)}v7m0 14v7" stroke="${col}" stroke-width="1.4"/>`;
          const tw = text.length * 5.6 + 12;
          const left = away ? at[0] - 18 - tw > 350 : at[0] + 18 + tw > 1266;
          h += `<g opacity="${textO.toFixed(2)}" transform="translate(${(at[0] + (left ? -18 - tw : 18)).toFixed(1)} ${(at[1] - 22).toFixed(1)})"><rect width="${tw.toFixed(1)}" height="15" rx="2" fill="${col}"/><text x="6" y="10.6" font-size="8.6" font-weight="700" fill="#fff" ${MONO} letter-spacing=".3">${text}</text></g></g>`;
        }
        geoSvg.innerHTML = h;
      }
      // labels: a square, the name, the note, a thin leader to the part
      let lh = '';
      let ch = '';
      for (const c of s.callouts) {
        if (c.o < 0.02 || !c.at) continue;
        const [ax, ay] = c.at;
        const [lx, ly] = c.label;
        const right = c.side > 0;
        const under = right ? ax > lx - 12 : ax < lx + c.w + 12;
        const ex = under ? (right ? lx + 3 : lx + c.w - 3) : right ? lx - 10 : lx + c.w + 10;
        const ey = under ? (ay > ly ? ly + 28 : ly - 6) : ly + 5;
        lh += `<polyline points="${ax.toFixed(1)},${ay.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}" fill="none" stroke="${C.ac}" stroke-width=".9" opacity="${c.o.toFixed(2)}"/><circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="2.4" fill="${C.ac}" opacity="${c.o.toFixed(2)}"/>`;
        ch += `<div class="call" style="${right ? `left:${(lx - 7).toFixed(1)}px` : `right:${(1600 - lx - c.w - 7).toFixed(1)}px;text-align:right`};top:${(ly - 4).toFixed(1)}px;opacity:${c.o.toFixed(2)}"><b style="${right ? '' : 'flex-direction:row-reverse'}"><i></i>${c.name}</b><span>${c.sub}</span></div>`;
      }
      callSvg.innerHTML = lh;
      callG.innerHTML = ch;
      pointer(s.cursor);
    },
    pointer,
  };
}
