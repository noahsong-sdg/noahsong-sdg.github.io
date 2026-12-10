// Drawings after Étienne-Louis Boullée, in ASCII.
//
// Section drawings are flat elevations, so they are drawn in 2D: each cell asks
// a function what is at that point (a character and a color class). The obelisk
// avenue is a 3D render with cast shadows, made with the site's raymarcher.
const { render } = require("./ascii-art");
const { hypot, abs, sin, cos, atan2, floor, round, min, max, PI } = Math;

const hash = (x, y) => { const v = sin(x * 127.1 + y * 311.7) * 43758.5453; return v - floor(v); };

// Draw a w×h grid over x in [x0, x1], y in [y0, y1] (y up). Cells are twice as
// tall as wide, so h should be about w * (height / width) / 2.
function draw2d(w, h, [x0, x1, y0, y1], at) {
  const chars = [], tints = [];
  for (let r = 0; r < h; r++) {
    let line = "", tint = "";
    for (let c = 0; c < w; c++) {
      const x = x0 + (c + 0.5) / w * (x1 - x0), y = y1 - (r + 0.5) / h * (y1 - y0);
      const [ch, t] = at(x, y, c, r) || [" ", " "];
      line += ch; tint += t;
    }
    const end = line.trimEnd().length;
    chars.push(line.slice(0, end)); tints.push(tint.slice(0, end));
  }
  return [chars.join("\n"), tints.join("\n")];
}

// Courses of stone: offset bricks.
const masonry = (c, r, t = "b") => {
  const joint = (r % 2 ? c + 3 : c) % 6 === 0;
  return [joint ? "|" : r % 2 ? "_" : "_", t];
};

// A row of poplars, drawn as close vertical strokes with uneven tops.
const trees = (x, y, base, height, c) => {
  const top = base + height * (0.75 + 0.25 * hash(c, 3));
  if (y < base || y > top) return null;
  return [y > top - 0.012 ? "^" : c % 2 ? "!" : "|", "g"];
};

// ---- Cenotaph for Newton -------------------------------------------------------

// A stroke that follows a line running at angle t (radians, y up): - / | \
const stroke = t => {
  const u = ((t % PI) + PI) % PI;
  return u < PI / 8 || u > 7 * PI / 8 ? "-" : u < 3 * PI / 8 ? "/" : u < 5 * PI / 8 ? "|" : "\\";
};

