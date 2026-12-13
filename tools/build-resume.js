const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { execFileSync } = require("node:child_process");

// The HTML is the sole authoring source. An explicit Chromium binary and output
// keep browser installation and replacing the public edition separate decisions.
function buildResume({ browser, output }) {
  if (!browser || !output || !output.endsWith(".pdf")) {
    throw new Error("Usage: npm run resume -- --browser /absolute/chromium --output /absolute/candidate.pdf");
  }
  if (!path.isAbsolute(browser) || !path.isAbsolute(output)) throw new Error("Browser and PDF output must be absolute paths.");
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "site-resume-"));
  try {
    const candidate = path.join(temporary, "resume.pdf");
    execFileSync(browser, ["--headless", "--disable-gpu", "--disable-background-networking",
      "--no-first-run", "--no-default-browser-check", "--no-pdf-header-footer",
      `--user-data-dir=${path.join(temporary, "profile")}`, `--print-to-pdf=${candidate}`,
      pathToFileURL(path.resolve(__dirname, "../resume/noahsong-resume.html")).href,
    ], { timeout: 45000, stdio: "pipe" });
    const data = fs.readFileSync(candidate);
    if (!data.subarray(0, 5).equals(Buffer.from("%PDF-")) || !data.subarray(-1024).includes(Buffer.from("%%EOF"))) {
      throw new Error("Browser did not produce a complete PDF.");
    }
    fs.mkdirSync(path.dirname(output), { recursive: true });
    const prepared = fs.mkdtempSync(path.join(path.dirname(output), ".resume-"));
    try {
      const ready = path.join(prepared, "resume.pdf");
      fs.copyFileSync(candidate, ready);
      fs.renameSync(ready, output);
    } finally {
      fs.rmSync(prepared, { recursive: true, force: true });
    }
    return output;
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
}

if (require.main === module) {
  const value = name => process.argv[process.argv.indexOf(name) + 1];
  console.log(buildResume({
    browser: process.argv.includes("--browser") ? value("--browser") : process.env.BROWSER_BIN,
    output: process.argv.includes("--output") ? value("--output") : undefined,
  }));
}

module.exports = { buildResume };
