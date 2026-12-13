const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { importPost } = require("../tools/import-post");

function fixture(t) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "site-import-")));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const site = path.join(root, "site");
  const notes = path.join(root, "notes");
  fs.mkdirSync(path.join(site, "src/posts"), { recursive: true });
  fs.mkdirSync(notes);
  const input = path.join(notes, "An essay.md");
  const write = text => fs.writeFileSync(input, `---\npublishedDate: "2026-12-10"\n---\n${text}`);
  const image = (name, value = name) => {
    const file = path.join(notes, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, value);
  };
  const asset = name => path.join(site, "src/files/posts/an-essay", name);
  const post = path.join(site, "src/posts/An essay.md");
  const record = path.join(site, "tools/imported-assets/an-essay.json");
  return { site, notes, input, write, image, asset, post, record };
}

test("force import removes only unchanged owned stale assets, preserving directories and public boundary", t => {
  const f = fixture(t);
  f.image("first/image.png", "one");
  f.image("second/image.png", "two");
  f.write("private\n<!-- PUBLIC ESSAY START -->\n![one](first/image.png)\n![two](second/image.png)\n<!-- PUBLIC ESSAY END -->\nPRIVATE_TAIL");
  importPost(f.input, f.site);
  assert.match(fs.readFileSync(f.post, "utf8"), /draft: true/);
  assert.ok(!fs.readFileSync(f.post, "utf8").includes("PRIVATE_TAIL"));
  assert.equal(fs.readFileSync(f.asset("first/image.png"), "utf8"), "one");
  assert.equal(fs.readFileSync(f.asset("second/image.png"), "utf8"), "two");
  f.write("![two](second/image.png)");
  assert.throws(() => importPost(f.input, f.site), /already exists/);
  const result = importPost(f.input, f.site, { force: true });
  assert.equal(result.removed.length, 1);
  assert.ok(!fs.existsSync(f.asset("first/image.png")));
  assert.equal(fs.readFileSync(f.asset("second/image.png"), "utf8"), "two");
});

test("stale shared, manually changed, and pre-migration files survive reconciliation", t => {
  const f = fixture(t);
  for (const name of ["shared.png", "changed.png"]) f.image(name);
  f.write("![shared](shared.png)\n![changed](changed.png)");
  importPost(f.input, f.site);
  fs.writeFileSync(path.join(f.site, "src/posts/Other.md"), "![shared](/files/posts/an-essay/shared.png)");
  fs.writeFileSync(f.asset("changed.png"), "manual edit");
  fs.writeFileSync(f.asset("manual.png"), "manual extra");
  f.write("New text");
  const result = importPost(f.input, f.site, { force: true });
  assert.equal(result.preserved.length, 2);
  for (const name of ["shared.png", "changed.png", "manual.png"]) assert.ok(fs.existsSync(f.asset(name)));
  assert.ok(!JSON.parse(fs.readFileSync(f.record)).assets["src/files/posts/an-essay/changed.png"]);
  // Pre-migration imports have no ownership record and must not be adopted blindly.
  fs.rmSync(f.record);
  f.image("manual.png", "manual extra");
  f.write("![manual](manual.png)");
  importPost(f.input, f.site, { force: true });
  f.write("Removed reference");
  importPost(f.input, f.site, { force: true });
  assert.equal(fs.readFileSync(f.asset("manual.png"), "utf8"), "manual extra");
});

test("shared and changed assets cannot be overwritten by force", t => {
  const f = fixture(t);
  f.image("image.png", "original");
  f.write("![image](image.png)");
  importPost(f.input, f.site);
  fs.writeFileSync(path.join(f.site, "src/posts/Other.md"), "![shared](/files/posts/an-essay/image.png)");
  f.image("image.png", "new");
  const before = fs.readFileSync(f.post);
  assert.throws(() => importPost(f.input, f.site, { force: true }), /shared asset/);
  assert.deepEqual(fs.readFileSync(f.post), before);
  assert.equal(fs.readFileSync(f.asset("image.png"), "utf8"), "original");
  fs.rmSync(path.join(f.site, "src/posts/Other.md"));
  fs.writeFileSync(f.asset("image.png"), "manual");
  assert.throws(() => importPost(f.input, f.site, { force: true }), /changed.*asset/);
  assert.equal(fs.readFileSync(f.asset("image.png"), "utf8"), "manual");
});

