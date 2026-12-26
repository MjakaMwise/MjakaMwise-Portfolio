// What is drawn over the arm, on the frame: the lines on the plane the tip moves in (the waypoints, the tip's path,
// the triangle the sketch solves, what solveIK() accepts and what the servos reach) and the part labels.
// update(s) redraws it from one frame's state; film.js builds that state.
import {C, createLayer, MONO, P, path, tab} from '../shared/overlay.js';

export function createOverlay(app) {
  const layer = createLayer(app);
  return {
    place: layer.place,
    /** s: {geo: {reach, axes, trace, tri, targets}, labels} */
    update(s) {
      const g = s.geo;
      let h = '';
      if (g.reach) {
        const r = g.reach;
        h += `<g opacity="${r.o.toFixed(2)}"><path d="${path(r.band, true)}" fill="${C.ac}" fill-opacity=".1" stroke="${C.ac}" stroke-width="1.3"/>`;
        for (const c of r.rings) h += `<path d="${path(c)}" fill="none" stroke="${C.soft}" stroke-width="1.1" stroke-dasharray="5 4"/>`;
        for (const t of r.text) h += tab(t, t.ac ? C.ac : C.soft);
        h += `</g>`;
      }
      if (g.axes) {
        const a = g.axes;
        h += `<g opacity="${a.o.toFixed(2)}"><path d="M${P(a.O)}L${P(a.X)}M${P(a.O)}L${P(a.Y)}" stroke="${C.soft}" stroke-width="1" fill="none"/>`;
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
        for (const t of g.tri.text) h += tab(t, t.bad ? C.stop : C.ink);
        h += `</g>`;
      }
      if (g.targets) {
        h += `<g opacity="${g.targets.o.toFixed(2)}">`;
        for (const w of g.targets.points) {
          const [x, y] = w.at;
          const col = w.cur ? (w.bad ? C.stop : C.ac) : C.mute;
          h += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${w.cur ? 8 : 5.5}" fill="${w.cur ? 'rgba(255,254,251,.5)' : 'none'}" stroke="${col}" stroke-width="${w.cur ? 1.6 : 1.2}"/>`;
          if (w.cur) h += `<path d="M${(x - 13).toFixed(1)} ${y.toFixed(1)}h7m12 0h7M${x.toFixed(1)} ${(y - 13).toFixed(1)}v7m0 12v7" stroke="${col}" stroke-width="1.4"/>`;
          h += `<text x="${(x + w.dx).toFixed(1)}" y="${(y + w.dy).toFixed(1)}" font-size="10.5" font-weight="700" fill="${col}" ${MONO} text-anchor="middle">${w.name}</text>`;
        }
        if (g.targets.miss) {
          const ms = g.targets.miss;
          h += `<g opacity="${ms.o.toFixed(2)}"><path d="M${P(ms.from)}L${P(ms.to)}" stroke="${C.stop}" stroke-width="1.5"/><circle cx="${ms.from[0].toFixed(1)}" cy="${ms.from[1].toFixed(1)}" r="3" fill="${C.stop}"/>`;
          h += `<g transform="translate(${ms.at[0].toFixed(1)} ${ms.at[1].toFixed(1)})"><rect x="${(-ms.w / 2).toFixed(1)}" y="-10" width="${ms.w.toFixed(1)}" height="15" rx="2" fill="${C.stop}"/><text y="1" font-size="8.6" font-weight="700" fill="#fff" ${MONO} text-anchor="middle" letter-spacing=".3">${ms.s}</text></g></g>`;
        }
        h += `</g>`;
      }
      layer.scene(h);
      layer.labels(s.labels);
    },
  };
}
