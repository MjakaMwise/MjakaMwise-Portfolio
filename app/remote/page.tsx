import type { Metadata } from "next";
import { Suspense } from "react";
import { RemotePad } from "../MyUI/RemotePad";

export const metadata: Metadata = {
  title: "Remote",
  description: "A phone’s remote for the robotic arm and the smart home on the portfolio.",
  robots: { index: false },
};

/** What a phone opens when it scans the code beside the arm or the room. */
export default function RemotePage() {
  return (
    <main className="on-dark remote-page">
      <Suspense>
        <RemotePad />
      </Suspense>
    </main>
  );
}
