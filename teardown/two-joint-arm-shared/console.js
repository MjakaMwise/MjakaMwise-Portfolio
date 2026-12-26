// The arm's console, laid out at 1600 x 900: the serial monitor with the lines the sketch prints, the solve for the
// waypoint in hand, the two servos with the pulse each one is sent, the loop's table, the 41 writes of a move, the
// views, the display toggles, the board's own controls and a point of the visitor's. Lines drawn into the scene (the
// waypoints, the tip's path, the triangle, what each mapping can reach) go under the panels; the part labels go over
// them. update(s) redraws every live part from the frame's state.
import {DISPLAY, VIEWS} from './script.js';

export const C = {ink: '#15130f', soft: '#4d483f', mute: '#8d8678', faint: '#d8d1c3', line: '#e7e0d2', track: '#ece6d9', panel: 'rgba(253,251,247,.95)', ac: '#2440ff', stop: '#d93a22', ok: '#1f9d63'};
/** The bench as the stage renders it above the horizon and on the floor: the ground the console sits on. */
export const BENCH = {top: '#ebe6dd', bottom: '#e9e3d8'};
export const VIEW_LABEL = {arm: 'ARM', plane: 'PLANE', shoulder: 'SHOULDER', elbow: 'ELBOW', board: 'BOARD'};
export const DISPLAY_LABEL = {labels: 'LABELS', targets: 'TARGETS', triangle: 'TRIANGLE', reach: 'REACH', exploded: 'EXPLODED', xray: 'X-RAY', slow: 'SLOW 1/4'};
export const BOARD_LABEL = {reset: 'RESET', pause: 'PAUSE', whatif: 'ELBOW OFFSET 0'};
/** The sliders of the visitor's point: key, lowest, highest, step, in mm. */
export const SLIDERS = [
  ['X', -210, 210, 5],
  ['Y', -90, 210, 5],
];
const CSS = `
#app{font-family:Inter,system-ui,sans-serif;color:${C.ink};-webkit-font-smoothing:antialiased;font-variant-numeric:tabular-nums}
.ui{position:absolute;inset:0;pointer-events:none}
.mo{font-family:'JetBrains Mono',ui-monospace,monospace}
.cp{position:absolute;background:${C.panel};border:1px solid ${C.line};border-radius:6px;box-shadow:0 2px 10px rgba(70,60,40,.07)}
.ph{position:absolute;display:flex;align-items:center;gap:9px;font:700 10.5px 'JetBrains Mono',monospace;letter-spacing:1.8px}
.ph i{display:block;width:3px;height:13px;background:${C.ac}}
.pn{position:absolute;font:500 9.5px 'JetBrains Mono',monospace;color:${C.mute};letter-spacing:1px}
.sm{font:500 9px 'JetBrains Mono',monospace;letter-spacing:1.6px;color:${C.mute};white-space:nowrap}
.bt{position:absolute;height:23px;display:flex;align-items:center;justify-content:center;border:1px solid ${C.faint};border-radius:4px;background:#fffefb;font:700 9.4px 'JetBrains Mono',monospace;letter-spacing:1.3px;color:${C.ink};white-space:nowrap;box-sizing:border-box}
.log{position:absolute;display:flex;flex-direction:column;justify-content:flex-end;overflow:hidden;font:500 9.6px/13.6px 'JetBrains Mono',monospace;color:${C.soft};-webkit-mask-image:linear-gradient(to bottom,transparent 0,#000 18px);mask-image:linear-gradient(to bottom,transparent 0,#000 18px)}
.log div{white-space:pre-wrap;word-break:break-word;flex:none}
.log .tg{color:${C.ink};font-weight:700}
.log .no{color:${C.stop}}
.log .gap{height:6px}
.call{position:absolute;white-space:nowrap;padding:3px 7px 4px;border-radius:3px;background:rgba(251,248,242,.94)}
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
const MONO = `font-family="JetBrains Mono"`;
const P = (p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
const path = (pts, close = false) => (pts.length ? `M${pts.map(P).join('L')}${close ? 'Z' : ''}` : '');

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
  // the arm as a mark: a stand, two links, the tip
  add(`<svg style="position:absolute;left:24px;top:20px" width="62" height="50" viewBox="0 0 62 50" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 46h20M14 46V30"/><path d="M14 30L40 24L50 6"/><circle cx="14" cy="30" r="3.2" fill="${C.ac}"/><circle cx="40" cy="24" r="3.2" fill="${C.ac}"/><circle cx="50" cy="6" r="2.2" fill="#fff"/></svg>`);
  add(`<div class="mo" style="position:absolute;left:100px;top:37px;color:#fff;font-size:13px;font-weight:600;letter-spacing:2px">UNO</div>`);
  add(`<div class="sm" style="position:absolute;left:182px;top:22px;letter-spacing:2.4px">A SKETCH THAT TURNS A POINT INTO TWO ANGLES</div>`);
  add(`<div style="position:absolute;left:181px;top:37px;font-size:33px;font-weight:700;letter-spacing:-.6px;line-height:1">Two-joint IK arm <span style="color:${C.ac};font-weight:400">/</span></div>`);
  add(`<div class="mo" style="position:absolute;left:182px;top:77px;font-size:11.2px;letter-spacing:2.2px;color:${C.soft}">ARDUINO UNO / TWO SERVOS / FIVE WAYPOINTS ON A LOOP</div>`);
  add(`<div class="sm" style="position:absolute;right:${1600 - 1352}px;top:49px;letter-spacing:2.6px;font-size:9.6px">FIRMWARE: inverse_kinematics_arm.ino</div>`);
  add(`<div class="mo" style="position:absolute;left:1362px;top:47px;color:${C.ac};font-size:12px;letter-spacing:-1px">//////</div>`);
  add(`<div style="position:absolute;left:1418px;top:35px;color:${C.ac};font-size:37px;font-weight:700;letter-spacing:-.8px;line-height:1">IK</div>`);
  add(`<div style="position:absolute;left:1478px;top:33px;width:1px;height:44px;background:${C.faint}"></div>`);
  add(`<div class="sm" style="position:absolute;left:1494px;top:41px;line-height:14px;letter-spacing:2.2px">SHOULDER<br>ELBOW</div>`);

  // ------------------------------------------------------------ 01 serial monitor
  panel(28, 126, 304, 270, 'SERIAL MONITOR', '01');
  add(`<div class="mo" style="position:absolute;left:42px;top:161px;font-size:9.4px;letter-spacing:.6px;color:${C.mute};display:flex;align-items:center;gap:7px"><i id="txdot" style="display:block;width:7px;height:7px;border-radius:50%;background:${C.faint}"></i><span style="color:${C.ink};font-weight:700">9600 BAUD</span>WHAT THE SKETCH PRINTS OVER USB</div>`);
  const txDot = ui.querySelector('#txdot');
  rule(42, 181, 276);
  const logBox = add(`<div class="log" style="left:42px;top:186px;width:276px;height:201px"></div>`);

  // ------------------------------------------------------------ 02 inverse kinematics
  panel(28, 410, 304, 230, 'INVERSE KINEMATICS', '02');
  const badge = add(`<div class="mo" style="position:absolute;left:42px;top:446px;width:25px;height:25px;border-radius:3px;display:flex;align-items:center;justify-content:center;color:#fff;font-size:13px;font-weight:700"></div>`);
  const stTitle = add(`<div style="position:absolute;left:77px;top:445px;font-size:15px;font-weight:600;white-space:nowrap"></div>`);
  const stSub = add(`<div class="sm" style="position:absolute;left:78px;top:464px;letter-spacing:1.2px"></div>`);
  rule(42, 485, 276);
  // the plane the arm moves in, small: 0.3 px to the mm, the shoulder joint at (ox, oy)
  const SCH = {x: 42, y: 492, w: 126, h: 140, k: 0.3, ox: 63, oy: 86};
  const sch = add(`<svg style="position:absolute;left:${SCH.x}px;top:${SCH.y}px" width="${SCH.w}" height="${SCH.h}"></svg>`);
  const RX = 180;
  const rowsIK = ['dist', 'atan2(y, x)', 'atan2(k2, k1)'].map((n, i) => {
    const y = 495 + i * 16;
    add(`<div class="sm" style="position:absolute;left:${RX}px;top:${y}px;letter-spacing:.6px">${n}</div>`);
    return add(`<div class="mo" style="position:absolute;right:${1600 - 318}px;top:${y - 2}px;font-size:11px;font-weight:600"></div>`);
  });
  rule(RX, 546, 138);
  add(`<div class="sm" style="position:absolute;right:${1600 - 318}px;top:551px;letter-spacing:1px;font-size:7.6px">SOLVED &nbsp;→&nbsp; SENT</div>`);
  const rowsAng = ['θ₁', 'θ₂'].map((n, i) => {
    const y = 566 + i * 17;
    add(`<div class="mo" style="position:absolute;left:${RX}px;top:${y - 2}px;font-size:11px;font-weight:700">${n}</div>`);
    const a = add(`<div class="mo" style="position:absolute;right:${1600 - 272}px;top:${y - 1}px;font-size:10px;color:${C.soft}"></div>`);
    const b = add(`<div class="mo" style="position:absolute;right:${1600 - 318}px;top:${y - 2}px;font-size:11px;font-weight:700"></div>`);
    return {a, b};
  });
  const cutNote = add(`<div class="sm" style="position:absolute;left:${RX}px;top:600px;letter-spacing:.8px;font-size:7.8px;color:${C.stop}"></div>`);
  rule(RX, 616, 138);
  add(`<div class="sm" style="position:absolute;left:${RX}px;top:622px;letter-spacing:1.2px">MISS</div>`);
  const missVal = add(`<div class="mo" style="position:absolute;right:${1600 - 318}px;top:620px;font-size:10.5px;font-weight:700;white-space:nowrap"></div>`);

  // ------------------------------------------------------------ 03 servos
  panel(28, 654, 304, 206, 'SERVOS', '03');
  add(`<div class="sm" style="position:absolute;right:${1600 - 286}px;top:669px;letter-spacing:1.2px;font-size:7.6px">A PULSE EVERY 20 ms</div>`);
  const BAR = {x: 124, w: 124};
  const servoRows = [['SHOULDER', 9], ['ELBOW', 10]].map(([n, pin], i) => {
    const y = 696 + i * 82;
    if (i) rule(42, y - 13, 276);
    add(`<div class="mo" style="position:absolute;left:42px;top:${y}px;font-size:9.4px;font-weight:700;letter-spacing:1.3px">${n}</div>`);
    add(`<div class="sm" style="position:absolute;left:42px;top:${y + 14}px;letter-spacing:1.2px;font-size:8px">PIN ${pin}</div>`);
    add(`<div style="position:absolute;left:${BAR.x}px;top:${y + 9}px;width:${BAR.w}px;height:4px;background:${C.track};border-radius:2px"></div>`);
    for (const d of [0, 90, 180]) {
      add(`<div style="position:absolute;left:${BAR.x + (d / 180) * BAR.w - 0.5}px;top:${y + 16}px;width:1px;height:4px;background:${C.faint}"></div>`);
      add(`<div class="sm" style="position:absolute;left:${BAR.x + (d / 180) * BAR.w - 15}px;width:30px;text-align:center;top:${y + 22}px;font-size:7px;letter-spacing:.4px">${d}</div>`);
    }
    const f = add(`<div style="position:absolute;left:${BAR.x}px;top:${y + 9}px;height:4px;background:${C.ac};border-radius:2px"></div>`);
    const tick = add(`<div style="position:absolute;top:${y + 4}px;width:2px;height:14px;margin-left:-1px;background:${C.ink}"></div>`);
    // what the sketch asked for before constrain(), when that is past the end of the servo's travel
    const over = add(`<div class="mo" style="position:absolute;left:${BAR.x + BAR.w + 5}px;top:${y + 4}px;font-size:8.6px;font-weight:700;color:${C.stop};white-space:nowrap"></div>`);
    const v = add(`<div class="mo" style="position:absolute;right:${1600 - 318}px;top:${y + 26}px;font-size:15px;font-weight:700"></div>`);
    const us = add(`<div class="mo" style="position:absolute;right:${1600 - 318}px;top:${y + 46}px;font-size:9px;color:${C.mute};letter-spacing:.4px"></div>`);
    // the signal on the pin: two frames of 20 ms, the pulse drawn four times its width so it can be seen
    const wave = add(`<svg style="position:absolute;left:42px;top:${y + 36}px" width="206" height="22"></svg>`);
    return {f, tick, over, v, us, wave};
  });

  // ------------------------------------------------------------ 04 the loop
  const RC = 1286;
  panel(RC, 126, 286, 190, 'THE LOOP', '04');
  const COLS = {name: RC + 14, xy: RC + 44, servo: RC + 126, miss: RC + 272};
  add(`<div class="sm" style="position:absolute;left:${COLS.xy}px;top:161px;font-size:7.6px;letter-spacing:1px">TARGET, mm</div>`);
  add(`<div class="sm" style="position:absolute;left:${COLS.servo}px;top:161px;font-size:7.6px;letter-spacing:1px">S1 &nbsp;&nbsp; S2</div>`);
  add(`<div class="sm" style="position:absolute;right:${1600 - COLS.miss}px;top:161px;font-size:7.6px;letter-spacing:1px">MISS</div>`);
  const loopRows = Array.from({length: 6}, (_, i) => {
    const y = 176 + i * 19;
    const bg = add(`<div style="position:absolute;left:${RC + 8}px;top:${y}px;width:270px;height:17px;border-radius:3px"></div>`);
    const name = add(`<div class="mo" style="position:absolute;left:${COLS.name}px;top:${y + 2}px;width:20px;font-size:9.8px;font-weight:700"></div>`);
    const xy = add(`<div class="mo" style="position:absolute;left:${COLS.xy}px;top:${y + 2}px;font-size:9.8px;font-weight:600;white-space:nowrap"></div>`);
    const servo = add(`<div class="mo" style="position:absolute;left:${COLS.servo}px;top:${y + 2}px;font-size:9.8px;font-weight:600;white-space:pre"></div>`);
    const miss = add(`<div class="mo" style="position:absolute;right:${1600 - COLS.miss}px;top:${y + 2}px;font-size:9.8px;font-weight:700;white-space:nowrap"></div>`);
    return {bg, name, xy, servo, miss};
  });
  add(`<div class="sm" style="position:absolute;left:${RC + 14}px;top:296px;letter-spacing:.9px;font-size:8.2px">delay(2000)</div>`);
  add(`<div style="position:absolute;left:${RC + 92}px;top:300px;width:180px;height:3px;background:${C.track};border-radius:2px"></div>`);
  const holdFill = add(`<div style="position:absolute;left:${RC + 92}px;top:300px;height:3px;background:${C.ac};border-radius:2px"></div>`);

  // ------------------------------------------------------------ 05 motion
  panel(RC, 330, 286, 142, 'MOTION', '05');
  const moNow = add(`<div style="position:absolute;left:${RC + 14}px;top:362px;font-size:19px;font-weight:700;line-height:1;white-space:nowrap"></div>`);
  const moState = add(`<div class="sm" style="position:absolute;right:${1600 - RC - 272}px;top:368px;letter-spacing:1.4px;font-weight:700"></div>`);
  const STAIR = {x: RC + 14, y: 402, w: 258, h: 42};
  const stair = add(`<svg style="position:absolute;left:${STAIR.x}px;top:${STAIR.y}px;overflow:visible" width="${STAIR.w}" height="${STAIR.h}"></svg>`);
  const moNote = add(`<div class="sm" style="position:absolute;left:${RC + 14}px;top:453px;letter-spacing:1.1px;font-size:8.2px"></div>`);

  // ------------------------------------------------------------ 06 views, 07 display, 08 the board
  const btn = {};
  const btnRow = (keys, labels, x0, y, wmax, per = 7.1, pad = 22) => {
    let x = x0;
    let yy = y;
    for (const k of keys) {
      const w = Math.round(labels[k].length * per + pad);
      if (x + w > x0 + wmax) {
        x = x0;
        yy += 31;
      }
      btn[k] = add(`<div class="bt" style="left:${x}px;top:${yy}px;width:${w}px">${labels[k]}</div>`);
      x += w + 6;
    }
  };
  panel(RC, 486, 286, 107, 'VIEWS', '06');
  btnRow(VIEWS, VIEW_LABEL, RC + 14, 523, 258);
  panel(RC, 607, 286, 138, 'DISPLAY', '07');
  btnRow(DISPLAY, DISPLAY_LABEL, RC + 14, 644, 258);
  panel(RC, 759, 286, 101, 'THE BOARD', '08');
  btnRow(Object.keys(BOARD_LABEL), BOARD_LABEL, RC + 14, 795, 258);
  const boardNote = add(`<div class="sm" style="position:absolute;left:${RC + 14}px;top:835px;letter-spacing:.9px;font-size:8.2px"></div>`);

  // ------------------------------------------------------------ 09 a point of your own
  panel(430, 752, 740, 108, 'YOUR POINT', '09');
  add(`<div class="sm" style="position:absolute;left:560px;top:766px;letter-spacing:1.5px;font-size:8.4px">MILLIMETRES FROM THE SHOULDER JOINT &nbsp;·&nbsp; X FORWARD &nbsp;·&nbsp; Y UP</div>`);
  const SL = SLIDERS.map(([key, lo, hi], i) => {
    const x0 = 446 + i * 356;
    const tx = x0 + 19;
    const w = 236;
    if (i) add(`<div style="position:absolute;left:${x0 - 12}px;top:784px;width:1px;height:19px;background:${C.line}"></div>`);
    add(`<div class="mo" style="position:absolute;left:${x0}px;top:787px;font-size:10.5px;font-weight:700">${key}</div>`);
    add(`<div style="position:absolute;left:${tx}px;top:792px;width:${w}px;height:3px;background:${C.track};border-radius:2px"></div>`);
    const fill = add(`<div style="position:absolute;top:792px;height:3px;background:${C.ac};border-radius:2px"></div>`);
    const knob = add(`<div style="position:absolute;top:786px;width:15px;height:15px;margin-left:-7.5px;border-radius:50%;background:#fff;border:2px solid ${C.ac};box-sizing:border-box"></div>`);
    const val = add(`<div class="mo" style="position:absolute;left:${tx + w + 13}px;top:787px;font-size:10.5px;font-weight:600;white-space:nowrap"></div>`);
    return {key, lo, hi, x: tx, w, y: 793, fill, knob, val};
  });
  add(`<div style="position:absolute;left:446px;top:817px;width:176px;height:27px;border-radius:4px;background:${C.track}"></div>`);
  const ptLine = add(`<div class="mo" style="position:absolute;left:456px;top:823px;font-size:11.4px;font-weight:600;letter-spacing:.2px;white-space:pre"></div>`);
  // room for two lines: what the sketch makes of the point, and what the page does about it
  const ptNote = add(`<div class="sm" style="position:absolute;left:636px;top:817px;width:402px;height:27px;display:flex;align-items:center;white-space:normal;line-height:11.5px;letter-spacing:.8px;font-size:8.2px"></div>`);
  btn.add = add(`<div class="bt" style="left:1050px;top:818px;width:104px;height:26px;border:none;background:${C.ac};color:#fff"></div>`);

  // ------------------------------------------------------------ footer
  add(`<div class="sm" style="position:absolute;left:27px;top:880px;letter-spacing:1.9px">MODELLED FROM THE SKETCH AND ITS WIRING NOTES &nbsp;·&nbsp; THE STAND, THE LINKS AND THE SERVO INSIDES ARE GENERIC, NOT THE BUILT ARM'S</div>`);
  add(`<div class="sm" style="position:absolute;right:28px;top:880px;letter-spacing:1.9px">CHECKED AGAINST THE SKETCH ON A SIMULATED CHIP <span style="color:${C.ac}">//////</span></div>`);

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
  const kept = new Map();
  /** Sets a node's HTML only when it changes. */
  const put = (n, h) => {
    if (kept.get(n) === h) return;
    kept.set(n, h);
    n.innerHTML = h;
  };
  const onBtn = (k, on) => {
    btn[k].style.background = on ? C.ac : '#fffefb';
    btn[k].style.color = on ? '#fff' : C.ink;
    btn[k].style.borderColor = on ? C.ac : C.faint;
  };
  const kindCol = (k) => (k === 'ok' ? C.ok : k === 'stop' ? C.stop : k === 'go' ? C.ac : C.mute);

  return {
    spots,
    btn,
    root: ui,
    SL,
    SCH,
    /**
     * s: {log, tx, state, map, ikRows, angRows, cutNote, miss, servos, loop, motion, view, display, board, sliders,
     *     point, geo, callouts, cursor}. film.js's makeConsoleFrame builds it.
     */
    update(s) {
      // 01 the serial monitor: the last lines the sketch printed
      put(
        logBox,
        s.log
          .slice(-17)
          .map((l) => (l === '' ? '<div class="gap"></div>' : `<div${l.startsWith('[TARGET]') ? ' class="tg"' : /UNREACHABLE|\[SKIP\]/.test(l) ? ' class="no"' : ''}>${esc(l)}</div>`))
          .join(''),
      );
      txDot.style.background = s.tx ? C.ok : C.faint;

      // 02 the solve: the waypoint in hand, the plane, the sketch's numbers
      {
        const {badge: letter, title, sub, kind} = s.state;
        badge.style.background = kindCol(kind);
        badge.textContent = letter;
        badge.style.fontSize = letter.length > 1 ? '8px' : '13px';
        stTitle.textContent = title;
        stSub.textContent = sub;
        const {k, ox, oy} = SCH;
        const M = (p) => [ox + p[0] * k, oy - p[1] * k];
        const m = s.map;
        const bench = oy + m.bench * k;
        let h = `<clipPath id="schc"><rect x="0" y="0" width="${SCH.w}" height="${bench.toFixed(1)}"/></clipPath><g clip-path="url(#schc)">`;
        h += `<path d="${path(m.band.map(M), true)}" fill="${C.ac}" fill-opacity=".13" stroke="${C.ac}" stroke-width=".8"/>`;
        for (const r of m.rings) h += `<circle cx="${ox}" cy="${oy}" r="${(r * k).toFixed(1)}" fill="none" stroke="${C.mute}" stroke-width=".9" stroke-dasharray="2.5 2.5"/>`;
        h += `</g><line x1="0" x2="${SCH.w}" y1="${bench.toFixed(1)}" y2="${bench.toFixed(1)}" stroke="${C.ink}" stroke-width="1"/>`;
        for (const w of m.points) {
          const q = M(w.p);
          h += `<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="${w.cur ? 3.6 : 2.6}" fill="${w.cur ? '#fff' : 'none'}" stroke="${w.cur ? (w.bad ? C.stop : C.ac) : C.mute}" stroke-width="${w.cur ? 1.6 : 1}"/>`;
        }
        if (m.asked) h += `<path d="${path([[0, 0], m.asked.elbow, m.asked.tip].map(M))}" fill="none" stroke="${C.stop}" stroke-width="1" stroke-dasharray="2.5 2"/>`;
        const e = M(m.arm.elbow);
        const t = M(m.arm.tip);
        h += `<path d="M${ox} ${oy}L${P(e)}L${P(t)}" fill="none" stroke="${C.ink}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`;
        for (const q of [[ox, oy], e]) h += `<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="3.2" fill="#fff" stroke="${C.ink}" stroke-width="1.4"/>`;
        h += `<circle cx="${t[0].toFixed(1)}" cy="${t[1].toFixed(1)}" r="2.5" fill="${C.ac}"/>`;
        if (m.yours) {
          const q = M(m.yours.p);
          h += `<path d="M${(q[0] - 5).toFixed(1)} ${q[1].toFixed(1)}h10M${q[0].toFixed(1)} ${(q[1] - 5).toFixed(1)}v10" stroke="${kindCol(m.yours.kind)}" stroke-width="1.5"/>`;
        }
        put(sch, h);
        rowsIK.forEach((n, i) => {
          n.textContent = s.ikRows[i][0];
          n.style.color = s.ikRows[i][1] ? C.stop : C.ink;
        });
        rowsAng.forEach((r, i) => {
          r.a.textContent = s.angRows[i][0];
          r.b.textContent = s.angRows[i][1];
          r.b.style.color = s.angRows[i][2] ? C.stop : C.ink;
        });
        cutNote.textContent = s.cutNote;
        missVal.textContent = s.miss[0];
        missVal.style.color = s.miss[1] ? C.stop : C.ink;
      }
      // 03 the servos: the whole degree written, the pulse that says so, the angle each is headed for
      servoRows.forEach((r, i) => {
        const {angle, to, us, asked} = s.servos[i];
        r.f.style.width = `${(((angle ?? 0) / 180) * BAR.w).toFixed(1)}px`;
        r.tick.style.left = `${(BAR.x + ((to ?? 90) / 180) * BAR.w).toFixed(1)}px`;
        r.tick.style.opacity = to === null ? '0' : '1';
        r.over.textContent = asked === null ? '' : `▸ ${asked}°`;
        r.v.textContent = angle === null ? '–' : `${angle}°`;
        r.us.textContent = us === null ? 'NO PULSE YET' : `${us} µs`;
        // 4.6 px to the ms, the pulse itself four times as wide
        const F = 92;
        const pw = us === null ? 0 : (us / 1000) * 4.6 * 4;
        let h = `<path d="M0 17.5H${(2 * F + 20).toFixed(1)}" stroke="${C.faint}" stroke-width="1" fill="none"/>`;
        if (pw) {
          h += `<path d="M0 17.5${[0, 1, 2].map((n) => `H${(4 + n * F).toFixed(1)}V5.5H${(4 + n * F + pw).toFixed(1)}V17.5`).join('')}H${(2 * F + 20).toFixed(1)}" stroke="${C.ink}" stroke-width="1.3" fill="none" stroke-linejoin="round"/>`;
          h += `<text x="${(4 + F / 2 + pw / 2).toFixed(1)}" y="12" font-size="7" fill="${C.mute}" ${MONO} text-anchor="middle" letter-spacing=".6">20 ms</text>`;
        }
        put(r.wave, h);
      });
      // 04 the loop: the sketch's table, and the wait at the end of a pass
      loopRows.forEach((r, i) => {
        const w = s.loop.rows[i];
        r.bg.style.background = w && w.cur ? 'rgba(36,64,255,.09)' : 'transparent';
        r.name.textContent = w ? w.name : '';
        r.name.style.color = w && w.cur ? C.ac : C.ink;
        r.xy.textContent = w ? `${w.x}, ${w.y}` : '';
        put(r.servo, w ? (w.reachable ? `<span${w.cut[0] ? ` style="color:${C.stop}"` : ''}>${String(w.servo[0]).padStart(3)}°</span> <span${w.cut[1] ? ` style="color:${C.stop}"` : ''}>${String(w.servo[1]).padStart(3)}°</span>` : `<span style="color:${C.stop}">skipped</span>`) : '');
        r.miss.textContent = w && w.reachable ? `${w.miss.toFixed(1)} mm` : '';
        r.miss.style.color = w && w.bad ? C.stop : C.ink;
      });
      holdFill.style.width = `${((s.loop.hold ?? 0) * 180).toFixed(1)}px`;
      // 05 motion: the 41 writes of smoothMove(), each servo from where it was to where it is sent
      {
        const mo = s.motion;
        put(moNow, mo.lines ? `write ${Math.max(0, mo.step) + 1}<span class="mo" style="font-size:11px;font-weight:500;color:${C.mute}"> of 41</span>` : `–<span class="mo" style="font-size:11px;font-weight:500;color:${C.mute}"> no move</span>`);
        moState.textContent = mo.state[0];
        moState.style.color = kindCol(mo.state[1]);
        const {w, h} = STAIR;
        let g = `<path d="M0 ${h}H${w}" stroke="${C.line}" stroke-width="1"/>`;
        if (mo.lines) {
          const X = (i) => (i / 40) * w;
          mo.lines.forEach((ln, j) => {
            const col = j ? C.ac : C.ink;
            const span = ln.to - ln.from;
            // each servo on its own scale, from where it was to where it is sent; one that does not move stays level
            const Y = (v) => (span ? h - 4 - ((v - ln.from) / span) * (h - 8) : j ? h - 4 : h - 9);
            let d = `M0 ${Y(ln.vals[0]).toFixed(1)}`;
            for (let i = 1; i <= 40; i++) d += `H${X(i).toFixed(1)}V${Y(ln.vals[i]).toFixed(1)}`;
            g += `<path d="${d}" fill="none" stroke="${col}" stroke-width="1.3" opacity=".9"/>`;
          });
          const x = X(Math.max(0, mo.step));
          g += `<path d="M${x.toFixed(1)} 0V${h}" stroke="${C.stop}" stroke-width="1"/>`;
          g += `<text x="0" y="-7" font-size="7.6" ${MONO} fill="${C.ink}" letter-spacing=".4">S1 ${mo.lines[0].from}° → ${mo.lines[0].to}°</text>`;
          g += `<text x="${w}" y="-7" font-size="7.6" ${MONO} fill="${C.ac}" letter-spacing=".4" text-anchor="end">S2 ${mo.lines[1].from}° → ${mo.lines[1].to}°</text>`;
        }
        put(stair, g);
        moNote.textContent = mo.note;
      }
      // 06 to 08 the buttons
      for (const k of VIEWS) onBtn(k, s.view === k);
      for (const k of DISPLAY) onBtn(k, !!s.display[k]);
      onBtn('reset', !!s.board.reset);
      onBtn('pause', !!s.board.paused);
      onBtn('whatif', !!s.board.whatIf);
      btn.pause.textContent = s.board.paused ? 'RUN' : 'PAUSE';
      boardNote.textContent = s.board.note;
      boardNote.style.color = s.board.whatIf ? C.stop : C.mute;
      // 09 the visitor's point: the sliders, the table entry they make, what the sketch would do with it
      SL.forEach((sl, i) => {
        const v = s.sliders[i];
        const k = Math.min(1, Math.max(0, (v - sl.lo) / (sl.hi - sl.lo)));
        const zero = Math.min(1, Math.max(0, (0 - sl.lo) / (sl.hi - sl.lo)));
        sl.fill.style.left = `${(sl.x + Math.min(k, zero) * sl.w).toFixed(1)}px`;
        sl.fill.style.width = `${(Math.abs(k - zero) * sl.w).toFixed(1)}px`;
        sl.knob.style.left = `${(sl.x + k * sl.w).toFixed(1)}px`;
        put(sl.val, `${Math.round(v)}<span style="font-size:8px;font-weight:500;color:${C.mute};margin-left:3px">mm</span>`);
      });
      ptLine.textContent = s.point.line;
      ptNote.textContent = s.point.note[0];
      ptNote.style.color = kindCol(s.point.note[1]);
      btn.add.textContent = s.point.inLoop ? 'REMOVE' : 'ADD TO LOOP';
      btn.add.style.background = s.point.inLoop ? C.ink : C.ac;

      // drawn into the scene, on the plane the tip moves in
      {
        const g = s.geo;
        let h = '';
        const box = (t, col = C.ink, bg = '#fffefb') =>
          `<g transform="translate(${t.at[0].toFixed(1)} ${t.at[1].toFixed(1)})"><rect x="${(-t.w / 2).toFixed(1)}" y="-9" width="${t.w.toFixed(1)}" height="14" rx="2" fill="${bg}" opacity=".94"/><text y="1.5" font-size="9" font-weight="700" fill="${col}" ${MONO} text-anchor="middle">${t.s}</text></g>`;
        if (g.reach) {
          const r = g.reach;
          h += `<g opacity="${r.o.toFixed(2)}"><path d="${path(r.band, true)}" fill="${C.ac}" fill-opacity=".1" stroke="${C.ac}" stroke-width="1.3"/>`;
          for (const c of r.rings) h += `<path d="${path(c)}" fill="none" stroke="${C.soft}" stroke-width="1.1" stroke-dasharray="5 4"/>`;
          for (const t of r.text) h += box(t, t.ac ? C.ac : C.soft);
          h += `</g>`;
        }
        if (g.axes) {
          const a = g.axes;
          h += `<g opacity="${a.o.toFixed(2)}"><path d="M${P(a.O)}L${P(a.X)}M${P(a.O)}L${P(a.Y)}" stroke="${C.soft}" stroke-width="1" fill="none"/>`;
          for (const t of a.ticks) h += `<path d="M${P(t[0])}L${P(t[1])}" stroke="${C.soft}" stroke-width="1"/>`;
          for (const t of a.text) h += `<text x="${t.at[0].toFixed(1)}" y="${t.at[1].toFixed(1)}" font-size="8.6" font-weight="700" fill="${C.soft}" ${MONO} text-anchor="middle">${t.s}</text>`;
          h += `</g>`;
        }
        if (g.trace) {
          h += `<g opacity="${g.trace.o.toFixed(2)}">`;
          for (const t of g.trace.lines) if (t.pts.length > 1) h += `<polyline points="${t.pts.map(P).join(' ')}" fill="none" stroke="${t.live ? C.ac : C.mute}" stroke-width="${t.live ? 1.8 : 1.3}" stroke-dasharray="1 4" stroke-linecap="round"/>`;
          h += `</g>`;
        }
        if (g.tri) {
          const {S, E, G, arcs, ok} = g.tri;
          h += `<g opacity="${g.tri.o.toFixed(2)}"><path d="M${P(S)}L${P(G)}" fill="none" stroke="${C.soft}" stroke-width="1.1" stroke-dasharray="5 3"/>`;
          if (g.tri.ext) h += `<path d="M${P(E)}L${P(g.tri.ext)}" fill="none" stroke="${C.soft}" stroke-width="1" stroke-dasharray="2 3"/>`;
          h += `<path d="M${P(S)}L${P(E)}L${P(G)}" fill="none" stroke="${ok ? C.ac : C.stop}" stroke-width="${ok ? 2 : 1.5}" stroke-linejoin="round"${ok ? '' : ' stroke-dasharray="6 4"'}/>`;
          for (const a of arcs) if (a.length > 1) h += `<polyline points="${a.map(P).join(' ')}" fill="none" stroke="${ok ? C.ac : C.stop}" stroke-width="1.4"/>`;
          for (const p of [S, E]) h += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.6" fill="#fff" stroke="${ok ? C.ac : C.stop}" stroke-width="1.6"/>`;
          for (const t of g.tri.text) h += box(t, t.bad ? C.stop : C.ink);
          h += `</g>`;
        }
        if (g.targets) {
          h += `<g opacity="${g.targets.o.toFixed(2)}">`;
          for (const w of g.targets.points) {
            const [x, y] = w.at;
            const col = w.cur ? (w.bad ? C.stop : C.ac) : C.mute;
            h += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${w.cur ? 8 : 5.5}" fill="${w.cur ? 'rgba(255,254,251,.5)' : 'none'}" stroke="${col}" stroke-width="${w.cur ? 1.6 : 1.2}"/>`;
            if (w.cur) h += `<path d="M${(x - 13).toFixed(1)} ${y.toFixed(1)}h7m12 0h7M${x.toFixed(1)} ${(y - 13).toFixed(1)}v7m0 12v7" stroke="${col}" stroke-width="1.4"/>`;
            h += `<text x="${(x + w.dx).toFixed(1)}" y="${(y + w.dy).toFixed(1)}" font-size="${w.name.length > 1 ? 8 : 10.5}" font-weight="700" fill="${col}" ${MONO} text-anchor="middle">${w.name}</text>`;
          }
          if (g.targets.miss) {
            const ms = g.targets.miss;
            h += `<g opacity="${ms.o.toFixed(2)}"><path d="M${P(ms.from)}L${P(ms.to)}" stroke="${C.stop}" stroke-width="1.5"/><circle cx="${ms.from[0].toFixed(1)}" cy="${ms.from[1].toFixed(1)}" r="3" fill="${C.stop}"/>`;
            h += `<g transform="translate(${ms.at[0].toFixed(1)} ${ms.at[1].toFixed(1)})"><rect x="${(-ms.w / 2).toFixed(1)}" y="-10" width="${ms.w.toFixed(1)}" height="15" rx="2" fill="${C.stop}"/><text y="1" font-size="8.6" font-weight="700" fill="#fff" ${MONO} text-anchor="middle" letter-spacing=".3">${ms.s}</text></g></g>`;
          }
          if (g.targets.yours) {
            const u = g.targets.yours;
            const col = kindCol(u.kind);
            h += `<path d="M${(u.at[0] - 9).toFixed(1)} ${u.at[1].toFixed(1)}h18M${u.at[0].toFixed(1)} ${(u.at[1] - 9).toFixed(1)}v18" stroke="${col}" stroke-width="1.8"/>`;
            if (u.ghost) h += `<path d="${path(u.ghost)}" fill="none" stroke="${col}" stroke-width="1.2" stroke-dasharray="4 3"/>`;
          }
          h += `</g>`;
        }
        put(geoSvg, h);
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
      put(callSvg, lh);
      put(callG, ch);
      pointer(s.cursor);
    },
    pointer,
  };
}
