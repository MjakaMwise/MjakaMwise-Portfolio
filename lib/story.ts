/**
 * The page has two layouts. As a story, scenes pin to the window and play as you scroll. Plain,
 * every scene is laid out in full, one after the other. The story needs a window tall enough to
 * hold a scene and a visitor who hasn't asked for less motion; everyone else gets the plain page,
 * and so does anyone without JavaScript, because plain is what the CSS does until told otherwise.
 *
 * <html data-story> switches the story on. In CSS, `story:` and `plain:` style each layout.
 */
const ATTRIBUTE = "data-story";
const CHANGE = "storychange";
// Shortest window, px, that still holds a pinned scene.
const MIN_HEIGHT = 600;

/**
 * Runs in <head>, before the first paint, so the page never flashes from one layout to the other.
 * It is inlined as text, so it can use nothing from outside itself.
 */
export const storyScript = `(function () {
  var root = document.documentElement;
  var still = matchMedia("(prefers-reduced-motion: reduce)");
  function tall() {
    // 100vh is the window at its tallest, so a phone's toolbar sliding away doesn't change the answer.
    var probe = document.createElement("div");
    probe.style.cssText = "position:fixed;top:0;left:0;width:0;height:100vh;visibility:hidden";
    root.appendChild(probe);
    var height = probe.offsetHeight;
    root.removeChild(probe);
    return height >= ${MIN_HEIGHT};
  }
  function decide() {
    var on = !still.matches && tall();
    if (on === root.hasAttribute("${ATTRIBUTE}")) return;
    root.toggleAttribute("${ATTRIBUTE}", on);
    dispatchEvent(new Event("${CHANGE}"));
  }
  decide();
  addEventListener("resize", decide);
  still.addEventListener("change", decide);
})();`;

/** Whether the page is running as a story right now. For the browser only. */
export const isStory = () => document.documentElement.hasAttribute(ATTRIBUTE);

/** Calls back whenever the page changes from one layout to the other. Returns how to stop. */
export const onStoryChange = (notify: () => void) => {
  window.addEventListener(CHANGE, notify);
  return () => window.removeEventListener(CHANGE, notify);
};

/**
 * How far down the page a chapter starts, px. A chapter inside a pinned scene carries data-at: how
 * far through the scene's scroll it begins, from 0 to 1. Plain, it starts where its element is.
 */
export function chapterTop(chapter: HTMLElement) {
  const fromTop = (el: HTMLElement) => el.getBoundingClientRect().top + window.scrollY;
  const scene = chapter.closest<HTMLElement>("[data-scene]");
  const at = Number(chapter.dataset.at);
  if (isStory() && scene && Number.isFinite(at)) {
    return fromTop(scene) + at * (scene.offsetHeight - window.innerHeight);
  }
  return fromTop(chapter);
}
