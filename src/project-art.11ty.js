const fs = require("node:fs");
const { createHash } = require("node:crypto");
const { scenes, frames } = require("../lib/ascii-art");

// Eleventy reloads JS templates during watch builds. Keep one process-owned
// deterministic result, keyed by generator bytes so art edits invalidate it.
const cache = Symbol.for("noahsong.site.project-art");
const key = createHash("sha256").update(fs.readFileSync(require.resolve("../lib/ascii-art")))
  .update(fs.readFileSync(__filename)).digest("hex");
function render() {
  if (globalThis[cache]?.key !== key) {
    globalThis[cache] = { key, value: JSON.stringify(Object.fromEntries(
      Object.entries(scenes).map(([name, draw]) => [name, frames(draw)]))) };
  }
  return globalThis[cache].value;
}

// Animation frames for the projects page, rendered once at build time.
module.exports = {
  data: { permalink: "/js/project-art.json", layout: false, eleventyExcludeFromCollections: true },
  render,
};
