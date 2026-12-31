import QRCode from "qrcode";

/** A QR code as a drawing: ink squares on a white tile, with the quiet border a scanner wants. */
export function Qr({ text, className }: { text: string; className?: string }) {
  const { size, data } = QRCode.create(text, { errorCorrectionLevel: "M" }).modules;
  const edge = 3;
  let d = "";
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (data[y * size + x]) d += `M${x + edge} ${y + edge}h1v1h-1z`;
  return (
    <svg viewBox={`0 0 ${size + edge * 2} ${size + edge * 2}`} role="img" aria-label="QR code" shapeRendering="crispEdges" className={className}>
      <rect width="100%" height="100%" rx={2.5} fill="#fff" />
      <path d={d} fill="#15130f" />
    </svg>
  );
}
