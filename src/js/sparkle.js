// Now and then, a small run of characters in a .sparkle drawing flashes, like
// light catching stone. Only short, bright runs are picked, so whole walls never
// light up at once. Drawings that are hidden or scrolled off screen are skipped,
// and nothing runs while the tab is in the background.
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const bright = ".c-c, .c-d, .c-e, .c-h, .c-k, .c-m";
  const onScreen = new Set();
  const pools = new Map();
  const seen = new IntersectionObserver(entries => {
    for (const e of entries) e.isIntersecting ? onScreen.add(e.target) : onScreen.delete(e.target);
  });
  for (const pre of document.querySelectorAll(".sparkle")) {
    pools.set(pre, [...pre.querySelectorAll(bright)].filter(i => i.textContent.length <= 3 && i.textContent.trim()));
    seen.observe(pre);
  }
  const flash = i => {
    if (i.classList.contains("spark")) return;
    i.classList.add("spark");
    i.addEventListener("animationend", () => i.classList.remove("spark"), { once: true });
  };
  const tick = () => {
    if (!document.hidden) for (const pre of onScreen) {
      const pool = pools.get(pre);
      if (!pool.length || getComputedStyle(pre).visibility === "hidden") continue;
      flash(pool[(Math.random() * pool.length) | 0]);
      flash(pool[(Math.random() * pool.length) | 0]);
    }
    setTimeout(tick, 180 + Math.random() * 260);
  };
  tick();
})();
