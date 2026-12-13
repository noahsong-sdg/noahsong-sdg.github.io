const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {validateFigures} = require('../lib/figure-provenance');
test('five historical figures verify without sibling research checkout', () => {
  assert.equal(validateFigures().figures.length, 5);
});
test('stale receipt and missing copied figure fail without adopting replacement bytes', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'site-provenance-'));
  t.after(() => fs.rmSync(root, {recursive:true,force:true}));
  fs.cpSync(path.resolve(__dirname, '../provenance'), path.join(root,'provenance'), {recursive:true});
  const receipt = validateFigures();
  for (const f of receipt.figures) {
    fs.mkdirSync(path.dirname(path.join(root,f.destination)), {recursive:true});
    fs.copyFileSync(path.resolve(__dirname,'..',f.destination),path.join(root,f.destination));
  }
  validateFigures(root);
  const file=path.join(root,receipt.figures[0].destination);
  fs.writeFileSync(file,'changed bytes'); assert.throws(() => validateFigures(root), /receipt mismatch/);
  fs.rmSync(file); assert.throws(() => validateFigures(root), /ENOENT/);
});
test('refresh creates an explicit new candidate and refuses replacement', t => {
  const {candidate} = require('../tools/refresh-figure-receipt');
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'site-figure-candidate-'));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  const input=path.resolve(__dirname,'../src/files/posts/experiments-with-multifluid-models');
  const output=path.join(root,'candidate.json');
  candidate(input,'review-fixture-edition',output);
  const result=JSON.parse(fs.readFileSync(output));
  assert.match(result.status,/candidate/);
  assert.match(result.historicalInputs,/unavailable/);
  assert.equal(result.figures[0].source.edition,'review-fixture-edition');
  assert.throws(() => candidate(input,'replacement',output), /EEXIST/);
  fs.mkdirSync(path.join(root,'provenance'));
  fs.copyFileSync(output,path.join(root,'provenance/multifluid-figures.json'));
  assert.throws(() => validateFigures(root), /Invalid historical figure receipt/);
});
