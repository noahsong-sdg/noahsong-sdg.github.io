const { html } = require("../../lib/ascii-art");
const drawings = require("../../lib/boullee");

// {{ boullee.<name> }}: a Boullée drawing as colored HTML for a <pre class="boullee">.
const make = {
  obelisks: () => drawings.obelisks(),
};
module.exports = Object.fromEntries(Object.entries(make).map(([k, f]) => [k, html(f()).replace(/\n/g, "&#10;")]));
