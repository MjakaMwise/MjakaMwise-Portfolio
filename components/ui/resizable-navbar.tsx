"use client";
import { cn } from "@/lib/utils";
import { IconMenu2, IconX } from "@tabler/icons-react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useMotionValueEvent,
  useScroll,
} from "motion/react";
import Link from "next/link";
import React, { createContext, useContext, useEffect, useState } from "react";

type Props = { children: React.ReactNode; className?: string };

/** True once the page has scrolled and the bar should shrink into a pill. */
const Scrolled = createContext(false);

/**
 * A link in the bar. One to a place on this page ("#work") is a plain anchor, which the rail knows
 * how to follow into a pinned scene. Anything else is another page, and goes by the router.
 */
export const NavLink = ({ href, ...rest }: Omit<React.ComponentProps<"a">, "href"> & { href: string }) =>
  href.startsWith("#") ? <a href={href} {...rest} /> : <Link href={href} {...rest} />;

const spring = { type: "spring", stiffness: 200, damping: 40 } as const;
const pill = "rounded-full border-2 border-transparent transition-colors duration-200";
const pillOn = "border-[var(--ink)] bg-white";

export const Navbar = ({ children, className }: Props) => {
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => setScrolled(y > 100));

  return (
    <MotionConfig reducedMotion="user">
      <header className={cn("fixed inset-x-0 top-3 z-40 px-3", className)}>
        <Scrolled.Provider value={scrolled}>{children}</Scrolled.Provider>
      </header>
    </MotionConfig>
  );
};

export const NavBody = ({ children, className }: Props) => {
  const scrolled = useContext(Scrolled);
  return (
    <motion.div
      initial={false}
      animate={{ maxWidth: scrolled ? 620 : 1324 }}
      transition={spring}
      className={cn("mx-auto hidden items-center justify-between px-5 py-2 md:flex", pill, scrolled && pillOn, className)}
    >
      {children}
    </motion.div>
  );
};

export const NavItems = ({
  items,
  className,
}: {
  /** `current` marks the page the visitor is on. */
  items: { name: string; link: string; current?: boolean }[];
  className?: string;
}) => {
  const [hovered, setHovered] = useState<number | null>(null);
  return (
    <nav aria-label="Main" onMouseLeave={() => setHovered(null)} className={cn("flex font-semibold", className)}>
      {items.map((item, idx) => (
        <NavLink
          key={item.link}
          href={item.link}
          aria-current={item.current ? "page" : undefined}
          onMouseEnter={() => setHovered(idx)}
          className="group relative rounded-full px-4 py-2"
        >
          {hovered === idx && (
            <motion.span layoutId="hovered" className="absolute inset-0 rounded-full bg-[var(--ink)]/10" />
          )}
          <span className="relative decoration-2 underline-offset-4 group-aria-[current=page]:underline">{item.name}</span>
        </NavLink>
      ))}
    </nav>
  );
};

export const MobileNav = ({ children, className }: Props) => {
  const scrolled = useContext(Scrolled);
  return (
    <div className={cn("relative px-4 py-1 md:hidden", pill, scrolled && pillOn, className)}>{children}</div>
  );
};

export const MobileNavHeader = ({ children, className }: Props) => (
  <div className={cn("flex items-center justify-between", className)}>{children}</div>
);

export const MobileNavMenu = ({
  children,
  className,
  isOpen,
  onClose,
}: Props & { isOpen: boolean; onClose: () => void }) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.nav
          id="mobile-menu"
          aria-label="Main"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.15 }}
          className={cn("absolute inset-x-0 top-full mt-2 rounded-2xl border-2 border-[var(--ink)] bg-white px-6 py-5", className)}
        >
          {children}
        </motion.nav>
      )}
    </AnimatePresence>
  );
};

export const MobileNavToggle = ({ isOpen, onClick }: { isOpen: boolean; onClick: () => void }) => (
  <button
    type="button"
    onClick={onClick}
    aria-expanded={isOpen}
    aria-controls="mobile-menu"
    aria-label={isOpen ? "Close menu" : "Open menu"}
    className="-mr-2 grid size-11 place-items-center"
  >
    {isOpen ? <IconX /> : <IconMenu2 />}
  </button>
);

/** The name in the bar, which goes to the top of the home page: "#top" there, "/" from anywhere else. */
export const NavbarLogo = ({ children, className, href = "#top" }: Props & { href?: string }) => (
  <NavLink href={href} className={cn("display-sm py-1 text-xl", className)}>
    {children}
  </NavLink>
);
