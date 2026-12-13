const fs = require('node:fs');
const path = require('node:path');
const { assertDirectory } = require('./output');

function clean(root = path.resolve(__dirname, '..')) {
  const output = path.join(root, 'public');
  const lock = path.join(root, '.site-build-lock');
  fs.mkdirSync(lock);
  try {
    assertDirectory(output);
    fs.rmSync(output, { recursive: true, force: true });
  } finally { fs.rmdirSync(lock); }
}

if (require.main === module) clean();
module.exports = { clean };
