(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const arts = [...document.querySelectorAll(".project-art[data-art]")];
  const card = document.querySelector(".has-drawer");
  const visible = new Set();
  const paused = new Set(); // drawings owned by the overlay or hidden in the drawer
  const shown = new Map(); // the frame each art is showing
  let scenes = null;
  let finishFlight = null;
  let cardVisible = true;

  // Each frame is [characters, color classes]; draw runs of one color as <i>.
  // The HTML for each frame is built once and reused.
  const html = new WeakMap();
  const escape = c => c === "&" ? "&amp;" : c === "<" ? "&lt;" : c;
  const toHTML = ([chars, tints]) => {
    let out = "";
    for (let i = 0, j; i < chars.length; i = j) {
      for (j = i + 1; j < chars.length && tints[j] === tints[i];) j++;
      const run = chars.slice(i, j).replace(/[&<]/g, escape);
      out += /[a-z]/.test(tints[i]) ? `<i class="c-${tints[i]}">${run}</i>` : run;
    }
    return out;
  };
  const paint = (art, frame) => {
    if (shown.get(art) === frame) return;
    let h = html.get(frame);
    if (h === undefined) html.set(frame, h = toHTML(frame));
    art.innerHTML = h;
    shown.set(art, frame);
  };

  let loop = null, loading = false, last = -1;
  const animationURL = new URL("project-art.json", document.currentScript.src);
  const draw = now => {
    loop = null;
    const tick = Math.floor(now / 100);
    if (tick !== last) {
      last = tick;
      for (const art of visible) {
        const frames = scenes[art.dataset.art];
        if (frames && active(art)) paint(art, frames[tick % frames.length]);
      }
    }
    updateMotion();
  };
  function active(art) {
    return !paused.has(art) && (cardVisible || !card.contains(art));
  }
  function hasActiveArt() {
    for (const art of visible) if (active(art)) return true;
    return false;
  }
  function updateMotion() {
    if (still.matches || document.hidden || !hasActiveArt()) {
      if (loop !== null) cancelAnimationFrame(loop);
      loop = null;
      return;
    }
    if (!scenes && !loading) {
      loading = true;
      // Failure leaves the readable static HTML and drawer controls available.
      fetch(animationURL).then(r => r.ok ? r.json() : null).then(data => {
        scenes = data;
        if (scenes) updateMotion();
      }).catch(() => {});
    }
    if (scenes && loop === null) loop = requestAnimationFrame(draw);
  }
  const syncMotion = () => {
    if (document.hidden || still.matches || !cardVisible) finishFlight?.();
    for (const art of arts) {
      art.classList.toggle("is-visible", !document.hidden && !still.matches && visible.has(art) && active(art));
    }
    updateMotion();
  };
  const observer = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (e.target === card) cardVisible = e.isIntersecting;
      else if (e.isIntersecting) visible.add(e.target);
      else visible.delete(e.target);
    }
    syncMotion();
  });
  arts.forEach(art => observer.observe(art));
  still.addEventListener("change", syncMotion);
  document.addEventListener("visibilitychange", syncMotion);

  // ---- The drawer: the torus is crushed, then its pieces flow into the studies. ----

  if (!card) return;
  observer.observe(card);
  const drawer = card.querySelector(".project-drawer");
  const toggles = [...card.querySelectorAll("[aria-controls]")];
  const torus = card.querySelector(".art-toggle .project-art");
  const subs = [...drawer.querySelectorAll(".project-art")];
  const RUBBLE = "_.,-~=:;";
  const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  const clamp = t => Math.max(0, Math.min(1, t));
  const lerp = (a, b, t) => a + (b - a) * t;

  const setOpen = open => {
    drawer.hidden = !open;
    toggles.forEach(t => t.setAttribute("aria-expanded", String(open)));
    card.classList.toggle("is-open", open);
  };
  // Preserve a click made while the deferred script was loading.
  setOpen(card.classList.contains("is-open"));

  // Keep page coordinates and glyphs in parallel arrays. Only the moving
  // coordinates change during a flight, even when the reader scrolls.
  const glyphs = () => ({ x: [], y: [], ch: [], tint: [], delay: [], sway: [] });
  function addCells(out, art, [text, tints], delay = 0, jitter = 0) {
    const r = art.getBoundingClientRect();
    const left = r.left + scrollX, top = r.top + scrollY;
    const small = art.classList.contains("sub-art");
    const cw = r.width / (small ? 36 : 40), lh = r.height / (small ? 14 : 20);
    let x = 0, y = 0;
    for (let i = 0; i < text.length; i++) {
      if (text[i] === "\n") { x = 0; y++; continue; }
      if (text[i] !== " ") {
        const k = out.ch.length;
        out.x.push(left + x * cw);
        out.y.push(top + y * lh);
        out.ch.push(text[i]);
        out.tint.push(tints[i]);
        if (jitter) {
          out.delay.push(delay + hash(k) * jitter);
          out.sway.push((hash(k + 11) - 0.5) * 60);
        }
      }
      x++;
    }
    return { left, top, cw, lh };
  }

  // Precompute each unique source's collapse, radial kick and resting glyph.
  function crush(s, box, impactX, impactY) {
    const cx = box.left + box.cw * 20, floor = box.top + box.lh * 16.4;
    const grid = Array.from({ length: 20 }, () => Array(40).fill(" "));
    const tint = Array.from({ length: 20 }, () => Array(40).fill(" "));
    const x = [], y = [], ch = [], kickX = [], kickY = [], change = [];
    for (let k = 0; k < s.ch.length; k++) {
      const seed = hash(k);
      x[k] = cx + (s.x[k] - cx) * (1.05 + 0.15 * seed);
      y[k] = floor - box.lh * Math.floor(hash(k + 7) * 3);
      ch[k] = RUBBLE[Math.floor(hash(k + 3) * RUBBLE.length)];
      change[k] = 0.12 + seed * 0.3;
      const dx = s.x[k] - impactX, dy = s.y[k] - impactY;
      const dist = Math.hypot(dx, dy) || 1;
      const kick = 26 * (0.5 + hash(k + 5)) * Math.min(1, 60 / dist + 0.4) / dist;
      kickX[k] = dx * kick;
      kickY[k] = dy * kick;
      const col = Math.round((x[k] - box.left) / box.cw);
      const row = Math.round((y[k] - box.top) / box.lh);
      if (col >= 0 && col < 40) {
        grid[row][col] = ch[k];
        tint[row][col] = s.tint[k];
      }
    }
    const text = g => g.map(r => r.join("").trimEnd()).join("\n");
    return { x, y, ch, kickX, kickY, change, frame: [text(grid), text(tint)] };
  }

  const colors = {};
  function probeColors() {
    if (colors.a) return;
    const probes = [..."abcdefghijkl"].map(key => {
      const probe = document.createElement("i");
      probe.className = `c-${key}`;
      torus.append(probe);
      return probe;
    });
    for (const probe of probes) colors[probe.className.slice(2)] = getComputedStyle(probe).color;
    for (const probe of probes) probe.remove();
  }
  const fontOf = art => {
    const style = getComputedStyle(art);
    return `${style.fontSize} ${style.fontFamily}`;
  };

  function fly(duration, render, complete) {
    probeColors();
    const canvas = document.createElement("canvas");
    canvas.className = "art-flight";
    canvas.setAttribute("aria-hidden", "true");
    const ctx = canvas.getContext("2d");
    if (!ctx) { complete(); syncMotion(); return; }
    const width = innerWidth, height = innerHeight;
    let dpr, media, flightFrame, lastTime = 0;
    let left, top, fill, alpha, currentFont;

    // No particle objects or style/layout reads in the drawing loop.
    function glyph(x, y, ch, tint, font, opacity = 1) {
      x -= left;
      y -= top;
      if (opacity <= 0 || x < 0 || y < 0 || x >= width || y >= height) return;
      if (tint !== fill) { fill = tint; ctx.fillStyle = colors[tint]; }
      if (opacity !== alpha) ctx.globalAlpha = alpha = opacity;
      if (font !== currentFont) ctx.font = currentFont = font;
      ctx.fillText(ch, x, y);
    }
    function paintFrame(time) {
      lastTime = time;
      left = scrollX;
      top = scrollY;
      ctx.clearRect(0, 0, width, height);
      render(time, glyph);
    }
    function finish() {
      if (finishFlight !== finish) return;
      finishFlight = null;
      cancelAnimationFrame(flightFrame);
      removeEventListener("resize", resize);
      media.removeEventListener("change", resize);
      complete();
      canvas.remove();
      syncMotion();
    }
    function resize() {
      // A new layout invalidates the whole trajectory. A DPR-only change
      // keeps the same CSS coordinates but clears the backing bitmap.
      if (width !== innerWidth || height !== innerHeight) return finish();
      if (dpr === devicePixelRatio) return;
      media?.removeEventListener("change", resize);
      dpr = devicePixelRatio;
      media = matchMedia(`(resolution: ${dpr}dppx)`);
      media.addEventListener("change", resize);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.textBaseline = "top";
      fill = currentFont = "";
      alpha = 1;
      paintFrame(lastTime);
    }
    const start = performance.now();
    function frame(now) {
      if (width !== innerWidth || height !== innerHeight) return finish();
      const time = Math.max(0, Math.min(duration, now - start));
      paintFrame(time);
      if (time < duration) flightFrame = requestAnimationFrame(frame);
      else finish();
    }
    finishFlight = finish;
    resize(); // Paint frame zero before the browser can show a blank drawing.
    document.body.append(canvas);
    addEventListener("resize", resize);
    flightFrame = requestAnimationFrame(frame);
  }

  // The hint's words reform into a dagger, which stabs into the torus.
  const hint = card.querySelector(".drawer-hint");
  const DAGGER = [
    ["          _      ", "          e      "],
    ["<=========|=|===o", "ddddddddddeeeeeef"],
    ["          ~      ", "          e      "],
  ];
  const easeOut = t => 1 - (1 - t) ** 3;
  const easeIn = t => t * t * t;
  const FORM = 260, STAB = 150, BLAST = 300, TRAVEL = 440, RETURN = 760; // ms
  const HIT = FORM + STAB;
  const lastD = subs.length - 1;

  function dagger(impactX, impactY) {
    const hr = hint.getBoundingClientRect();
    const words = hint.textContent.replace(/\s*\S$/, "");
    const font = `${getComputedStyle(hint).fontSize} ${getComputedStyle(torus).fontFamily}`;
    const hw = hr.width / hint.textContent.length;
    const left = hr.left + scrollX, top = hr.top + scrollY;
    const stabX = impactX - left, stabY = impactY - top;
    const x = [], y = [], from = [], ch = [], tint = [];
    DAGGER.forEach(([row, colors], j) => {
      for (let i = 0; i < row.length; i++) {
        if (row[i] === " ") continue;
        from.push(left + (ch.length % words.length) * hw);
        x.push(left + i * hw * 0.95);
        y.push(top + (j - 1) * hr.height * 0.55);
        ch.push(row[i]);
        tint.push(colors[i]);
      }
    });
    return (time, glyph) => {
      const fade = 1 - clamp((time - HIT - 80) / 220);
      if (!fade) return;
      const f = easeOut(clamp(time / FORM));
      const stab = easeIn(clamp((time - FORM) / STAB));
      const jolt = time > HIT && time < HIT + 120 ? Math.sin((time - HIT) * 0.5) * 3 : 0;
      for (let k = 0; k < ch.length; k++) {
        glyph(lerp(from[k], x[k], f) + stab * stabX + jolt, lerp(top, y[k], f) + stab * stabY,
          f > 0.5 || k >= words.length ? ch[k] : words[k], f > 0.5 ? tint[k] : "e",
          font, (k >= words.length ? f : 1) * fade);
      }
    };
  }

  function open() {
    const s = glyphs(), targets = glyphs();
    const box = addCells(s, torus, shown.get(torus) || scenes.tokamak[0]);
    const impactX = box.left + box.cw * 40 * 0.72, impactY = box.top + box.lh * 20 * 0.45;
    const blade = dagger(impactX, impactY);
    const c = crush(s, box, impactX, impactY);
    const font = fontOf(torus);
    drawer.classList.add("assembling", "measuring");
    setOpen(true);
    for (const art of subs) paint(art, scenes[art.dataset.art][0]);
    // Read final positions before enabling the rows' entrance transforms.
    subs.forEach((art, d) => addCells(targets, art, shown.get(art), d * 15, 40));
    const subFont = fontOf(subs[0]);
    drawer.classList.remove("measuring");
    torus.classList.add("is-hidden");
    hint.classList.add("is-hidden");

    const count = s.ch.length;
    const bx = new Float64Array(count), by = new Float64Array(count);
    fly(HIT + lastD * 15 + 40 + TRAVEL, (time, glyph) => {
      if (time < HIT) {
        for (let k = 0; k < count; k++) glyph(s.x[k], s.y[k], s.ch[k], s.tint[k], font);
      } else {
        // Compute the burst once per torus cell, then fan out to the studies.
        const b = clamp((time - HIT) / BLAST);
        const kick = Math.sin(b * Math.PI), fx = easeOut(b), fy = easeIn(b) * 0.6 + fx * 0.4;
        for (let k = 0; k < count; k++) {
          bx[k] = lerp(s.x[k], c.x[k], fx) + c.kickX[k] * kick;
          by[k] = lerp(s.y[k], c.y[k], fy) + c.kickY[k] * kick;
        }
        for (let i = 0; i < targets.ch.length; i++) {
          const k = i % count;
          const e = clamp((time - HIT - targets.delay[i]) / TRAVEL);
          const out = easeOut(e), smooth = ease(e);
          const x = lerp(bx[k], targets.x[i], (out + smooth) * 0.5) + Math.sin(e * Math.PI) * targets.sway[i];
          const y = lerp(by[k], targets.y[i], out * 0.7 + smooth * 0.3);
          const ch = e > 0.55 ? targets.ch[i] : e > 0 || b > c.change[k] ? c.ch[k] : "*";
          glyph(x, y, ch, e > 0.35 ? targets.tint[i] : s.tint[k], e > 0.55 ? subFont : font);
        }
      }
      blade(time, glyph);
    }, () => {
      paint(torus, c.frame);
      torus.classList.remove("is-hidden");
      hint.classList.remove("is-hidden");
      drawer.classList.remove("assembling");
      for (const art of subs) paused.delete(art);
    });
  }

  function close() {
    const pieces = glyphs(), s = glyphs();
    const frame = scenes.tokamak[Math.floor(performance.now() / 100) % scenes.tokamak.length];
    const subFont = fontOf(subs[0]), font = fontOf(torus);
    subs.forEach((art, d) => addCells(pieces, art, shown.get(art) || scenes[art.dataset.art][0], (lastD - d) * 30, 110));
    const heapStart = pieces.ch.length;
    addCells(pieces, torus, shown.get(torus) || frame, 0, 110);
    // The fixed canvas owns the outgoing drawings from here on.
    setOpen(false);
    torus.classList.add("is-hidden");
    addCells(s, torus, frame);
    fly(RETURN + lastD * 30 + 110, (time, glyph) => {
      for (let i = 0; i < pieces.ch.length; i++) {
        const k = i % s.ch.length;
        const e = clamp((time - pieces.delay[i]) / RETURN);
        const opacity = i < s.ch.length ? 1 : clamp((1 - e) / 0.45);
        if (!opacity) continue;
        const ee = ease(e), arc = Math.sin(e * Math.PI);
        glyph(lerp(pieces.x[i], s.x[k], ee) + arc * pieces.sway[i], lerp(pieces.y[i], s.y[k], ee) - arc * 24,
          e > 0.55 ? s.ch[k] : pieces.ch[i], e > 0.45 ? s.tint[k] : pieces.tint[i],
          e > 0.55 || i >= heapStart ? font : subFont, opacity);
      }
    }, () => {
      paint(torus, still.matches ? scenes.tokamak[0] : frame);
      torus.classList.remove("is-hidden");
      paused.delete(torus);
    });
  }

  function toggle() {
    if (finishFlight) return;
    const opening = drawer.hidden;
    if (!scenes || still.matches || document.hidden || !cardVisible) {
      if (!opening && scenes) paint(torus, scenes.tokamak[0]);
      paused.delete(torus);
      for (const art of subs) paused.delete(art);
      setOpen(opening);
      syncMotion();
      return;
    }
    paused.add(torus);
    for (const art of subs) paused.add(art);
    syncMotion();
    if (opening) open();
    else close();
  }

  // Replace the parser-time disclosure instead of stacking a second handler.
  for (const button of toggles) button.onclick = toggle;
})();
