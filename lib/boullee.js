// Drawings after Étienne-Louis Boullée, in ASCII.
//
// The obelisk avenue is a 3D render with cast shadows, made with the site's
// raymarcher.
const { render } = require("./ascii-art");
const { abs, min, max } = Math;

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
  obelisks,
};
