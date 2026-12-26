// The layer over a picture, on the frame (frame.js): an SVG for the lines a machine's own code draws into the scene,
// and the part labels with their leaders. Nothing else is ever put over a picture: no panels, no buttons. place()
// keeps the layer over the stage's frame whatever the shape of the box.
import {FRAME} from './frame.js';

export const C = {ink: '#15130f', soft: '#4d483f', mute: '#8d8678', ac: '#2440ff', stop: '#d93a22'};
export const MONO = `font-family="JetBrains Mono"`;
export const P = (p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
export const path = (pts, close = false) => (pts.length ? `M${pts.map(P).join('L')}${close ? 'Z' : ''}` : '');
/** A few words on a pale tab, centred on t.at: {s, at, w}. */
export const tab = (t, col = C.ink) =>
  `<g transform="translate(${t.at[0].toFixed(1)} ${t.at[1].toFixed(1)})"><rect x="${(-t.w / 2).toFixed(1)}" y="-9" width="${t.w.toFixed(1)}" height="14" rx="2" fill="#fffefb" opacity=".94"/><text y="1.5" font-size="9" font-weight="700" fill="${col}" ${MONO} text-anchor="middle">${t.s}</text></g>`;

const CSS = `
.ov{position:absolute;left:0;top:0;width:${FRAME.w}px;height:${FRAME.h}px;transform-origin:0 0;pointer-events:none;font-family:Inter,system-ui,sans-serif;color:${C.ink};-webkit-font-smoothing:antialiased;font-variant-numeric:tabular-nums}
.ov svg{position:absolute;left:0;top:0;overflow:visible}
.ov .names{position:absolute;inset:0}
.ov .name{position:absolute;white-space:nowrap;padding:3px 7px 4px;border-radius:3px;background:rgba(251,248,242,.94)}
.ov .name b{display:flex;align-items:center;gap:6px;font:700 9.4px 'JetBrains Mono',monospace;letter-spacing:1.3px;color:${C.ink}}
.ov .name b i{display:block;width:6px;height:6px;background:${C.ac}}
.ov .name span{display:block;font:500 7.8px 'JetBrains Mono',monospace;letter-spacing:1.2px;color:${C.soft};margin-top:2px}
`;

export function createLayer(app) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const root = document.createElement('div');
  root.className = 'ov';
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML = `<svg width="${FRAME.w}" height="${FRAME.h}"></svg><svg width="${FRAME.w}" height="${FRAME.h}"></svg><div class="names"></div>`;
  app.appendChild(root);
  const [sceneSvg, leadSvg, names] = root.children;
  const kept = new Map();
  /** Sets a node's HTML only when it changes. */
  const put = (n, h) => {
    if (kept.get(n) === h) return;
    kept.set(n, h);
    n.innerHTML = h;
  };
  return {
    root,
    /** Lays the layer over the stage's frame: w, h the box in CSS px, fit the box's px to one of the frame's. */
    place(w, h, fit) {
      root.style.transform = `translate(${((w - FRAME.w * fit) / 2).toFixed(2)}px,${((h - FRAME.h * fit) / 2).toFixed(2)}px) scale(${fit})`;
    },
    /** What is drawn into the scene, as SVG. */
    scene(h) {
      put(sceneSvg, h);
    },
    /**
     * The labels: a square, the name, a note, a thin leader to the part. Each is {name, sub, at: the part, label: the
     * top left of its text, w: the text's width, side: -1 for the left column and 1 for the right, o: 0..1, rest:
     * where the part was when the label was placed, if that is not where it is drawn}.
     */
    labels(list) {
      let lh = '';
      let ch = '';
      for (const c of list) {
        if (c.o < 0.02 || !c.at) continue;
        const [ax, ay] = c.at;
        const [lx, ly] = c.label;
        const right = c.side > 0;
        // which edge of the label the leader leaves by is settled where the label was placed from, so it does not
        // change over as the camera sways
        const [rx, ry] = c.rest ?? c.at;
        const under = right ? rx > lx - 12 : rx < lx + c.w + 12;
        const ex = under ? (right ? lx + 3 : lx + c.w - 3) : right ? lx - 10 : lx + c.w + 10;
        const ey = under ? (ry > ly ? ly + 28 : ly - 6) : ly + 5;
        lh += `<polyline points="${ax.toFixed(1)},${ay.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}" fill="none" stroke="${C.ac}" stroke-width=".9" opacity="${c.o.toFixed(2)}"/><circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="2.4" fill="${C.ac}" opacity="${c.o.toFixed(2)}"/>`;
        ch += `<div class="name" style="${right ? `left:${(lx - 7).toFixed(1)}px` : `right:${(FRAME.w - lx - c.w - 7).toFixed(1)}px;text-align:right`};top:${(ly - 4).toFixed(1)}px;opacity:${c.o.toFixed(2)}"><b style="${right ? '' : 'flex-direction:row-reverse'}"><i></i>${c.name}</b><span>${c.sub}</span></div>`;
      }
      put(leadSvg, lh);
      put(names, ch);
    },
  };
}