test("relative CSS and encoded reference-style links preserve shared assets", t => {
  const f = fixture(t);
  f.image("with#hash.png");
  f.image("reference.png");
  f.write("![css](with%23hash.png)\n![reference](reference.png)");
  importPost(f.input, f.site);
  const other = path.join(f.site, "src/files/posts/other");
  fs.mkdirSync(other);
  fs.writeFileSync(path.join(other, "style.css"), 'figure { background: url("../an-essay/with%23hash.png"); }');
  fs.writeFileSync(path.join(f.site, "src/posts/Other.md"), "![shared][figure]\n\n[figure]: /files/posts/an-essay/reference.png");
  f.write("No images in the new essay");
  const result = importPost(f.input, f.site, { force: true });
  assert.equal(result.preserved.length, 2);
  assert.ok(fs.existsSync(f.asset("with#hash.png")));
  assert.ok(fs.existsSync(f.asset("reference.png")));
});

test("missing inputs, unsafe ownership and symlink destinations fail before mutation", t => {
  const f = fixture(t);
  f.image("image.png");
  f.write("![image](image.png)");
  importPost(f.input, f.site);
  const before = fs.readFileSync(f.post);
  f.write("![image](image.png)\n![missing](missing.png)");
  assert.throws(() => importPost(f.input, f.site, { force: true }), /ENOENT/);
  assert.deepEqual(fs.readFileSync(f.post), before);
  fs.writeFileSync(f.record, JSON.stringify({ version: 1, post: "src/posts/An essay.md", assets: {
    "src/files/posts/an-essay/../../manual.png": "0".repeat(64),
  } }));
  f.write("New body");
  assert.throws(() => importPost(f.input, f.site, { force: true }), /Invalid import path/);
  assert.deepEqual(fs.readFileSync(f.post), before);
  fs.rmSync(f.record);
  fs.rmSync(f.asset("image.png"));
  fs.symlinkSync(path.join(f.notes, "image.png"), f.asset("image.png"));
  f.write("![image](image.png)");
  assert.throws(() => importPost(f.input, f.site, { force: true }), /symlink|aliased/);
  assert.deepEqual(fs.readFileSync(f.post), before);
});

test("failed commit rolls back updated assets, deleted assets, post and ownership", t => {
  const f = fixture(t);
  f.image("old.png");
  f.image("keep.png", "old keep");
  f.write("![old](old.png)\n![keep](keep.png)");
  importPost(f.input, f.site);
  const beforePost = fs.readFileSync(f.post);
  const beforeRecord = fs.readFileSync(f.record);
  f.image("keep.png", "new keep");
  f.write("![keep](keep.png)");
  const rename = fs.renameSync;
  fs.renameSync = (source, target) => {
    if (target === f.post && source.endsWith(".next")) throw new Error("Injected publication failure");
    return rename(source, target);
  };
  try { assert.throws(() => importPost(f.input, f.site, { force: true }), /Injected/); }
  finally { fs.renameSync = rename; }
  assert.deepEqual(fs.readFileSync(f.post), beforePost);
  assert.deepEqual(fs.readFileSync(f.record), beforeRecord);
  assert.equal(fs.readFileSync(f.asset("keep.png"), "utf8"), "old keep");
  assert.ok(fs.existsSync(f.asset("old.png")));
  assert.ok(!fs.readdirSync(f.site).some(name => name.startsWith(".import-post-")));
});
