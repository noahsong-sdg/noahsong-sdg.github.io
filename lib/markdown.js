const fs = require("node:fs");
const path = require("node:path");
const MarkdownIt = require("markdown-it");

function pngSize(buf) {
  if (
    buf.length < 24 ||
    buf.readUInt32BE(0) !== 0x89504e47 ||
    buf.readUInt32BE(4) !== 0x0d0a1a0a ||
    buf.readUInt32BE(8) !== 13 ||
    buf.toString("ascii", 12, 16) !== "IHDR"
  ) return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function gifSize(buf) {
  if (buf.length < 10) return null;
  const sig = buf.toString("ascii", 0, 6);
  if (sig !== "GIF87a" && sig !== "GIF89a") return null;
  return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
}

function jpegSize(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 4 < buf.length) {
    if (buf[offset] !== 0xff) break;
    while (offset < buf.length && buf[offset] === 0xff) offset++;
    if (offset >= buf.length) break;
    const marker = buf[offset++];
    if (marker === 0xd9 || marker === 0xda) break;
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > buf.length) break;
    const length = buf.readUInt16BE(offset);
    if (length < 2 || offset + length > buf.length) break;
    const isSof = (marker >= 0xc0 && marker <= 0xc3)
      || (marker >= 0xc5 && marker <= 0xc7)
      || (marker >= 0xc9 && marker <= 0xcb)
      || (marker >= 0xcd && marker <= 0xcf);
    if (isSof) {
      if (length < 11 || length !== 8 + 3 * buf[offset + 7]) return null;
      return { height: buf.readUInt16BE(offset + 3), width: buf.readUInt16BE(offset + 5) };
    }
    offset += length;
  }
  return null;
}

