(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const arts = [...document.querySelectorAll(".project-art[data-art]")];
  const visible = new Set();
  const paused = new Set(); // arts the drawer animation is drawing by hand
  const shown = new Map(); // the frame each art is showing
  let scenes = null;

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
        if (frames && !paused.has(art)) paint(art, frames[tick % frames.length]);
      }
    }
    updateMotion();
  };
  function updateMotion() {
    if (still.matches || !visible.size) {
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
  const observer = new IntersectionObserver(entries => {
    entries.forEach(e => e.isIntersecting ? visible.add(e.target) : visible.delete(e.target));
    updateMotion();
  });
  arts.forEach(art => observer.observe(art));
  still.addEventListener("change", updateMotion);

  // ---- The drawer: the torus is crushed, then its pieces flow into the studies. ----

  const card = document.querySelector(".has-drawer");
  if (!card) return;
  const drawer = card.querySelector(".project-drawer");
  const toggles = [...card.querySelectorAll("[aria-controls]")];
  const torus = card.querySelector(".art-toggle .project-art");
  const subs = [...drawer.querySelectorAll(".project-art")];
  const RUBBLE = "_.,-~=:;";
  const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  const clamp = t => Math.max(0, Math.min(1, t));
  const lerp = (a, b, t) => a + (b - a) * t;
  let state = "closed";

  const setOpen = open => {
    drawer.hidden = !open;
    toggles.forEach(t => t.setAttribute("aria-expanded", String(open)));
    card.classList.toggle("is-open", open);
  };
  setOpen(false); // the drawer is open in the HTML so it still works without JavaScript

  // Every drawn character of an art, in page coordinates.
  const cells = (art, frame) => {
    const r = art.getBoundingClientRect();
    const lines = frame[0].split("\n"), tints = frame[1].split("\n");
    const small = art.classList.contains("sub-art"); // sizes match lib/ascii-art.js
    const cw = r.width / (small ? 36 : 40), lh = r.height / (small ? 14 : 20);
    const out = [];
    lines.forEach((line, y) => [...line].forEach((ch, x) => {
      if (ch !== " ") out.push({ x: r.left + scrollX + x * cw, y: r.top + scrollY + y * lh, ch, t: tints[y][x] || " " });
    }));
    return { out, r, cw, lh };
  };

  // Where each torus piece lands when crushed: flattened onto the floor of its box.
  const crushed = (src, i, box) => {
    const cx = box.r.left + scrollX + box.r.width / 2, floor = box.r.top + scrollY + box.r.height * 0.82;
    return {
      x: cx + (src.x - cx) * (1.05 + 0.15 * hash(i)),
      y: floor - box.lh * Math.floor(hash(i + 7) * 3),
      ch: RUBBLE[Math.floor(hash(i + 3) * RUBBLE.length)],
    };
  };

  // The crushed torus as a still frame, so it can sit in its box while the drawer is open.
  const crushedFrame = (sources, box) => {
    const grid = Array.from({ length: 20 }, () => Array(40).fill(" "));
    const tint = Array.from({ length: 20 }, () => Array(40).fill(" "));
    sources.forEach((s, i) => {
      const c = crushed(s, i, box);
      const x = Math.round((c.x - box.r.left - scrollX) / box.cw), y = Math.round((c.y - box.r.top - scrollY) / box.lh);
      if (x >= 0 && x < 40 && y >= 0 && y < 20) { grid[y][x] = c.ch; tint[y][x] = s.t; }
    });
    const text = g => g.map(r => r.join("").trimEnd()).join("\n");
    return [text(grid), text(tint)];
  };

  // Colors of the tint classes, read once from the stylesheet.
  const colors = {};
  const color = t => {
    if (!(t in colors)) {
      const probe = document.createElement("i");
      probe.className = `c-${t}`;
      torus.append(probe);
      colors[t] = getComputedStyle(probe).color;
      probe.remove();
    }
    return colors[t];
  };

  // Run a flight on one canvas over the viewport; step(i, t) gives particle i's {x, y, ch, t, o}.
  const fly = (count, duration, step) => new Promise(done => {
    const canvas = document.createElement("canvas");
    canvas.className = "art-flight";
    canvas.setAttribute("aria-hidden", "true");
    const dpr = devicePixelRatio || 1;
    const size = () => {
      canvas.width = innerWidth * dpr;
      canvas.height = innerHeight * dpr;
    };
    size();
    document.body.append(canvas);
    const ctx = canvas.getContext("2d");
    const font = `${getComputedStyle(torus).fontSize} ${getComputedStyle(torus).fontFamily}`;
    const start = performance.now();
    let flightFrame;
    const finish = () => {
      cancelAnimationFrame(flightFrame);
      still.removeEventListener("change", stopForStill);
      done(canvas);
    };
    const stopForStill = () => { if (still.matches) finish(); };
    still.addEventListener("change", stopForStill);
    const frame = now => {
      const time = Math.min(duration, now - start);
      if (canvas.width !== innerWidth * dpr) size();
      ctx.setTransform(dpr, 0, 0, dpr, -scrollX * dpr, -scrollY * dpr);
      ctx.clearRect(scrollX, scrollY, innerWidth, innerHeight);
      ctx.textBaseline = "top";
      let fill = "", alpha = 1;
      for (let i = 0; i < count; i++) {
        const p = step(i, time);
        const o = p.o ?? 1;
        if (o <= 0) continue;
        const c = color(p.t);
        if (c !== fill) ctx.fillStyle = fill = c;
        if (o !== alpha) ctx.globalAlpha = alpha = o;
        const f = p.font || font;
        if (f !== ctx.font) ctx.font = f;
        ctx.fillText(p.ch, p.x, p.y);
      }
      if (time < duration) flightFrame = requestAnimationFrame(frame);
      else finish();
    };
    flightFrame = requestAnimationFrame(frame);
  });

  // The hint's words reform into a dagger, which stabs into the torus.
  const hint = card.querySelector(".drawer-hint");
  const DAGGER = [
    ["          _      ", "          e      "],
    ["<=========|=|===o", "ddddddddddeeeeeef"],
    ["          ~      ", "          e      "],
  ];
  const easeOut = t => 1 - (1 - t) ** 3;
  const easeIn = t => t * t * t;
  const FORM = 260, STAB = 150, BLAST = 300, TRAVEL = 440; // ms
  const POUR = 0; // pieces start pouring the instant the blade lands

  // Pick the frame the torus would be showing right now, so hand-offs don't jump.
  const liveTorus = () => scenes.tokamak[Math.floor(performance.now() / 100) % scenes.tokamak.length];

  async function open() {
    if (still.matches || !scenes) { state = "open"; return setOpen(true); }
    state = "moving";
    paused.add(torus);
    const box = cells(torus, shown.get(torus) || liveTorus());
    const sources = box.out;

    // The words "like what?", one particle per letter, and the dagger they become.
    const hr = hint.getBoundingClientRect();
    const words = hint.textContent.replace(/\s*\S$/, "");
    const hintFont = `${getComputedStyle(hint).fontSize} ${getComputedStyle(torus).fontFamily}`;
    const hw = hr.width / hint.textContent.length;
    const letters = [...words].map((ch, k) => ({ x: hr.left + scrollX + k * hw, y: hr.top + scrollY, ch }));
    const dw = hw * 0.95, dh = hr.height * 0.55;
    const blade = [];
    DAGGER.forEach(([row, tint], y) => [...row].forEach((ch, x) => {
      if (ch !== " ") blade.push({ x: hr.left + scrollX + x * dw, y: hr.top + scrollY + (y - 1) * dh, ch, t: tint[x] });
    }));
    // Slide the dagger left until its tip sits in the torus's right ring.
    const impact = { x: box.r.left + scrollX + box.r.width * 0.72, y: box.r.top + scrollY + box.r.height * 0.45 };
    const stabX = impact.x - (hr.left + scrollX);
    const stabY = impact.y - (hr.top + scrollY);
    const HIT = FORM + STAB;

    setOpen(true);
    drawer.classList.add("assembling");
    const targets = subs.flatMap((art, d) => {
      const frame = scenes[art.dataset.art][0];
      paint(art, frame);
      paused.add(art);
      return cells(art, frame).out.map(c => ({ ...c, d }));
    });
    torus.classList.add("is-hidden");
    hint.classList.add("is-hidden");

    const lastD = Math.max(0, subs.length - 1);
    const n = Math.max(sources.length, targets.length);
    const layer = await fly(n + blade.length, HIT + POUR + lastD * 15 + 40 + TRAVEL, (i, time) => {
      if (i >= n) {
        const k = i - n, b = blade[k], from = letters[k % letters.length];
        const f = easeOut(clamp(time / FORM));
        const stab = easeIn(clamp((time - FORM) / STAB));
        const jolt = time > HIT && time < HIT + 120 ? Math.sin((time - HIT) * 0.5) * 3 : 0;
        return {
          x: lerp(from.x, b.x, f) + stab * stabX + jolt,
          y: lerp(from.y, b.y, f) + stab * stabY,
          ch: f > 0.5 || k >= letters.length ? b.ch : from.ch,
          t: f > 0.5 ? b.t : "e",
          o: (k >= letters.length ? f : 1) * (1 - clamp((time - HIT - 80) / 220)),
          font: hintFont,
        };
      }
      const k = i % sources.length, s = sources[k], c = crushed(s, k, box);
      const tgt = i < targets.length ? targets[i] : null;
      // The torus holds still until the blade lands, then bursts out from the wound and falls in a heap.
      const b = clamp((time - HIT) / BLAST);
      const dx = s.x - impact.x, dy = s.y - impact.y, dist = Math.hypot(dx, dy) || 1;
      const kick = Math.sin(b * Math.PI) * 26 * (0.5 + hash(k + 5)) * Math.min(1, 60 / dist + 0.4);
      const bx = lerp(s.x, c.x, easeOut(b)) + dx / dist * kick;
      const by = lerp(s.y, c.y, easeIn(b) * 0.6 + easeOut(b) * 0.4) + dy / dist * kick;
      const bch = time < HIT ? s.ch : b > 0.12 + hash(k) * 0.3 ? c.ch : "*";
      if (!tgt) return { x: bx, y: by, ch: bch, t: s.t, o: 1 - clamp((time - HIT - BLAST) / 200) };
      // Pour: as soon as each piece lands it streams down to its place in the grid.
      const e = clamp((time - HIT - POUR - tgt.d * 15 - hash(i) * 40) / TRAVEL);
      const ey = easeOut(e) * 0.7 + ease(e) * 0.3, ex = easeOut(e) * 0.5 + ease(e) * 0.5;
      const sway = Math.sin(e * Math.PI) * (hash(i + 11) - 0.5) * 60;
      return {
        x: lerp(bx, tgt.x, ex) + sway,
        y: lerp(by, tgt.y, ey),
        ch: e > 0.55 ? tgt.ch : e > 0 ? c.ch : bch,
        t: e > 0.35 ? tgt.t : s.t,
      };
    });

    paint(torus, crushedFrame(sources, box));
    torus.classList.remove("is-hidden");
    hint.classList.remove("is-hidden");
    drawer.classList.remove("assembling");
    subs.forEach(art => paused.delete(art));
    layer.remove();
    state = "open";
  }

  // Closing is one motion: every piece flies straight from its drawing back into the torus.
  const RETURN = 760;
  async function close() {
    if (still.matches || !scenes) { state = "closed"; paused.delete(torus); return setOpen(false); }
    state = "moving";
    const heap = cells(torus, shown.get(torus) || liveTorus()).out;
    const frame = liveTorus();
    const box = cells(torus, frame);
    const sources = box.out;
    const pieces = subs.flatMap((art, d) => cells(art, shown.get(art) || scenes[art.dataset.art][0]).out.map(c => ({ ...c, d })));
    drawer.classList.add("assembling", "leaving");
    torus.classList.add("is-hidden");

    const lastD = Math.max(0, subs.length - 1);
    const n = Math.max(sources.length, pieces.length, heap.length);
    const span = RETURN + lastD * 30 + 110;
    const layer = await fly(n, span, (i, time) => {
      const k = i % sources.length, s = sources[k];
      const from = i < pieces.length ? pieces[i] : i < pieces.length + heap.length ? heap[i - pieces.length] : null;
      if (!from) return { x: s.x, y: s.y, ch: s.ch, t: s.t, o: clamp((time - span * 0.5) / (span * 0.5)) };
      const e = clamp((time - (lastD - (from.d ?? lastD)) * 30 - hash(i) * 110) / RETURN);
      const ee = ease(e);
      const duplicate = i >= sources.length;
      return {
        x: lerp(from.x, s.x, ee) + Math.sin(e * Math.PI) * (hash(i + 11) - 0.5) * 60,
        y: lerp(from.y, s.y, ee) - Math.sin(e * Math.PI) * 24,
        ch: e > 0.55 ? s.ch : from.ch,
        t: e > 0.45 ? s.t : from.t,
        o: duplicate ? 1 - clamp((e - 0.55) / 0.45) : 1,
      };
    });

    paint(torus, liveTorus());
    torus.classList.remove("is-hidden");
    drawer.classList.remove("assembling", "leaving");
    setOpen(false);
    paused.delete(torus);
    layer.remove();
    state = "closed";
  }

  toggles.forEach(t => t.addEventListener("click", () => {
    if (state === "closed") open();
    else if (state === "open") close();
  }));
})();
