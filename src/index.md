---
title: noah song
layout: page.njk
---

- 21
- christian theist
- interested in how novel physics becomes industrialized! 

- math and physics at CU Boulder in Colorado ('23-'26)
    - dabbled in [solid state quantum chemistry](https://github.com/noahsong-sdg/hubbard), [drug discovery](https://github.com/noahsong-sdg/trem2_unidock), and [topological QFT](/files/tqfts_noahsong.pdf).
    - worked at a deep-tech startup using superconducting optoelectronics as neuromorphic computers.

- cofounded a YC backed startup and did a part of the S26 batch before I parted ways with my cofounder midway through.
- currently learning about fusion neutronics & transmutation, beam-target & PMI physics, radiation materials, and solver-verified physics benchmarks
- building interactive physics & techno-economic models at [atom planetarium](https://atom-planetarium.pages.dev/)

[LinkedIn](https://www.linkedin.com/in/noah-j-song) · [X](https://x.com/theophorus7) · [GitHub](https://github.com/noahsong-sdg) · [Resume](/files/noahsong-resume.pdf)

i am looking for technical / ops roles at seed-or-earlier deep-tech startups!
<div class="newton" aria-hidden="true"><pre class="boullee sparkle newton-day">{{ boullee.newtonDay }}</pre><pre class="boullee sparkle newton-night">{{ boullee.newtonNight }}</pre></div>
<script>
(() => {
  const n = document.querySelector(".newton"), h = new Date().getHours();
  if (h < 6 || h >= 18) n.classList.add("is-night");
  // Size the drawing so the bottom of the sphere lands at the bottom of the page
  // (the footer's lower edge). Its 40 rows are 1em each, so font size = height / 40.
  // On phones the page is very long, so the drawing just fills the width instead.
  const rows = n.querySelector("pre").textContent.split("\n").length;
  const fit = () => {
    if (innerWidth < 700) return void n.style.removeProperty("--newton-size");
    const foot = document.querySelector("footer") || document.body;
    const bottom = foot.getBoundingClientRect().bottom + scrollY;
    n.style.setProperty("--newton-size", (bottom - n.offsetTop) / rows + "px");
  };
  fit();
  addEventListener("resize", fit);
  document.fonts?.ready.then(fit);
})();
</script>
<script src="{{ '/js/sparkle.js' | url }}" defer></script>
