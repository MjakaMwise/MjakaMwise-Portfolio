"use client";
import { useEffect, useRef } from "react";

// Same link lengths (mm) and equations as robotic-arm-ik-arduino, using the
// mirrored elbow so the arm bends away from the portrait.
const L1 = 120;
const L2 = 90;
const SCALE = 1.9; // SVG units per mm
const BASE = { x: 150, y: 548 };
const VIEW = { w: 640, h: 600 };
const FLOOR = 25; // lowest target height, mm
const DEG = 180 / Math.PI;

type Pose = { t1: number; t2: number };

function solveIK(x: number, y: number): Pose {
  const dist = Math.hypot(x, y) || 1;
  const reach = Math.min(Math.max(dist, L1 - L2 + 25), L1 + L2 - 1);
  x *= reach / dist;
  y *= reach / dist;
  const cos2 = Math.min(1, Math.max(-1, (reach * reach - L1 * L1 - L2 * L2) / (2 * L1 * L2)));
  const sin2 = -Math.sqrt(1 - cos2 * cos2);
  return {
    t1: (Math.atan2(y, x) - Math.atan2(L2 * sin2, L1 + L2 * cos2)) * DEG,
    t2: Math.atan2(sin2, cos2) * DEG,
  };
}

const REST = solveIK(62, 172);
const GREETING = [solveIK(-30, 165), solveIK(75, 125), solveIK(5, 195), REST];

const shoulder = (p: Pose) => `translate(${BASE.x} ${BASE.y}) rotate(${(-p.t1).toFixed(2)})`;
const elbow = (p: Pose) => `translate(${L1 * SCALE} 0) rotate(${(-p.t2).toFixed(2)})`;

export function RobotArm({ className }: { className?: string }) {
  const svg = useRef<SVGSVGElement>(null);
  const upper = useRef<SVGGElement>(null);
  const fore = useRef<SVGGElement>(null);

  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let pose = { ...REST };
    let target = REST;
    let frame = 0;
    let last = 0;

    const draw = () => {
      upper.current?.setAttribute("transform", shoulder(pose));
      fore.current?.setAttribute("transform", elbow(pose));
    };
    const tick = (now: number) => {
      const k = 1 - Math.exp(-Math.min(now - last, 50) / 130);
      last = now;
      pose = { t1: pose.t1 + (target.t1 - pose.t1) * k, t2: pose.t2 + (target.t2 - pose.t2) * k };
      const settled = Math.abs(target.t1 - pose.t1) + Math.abs(target.t2 - pose.t2) < 0.05;
      if (settled) pose = target;
      draw();
      frame = settled ? 0 : requestAnimationFrame(tick);
    };
    const moveTo = (next: Pose) => {
      target = next;
      if (reduced) {
        pose = next;
        draw();
      } else if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };

    // Wave once on load, then hold still until someone moves.
    const timers = reduced
      ? []
      : GREETING.map((p, i) => window.setTimeout(() => moveTo(p), 700 + i * 650));

    const onPointer = (e: PointerEvent) => {
      const box = el.getBoundingClientRect();
      if (box.bottom < 0) return;
      timers.forEach(clearTimeout);
      const unit = VIEW.w / box.width;
      const x = ((e.clientX - box.left) * unit - BASE.x) / SCALE;
      const y = (BASE.y - (e.clientY - box.top) * unit) / SCALE;
      moveTo(solveIK(x, Math.max(y, FLOOR)));
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("pointerdown", onPointer, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerdown", onPointer);
      timers.forEach(clearTimeout);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <svg
      ref={svg}
      viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
      className={className}
      aria-hidden="true"
      fill="none"
      stroke="var(--ink)"
      strokeWidth={5}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={`M${BASE.x - 62} 600 L${BASE.x - 36} ${BASE.y} H${BASE.x + 36} L${BASE.x + 62} 600Z`} fill="var(--ink)" />
      <g ref={upper} transform={shoulder(REST)}>
        <path d={`M0 -24 L${L1 * SCALE} -17 V17 L0 24Z`} fill="#fff" />
        <path d={`M44 0 H${L1 * SCALE - 38}`} strokeWidth={3} />
        <g ref={fore} transform={elbow(REST)}>
          <path d={`M0 -16 L${L2 * SCALE - 26} -10 V10 L0 16Z`} fill="#fff" />
          <path d={`M${L2 * SCALE - 26} -16 V16 M${L2 * SCALE - 26} -14 L${L2 * SCALE - 6} -24 L${L2 * SCALE + 16} -11 M${L2 * SCALE - 26} 14 L${L2 * SCALE - 6} 24 L${L2 * SCALE + 16} 11`} strokeWidth={8} />
          <circle r="22" fill="var(--blue)" />
          <circle r="6" fill="#fff" stroke="none" />
        </g>
        <circle r="31" fill="var(--blue)" />
        <circle r="8" fill="#fff" stroke="none" />
      </g>
    </svg>
  );
}
