// Small ASCII raymarcher for the projects page. Each scene is a signed distance
// function; surfaces are shaded with a character ramp. No dependencies.
const W = 40, H = 20; // characters; cells are drawn about twice as tall as wide
const RAMP = ".,:;-=+*oa#%@";
const { sin, cos, hypot, min, max, abs, PI } = Math;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = a => { const n = hypot(...a) || 1; return a.map(v => v / n); };
const sphere = (p, c, r) => hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r;
const capsule = (p, a, b, r) => {
  const pa = sub(p, a), ba = sub(b, a);
  const t = max(0, min(1, dot(pa, ba) / dot(ba, ba)));
  return hypot(pa[0] - ba[0] * t, pa[1] - ba[1] * t, pa[2] - ba[2] * t) - r;
};
const text = rows => rows.map(r => r.join("").trimEnd()).join("\n");

// Orthographic camera orbiting the origin; z is up.
function render(sdf, { yaw = 0.5, pitch = 0.5, span = 2.6, step = 0.8, paint, tint, w = W, h = H,
  sun, ramp = RAMP, shadow = false, contrast = 1, target = [0, 0, 0] } = {}) {
  const eye = [cos(pitch) * sin(yaw), -cos(pitch) * cos(yaw), sin(pitch)];
  const right = [cos(yaw), sin(yaw), 0];
  const up = [-sin(pitch) * sin(yaw), sin(pitch) * cos(yaw), cos(pitch)];
  // A light fixed to the camera by default; sun gives one fixed in the world instead.
  const light = sun ? unit(sun) : unit(eye.map((v, i) => v * 0.55 - right[i] * 0.5 + up[i] * 0.75));
  const rows = [], tints = [];
  for (let y = 0; y < h; y++) {
    const row = [], colors = [];
    for (let x = 0; x < w; x++) {
      // Cells are about twice as tall as wide, so the vertical span shrinks with h/w.
      const u = ((x + 0.5) / w * 2 - 1) * span, v = (1 - (y + 0.5) / h * 2) * span * (h * 2 / w);
      const at = t => eye.map((e, i) => target[i] + right[i] * u + up[i] * v + e * (span * 3 - t));
      let t = 0, d = 1;
      for (let i = 0; i < 240 && t < span * 6; i++) {
        d = sdf(at(t));
        if (d < span * 0.001) break;
        t += d * step;
      }
      if (d >= span * 0.001) { row.push(" "); colors.push(" "); continue; }
      const p = at(t), e = span * 0.002;
      const n = unit([0, 1, 2].map(i => {
        const a = [...p], b = [...p];
        a[i] += e; b[i] -= e;
        return sdf(a) - sdf(b);
      }));
      const special = paint && paint(p);
      let shine = max(0, dot(n, light));
      if (shadow && shine > 0) {
        // March toward the light; anything in the way puts this point in shadow.
        for (let s = span * 0.02, k = 0; k < 120 && s < span * 4; k++) {
          const d = sdf(p.map((c, i) => c + n[i] * span * 0.004 + light[i] * s));
          if (d < span * 0.0015) { shine = 0; break; }
          s += max(d, span * 0.006);
        }
      }
      const lum = min(0.999, (0.08 + 0.72 * shine + 0.2 * shine ** 12) ** contrast);
      colors.push(tint(p, lum, special));
      row.push(special || ramp[min(ramp.length - 1, Math.floor(lum * ramp.length))]);
    }
    rows.push(row);
    tints.push(colors);
  }
  // Two same-shaped strings: characters, and the color class of each character.
  return [text(rows), text(tints)];
}

