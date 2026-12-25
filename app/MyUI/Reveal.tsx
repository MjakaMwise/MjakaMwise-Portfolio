"use client";
import { motion } from "motion/react";
import type { ReactNode } from "react";

/** Something that rises into place the first time it scrolls into view. Plain, it is simply there. */
export function Reveal({
  as = "div",
  delay = 0,
  className,
  children,
}: {
  as?: "div" | "li" | "p";
  /** Seconds to wait once in view, to stagger a row of them. */
  delay?: number;
  className?: string;
  children: ReactNode;
}) {
  const Tag = motion[as];
  return (
    <Tag
      data-scrub
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.6 }}
      transition={{ duration: 0.6, delay, ease: [0.2, 0.7, 0.2, 1] }}
      className={className}
    >
      {children}
    </Tag>
  );
}
