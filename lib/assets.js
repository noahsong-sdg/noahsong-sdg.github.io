const fs = require("node:fs");
const path = require("node:path");

function files(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(dir, entry.name);
    return entry.isDirectory() ? files(file) : [file];
  });
}

// Follow rendered links, not unpublished Markdown or private essay notes.
function references(content) {
  const urls = [...content.matchAll(/\b(?:src|href|poster|data)\s*=\s*["']([^"']+)["']/gi)].map(m => m[1]);
  for (const [, set] of content.matchAll(/\bsrcset\s*=\s*["']([^"']+)["']/gi)) {
    urls.push(...set.split(",").map(candidate => candidate.trim().split(/\s+/)[0]));
  }
  urls.push(...[...content.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]+))\s*\)/gi)]
    .map(m => m[1] ?? m[2] ?? m[3]));
  urls.push(...[...content.matchAll(/(?:@import\s+|(?:fetch|import|new URL)\s*\(\s*)["']([^"']+)["']/g)].map(m => m[1]));
  urls.push(...[...content.matchAll(/\b(?:import|export)\s+(?:[^;"'\n]*?\s+from\s*)?["']([^"']+)["']/g)].map(m => m[1]));
  return urls;
}

function publishAssets(outputDir, sourceDir = "src/files") {
  const output = path.resolve(outputDir);
  const source = path.resolve(sourceDir);
  const destination = path.join(output, "files");
  const realSource = fs.existsSync(source) ? fs.realpathSync(source) : source;
  // Watch rebuilds must also withdraw assets when their last public page becomes a draft.
  fs.rmSync(destination, { recursive: true, force: true });
  const queue = files(output).filter(file => /\.(html|css|js|svg)$/.test(file));
  const copied = new Set();
  while (queue.length) {
    const file = queue.pop();
    const base = new URL(path.relative(output, file).split(path.sep).map(encodeURIComponent).join("/"), "https://site.invalid/");
    for (const reference of references(fs.readFileSync(file, "utf8"))) {
      let url;
      try { url = new URL(reference.replace(/&amp;/g, "&"), base); } catch { continue; }
      if (url.origin !== base.origin || !url.pathname.startsWith("/files/")) continue;
      const relative = decodeURIComponent(url.pathname.slice("/files/".length));
      const input = path.resolve(source, relative);
      if (!input.startsWith(source + path.sep)) throw new Error(`Asset escapes src/files: ${reference}`);
      if (copied.has(input)) continue;
      if (!fs.existsSync(input) || !fs.statSync(input).isFile()) throw new Error(`Missing published asset: ${reference}`);
      if (!fs.realpathSync(input).startsWith(realSource + path.sep)) throw new Error(`Asset symlink escapes src/files: ${reference}`);
      copied.add(input);
      const target = path.join(destination, relative);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.copyFileSync(input, target);
      if (/\.(html|css|js|svg)$/.test(target)) queue.push(target);
    }
  }
  return copied.size;
}

module.exports = { publishAssets, references };