// The building in section, after Boullée's day and night sections: a hollow
// sphere set into a two-stepped drum, cypresses planted along both terraces,
// vaulted galleries in the drum, and a sunken path running down to a door at
// the bottom of the sphere. effect is "day" (an armillary sphere hung at the
// center, its light raying out) or "night" (the shell pierced with stars).
function newtonSection(effect = "night", phase = 0, w = 260, h = 70) {
  const C = [0, 0.66], R = 0.6, T = 0.06;   // sphere center, inner radius, shell thickness
  const cx = 3.1 / w, cy = 1.33 / h;        // one cell, in drawing units
  const sun = [-0.6, 0.8];                  // light from the upper left
  return draw2d(w, h, [-1.55, 1.55, 0, 1.33], (x, y, c, r) => {
    const dx = x - C[0], dy = y - C[1], d = hypot(dx, dy), a = atan2(dy, dx);
    const ax = abs(x);

    // Ground, with a trench dipping down to the door.
    const trench = ax < 0.22 ? 0.035 * (1 - ax / 0.22) : 0;
    if (y < 0.015 - trench && y > -trench - cy) return ["_", "l"];
    if (y < 0.015) return [ax < 0.22 && hash(c, r) < 0.25 ? "." : " ", "a"];

    // Inside the sphere.
    if (d < R) {
      if (effect === "night") {
        const hh = hash(c, r), hue = hash(r, c);
        const cool = hue < 0.36 ? "h" : hue < 0.56 ? "k" : hue < 0.66 ? "m" : "d";
        // One bright star high on the left, as in the drawing, with a cross of light.
        const sx = dx + 0.26, sy = dy - 0.3;
        if (abs(sx) < cx * 0.6 && abs(sy) < cy * 0.6) return ["@", "d"];
        if ((abs(sx) < cx * 0.6 && abs(sy) < cy * 2.6) || (abs(sy) < cy * 0.6 && abs(sx) < cx * 3.6)) return [abs(sx) < cx ? "|" : "-", "c"];
        // Stars thicken toward the top of the dome.
        const dense = 0.02 + 0.03 * max(0, dy / R);
        if (hh > 1 - dense * 0.25) return ["*", cool];
        if (hh > 1 - dense) return [".", hue < 0.4 ? "k" : "c"];
        if (hh > 1 - dense * 1.4 && d > 0.15) return ["'", "b"];
        // A faint band of nebula across the dome.
        const band = abs(dx * 0.45 + dy * 0.9 - 0.05);
        if (band < 0.08 && hash(c * 3, r) < 0.3 - band * 3) return [":", hue < 0.4 ? "m" : "k"];
        if (hash(c + 7, r) > 0.996 && sin(phase * 2 * PI + hh * 40) > 0) return ["o", "d"];
        // A little lamplight on the floor at the door.
        if (dy < -R + 0.06 && ax < 0.1 && hh < 0.5) return [".", "c"];
        return [" ", " "];
      }
      // Day: the armillary sphere and its light.
      const spin = phase * 2 * PI;
      if (c === floor(w / 2) && dy > 0.12) return ["|", "c"]; // the cord it hangs from
      const ring = (rx, ry, tilt) => {
        const u = dx * cos(tilt) + dy * sin(tilt), v = -dx * sin(tilt) + dy * cos(tilt);
        const e = hypot(u / rx, v / ry);
        // Distance to the ellipse, roughly: how far off, over how fast e changes.
        const grad = hypot(u / (rx * rx), v / (ry * ry)) / max(e, 1e-6);
        if (abs(e - 1) / grad > cy * 0.5) return null;
        // The ring's tangent at this point, for the stroke.
        return stroke(atan2(u * ry / rx, -v * rx / ry) + tilt);
      };
      // Outer ring, a tilted equator and a meridian that turns with the phase.
      const rings = [[0.12, 0.12, 0], [0.13, 0.034, 0.4], [0.03 + 0.09 * abs(cos(spin)), 0.12, 0.4]];
      for (const [rx, ry, tilt] of rings) { const ch = ring(rx, ry, tilt); if (ch) return [ch, "e"]; }
      if (d < cx * 1.2) return ["@", "h"];
      if (d < 0.12) return [" ", " "];
      const glow = 1 - d / R;
      // Thin rays running straight out from the sphere, brightest near it.
      const k = round(a / (PI / 12)) * (PI / 12);             // the nearest of 24 rays
      const off = d * abs(sin(a - k));                         // distance from it
      if (off < cx * 0.55 && hash(c, r) > (1 - glow) * 0.55) return [stroke(k), glow > 0.6 ? "h" : glow > 0.35 ? "d" : "c"];
      // A soft haze between the rays, thinning toward the shell.
      return [hash(c, r) < glow * glow * 0.5 ? "." : " ", hash(r, c) < 0.32 ? "k" : "c"];
    }

    // The shell: shaded by the light, with joints running out from the center.
    if (d < R + T) {
      const lit = (dx * sun[0] + dy * sun[1]) / d;          // -1 .. 1
      if (d > R + T - cx * 0.9 || d < R + cx * 0.9) return [stroke(a + PI / 2), lit > 0 ? "d" : "c"];
      if (abs(((a / (2 * PI) * 72) % 1 + 1) % 1 - 0.5) > 0.45) return [stroke(a), "b"];
      return [lit > 0.35 ? "%" : lit > -0.2 ? "#" : "=", lit > 0.35 ? "c" : lit > -0.2 ? "b" : "a"];
    }

    // The drum: an upper terrace and a wider lower one. Kept narrow enough that
    // both ends stay on screen when the drawing is shown large.
    const tops = [[0.9, 0.58], [1.22, 0.36]]; // [half-width, top]
    const tier = tops.findIndex(([hw, top]) => ax < hw && y < top);
    if (tier >= 0) {
      const [hw, top] = tops[tier];
      const right = x > 0;                    // the side turned away from the light
      // A projecting cornice, and the shadow it casts on the wall below.
      if (top - y < cy) return ["=", "c"];
      if (top - y < cy * 1.8) return [right ? "#" : ":", "a"];
      // The corners: lit on the left end, dark on the right.
      if (hw - ax < cx * 1.5) return [right ? "#" : "|", right ? "a" : "c"];
      // Deep arched recesses in the lower drum, one each side, shaded inside.
      const gx = ax - 1.04, gy = y - 0.05, ar = 0.12, ad = hypot(gx * 1.15, gy);
      if (tier === 1 && gy > 0 && ad < ar) {
        if (ad > ar - cx * 1.2) return gy > ar - cy * 1.5 && abs(gx) < cx * 1.5 ? ["V", "c"] : [gx * (right ? 1 : -1) > 0 ? ")" : "(", "c"];
        const inner = gx * (right ? -1 : 1);  // > 0 toward the drawing's center
        return inner > ar * 0.35 ? ["#", "a"] : hash(c, r) < 0.12 ? [".", "a"] : [" ", " "];
      }
      if (tier === 1 && gy > -cy && gy <= 0 && abs(gx) < ar) return ["_", "c"]; // sill
      // The door at the foot of the sphere.
      if (ax < 0.05 && y < 0.09) return ax > 0.05 - cx ? ["|", "c"] : [" ", " "];
      // Broad, mostly plain stone: a faint course line every fourth row, few joints.
      if (r % 4 === 0) return [(c + (r % 8) * 2) % 14 === 0 ? "|" : hash(c, r) < 0.7 ? "_" : " ", right ? "a" : "b"];
      return right && hash(c, r) < 0.18 ? [".", "a"] : [" ", " "];
    }

    // Cypresses along each terrace and on the plain beyond: a dense, ragged hedge
    // of tall pointed trees, as in the drawings.
    const row = [[0.58, 0.9, 0.64, 0.12], [0.36, 1.22, 0.92, 0.11], [0.015, 1.4, 1.24, 0.12]];
    for (const [base, outer, inner, height] of row) {
      if (y < base || ax > outer || ax < inner) continue;
      const top = base + height * (0.55 + 0.45 * abs(sin(c * 1.7)) * (0.7 + 0.3 * hash(c, 7)));
      if (y > top) continue;
      if (top - y < cy) return ["^", "g"];
      return [hash(c, r) < 0.5 ? "|" : "!", (top - y) < height * 0.4 ? "g" : "a"];
    }
    return null;
  });
}