// Physics Steeze: the simulator's tokamak blanket, cut open. Miller contour values
// are from mass-spinner/web-assets/marathon-blanket-dimensions.json.
function tokamak(phase = 0) {
  const R = 4.2, a = 1.2, kappa = 1.6, delta = Math.asin(0.25), thick = 0.8, gap = 0.62;
  const poly = Array.from({ length: 72 }, (_, i) => {
    const q = i / 72 * 2 * PI;
    return [R + a * cos(q + delta * sin(q)), kappa * a * sin(q)];
  });
  const section = (r, z) => {
    let best = Infinity, inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [ax, ay] = poly[j], [bx, by] = poly[i];
      const t = max(0, min(1, ((r - ax) * (bx - ax) + (z - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
      best = min(best, hypot(r - ax - t * (bx - ax), z - ay - t * (by - ay)));
      if ((ay > z) !== (by > z) && r < (bx - ax) * (z - ay) / (by - ay) + ax) inside = !inside;
    }
    return inside ? -best : best;
  };
  // The removed wedge faces -y, which is toward the camera.
  const wedge = p => -p[1] * sin(gap) - abs(p[0]) * cos(gap);
  const sdf = p => {
    const s = section(hypot(p[0], p[1]), p[2]);
    return max(s - thick, -s - 0.05, p[1] < 0 ? wedge(p) : -1);
  };
  const paint = p => {
    if (p[1] >= 0 || abs(wedge(p)) > 0.035) return null;
    const s = section(hypot(p[0], p[1]), p[2]);
    return s > 0.6 ? "#" : s > 0.25 ? "o" : "@";
  };
  // Cold shell a-d by brightness; hot cut layers e-g from outside in.
  const tint = (p, lum, layer) => layer ? { "#": "e", o: "f", "@": "g" }[layer]
    : lum < 0.22 ? "a" : lum < 0.42 ? "b" : lum < 0.68 ? "c" : "d";
  return render(sdf, { yaw: 0.16 + 0.5 * sin(2 * PI * phase), pitch: 0.62, span: 6.4, step: 0.7, paint, tint });
}

// Superconducting DFT: niobium's body-centred cubic unit cell.
function niobium(phase = 0) {
  const c = [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => [x, y, z])));
  const edges = c.flatMap((p, i) => c.slice(i + 1).filter(q => hypot(...sub(p, q)) === 2).map(q => [p, q]));
  return render(p => min(
    sphere(p, [0, 0, 0], 0.5),
    ...c.map(q => sphere(p, q, 0.36)),
    ...edges.map(([q, r]) => capsule(p, q, r, 0.1)),
  ), { yaw: 0.42 + phase * PI / 2, pitch: 0.36, span: 2.15, tint: (p, lum) =>
    // Center atom h-i, corner atoms j-k, bonds l.
    sphere(p, [0, 0, 0], 0.5) < 0.02 ? (lum < 0.3 ? "h" : "i")
      : c.some(q => sphere(p, q, 0.36) < 0.02) ? (lum < 0.3 ? "j" : "k") : "l" });
}

// One seamless loop: the tokamak sways so its cutaway stays visible; the cubic
// cell turns 90 degrees, after which it looks the same again.
const frames = (draw, count = 60) => Array.from({ length: count }, (_, i) => draw(i / count));

// Atom Planetarium's studies, drawn smaller for the drawer under its card.
const SUB = { w: 36, h: 14 };
const box = (p, c, hs) => {
  const q = sub(p, c).map((v, i) => abs(v) - hs[i]);
  return hypot(...q.map(v => max(v, 0))) + min(max(...q), 0);
};
const shell = lum => lum < 0.22 ? "a" : lum < 0.42 ? "b" : lum < 0.68 ? "c" : "d";

// Marathon centrifuge: a spinning drum with a helical plasma swirl painted on it.
function centrifuge(phase = 0) {
  const sdf = p => max(hypot(p[1], p[2]) - 0.95, abs(p[0]) - 2.3);
  const band = p => Math.atan2(p[2], p[1]) * 2 + p[0] * 2.2 + phase * 2 * PI;
  return render(sdf, { ...SUB, yaw: 0.35, pitch: 0.38, span: 2.6,
    tint: (p, lum) => abs(p[0]) > 2.28 ? "l" : sin(band(p)) > 0.55 ? (lum < 0.4 ? "j" : "k") : shell(lum) });
}

// Beam target: an ion source fires a deuteron beam into a lithium tritide disc;
// neutrons burst out of the spot where it hits.
function beamTarget(phase = 0) {
  const hit = [1.35, 0, 0];
  const bolt = 0.5 + 0.5 * sin(phase * 2 * PI); // the pulse in flight
  const pulseX = -1.9 + ((phase * 2) % 1) * 3.2;
  const burst = ((phase * 2) % 1); // neutrons fly out after each pulse lands
  const dirs = [[-0.6, 0.8, 0.2], [-0.3, -0.9, 0.3], [-0.8, 0.1, 0.6], [-0.5, 0.4, -0.8], [-0.7, -0.5, -0.5]];
  const neutrons = dirs.map(d => hit.map((h, i) => h + d[i] * (0.3 + burst * 1.3)));
  const sdf = p => min(
    box(p, [-2.35, 0, 0], [0.35, 0.4, 0.4]), // ion source
    capsule(p, [-2.0, 0, 0], [1.3, 0, 0], 0.1), // beam line
    sphere(p, [pulseX, 0, 0], 0.22), // the pulse
    max(hypot(p[1], p[2]) - 1.05, abs(p[0] - 1.45) - 0.08), // LiT disc
    max(hypot(p[1], p[2]) - 1.15, abs(p[0] - 1.65) - 0.12), // cooled backing
    ...neutrons.map(q => sphere(p, q, 0.11)));
  // The scene runs from x = -2.7 to 1.8; shift it so it sits centered and larger.
  const at = p => [p[0] - 0.45, p[1], p[2]];
  const view = { sdf: p => sdf(at(p)) };
  return render(view.sdf, { ...SUB, yaw: -0.38, pitch: 0.2, span: 2.25, step: 0.5,
    paint: q => { const p = at(q); return p[0] > -1.98 && p[0] < 1.3 && hypot(p[1], p[2]) < 0.13 && sphere(p, [pulseX, 0, 0], 0.25) > 0 ? "-" : null; },
    tint: (q, lum) => { const p = at(q); return p[0] < -1.98 ? "l"
      : sphere(p, [pulseX, 0, 0], 0.2) < 0 ? "d"
      : neutrons.some(q => sphere(p, q, 0.14) < 0) ? "c"
      : p[0] < 1.3 ? (lum < 0.4 ? "g" : "f")
      : p[0] < 1.54 ? (lum < 0.4 ? "f" : "e") : "l"; } });
}

// SMES: a superconducting coil, a thick wound ring, with current running around it.
function smes(phase = 0) {
  const sdf = p => {
    const r = hypot(p[0], p[1]);
    return max(abs(r - 1.2) - 0.4, abs(p[2]) - 0.35);
  };
  const current = p => ((((Math.atan2(p[1], p[0]) / (2 * PI) - phase) % 1) + 1) % 1) < 0.1;
  return render(sdf, { ...SUB, yaw: 0.2, pitch: 0.55, span: 2.0,
    // Turns of wire across the coil; the current pulse drawn bold.
    paint: p => current(p) ? "#" : sin(Math.atan2(p[1], p[0]) * 24) > 0.4 ? (abs(p[2]) > 0.33 ? "=" : "|") : null,
    tint: (p, lum) => {
      const a = Math.atan2(p[1], p[0]);
      // Windings: fine stripes; the current: a bright band sweeping round.
      const current = (((a / (2 * PI) - phase) % 1) + 1) % 1;
      if (current < 0.12) return "d";
      if (sin(a * 28) > 0.55) return "l";
      return lum < 0.4 ? "f" : "e";
    } });
}

// xLight FEL: an electron beam wiggling between alternating undulator magnets.
function xlight(phase = 0) {
  const n = 7, gap = 0.55;
  const magnets = p => {
    let d = Infinity;
    for (let i = 0; i < n; i++) for (const s of [-1, 1])
      d = min(d, box(p, [(i - (n - 1) / 2) * 0.62, 0, s * (gap + 0.32)], [0.24, 0.4, 0.2]));
    return d;
  };
  const path = Array.from({ length: 80 }, (_, i) => {
    const x = -2.4 + i / 79 * 4.8;
    return [x, 0, 0.26 * sin(x * PI / 0.62 - phase * 2 * PI)];
  });
  const beam = p => {
    let d = Infinity;
    for (let i = 1; i < path.length; i++) d = min(d, capsule(p, path[i - 1], path[i], 0.07));
    return d;
  };
  return render(p => min(magnets(p), beam(p)), { ...SUB, yaw: 0.12, pitch: 0.16, span: 2.6,
    tint: (p, lum) => abs(p[2]) < 0.38 ? "d"
      : (Math.round(p[0] / 0.62 + (n - 1) / 2) + (p[2] > 0)) % 2 ? (lum < 0.4 ? "j" : "k") : (lum < 0.4 ? "a" : "c") });
}

// Antares: a TRISO fuel particle with a wedge removed to show its layers.
function antares(phase = 0) {
  const layers = [[0.55, "g"], [0.85, "l"], [1.0, "b"], [1.25, "e"], [1.45, "c"]];
  // The removed octant (x > 0, y < 0, z > 0) faces the camera.
  return render(p => max(hypot(...p) - 1.5, min(p[0], -p[1], p[2])), { ...SUB,
    yaw: -0.75 + 0.35 * sin(phase * 2 * PI), pitch: 0.45, span: 2.0,
    paint: p => abs(min(p[0], -p[1], p[2])) < 0.03 ? "#" : null,
    tint: (p, lum, layer) => layer ? (layers.find(([r]) => hypot(...p) <= r + 0.02) || layers[4])[1] : shell(lum) });
}

// Beam-Driven Fusion: deuteron beam striking a rotating cylindrical drum target.
function beamFusion(phase = 0) {
  const pulseX = -2.0 + ((phase * 2) % 1) * 2.5;
  const burst = (phase * 2) % 1;
  const hit = [0.55, 0, 0];
  const dirs = [[-0.6, 0.75, 0.25], [-0.4, -0.8, 0.35], [-0.7, 0.2, -0.65], [-0.5, -0.4, -0.7]];
  const neutrons = dirs.map(d => hit.map((h, i) => h + d[i] * (0.25 + burst * 1.15)));
  const drum = p => max(hypot(p[0] - 1.35, p[1]) - 0.85, abs(p[2]) - 1.05);
  const sdf = p => min(
    capsule(p, [-2.1, 0, 0], [0.55, 0, 0], 0.1),
    sphere(p, [pulseX, 0, 0], 0.2),
    drum(p),
    ...neutrons.map(q => sphere(p, q, 0.11)));
  return render(sdf, { ...SUB, yaw: -0.35, pitch: 0.26, span: 2.25, step: 0.55,
    tint: (p, lum) => sphere(p, [pulseX, 0, 0], 0.22) < 0 ? "d"
      : neutrons.some(q => sphere(p, q, 0.13) < 0) ? "c"
      : p[0] < 0.52 ? (lum < 0.4 ? "g" : "f")
      : sin(Math.atan2(p[1], p[0] - 1.35) * 6 - phase * 2 * PI) > 0.55 ? (lum < 0.4 ? "f" : "e") : shell(lum) });
}

// Zenno Z01 Supertorquer: compact spacecraft frame with an HTS magnetorquer ring.
function zenno(phase = 0) {
  const ring = p => hypot(hypot(p[0], p[1]) - 1.15, p[2]) - 0.22;
  const hub = p => box(p, [0, 0, 0], [0.48, 0.48, 0.32]);
  const struts = p => min(capsule(p, [-1.1, 0, 0], [1.1, 0, 0], 0.08), capsule(p, [0, -1.1, 0], [0, 1.1, 0], 0.08));
  return render(p => min(ring(p), hub(p), struts(p)), { ...SUB,
    yaw: 0.4 + phase * PI, pitch: 0.52, span: 1.9,
    tint: (p, lum) => ring(p) < 0.02
      ? ((((Math.atan2(p[1], p[0]) / (2 * PI) - phase) % 1) + 1) % 1 < 0.18 ? "d" : lum < 0.45 ? "j" : "k")
      : hub(p) < 0.02 ? (lum < 0.4 ? "e" : "f") : "l" });
}

// Spinor MagFab SMES: three stacked modular REBCO pancake coils with circulating current.
function spinor(phase = 0) {
  const coil = (p, z0) => max(abs(hypot(p[0], p[1]) - 1.1) - 0.3, abs(p[2] - z0) - 0.16);
  const sdf = p => min(coil(p, -0.62), coil(p, 0), coil(p, 0.62));
  return render(sdf, { ...SUB, yaw: 0.25, pitch: 0.48, span: 2.0,
    tint: (p, lum) => {
      const a = Math.atan2(p[1], p[0]);
      const pulse = (((a / (2 * PI) - phase + (p[2] > 0.3 ? 0.33 : p[2] < -0.3 ? 0.66 : 0)) % 1) + 1) % 1;
      if (pulse < 0.14) return "d";
      return abs(p[2]) < 0.2 ? (lum < 0.4 ? "f" : "e") : shell(lum);
    } });
}

// Maritime Yinsen Tokamak: compact toroidal plasma enclosed by discrete D-shaped TF coils.
function maritime(phase = 0) {
  const R = 1.25;
  const plasmaRing = p => hypot(hypot(p[0], p[1]) - R, p[2] * 0.72) - 0.34;
  const coils = p => {
    const a = Math.atan2(p[1], p[0]);
    const k = Math.round(a / (PI / 4)) * (PI / 4);
    const ca = cos(k), sa = sin(k);
    const u = p[0] * ca + p[1] * sa - R;
    const v = -p[0] * sa + p[1] * ca;
    return max(abs(hypot(u, p[2] * 0.72) - 0.62) - 0.1, abs(v) - 0.08);
  };
  return render(p => min(plasmaRing(p), coils(p)), { ...SUB,
    yaw: 0.35 + phase * PI / 2, pitch: 0.56, span: 2.35, step: 0.65,
    tint: (p, lum) => plasmaRing(p) < 0.02 ? (lum < 0.4 ? "f" : "g") : shell(lum) });
}

// Uranium from Seawater: ocean waves over suspended sorbent fibers capturing golden ions.
function seawater(phase = 0) {
  const th = phase * 2 * PI;
  const rows = [], colors = [];
  for (let y = 0; y < SUB.h; y++) {
    const row = [], tints = [];
    for (let x = 0; x < SUB.w; x++) {
      const wave = 2.6 + 1.05 * sin(x * 0.34 - th);
      let g = " ", t = " ";
      if (abs(y - wave) < 0.75) {
        g = sin(x * 0.34 - th) > 0.2 ? "~" : "-";
        t = sin(x * 0.34 - th) > 0.4 ? "d" : "c";
      } else if (y > wave) {
        const onFiber = [4, 11, 18, 25, 32].some(cx => abs(x - (cx + sin(y * 0.55 - th + cx) * 0.8)) < 0.65);
        const bead = [4, 11, 18, 25, 32].some((cx, idx) =>
          abs(x - (cx + sin(y * 0.55 - th + cx) * 0.8)) < 0.7 && y === 5 + ((idx * 3 + Math.floor(phase * 6)) % 7));
        if (bead) {
          g = "o"; t = "e";
        } else if (onFiber) {
          g = "|"; t = "k";
        } else if ((x + y) % 5 === 0) {
          g = "."; t = "a";
        } else {
          g = (x + y * 2) % 7 === 0 ? ":" : " ";
          t = g === " " ? " " : "b";
        }
      }
      row.push(g);
      tints.push(t);
    }
    rows.push(row);
    colors.push(tints);
  }
  return [text(rows), text(colors)];
}

// A triangular vortex lattice seen from above. Trace the circulating currents.
function vortices(phase = 0) {
  const cores = [[0, 0]];
  for (let i = 0; i < 6; i++) cores.push([1.5 * cos(i * PI / 3), 1.5 * sin(i * PI / 3)]);
  const rows = [], colors = [];
  for (let y = 0; y < H; y++) {
    const row = [], tints = [];
    for (let x = 0; x < W; x++) {
      let glyph = " ", tint = " ";
      for (const [cx, cy] of cores) {
        const dx = (x + 0.5 - W / 2) * 0.115 - cx, dy = (y + 0.5 - H / 2) * 0.23 - cy;
        const r = hypot(dx, dy);
        if (r > 0.69) continue;
        const angle = Math.atan2(dy, dx) - phase * 2 * PI;
        const intensity = (1 + cos(2 * angle - 5 * r)) / 2;
        glyph = r < 0.17 ? "@" : " .:-=+*o"[Math.floor(7 * intensity)];
        tint = glyph === " " ? " " : r < 0.17 ? "i" : intensity > 0.6 ? "k" : "l";
        break;
      }
      row.push(glyph);
      tints.push(tint);
    }
    rows.push(row);
    colors.push(tints);
  }
  return [text(rows), text(colors)];
}

// Axial view into a stack of circular windings.
function solenoid(phase = 0) {
  return render(([x, y, z]) => {
    const turn = max(-4, min(4, Math.round(x / 0.32)));
    return hypot(x - turn * 0.32, hypot(y, z) - 1) - 0.15;
  }, { yaw: 0.78 + 0.48 * sin(2 * PI * phase), pitch: 0.44, span: 2,
    tint: (p, lum) => lum < 0.3 ? "h" : lum < 0.65 ? "j" : "k" });
}

// Axial cross-section of a spinning plasma centrifuge: central cathode, inner
// fast-rotating light plasma, an m = 5 Kelvin-Helmholtz shear wave, and an
// outer anode wall with diagnostic probe ports.
function plasma(phase = 0) {
  const th = phase * 2 * PI;
  const m = 5;
  const rows = [], colors = [];
  for (let y = 0; y < H; y++) {
    const row = [], tints = [];
    for (let x = 0; x < W; x++) {
      const dx = (x + 0.5 - W / 2) / (W / 2) * 1.12;
      const dy = (y + 0.5 - H / 2) / (H / 2) * 1.12;
      const r = hypot(dx, dy);
      const a = Math.atan2(dy, dx);
      let g = " ", t = " ";
      const probe = r >= 1.02 && r <= 1.11 && (abs(dy) < 0.08 || abs(dx) < 0.08);
      if (probe) {
        g = abs(dy) < 0.08 ? "-" : "|";
        t = "l";
      } else if (r > 1.03) {
        // outside chamber
      } else if (r > 0.935) {
        const seg = abs(sin(a * 16));
        g = seg > 0.55 ? "#" : seg > 0.2 ? "=" : ":";
        t = "l";
      } else if (r < 0.17) {
        g = r < 0.09 ? "@" : "%";
        t = r < 0.09 ? "d" : "e";
      } else {
        const w = m * a - th;
        const skew = w + 0.52 * sin(w);
        const rSep = 0.65 + 0.11 * sin(skew);
        const dRda = 0.11 * cos(skew) * (1 + 0.52 * cos(w)) * m;
        const distSep = abs(r - rSep) / hypot(1, dRda / max(r, 0.2));
        if (distSep < 0.056) {
          const crest = (1 + cos(skew)) / 2;
          g = distSep < 0.025 ? "@" : crest > 0.55 ? "#" : "*";
          t = crest > 0.65 ? "g" : crest > 0.32 ? "f" : "e";
        } else if (r < rSep) {
          const spiral = sin(3 * a - 9.5 * r - 2 * th);
          const v = (1 + spiral) / 2;
          const hotCore = r < 0.27;
          g = hotCore ? (v > 0.45 ? "*" : "+") : " .:-=+*o"[Math.floor(v * 7.5)];
          t = hotCore ? (v > 0.5 ? "e" : "h") : (v > 0.72 ? "d" : v > 0.4 ? "c" : "b");
        } else {
          const drift = (1 + sin(m * a + 11 * r - th)) / 2;
          g = " .,:;+="[Math.floor(drift * 6.5)];
          t = drift > 0.62 ? "k" : drift > 0.3 ? "j" : "a";
        }
      }
      row.push(g);
      tints.push(t);
    }
    rows.push(row);
    colors.push(tints);
  }
  return [text(rows), text(colors)];
}

// Poloidal (R, Z) cross-section of a tokamak transmutation blanket: central solenoid,
// Shafranov-shifted D-T plasma core, gold/mercury (n,2n) multiplier channel, outer FLiBe
// breeding blanket, upper/lower divertor cassettes, and an outboard equatorial port duct
// showing fast neutron streaming and (n,2n) neutron multiplication cascades.
function transmutation(phase = 0) {
  const R0 = 4.2, a = 1.18, kappa = 1.55, delta = Math.asin(0.25);
  const poly = Array.from({ length: 64 }, (_, i) => {
    const q = i / 64 * 2 * PI;
    return [R0 + a * cos(q + delta * sin(q)), kappa * a * sin(q)];
  });
  const distLCFS = (r, z) => {
    let best = Infinity, inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [ax, ay] = poly[j], [bx, by] = poly[i];
      const t = max(0, min(1, ((r - ax) * (bx - ax) + (z - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
      best = min(best, hypot(r - ax - t * (bx - ax), z - ay - t * (by - ay)));
      if ((ay > z) !== (by > z) && r < (bx - ax) * (z - ay) / (by - ay) + ax) inside = !inside;
    }
    return inside ? -best : best;
  };
  const coreR = 4.55, coreZ = 0.0;
  const angles = [0.0, 0.72, -0.72, 1.52, -1.52, 2.55, -2.55];
  const tracks = angles.flatMap((ang, k) => {
    const u = (phase + k / angles.length) % 1;
    const dr = cos(ang), dz = sin(ang);
    let tHit = 1.25;
    for (let s = 0.4; s < 2.8; s += 0.06) {
      if (distLCFS(coreR + dr * s, coreZ + dz * s) >= 0.16) { tHit = s; break; }
    }
    if (k === 0) {
      const sNow = 0.25 + u * 2.55;
      return [[coreR + dr * sNow, coreZ + dz * sNow, "n"]];
    }
    if (u < 0.46) {
      const sNow = 0.2 + (u / 0.46) * tHit;
      return [[coreR + dr * sNow, coreZ + dz * sNow, "n"]];
    }
    const hr = coreR + dr * tHit, hz = coreZ + dz * tHit;
    const v = (u - 0.46) / 0.54;
    const pts = v < 0.18 ? [[hr, hz, "split"]] : [];
    for (const da of [-0.42, 0.42]) {
      const s2 = v * 0.92;
      pts.push([hr + cos(ang + da) * s2, hz + sin(ang + da) * s2, v > 0.76 ? "tbr" : "n2"]);
    }
    return pts;
  });
  const rows = [], colors = [];
  for (let y = 0; y < H; y++) {
    const row = [], tints = [];
    const z = (1 - (y + 0.5) / H * 2) * 2.95;
    for (let x = 0; x < W; x++) {
      const r = 1.95 + (x + 0.5) / W * 4.95;
      const s = distLCFS(r, z);
      const flibeMax = r < R0 ? 0.80 : 1.05;
      const inPort = r > 4.8 && abs(z) < 0.34;
      const inDiv = abs(z) > 1.88 && s >= -0.02 && s < flibeMax;
      let g = " ", t = " ";
      if (r < 2.22 && abs(z) < 2.45) {
        g = x % 2 === 0 ? "|" : ":";
        t = "l";
      } else if (inPort && s >= 0 && s < flibeMax + 0.14) {
        if (abs(z) > 0.24) { g = "="; t = "l"; }
      } else if (inDiv) {
        g = s < 0.25 ? "#" : "+";
        t = s < 0.25 ? "f" : "l";
      } else if (s < 0) {
        const rc = hypot((r - coreR) / 0.95, z / 1.45);
        const pulse = 0.5 + 0.5 * sin(phase * 2 * PI - rc * 5.0);
        g = rc < 0.24 ? "@" : rc < 0.55 ? (pulse > 0.5 ? "*" : "+") : ".";
        t = rc < 0.24 ? "g" : rc < 0.55 ? (pulse > 0.5 ? "g" : "f") : "j";
      } else if (s < 0.32) {
        g = s < 0.16 ? "#" : "o";
        t = "e";
      } else if (s < flibeMax) {
        g = s < 0.65 ? ":" : ".";
        t = s < 0.65 ? "b" : "a";
      } else if (s < flibeMax + 0.13) {
        g = "=";
        t = "l";
      }
      for (const [nr, nz, kind] of tracks) {
        if (hypot((r - nr) / 0.14, (z - nz) / 0.22) < 1.05) {
          g = kind === "split" ? "X" : kind === "n" ? "*" : kind === "tbr" ? "+" : "o";
          t = kind === "split" ? "e" : kind === "n" ? "d" : kind === "tbr" ? "k" : "c";
          break;
        }
      }
      row.push(g);
      tints.push(t);
    }
    rows.push(row);
    colors.push(tints);
  }
  return [text(rows), text(colors)];
}

// Superconducting MHD: expanding Faraday duct with flowing plasma and racetrack coils.
function mhd(phase = 0) {
  const rows = [], colors = [];
  for (let y = 0; y < H; y++) {
    const row = [], tints = [];
    const yn = (y + 0.5) / H * 2 - 1;
    for (let x = 0; x < W; x++) {
      const xn = (x + 0.5) / W;
      const halfDuct = 0.22 + 0.20 * xn;
      const inX = xn >= 0.08 && xn <= 0.92;
      const absY = abs(yn);
      let g = " ", t = " ";
      if (inX && absY >= halfDuct + 0.16 && absY <= halfDuct + 0.34) {
        // Top and bottom superconducting racetrack magnet coils.
        const edge = xn < 0.14 || xn > 0.86 || absY < halfDuct + 0.21 || absY > halfDuct + 0.29;
        g = edge ? "#" : "=";
        t = edge ? "d" : "c";
      } else if (inX && absY >= halfDuct && absY < halfDuct + 0.12) {
        // Segmented electrode walls along the duct.
        const seg = x % 4 !== 0;
        g = seg ? "=" : "|";
        t = seg ? "l" : "j";
      } else if (inX && absY < halfDuct) {
        // Hot conducting plasma flowing left-to-right, cooling along x.
        const flow = (xn * 4.5 - phase * 2 + 10) % 1;
        const streak = sin((xn * 16 - phase * 2 * PI * 2) + absY * 5);
        const core = 1 - absY / halfDuct;
        const hot = (1 - xn * 0.65) * core;
        const jPulse = abs(((yn + halfDuct) / (2 * halfDuct) - phase + 1) % 1 - 0.5) < 0.08 && x % 6 === 2;
        if (jPulse) {
          g = "|";
          t = "i";
        } else if (hot > 0.52 && streak > -0.2) {
          g = flow < 0.35 ? "@" : "*";
          t = "g";
        } else if (hot > 0.26) {
          g = streak > 0 ? "+" : "-";
          t = "f";
        } else {
          g = streak > 0.1 ? "." : ":";
          t = "e";
        }
      }
      row.push(g);
      tints.push(t);
    }
    rows.push(row);
    colors.push(tints);
  }
  return [text(rows), text(colors)];
}

const scenes = { tokamak, plasma, transmutation, mhd, niobium, vortices, solenoid, centrifuge, beamTarget, smes, xlight, antares, beamFusion, zenno, spinor, maritime, seawater };

// Newlines become entities: a blank line would end the HTML block in Markdown.
const escape = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "&#10;");

// Wrap each run of same-colored characters in <i class="c-x">.
function html([chars, tints]) {
  let out = "";
  for (let i = 0, j; i < chars.length; i = j) {
    for (j = i + 1; j < chars.length && tints[j] === tints[i];) j++;
    const run = escape(chars.slice(i, j));
    out += /[a-z]/.test(tints[i]) ? `<i class="c-${tints[i]}">${run}</i>` : run;
  }
  return out;
}

module.exports = { scenes, html, frames, render, box };
