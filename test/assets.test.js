const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { publishAssets } = require("../lib/assets");

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "site-assets-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const source = path.join(root, "source");
  const output = path.join(root, "output");
  const write = (file, value) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, value);
  };
  fs.mkdirSync(source);
  fs.mkdirSync(output);
  return { source, output, write };
}

test("publication follows rendered assets and nested dependencies, withdrawing stale draft copies", t => {
  const { source, output, write } = fixture(t);
  write(path.join(output, "writing/live/index.html"), '<a href="/files/resume.pdf">Resume</a><img srcset="/files/small.png 1x, /files/large.png 2x"><link href="/files/theme/main.css">');
  write(path.join(source, "resume.pdf"), "public resume");
  write(path.join(source, "small.png"), "small");
  write(path.join(source, "large.png"), "large");
  write(path.join(source, "theme/main.css"), '@import "nested.css"; body { background: url("../background.png"); }');
  write(path.join(source, "theme/nested.css"), 'body { color: red; }');
  write(path.join(source, "background.png"), "background");
  write(path.join(source, "draft-only.png"), "unpublished");
  write(path.join(output, "files/draft-only.png"), "stale previous publication");
  assert.equal(publishAssets(output, source), 6);
  assert.ok(!fs.existsSync(path.join(output, "files/draft-only.png")));
  assert.equal(fs.readFileSync(path.join(output, "files/theme/nested.css"), "utf8"), 'body { color: red; }');
  write(path.join(output, "writing/live/index.html"), "Now a draft; no public links remain.");
  assert.equal(publishAssets(output, source), 0);
  assert.ok(!fs.existsSync(path.join(output, "files/resume.pdf")));
});

test("missing public inputs fail instead of deploying broken URLs", t => {
  const { source, output, write } = fixture(t);
  write(path.join(output, "index.html"), '<img src="/files/missing.png">');
  assert.throws(() => publishAssets(output, source), /Missing published asset/);
});

test("asset graph ignores external URLs and visits cyclic local CSS once", t => {
  const { source, output, write } = fixture(t);
  write(path.join(output, "index.html"), '<link href="/files/a.css"><img src="https://other.example/files/private.png">');
  write(path.join(source, "a.css"), '@import "b.css";');
  write(path.join(source, "b.css"), '@import "a.css";');
  assert.equal(publishAssets(output, source), 2);
});

test("quoted CSS spaces, static script imports and encoded directory names retain dependencies", t => {
  const { source, output, write } = fixture(t);
  write(path.join(output, "index.html"), '<link href="/files/%23theme/main.css"><script src="/files/%23theme/main.js"></script>');
  write(path.join(source, "#theme/main.css"), 'body { background: url("my image.png"); }');
  write(path.join(source, "#theme/my image.png"), "image");
  write(path.join(source, "#theme/main.js"), 'import "./nested.js"; import { x } from "./values.js"; export { y } from "./exports.js";');
  write(path.join(source, "#theme/nested.js"), "// nested");
  write(path.join(source, "#theme/values.js"), "export const x = 1;");
  write(path.join(source, "#theme/exports.js"), "export const y = 2;");
  assert.equal(publishAssets(output, source), 6);
  assert.equal(fs.readFileSync(path.join(output, "files/#theme/my image.png"), "utf8"), "image");
});

test("a referenced symlink cannot publish a file outside the source asset tree", t => {
  const { source, output, write } = fixture(t);
  const privateFile = path.join(path.dirname(source), "private.txt");
  write(privateFile, "private");
  fs.symlinkSync(privateFile, path.join(source, "linked.txt"));
  write(path.join(output, "index.html"), '<a href="/files/linked.txt">File</a>');
  assert.throws(() => publishAssets(output, source), /Asset symlink escapes/);
  assert.ok(!fs.existsSync(path.join(output, "files/linked.txt")));
});