// ---- A domed hall in section, after the Opera ----------------------------------

// Outer ribbed dome over an inner coffered dome; tiers of boxes; paired columns
// on the outer pavilions; an arcade of round-headed openings along the ground.
// span: half-width of the drawing. Past the original pavilions (|x| > 1.28) the
// pavilion bays repeat, so the side walls run on as far as span reaches.
function opera(span = 1.32) {
  const domeC = [0, 0.52];
  return draw2d(round(160 * span / 1.32), 46, [-span, span, 0, 1.52], (x, y, c, r) => {
    const ax0 = abs(x), ax = ax0 > 1.28 ? 0.86 + ((ax0 - 0.86) % 0.42) : ax0;
    if (y < 0.012) return ["=", "l"];
    // Ground-floor arcade: bays of round-headed openings.
    if (y < 0.2) {
      const bay = 0.16, bx = (((x + 1.28) % bay) + bay) % bay - bay / 2;
      if (abs(bx) < 0.05 && (y < 0.11 || hypot(bx, y - 0.11) < 0.05)) return [" ", " "];
      if (abs(y - 0.19) < 0.01) return ["=", "c"];
      return masonry(c, r, "a");
    }
    // Outer dome: a thick shell, with ribs running up to the crown.
    const d = hypot(x - domeC[0], (y - domeC[1]) * 0.98);
    const a = atan2(y - domeC[1], x - domeC[0]);
    if (y > domeC[1] && d > 0.9 && d < 0.95) return ["#", "c"];
    // Inner coffered dome.
    const di = hypot(x, y - 0.6);
    if (y > 0.6 && di < 0.42 && di > 0.4) return ["=", "d"];
    if (y > 0.6 && di < 0.4) {
      const ring = floor(di / 0.05), seg = floor((a + PI) / (PI / (10 + ring * 3)));
      const edge = (di % 0.05) < 0.014 || ((a + PI) % (PI / (10 + ring * 3))) < 0.04;
      return edge ? ["+", hash(c, r) < 0.16 ? "h" : "c"] : ["#", ring > 5 ? "b" : "a"];
    }
    // Between the domes: dark vaulting, crossed by ribs.
    if (y > domeC[1] && d < 0.9) {
      // Ribs fan out from the crown; between them, pointed vaults in shadow.
      const rib = abs(sin(a * 4)) < 0.05;
      if (rib) return [abs(cos(a)) > 0.7 ? "-" : abs(cos(a)) > 0.3 ? (cos(a) > 0 ? "/" : "\\") : "|", "c"];
      if (abs(d - 0.66) < 0.012 || abs(d - 0.86) < 0.01) return ["~", "b"];
      const vault = abs(sin(a * 4)) * (d - 0.42);
      const tone = hash(r, c);
      return vault > 0.12 ? [hash(c, r) > 0.5 ? ":" : ".", tone < 0.1 ? "k" : tone < 0.15 ? "m" : "a"] : [" ", " "];
    }
    // The hall below the inner dome: a colonnade, then tiers of boxes.
    if (ax < 0.42 && y < 0.6) {
      if (y > 0.5) return abs(((x + 0.42) % 0.06) - 0.03) < 0.008 ? ["|", hash(c, 5) < 0.25 ? "h" : "d"] : [y > 0.58 ? "=" : " ", "c"];
      if (y > 0.47) return ["=", "c"];
      // Stage and floor.
      if (y < 0.26) return [y < 0.22 ? "_" : " ", "b"];
      return [hash(c, r) > 0.9 ? "." : " ", hash(r, c) < 0.3 ? "k" : "c"];
    }
    if (ax < 0.86 && y < 0.62) {
      // Tiers of boxes, each with a small round-headed opening.
      const tier = floor((y - 0.2) / 0.085), ty = (y - 0.2) % 0.085, tx = ((ax - 0.42) % 0.055) - 0.0275;
      if (ty < 0.008) return ["=", "c"];
      if (abs(tx) < 0.014 && ty > 0.02 && (ty < 0.055 || hypot(tx, ty - 0.055) < 0.014)) return [" ", " "];
      return [".", "b"];
    }
    // Pavilions: paired columns under an entablature, statues on top.
    if (ax > 0.86 && ax < 1.28 && y < 0.78) {
      if (y > 0.74) return abs(ax - 1.07) < 0.12 && hash(c, 1) > 0.45 ? ["i", "c"] : null;
      if (y > 0.68) return ["=", "c"];
      const col = [0.95, 1.0, 1.14, 1.19].some(cx => abs(ax - cx) < 0.018);
      if (col) return [y > 0.65 ? "#" : "|", "d"];
      if (ax > 1.03 && ax < 1.11 && y < 0.5 && (y < 0.4 || hypot(ax - 1.07, y - 0.4) < 0.04)) return [" ", " "];
      return [".", "b"];
    }
    return null;
  });
}

