"use client";
import { type ComponentProps, useEffect, useRef } from "react";

/**
 * A button that goes on doing its thing for as long as it is held down, this many ms apart. A key
 * press, or a click that comes from no pointer, does it once.
 */
export function Hold({ act, every, ...rest }: { act: () => void; every: number } & Omit<ComponentProps<"button">, "type">) {
  const going = useRef(0);
  const stop = () => window.clearInterval(going.current);
  useEffect(() => stop, []);
  return (
    <button
      type="button"
      {...rest}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        stop();
        act();
        going.current = window.setInterval(act, every);
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => e.detail === 0 && act()}
    />
  );
}
