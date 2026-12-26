// What is drawn over the arm, on the frame: the tip's path, the two triangles the sketch solves (on the bench, X and
// Y give the base angle; in the arm's own plane, R and H give the distance that sets the shoulder and the elbow), the
// target of an IK line, and the part labels. update(s) redraws it from one frame's state; film.js builds that state.
import {C, createLayer, MONO, P, tab} from '../shared/overlay.js';

export function createOverlay(app) {
  const layer = createLayer(app);
  return {
    place: layer.place,
    /** s: {geo: {trace, plan, tri, target}, labels} */
    update(s) {
      const g = s.geo;
      let h = '';
      if (g.trace && g.trace.pts.length > 1) h += `<polyline points="${g.trace.pts.map(P).join(' ')}" fill="none" stroke="${C.ac}" stroke-width="1.6" stroke-dasharray="1 4" stroke-linecap="round" opacity="${g.trace.o.toFixed(2)}"/>`;
      const tabs = (list) => list.map((t) => tab(t)).join('');
      if (g.plan) {
        const {O, A, F, arc, ok} = g.plan;
        h += `<g opacity="${g.plan.o.toFixed(2)}"><path d="M${P(O)}L${P(A)}L${P(F)}" fill="none" stroke="${C.soft}" stroke-width="1" stroke-dasharray="2 3"/>`;
        h += `<path d="M${P(O)}L${P(F)}" fill="none" stroke="${ok ? C.ac : C.stop}" stroke-width="1.2" stroke-dasharray="5 3"/>`;
        if (arc.length > 1) h += `<polyline points="${arc.map(P).join(' ')}" fill="none" stroke="${C.ac}" stroke-width="1.5"/>`;
        h += `${tabs(g.plan.text)}</g>`;
      }
      if (g.tri) {
        const {S, E, T, K, G, ok} = g.tri;
        const col = ok ? C.ac : C.stop;
        h += `<g opacity="${g.tri.o.toFixed(2)}"><path d="M${P(S)}L${P(K)}L${P(G)}" fill="none" stroke="${C.soft}" stroke-width="1" stroke-dasharray="2 3"/>`;
        h += `<path d="M${P(S)}L${P(G)}" fill="none" stroke="${col}" stroke-width="1.2" stroke-dasharray="5 3"/>`;
        h += `<path d="M${P(S)}L${P(E)}L${P(T)}" fill="none" stroke="${C.ac}" stroke-width="2" stroke-linejoin="round"/>`;
        for (const p of [S, E, T]) h += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.6" fill="#fff" stroke="${C.ac}" stroke-width="1.6"/>`;
        h += `${tabs(g.tri.text)}</g>`;
      }
      if (g.target) {
        const {at, foot, ok, o, lines, left, textO} = g.target;
        const col = ok ? C.ac : C.stop;
        h += `<g opacity="${o.toFixed(2)}">`;
        if (foot) h += `<path d="M${P(at)}L${P(foot)}" stroke="${col}" stroke-width="1" stroke-dasharray="2 3"/><path d="M${(foot[0] - 5).toFixed(1)} ${foot[1].toFixed(1)}h10" stroke="${col}" stroke-width="1.2"/>`;
        h += `<circle cx="${at[0].toFixed(1)}" cy="${at[1].toFixed(1)}" r="9" fill="none" stroke="${col}" stroke-width="1.4"/>`;
        h += `<path d="M${(at[0] - 14).toFixed(1)} ${at[1].toFixed(1)}h7m14 0h7M${at[0].toFixed(1)} ${(at[1] - 14).toFixed(1)}v7m0 14v7" stroke="${col}" stroke-width="1.4"/>`;
        // its numbers on a tab beside it: the coordinates, and under them why the firmware refused it
        const tw = g.target.w;
        h += `<g opacity="${textO.toFixed(2)}" transform="translate(${(at[0] + (left ? -18 - tw : 18)).toFixed(1)} ${(at[1] - 22).toFixed(1)})"><rect width="${tw.toFixed(1)}" height="${2 + 13 * lines.length}" rx="2" fill="${col}"/>`;
        lines.forEach((s, i) => (h += `<text x="6" y="${(10.6 + 13 * i).toFixed(1)}" font-size="8.6" font-weight="700" fill="#fff" ${MONO} letter-spacing=".3">${s}</text>`));
        h += `</g></g>`;
      }
      layer.scene(h);
      layer.labels(s.labels);
    },
  };
}
