"use client";
import { useMotionValueEvent, useScroll } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { chapters } from "@/lib/site";
import { chapterTop, isStory, onStoryChange } from "@/lib/story";
import { cn } from "@/lib/utils";

const find = (id: string) => document.getElementById(id);

/**
 * The story's chapters as a column of dots down the side of the window, the current one enlarged.
 * It also sees that a link to a chapter inside a pinned scene lands where that chapter plays,
 * which isn't where its element sits.
 */
export function Rail() {
  const [active, setActive] = useState(0);
  const { scrollY } = useScroll();

  // The current chapter is the last to have started above the middle of the window.
  const locate = useCallback(() => {
    const middle = window.scrollY + window.innerHeight / 2;
    let current = 0;
    chapters.forEach(({ id }, i) => {
      const chapter = find(id);
      if (chapter && chapterTop(chapter) <= middle) current = i;
    });
    setActive(current);
  }, []);
  useMotionValueEvent(scrollY, "change", locate);
  useEffect(() => {
    locate();
    return onStoryChange(locate);
  }, [locate]);

  useEffect(() => {
    const staged = (hash: string) => {
      const chapter = hash.length > 1 ? find(decodeURIComponent(hash.slice(1))) : null;
      return chapter && isStory() && chapter.dataset.at ? chapter : null;
    };
    const follow = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
      const chapter = link && staged(link.hash);
      if (!link || !chapter) return;
      e.preventDefault();
      window.scrollTo({ top: chapterTop(chapter), behavior: "smooth" });
      history.pushState(null, "", link.hash);
      // As following the link would have: the keyboard carries on from the chapter.
      chapter.tabIndex = -1;
      chapter.focus({ preventScroll: true });
    };
    // A page opened at one of those chapters, or brought back to one by the back button. The
    // browser has its own idea of where that is, so this waits until it has had its say.
    const arrive = () => {
      const chapter = staged(location.hash);
      if (chapter) window.scrollTo({ top: chapterTop(chapter), behavior: "instant" });
    };
    const back = () => requestAnimationFrame(() => requestAnimationFrame(arrive));
    arrive();
    // Fonts and pictures that load late make the page above the chapter longer, and the chapter moves
    // away. So keep arriving as the page grows, until the visitor takes the scroll or it has settled.
    const settling = new ResizeObserver(arrive);
    settling.observe(document.body);
    const settled = () => settling.disconnect();
    const taken = ["wheel", "touchstart", "keydown", "pointerdown"];
    taken.forEach((event) => window.addEventListener(event, settled, { once: true, passive: true }));
    const wait = window.setTimeout(settled, 4000);
    document.addEventListener("click", follow);
    window.addEventListener("popstate", back);
    return () => {
      settled();
      window.clearTimeout(wait);
      taken.forEach((event) => window.removeEventListener(event, settled));
      document.removeEventListener("click", follow);
      window.removeEventListener("popstate", back);
    };
  }, []);

  // Along the bench the cards run under this column, edge to edge, and keep their own count.
  const away = chapters[active].id === "more";

  return (
    <nav
      aria-label="Chapters"
      inert={away}
      // Drawn as the difference from whatever is behind, the white dots show on every colour of the
      // page. Only the dots take the pointer, and only where there is one: the column lies over the page.
      className={cn(
        "pointer-events-none fixed top-1/2 right-0 z-30 -translate-y-1/2 mix-blend-difference transition-opacity duration-300 plain:hidden min-[1400px]:right-2.5",
        away && "opacity-0",
      )}
    >
      <ol>
        {chapters.map(({ id, label }, i) => (
          <li key={id}>
            <a
              href={`#${id}`}
              aria-current={i === active ? "step" : undefined}
              className="group relative flex size-5 items-center justify-center text-white focus-visible:outline-white lg:pointer-events-auto lg:size-6"
            >
              <span
                className={cn(
                  "label pointer-events-none absolute right-full mr-1 whitespace-nowrap opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 max-lg:hidden",
                  i === active && "min-[1600px]:opacity-100",
                )}
              >
                {label}
              </span>
              <span className={cn("size-1.5 rounded-full bg-white transition-transform duration-300 lg:size-2", i === active && "scale-[1.9]")} />
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
