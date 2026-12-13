// Produce a review candidate; never overwrite the accepted receipt or figures.
const fs = require('node:fs');
const path = require('node:path');
const {validateFigures, digest} = require('../lib/figure-provenance');
function candidate(sourceRoot, edition, output) {
  if (!sourceRoot || !edition || !output) throw new Error('Required: --source-root PATH --edition ID --output NEW_FILE');
  const receipt = validateFigures();
  const root = fs.realpathSync(sourceRoot);
  receipt.figures = receipt.figures.map(figure => {
    const source = path.join(root, path.basename(figure.destination));
    return {...figure, sha256:digest(source), source:{...figure.source, edition, sha256:digest(source)}};
  });
  receipt.status = 'candidate: requires review of source edition and copied figure bytes before acceptance';
  // Exclusive creation: reviewed receipts and any existing files remain untouched.
  fs.writeFileSync(output, JSON.stringify(receipt,null,2)+'\n', {flag:'wx'});
}
if (require.main === module) {
  const args = process.argv.slice(2);
  const value = name => args[args.indexOf(name)+1];
  try { candidate(args.includes('--source-root') && value('--source-root'), args.includes('--edition') && value('--edition'), args.includes('--output') && value('--output')); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = {candidate};
