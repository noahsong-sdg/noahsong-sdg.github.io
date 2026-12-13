const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

function temporaryOutput() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'site-output-'));
}
function assertDirectory(output) {
  try {
    const stat = fs.lstatSync(output);
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('Refusing aliased or non-directory public output.');
  } catch (error) { if (error.code !== 'ENOENT') throw error; }
}
// Public replacement has one short-lived owner; previews and checks never share it.
function productionOutput(root) {
  const output = path.join(root, 'public');
  assertDirectory(output);
  const lock = path.join(root, '.site-build-lock');
  fs.mkdirSync(lock);
  let stage;
  try { stage = fs.mkdtempSync(path.join(root, '.site-build-')); }
  catch (error) { fs.rmdirSync(lock); throw error; }
  return {
    output: stage,
    publish() {
      assertDirectory(output);
      const previous = `${stage}.previous`;
      if (fs.existsSync(output)) fs.renameSync(output, previous);
      try { fs.renameSync(stage, output); }
      catch (error) {
        if (fs.existsSync(previous)) fs.renameSync(previous, output);
        throw error;
      }
      fs.rmSync(previous, { recursive: true, force: true });
    },
    close() {
      fs.rmSync(stage, { recursive: true, force: true });
      fs.rmdirSync(lock);
    },
  };
}
module.exports = { temporaryOutput, productionOutput, assertDirectory };
