const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { publicEssay, slug } = require("../lib/posts");
const { references } = require("../lib/assets");

const hash = data => createHash("sha256").update(data).digest("hex");
function files(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`Source symlink is not import-owned: ${file}`);
    return entry.isDirectory() ? files(file) : [file];
  });
}

function destination(root, relative) {
  if (relative !== path.posix.normalize(relative) || relative.includes("\\")) throw new Error(`Invalid import path: ${relative}`);
  const target = path.resolve(root, relative);
  if (!target.startsWith(root + path.sep)) throw new Error(`Import path escapes site: ${relative}`);
  for (let current = target; current !== root; current = path.dirname(current)) {
    let stat;
    try { stat = fs.lstatSync(current); } catch (error) { if (error.code === "ENOENT") continue; throw error; }
    if (stat.isSymbolicLink()) throw new Error(`Import path is aliased: ${relative}`);
    if (current === target ? !stat.isFile() : !stat.isDirectory()) throw new Error(`Invalid import destination: ${relative}`);
  }
  return target;
}

// Validate everything before mutation; restore prior files if publication fails.
function commit(root, changes) {
  const stage = fs.mkdtempSync(path.join(root, ".import-post-"));
  const applied = [];
  try {
    const prepared = changes.map(([file, data], index) => {
      const next = path.join(stage, `${index}.next`);
      if (data !== null) fs.writeFileSync(next, data);
      return { file, next, backup: path.join(stage, `${index}.old`), remove: data === null };
    });
    for (const change of prepared) {
      fs.mkdirSync(path.dirname(change.file), { recursive: true });
      change.existed = fs.existsSync(change.file);
      if (change.existed) fs.renameSync(change.file, change.backup);
      applied.push(change);
      if (!change.remove) fs.renameSync(change.next, change.file);
    }
  } catch (error) {
    for (const change of applied.reverse()) {
      fs.rmSync(change.file, { force: true });
      if (change.existed) fs.renameSync(change.backup, change.file);
    }
    throw error;
  } finally {
    fs.rmSync(stage, { recursive: true, force: true });
  }
}

// An explicit import, not a vault-wide copy: private tails and unreferenced files
// must never enter the website checkout, even for an unpublished draft.
function importPost(input, siteRoot, { force = false } = {}) {
  siteRoot = fs.realpathSync(siteRoot);
  const source = fs.readFileSync(input, "utf8");
  const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!frontmatter) throw new Error("The note needs YAML frontmatter.");
  let metadata = frontmatter[1];
  metadata = /^draft:/m.test(metadata)
    ? metadata.replace(/^draft:.*$/m, "draft: true") : `${metadata}\ndraft: true`;
  let body = publicEssay(source.slice(frontmatter[0].length));
  const title = path.basename(input, ".md");
  const post = path.join(siteRoot, "src/posts", `${title}.md`);
  const postRelative = path.relative(siteRoot, post).split(path.sep).join("/");
  destination(siteRoot, postRelative);
  if (!force && fs.existsSync(post)) throw new Error("Post already exists; pass --force to replace it.");
  const sourceRoot = fs.realpathSync(path.dirname(input));
  const assetDirectory = `files/posts/${slug(title)}`;
  const record = destination(siteRoot, `tools/imported-assets/${slug(title)}.json`);
  const previous = fs.existsSync(record) ? JSON.parse(fs.readFileSync(record, "utf8")) : { post: postRelative, assets: {} };
  if (previous.post !== postRelative || fs.existsSync(record) && previous.version !== 1) throw new Error("Import ownership belongs to a different post or version.");
  const oldAssets = previous.assets;
  if (!oldAssets || typeof oldAssets !== "object" || Array.isArray(oldAssets)) throw new Error("Invalid import ownership record.");
  const assets = new Map();
  body = body.replace(/(!\[[^\]\n]*\]\()([^\s)]+)(\))/g, (image, open, url, close) => {
    if (/^(?:[a-z][a-z\d+.-]*:|\/|#)/i.test(url)) return image;
    const decoded = decodeURIComponent(url);
    const origin = fs.realpathSync(path.resolve(sourceRoot, decoded));
    if (!origin.startsWith(sourceRoot + path.sep)) throw new Error(`Image outside note directory: ${url}`);
    if (!/\.(?:png|jpe?g|gif|webp|svg)$/i.test(origin)) throw new Error(`Unsupported image: ${url}`);
    // Preserve directories to avoid basename collisions between attachment folders.
    const relative = path.relative(sourceRoot, origin).split(path.sep).join("/");
    const target = `src/${assetDirectory}/${relative}`;
    assets.set(target, fs.readFileSync(origin));
    return `${open}/${assetDirectory}/${relative.split("/").map(encodeURIComponent).join("/")}${close}`;
  });
  const otherReferences = new Set();
  for (const file of files(path.join(siteRoot, "src")).filter(file => file !== post && /\.(md|html|njk|css|js|svg)$/.test(file))) {
    const text = fs.readFileSync(file, "utf8");
    const urls = references(text).concat(
      [...text.matchAll(/\]\(([^\s)]+)\)/g)].map(match => match[1]),
      [...text.matchAll(/^\s*\[[^\]]+\]:\s*(\S+)/gm)].map(match => match[1]),
    );
    const base = new URL(path.relative(path.join(siteRoot, "src"), file).split(path.sep).map(encodeURIComponent).join("/"), "https://source.invalid/");
    for (const reference of urls) {
      try {
        const url = new URL(reference.replace(/&amp;/g, "&"), base);
        if (url.origin === base.origin) otherReferences.add(decodeURIComponent(url.pathname));
      } catch { /* Invalid references cannot identify an owned local asset. */ }
    }
  }
  const shared = relative => {
    const url = `/${relative.slice("src/".length)}`;
    return otherReferences.has(url);
  };
  const owned = {};
  const changes = [];
  const preserved = [];
  const removed = [];
  for (const [relative, data] of assets) {
    const file = destination(siteRoot, relative);
    const current = fs.existsSync(file) ? fs.readFileSync(file) : null;
    const unchangedOwner = current && hash(current) === oldAssets[relative];
    if (current && !current.equals(data) && (!unchangedOwner || shared(relative))) {
      throw new Error(`Refusing to replace manual, changed, or shared asset: ${relative}`);
    }
    if (!current || unchangedOwner) owned[relative] = hash(data);
    if (!current || !current.equals(data)) changes.push([file, data]);
  }
  for (const [relative, digest] of Object.entries(oldAssets)) {
    if (!relative.startsWith(`src/${assetDirectory}/`) || !/^[a-f\d]{64}$/.test(digest)) throw new Error("Invalid import-owned asset path or hash.");
    const file = destination(siteRoot, relative);
    if (assets.has(relative) || !fs.existsSync(file)) continue;
    if (hash(fs.readFileSync(file)) !== digest || shared(relative)) {
      preserved.push(relative);
      if (hash(fs.readFileSync(file)) === digest) owned[relative] = digest;
    } else {
      changes.push([file, null]);
      removed.push(relative);
    }
  }
  changes.push([post, `---\n${metadata}\n---\n\n${body}\n`]);
  changes.push([record, JSON.stringify({ version: 1, post: postRelative, assets: owned }, null, 2) + "\n"]);
  commit(siteRoot, changes);
  return { post, images: assets.size, removed, preserved };
}

if (require.main === module) {
  const input = process.argv[2];
  if (!input) throw new Error("Usage: npm run import-post -- /absolute/note.md [--force]");
  console.log(importPost(path.resolve(input), path.resolve(__dirname, ".."), {
    force: process.argv.includes("--force"),
  }));
}

module.exports = { importPost };
