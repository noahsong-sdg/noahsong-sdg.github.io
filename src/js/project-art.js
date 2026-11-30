(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const arts = [...document.querySelectorAll(".project-art[data-art]")];
  const visible = new Set();

  // Each frame is [characters, color classes]; draw runs of one color as <i>.
  const paint = (art, [chars, tints]) => {
    const out = document.createDocumentFragment();
    for (let i = 0, j; i < chars.length; i = j) {
      for (j = i + 1; j < chars.length && tints[j] === tints[i];) j++;
      const run = document.createTextNode(chars.slice(i, j));
      if (/[a-z]/.test(tints[i])) {
        const el = document.createElement("i");
        el.className = `c-${tints[i]}`;
        el.append(run);
        out.append(el);
      } else out.append(run);
    }
    art.replaceChildren(out);
  };

  const observer = new IntersectionObserver(entries => entries.forEach(e =>
    e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
  arts.forEach(art => observer.observe(art));

  // If this fails to load, the static render in the page stays in place.
  fetch(new URL("project-art.json", document.currentScript.src)).then(r => r.ok ? r.json() : null).then(scenes => {
    if (!scenes) return;
    let last = -1;
    const draw = now => {
      const tick = Math.floor(now / 100);
      if (tick !== last && !still.matches) {
        last = tick;
        for (const art of visible) {
          const frames = scenes[art.dataset.art];
          if (frames) paint(art, frames[tick % frames.length]);
        }
      }
      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  }).catch(() => {});
})();
