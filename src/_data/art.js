const { scenes, html } = require("../../lib/ascii-art");

// {{ art.<name> }} is an HTML-escaped ASCII render for use inside <pre>.
module.exports = Object.fromEntries(Object.entries(scenes).map(([name, draw]) => [name, html(draw())]));
