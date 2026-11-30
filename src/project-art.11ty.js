const { scenes, frames } = require("../lib/ascii-art");

// Animation frames for the projects page, rendered once at build time.
module.exports = {
  data: { permalink: "/js/project-art.json", layout: false, eleventyExcludeFromCollections: true },
  render: () => JSON.stringify(Object.fromEntries(
    Object.entries(scenes).map(([name, draw]) => [name, frames(draw)]))),
};
