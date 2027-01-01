const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { markdown } = require("../lib/markdown");

test("each document starts eager even when renderer and environment are reused", () => {
  const md = markdown(), env = {};
  for (let i = 0; i < 2; i++) {
    const html = md.render("![a](a.jpg) ![b](b.jpg)\n\n![c](c.jpg)", env);
    const images = html.match(/<img[^>]+>/g);
    assert.equal(images.length, 3);
    assert.doesNotMatch(images[0], /loading="lazy"/);
    for (const image of images.slice(1)) assert.match(image, /loading="lazy"/);
    for (const image of images) assert.match(image, /decoding="async"/);
  }
});

test("only complete, bounded dimensions reach Markdown HTML and the size cache", t => {
  // Give the renderer an isolated files directory alongside a copy of the module.
  const root = fs.mkdtempSync(path.join(__dirname, "images-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, "lib"));
  fs.mkdirSync(path.join(root, "src/files"), { recursive: true });
  const modulePath = path.join(root, "lib/markdown.js");
  fs.copyFileSync(require.resolve("../lib/markdown"), modulePath);
  const md = require(modulePath).markdown();
  let count = 0;
  function render(ext, data) {
    const name = `sample-${++count}.${ext}`;
    fs.writeFileSync(path.join(root, "src/files", name), data);
    return md.render(`![test](/files/${name})`);
  }
  const png = Buffer.from("89504e470d0a1a0a0000000d494844520000ffff00000001", "hex");
  assert.match(render("png", png), /width="65535" height="1"/);
  png.writeUInt32BE(65536, 16);
  const jpeg = Buffer.from("ffd8ffc0000b080001000101011100", "hex");
  assert.match(render("jpg", jpeg), /width="1" height="1"/);
  jpeg.writeUInt16BE(0, 7);
  const webp = Buffer.from("524946461600000057454250565038580a00000000000000feff00000000", "hex");
  assert.match(render("webp", webp), /width="65535" height="1"/);
  webp.writeUIntLE(65535, 24, 3);
  for (const [ext, data] of [["png", png], ["jpg", jpeg], ["webp", webp], ["gif", Buffer.from("GIF89a\x00\x00\x01\x00")]]) {
    assert.doesNotMatch(render(ext, data), / (?:width|height)=/, ext);
  }
  for (const bad of ["1.1.2", "1e999", "12pxjunk", "0", "-1", "65536", "4.5"]) {
    assert.doesNotMatch(render("svg", `<svg width="${bad}" height="4" viewBox="0 0 60 40"/>`), / width=/, bad);
  }
  for (const bad of ["0 0 1e999 4", "1e999 0 8 9", "0 0 65536 88", "0 0 0 1", "0 0 4.5.6 8", "0,,0 10 20"]) {
    assert.doesNotMatch(render("svg", `<svg viewBox="${bad}"/>`), / width=/, bad);
  }
  assert.match(render("svg", '<svg width="648pt" height="417.6pt"/>'), /width="864" height="557"/);
  assert.match(render("svg", '<svg viewBox="-1, 0, 3e2, 20"/>'), /width="300" height="20"/);
  assert.match(render("svg", '<svg width="60px" height="40px"/>'), /width="60" height="40"/);

  // Same path, size and timestamp as a rejected image.
  const file = path.join(root, "src/files/repaired.svg");
  for (const width of ["0", "8"]) {
    fs.writeFileSync(file, `<svg width="${width}" height="4"/>`);
    fs.utimesSync(file, 1000, 1000);
    const html = md.render("![repair](/files/repaired.svg)");
    assert.equal(html.includes('width="8" height="4"'), width === "8");
  }
});

test("built pages opt out of late font swaps and posts stay free of sidenotes with sized figures", () => {
  const output = process.env.SITE_OUTPUT || path.join(__dirname, "../public");
  const pages = fs.readdirSync(output, { recursive: true }).filter(name => name.endsWith(".html"));
  assert.ok(pages.length);
  for (const page of pages) {
    const html = fs.readFileSync(path.join(output, page), "utf8");
    assert.match(html, /fonts\.googleapis\.com[^"]*display=optional/, page);
    assert.match(html, /href="\/css\/style\.css\?v=(?!20261231-2")[^"]+"/, page);
    assert.doesNotMatch(html, /sidenotes\.js/, page);
    assert.doesNotMatch(html, /katex-error|KaTeX parse error|Undefined control sequence/i, page);
    const images = html.match(/<img\b[^>]*>/g) || [];
    images.forEach((image, i) => {
      assert.equal(image.includes('loading="lazy"'), i > 0, page);
      for (const name of ["width", "height"]) {
        const value = Number(image.match(new RegExp(` ${name}="(\\d+)"`))?.[1]);
        assert.ok(value >= 1 && value <= 65535, image);
      }
    });
  }
});
