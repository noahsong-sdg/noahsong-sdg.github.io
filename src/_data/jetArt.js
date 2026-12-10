const { html } = require("../../lib/ascii-art");
const jets = require("../../lib/jets");

// {{ jetArt.<name> }}: a stealth jet as colored HTML for a <pre>.
module.exports = Object.fromEntries(Object.entries(jets).map(([name, draw]) => [name, html(draw())]));