// ---- An avenue of obelisks at sunset (3D, for the 404 page) --------------------

function obelisks() {
  const ground = p => p[2] + 1;
  const ob = p => {
    const x = ((p[0] % 1.1) + 1.1) % 1.1 - 0.55, y = abs(p[1]) - 1.1;
    const shaft = max(max(abs(x), abs(y)) - (0.16 - (p[2] + 1) * 0.045), max(-1 - p[2], p[2] - 1.55));
    const tip = max(abs(x) + abs(y) + (p[2] - 1.55) * 0.6 - 0.12, max(1.5 - p[2], p[2] - 1.8));
    const plinth = max(max(abs(x), abs(y)) - 0.26, max(-1 - p[2], p[2] + 0.84));
    return min(shaft, tip, plinth);
  };
  const avenue = p => max(ob(p), abs(p[0]) - 6);
  return render(p => min(ground(p), avenue(p)), {
    w: 150, h: 40, step: 0.6, shadow: true, ramp: ".,:;-=+*#%@", contrast: 1.1,
    yaw: -1.0, pitch: 0.15, span: 3.6, target: [0, 0, 0.2], sun: [-1, 0.25, 0.3],
    tint: (p, lum) => p[2] < -0.98 ? (lum < 0.3 ? "a" : "b") : lum < 0.18 ? "a" : lum < 0.45 ? "b" : lum < 0.75 ? "c" : "d",
  });
}

module.exports = {
  newtonDay: () => newtonSection("day", 0.1),
  newtonNight: () => newtonSection("night", 0),
  opera,
  obelisks,
};