function webpSize(buf) {
  if (buf.length < 25 || buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WEBP") return null;
  const chunk = buf.toString("ascii", 12, 16);
  const size = buf.readUInt32LE(16);
  if (chunk === "VP8X" && size === 10 && buf.length >= 30) {
    const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
    const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
    return { width, height };
  }
  if (chunk === "VP8 " && size >= 10 && buf.length >= 30 && buf[23] === 0x9d && buf[24] === 0x01 && buf[25] === 0x2a) {
    return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  }
  if (chunk === "VP8L" && size >= 5 && buf[20] === 0x2f) {
    const bits = buf.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  return null;
}

function svgSize(buf) {
  const head = buf.toString("utf8", 0, Math.min(buf.length, 16384)).replace(/<!--[\s\S]*?-->/g, "");
  const tag = head.match(/<svg\b[^>]*>/i)?.[0];
  if (!tag) return null;
  const number = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
  const attr = name => tag.match(new RegExp(`\\s${name}\\s*=\\s*(["'])(.*?)\\1`, "i"))?.[2].trim();
  const parseDim = name => {
    const raw = attr(name);
    if (raw === undefined) return undefined;
    const token = raw.replace(/(?:px|pt)$/i, "");
    if (!number.test(token)) return null;
    const value = Number(token);
    // Matplotlib's fractional point sizes need conversion to whole CSS pixels.
    const pixels = /pt$/i.test(raw) ? Math.round(value * 4 / 3) : value;
    return validDimension(pixels) ? pixels : null;
  };
  const width = parseDim("width"), height = parseDim("height");
  if (width === null || height === null) return null;
  if (width && height) return { width, height };
  const parts = attr("viewBox")?.split(/\s*,\s*|\s+/);
  if (parts?.length !== 4 || !parts.every(n => number.test(n) && Number.isFinite(Number(n)))) return null;
  const w = Number(parts[2]), h = Number(parts[3]);
  const scale = Math.min(w, h) < 10 ? 100 : 1;
  return { width: Math.round(w * scale), height: Math.round(h * scale) };
}

function validDimension(n) {
  return Number.isInteger(n) && n >= 1 && n <= 65535;
}

const imageSizeCache = new Map();
const FILES_BASE_DIR = path.resolve(__dirname, "../src/files");

function readHeadBytes(fullPath, limit) {
  const buf = Buffer.alloc(limit);
  const fd = fs.openSync(fullPath, "r");
  let total = 0;
  try {
    while (total < limit) {
      const n = fs.readSync(fd, buf, total, limit - total, total);
      if (n <= 0) break;
      total += n;
    }
  } finally {
    fs.closeSync(fd);
  }
  return total === limit ? buf : buf.subarray(0, total);
}

function localImageSize(src) {
  if (!src || !src.startsWith("/files/")) return null;
  let relative;
  try { relative = decodeURIComponent(src.slice("/files/".length).split(/[?#]/)[0]); } catch { return null; }
  const fullPath = path.resolve(FILES_BASE_DIR, relative);
  if (!fullPath.startsWith(FILES_BASE_DIR + path.sep) || !fs.existsSync(fullPath)) return null;
  let realBase, realPath, stat;
  try {
    realBase = fs.realpathSync(FILES_BASE_DIR);
    realPath = fs.realpathSync(fullPath);
    if (!realPath.startsWith(realBase + path.sep)) return null;
    stat = fs.statSync(realPath);
  } catch {
    return null;
  }
  if (!stat.isFile() || stat.size < 10) return null;
  const cacheKey = `${realPath}|${stat.mtimeMs}|${stat.size}`;
  if (imageSizeCache.has(cacheKey)) return imageSizeCache.get(cacheKey);
  const ext = path.extname(realPath).toLowerCase();
  let buf;
  try {
    const limit = ext === ".jpg" || ext === ".jpeg" ? stat.size : ext === ".svg" ? Math.min(stat.size, 16384) : Math.min(stat.size, 4096);
    buf = readHeadBytes(realPath, limit);
  } catch {
    return null;
  }
  let dims = null;
  if (ext === ".png") dims = pngSize(buf);
  else if (ext === ".jpg" || ext === ".jpeg") dims = jpegSize(buf);
  else if (ext === ".webp") dims = webpSize(buf);
  else if (ext === ".gif") dims = gifSize(buf);
  else if (ext === ".svg") dims = svgSize(buf);
  if (!dims || !validDimension(dims.width) || !validDimension(dims.height)) return null;
  imageSizeCache.set(cacheKey, dims);
  return dims;
}

function callouts(md) {
  md.core.ruler.before("inline", "obsidian callouts", state => {
    for (let i = 0; i < state.tokens.length; i++) {
      const tokens = state.tokens;
      if (tokens[i].type !== "blockquote_open" || tokens[i + 1]?.type !== "paragraph_open") continue;
      const header = tokens[i + 2];
      const match = header?.content.match(/^\[!([a-z]+)\]([+-]?)[ \t]*([^\n]*)(?:\n([\s\S]*))?$/i);
      if (!match || tokens[i + 3]?.type !== "paragraph_close") continue;
      let end = i + 1;
      let depth = 1;
      for (; end < tokens.length; end++) {
        if (tokens[end].type === "blockquote_open") depth++;
        if (tokens[end].type === "blockquote_close" && --depth === 0) break;
      }
      const title = md.utils.escapeHtml(match[3] || match[1]);
      const collapsible = Boolean(match[2]);
      tokens[i].type = "html_block";
      tokens[i].content = collapsible
        ? `<details class="callout"${match[2] === "+" ? " open" : ""}><summary>${title}</summary>\n`
        : `<aside class="callout"><p class="callout-title">${title}</p>\n`;
      tokens[end].type = "html_block";
      tokens[end].content = collapsible ? "</details>\n" : "</aside>\n";
      if (match[4]) {
        header.content = match[4];
      } else {
        tokens.splice(i + 1, 3);
      }
    }
  });
}

function markdown() {
  const md = new MarkdownIt({ html: true });
  md.use(require("markdown-it-footnote"));
  md.use(require("markdown-it-texmath"), {
    engine: require("katex"),
    delimiters: "dollars",
    katexOptions: { trust: false, throwOnError: true },
  });
  md.use(callouts);
  md.core.ruler.push("image attributes", state => {
    let first = true;
    for (const block of state.tokens) {
      if (block.type !== "inline") continue;
      for (const token of block.children) {
        if (token.type !== "image") continue;
        if (!token.attrGet("width") && !token.attrGet("height")) {
          const size = localImageSize(token.attrGet("src"));
          if (size) {
            token.attrSet("width", String(size.width));
            token.attrSet("height", String(size.height));
          }
        }
        if (!token.attrGet("decoding")) token.attrSet("decoding", "async");
        if (!first && !token.attrGet("loading")) token.attrSet("loading", "lazy");
        first = false;
      }
    }
  });
  const tableOpen = md.renderer.rules.table_open || (() => "<table>\n");
  const tableClose = md.renderer.rules.table_close || (() => "</table>\n");
  md.renderer.rules.table_open = (...args) => '<div class="table-scroll" role="region" aria-label="Table" tabindex="0">' + tableOpen(...args);
  md.renderer.rules.table_close = (...args) => tableClose(...args) + "</div>\n";
  return md;
}

module.exports = { markdown };
