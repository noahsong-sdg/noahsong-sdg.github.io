const { html } = require("../../lib/ascii-art");
const drawings = require("../../lib/boullee");

// {{ boullee.<name> }}: a Boullée drawing as colored HTML for a <pre class="boullee">.
const make = {
  obelisks: () => drawings.obelisks(),
  newtonDay: () => drawings.newtonDay(),
  newtonNight: () => drawings.newtonNight(),
  // Walls wide enough to reach the edges of a large screen; the page crops it.
  opera: () => drawings.opera(4.2),
};
module.exports = Object.fromEntries(Object.entries(make).map(([k, f]) => [k, html(f()).replace(/\n/g, "&#10;")]));
