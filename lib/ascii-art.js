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
function render(sdf, { yaw = 0.5, pitch = 0.5, span = 2.6, step = 0.8, paint, tint } = {}) {
  const eye = [cos(pitch) * sin(yaw), -cos(pitch) * cos(yaw), sin(pitch)];
  const right = [cos(yaw), sin(yaw), 0];
  const up = [-sin(pitch) * sin(yaw), sin(pitch) * cos(yaw), cos(pitch)];
  const light = unit(eye.map((v, i) => v * 0.55 - right[i] * 0.5 + up[i] * 0.75));
  const rows = [], tints = [];
  for (let y = 0; y < H; y++) {
    const row = [], colors = [];
    for (let x = 0; x < W; x++) {
      const u = ((x + 0.5) / W * 2 - 1) * span, v = (1 - (y + 0.5) / H * 2) * span;
      const at = t => eye.map((e, i) => right[i] * u + up[i] * v + e * (span * 3 - t));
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
      const shine = max(0, dot(n, light));
      const lum = 0.08 + 0.72 * shine + 0.2 * shine ** 12;
      colors.push(tint(p, lum, special));
      row.push(special || RAMP[min(RAMP.length - 1, Math.floor(lum * RAMP.length))]);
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

const scenes = { tokamak, niobium };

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

module.exports = { scenes, html, frames };
