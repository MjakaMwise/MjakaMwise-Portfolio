import { reach } from "@/lib/reach";

/** The drawings that stand in for a screenshot, for the builds that have no screen to show. */
export function BenchArt({ name, label }: { name: "hand" | "arm" | "terminal"; label: string }) {
  if (name === "terminal") return <Terminal label={label} />;
  return (
    <svg viewBox="0 0 400 200" role="img" aria-label={label} className="build-drawing">
      {name === "hand" ? <Hand /> : <Arm />}
    </svg>
  );
}

// The 21 points a hand tracker reports, numbered its way: the wrist, then each finger from knuckle to tip.
const points = [
  [150, 186],
  [123, 170], [102, 149], [88, 126], [79, 104],
  [128, 112], [122, 78], [119, 54], [117, 32],
  [150, 107], [151, 69], [152, 44], [153, 20],
  [170, 112], [176, 78], [180, 56], [183, 36],
  [188, 125], [198, 100], [205, 83], [211, 67],
];
const bones = [
  [0, 1, 2, 3, 4],
  [0, 5, 6, 7, 8],
  [5, 9, 10, 11, 12],
  [9, 13, 14, 15, 16],
  [13, 17, 18, 19, 20],
  [0, 17],
];
// The fingertips the gestures are read from, where each one's number is written, and what they do.
const tips = [
  { id: 4, at: [62, 108] },
  { id: 8, at: [98, 24] },
  { id: 12, at: [163, 15] },
  { id: 16, at: [194, 33] },
];
const gestures = [
  ["8", "Move"],
  ["4 + 8", "Click"],
  ["4 + 12", "Right-click"],
  ["4 + 16", "Drag"],
];

function Hand() {
  const [x, y] = points[8];
  return (
    <g fontFamily="var(--font-martian), monospace" fontSize="10" fontWeight="500" letterSpacing="0.05em">
      {/* The corners of the webcam's frame. */}
      <path d="M14 30V16h14M386 30V16h-14M14 170v14h14M386 170v14h-14" fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="2" />
      {bones.map((bone) => (
        <polyline key={bone.join()} points={bone.map((i) => points[i].join()).join(" ")} fill="none" stroke="#fff" strokeOpacity="0.75" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {points.map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r={tips.some((tip) => tip.id === i) ? 5.2 : 3.6} fill="var(--marigold)" />
      ))}
      {/* The index fingertip is the pointer. */}
      <circle className="build-pulse" cx={x} cy={y} r="9" fill="none" stroke="#fff" strokeWidth="2" />
      {tips.map(({ id, at }) => (
        <text key={id} x={at[0]} y={at[1]} textAnchor="middle" fill="#fff">
          {id}
        </text>
      ))}
      {gestures.map(([fingers, action], i) => (
        <g key={action}>
          <text x="240" y={64 + i * 27} fill="var(--marigold)">
            {fingers}
          </text>
          <text x="294" y={64 + i * 27} fill="#fff">
            {action.toUpperCase()}
          </text>
        </g>
      ))}
    </g>
  );
}

// The point the arm is sent to, in centimetres, and where its base stands on the drawing.
const target = { x: 6, y: 3, z: 8 };
const CM = 13.5;
const FOOT = [90, 184];

function Arm() {
  const solved = reach(target.x, target.y, target.z);
  const place = ([out, height]: number[]) => [FOOT[0] + out * CM, FOOT[1] - height * CM];
  const [shoulder, elbow, tip] = [solved.shoulder, solved.elbow, solved.tip].map(place);
  // The gripper's two fingers, either side of the way the forearm points.
  const finger = (spread: number) => [tip[0] + 12 * Math.cos(solved.aim + spread), tip[1] - 12 * Math.sin(solved.aim + spread)];
  const line = (...ends: number[][]) => ends.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`).join(" ");
  const readout = Object.entries(solved.angles);

  return (
    <g fontFamily="var(--font-martian), monospace" fontWeight="500" letterSpacing="0.04em">
      <defs>
        <pattern id="arm-squares" width={CM} height={CM} x={FOOT[0]} y={FOOT[1]} patternUnits="userSpaceOnUse">
          <path d={`M${CM} 0H0V${CM}`} fill="none" stroke="#fff" strokeOpacity="0.16" />
        </pattern>
      </defs>
      {/* Squared paper, a centimetre to the square, and well past the edges of the drawing. */}
      <rect x="-400" y="-300" width="1200" height="800" fill="url(#arm-squares)" />
      <path d={`M24 ${FOOT[1]}H206`} stroke="#fff" strokeWidth="2" />
      <rect x={FOOT[0] - 15} y={FOOT[1] - 16} width="30" height="16" rx="3" fill="#fff" />
      <polyline points={line(FOOT, shoulder, elbow, tip)} fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <polyline points={line(finger(0.5), tip, finger(-0.5))} fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      {[shoulder, elbow].map(([cx, cy]) => (
        <circle key={cy} cx={cx} cy={cy} r="5.5" fill="var(--blue)" stroke="#fff" strokeWidth="2.5" />
      ))}
      <circle className="build-pulse" cx={tip[0]} cy={tip[1]} r="10" fill="none" stroke="var(--marigold)" strokeWidth="2" />
      <circle cx={tip[0]} cy={tip[1]} r="3.4" fill="var(--marigold)" />

      <text x="228" y="52" fontSize="12" fill="#fff">
        › IK,X={target.x},Y={target.y},Z={target.z}
      </text>
      {readout.map(([joint, angle], i) => (
        <g key={joint} fontSize="10.5">
          <text x="228" y={84 + i * 21} fill="#fff" fillOpacity="0.75">
            {joint.toUpperCase()}
          </text>
          <text x="352" y={84 + i * 21} textAnchor="end" fill="var(--marigold)">
            {angle}°
          </text>
        </g>
      ))}
      <text x="228" y="164" fontSize="8.5" fill="#fff" fillOpacity="0.6">
        1 SQUARE = 1 CM
      </text>
    </g>
  );
}

// The tool's own words: its menu for the computer you log in from, as it prints it without whiptail.
const menu = `== Client setup ==
Choose an action
  1) generate             Generate a new SSH key
  2) list                 List existing keys in ~/.ssh
  3) back                 Back to main menu
Select [1-3], Ctrl-D to go back: `;

function Terminal({ label }: { label: string }) {
  return (
    <div role="img" aria-label={label} className="build-terminal">
      <p aria-hidden="true">
        <i />
        <i />
        <i />
        <span>./ssh-setup.sh</span>
      </p>
      <pre aria-hidden="true">
        {menu}
        <b />
      </pre>
    </div>
  );
}
