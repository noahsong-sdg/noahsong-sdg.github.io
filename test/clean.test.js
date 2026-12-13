const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { clean } = require("../tools/clean");

test("clean removes only disposable public output and refuses an aliased output", t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "site-clean-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, "src"));
  fs.writeFileSync(path.join(root, "src/keep.txt"), "source");
  fs.mkdirSync(path.join(root, "public"));
  fs.writeFileSync(path.join(root, "public/stale.html"), "build output");
  clean(root);
  clean(root);
  assert.ok(!fs.existsSync(path.join(root, "public")));
  assert.equal(fs.readFileSync(path.join(root, "src/keep.txt"), "utf8"), "source");
  fs.symlinkSync(path.join(root, "src"), path.join(root, "public"), "dir");
  assert.throws(() => clean(root), /aliased/);
  assert.equal(fs.readFileSync(path.join(root, "src/keep.txt"), "utf8"), "source");
});
