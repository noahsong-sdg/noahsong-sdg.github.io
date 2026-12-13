const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const digest = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
function validateFigures(root = path.resolve(__dirname, '..')) {
  const receipt = JSON.parse(fs.readFileSync(path.join(root, 'provenance/multifluid-figures.json')));
  if (receipt.schema !== 1 || !receipt.status.startsWith('retained historical figures;') || receipt.figures.length !== 5 || !receipt.historicalInputs.startsWith('unavailable:')) {
    throw new Error('Invalid historical figure receipt');
  }
  for (const figure of receipt.figures) {
    const file = path.resolve(root, figure.destination);
    if (!file.startsWith(path.join(root, 'src/files/posts/experiments-with-multifluid-models') + path.sep)
      || digest(file) !== figure.sha256 || figure.sha256 !== figure.source.sha256) {
      throw new Error(`Figure receipt mismatch: ${figure.destination}`);
    }
  }
  return receipt;
}
module.exports = { validateFigures, digest };
