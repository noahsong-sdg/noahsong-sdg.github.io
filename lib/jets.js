// Stealth jets for the /lists page, seen from above, nose to the right. Each jet is a
// set of flat facets (triangles) with its own shade, so the light catches the panels
// differently; the seams between facets are drawn as panel lines.

// Shades from dark to bright, and their color classes (the project art palette).
const SHADES = [["@", "a"], ["%", "a"], ["#", "b"], ["*", "c"], ["+", "c"], ["=", "d"]];
const SPECIAL = { canopy: ["o", "e"], flame: ["~", "f"], edge: ["'", "d"] };

// Mirror facets listed for the left side (y > 0) onto the right side, one shade darker,
// since the light comes from the upper left.
const both = facets => facets.flatMap(([pts, shade]) =>
  [[pts, shade], [pts.map(([x, y]) => [x, -y]), typeof shade === "number" ? Math.max(0, shade - 2) : shade]]);

const inside = ([x, y], [[ax, ay], [bx, by], [cx, cy]]) => {
  const s = (px, py, qx, qy, rx, ry) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
  const d1 = s(ax, ay, bx, by, x, y), d2 = s(bx, by, cx, cy, x, y), d3 = s(cx, cy, ax, ay, x, y);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
};

// Rasterize facets onto a w×h grid; x runs 0..1 along the jet, y -0.5..0.5 across it.
function draw(facets, { w = 64, h = 17, length = 1 } = {}) {
  const id = Array.from({ length: h }, () => Array(w).fill(-1));
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    const p = [(c + 0.5) / w * length, 0.5 - (r + 0.5) / h];
    facets.forEach(([pts], i) => { if (inside(p, pts)) id[r][c] = i; });
  }
  const chars = [], tints = [];
  for (let r = 0; r < h; r++) {
    let line = "", tint = "";
    for (let c = 0; c < w; c++) {
      const i = id[r][c];
      if (i < 0) { line += " "; tint += " "; continue; }
      const shade = facets[i][1];
      // A seam: the facet changes to the right or below (but not at the outline).
      const right = id[r][c + 1] ?? -1, below = (id[r + 1] || [])[c] ?? -1;
      // Only seams between facets of very different shade, so lines stay sparse.
      const differs = j => j >= 0 && j !== i && typeof facets[j][1] === "number" && Math.abs(facets[j][1] - shade) >= 3;
      const seam = typeof shade === "number" && (differs(right) || differs(below));
      const [ch, t] = seam ? SPECIAL.edge : typeof shade === "number" ? SHADES[shade] : SPECIAL[shade];
      line += ch; tint += t;
    }
    chars.push(line.trimEnd()); tints.push(tint.slice(0, line.trimEnd().length));
  }
  return [chars.join("\n"), tints.join("\n")];
}

// Arrowhead: faceted body on a ridge, swept wings, a sawtooth trailing edge, V tail.
const nighthawk = () => draw([
  ...both([
    [[[1, 0], [0.42, 0], [0.22, 0.5]], 4],
    [[[0.42, 0], [0.22, 0.5], [0.3, 0.2]], 3],
    [[[0.42, 0], [0.3, 0.2], [0.05, 0.13]], 5],
    [[[0.42, 0], [0.05, 0.13], [0.12, 0]], 2],
    [[[0.2, 0.06], [0.02, 0.3], [0.1, 0.07]], 5],
    [[[0.02, 0.06], [-0.04, 0.09], [0.02, 0.1]], "flame"],
  ]),
  [[[0.86, 0], [0.72, 0.045], [0.72, -0.045]], "canopy"],
], { length: 1, w: 84, h: 21 });

// Canard delta: long faceted fuselage, cropped delta wing, canards, canted fins.
const canard = () => draw([
  ...both([
    [[[0.5, 0.07], [0.17, 0.46], [0.1, 0.08]], 3],
    [[[0.5, 0.07], [0.1, 0.08], [0.3, 0.04]], 1],
    [[[0.73, 0.055], [0.58, 0.23], [0.55, 0.06]], 4],
    [[[0.24, 0.1], [0.06, 0.26], [0.05, 0.1]], 5],
    [[[1, 0], [0.62, 0.06], [0.62, 0]], 5],
    [[[0.62, 0.06], [0.03, 0.07], [0.62, 0]], 2],
    [[[0.62, 0], [0.03, 0.07], [0.03, 0]], 4],
    [[[0.03, 0.02], [-0.03, 0.035], [0.03, 0.055]], "flame"],
  ]),
  [[[0.88, 0], [0.75, 0.032], [0.75, -0.032]], "canopy"],
], { length: 1, w: 88, h: 19 });

// Flying wing: straight leading edges and a double sawtooth trailing edge.
const wing = () => draw([
  ...both([
    [[[0.78, 0], [0.12, 0.5], [0.2, 0.24]], 3],
    [[[0.12, 0.5], [0.03, 0.37], [0.2, 0.24]], 1],
    [[[0.78, 0], [0.2, 0.24], [0.04, 0.09]], 4],
    [[[0.78, 0], [0.04, 0.09], [0.16, 0]], 2],
    [[[0.7, 0], [0.4, 0.09], [0.4, 0]], 5],
    [[[0.22, 0.05], [0.15, 0.075], [0.22, 0.09]], "flame"],
  ]),
  [[[0.74, 0], [0.62, 0.03], [0.62, -0.03]], "canopy"],
], { length: 0.82, w: 76, h: 25 });

// Diamond, seen from the side: a long flat rhombus, a tall faceted spine above a
// shallow keel, a pyramid canopy at the peak, and a long exhaust trail behind.
const diamond = () => draw([
  [[[0.14, 0], [0.56, 0.3], [0.56, 0]], 2],       // upper body, rear
  [[[1, 0], [0.56, 0.3], [0.56, 0]], 3],          // upper body, front
  [[[0.56, 0.3], [0.7, 0.1], [0.44, 0.08]], 4],   // the lit cheek under the spine
  [[[0.14, 0], [0.5, -0.17], [0.5, 0]], 0],       // keel, rear
  [[[1, 0], [0.5, -0.17], [0.5, 0]], 1],          // keel, front
  [[[0.61, 0.15], [0.66, 0.11], [0.61, 0.08]], 5], // intake grille
  [[[0.56, 0.3], [0.61, 0.23], [0.565, 0.22]], "canopy"],
  [[[0.15, 0.035], [0, 0.01], [0.15, -0.035]], "flame"],
  [[[0.15, -0.035], [0, 0.01], [0, -0.01]], "flame"],
], { length: 1, w: 112, h: 25 });

module.exports = { nighthawk, canard, wing, diamond };
