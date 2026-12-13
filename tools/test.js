const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { temporaryOutput, productionOutput } = require('./output');
const root = path.resolve(__dirname, '..');
const production = process.argv.includes('--publish') ? productionOutput(root) : null;
const output = production?.output || temporaryOutput();
const env = { ...process.env, SITE_OUTPUT: output };
try {
  let result = spawnSync(process.execPath, ['tools/eleventy.js'], { cwd: root, env, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (!result.status) result = spawnSync(process.execPath, ['--test', ...fs.readdirSync(path.join(root, 'test')).filter(f => f.endsWith('.test.js')).map(f => `test/${f}`)], { cwd: root, env, stdio: 'inherit' });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
  if (!process.exitCode) production?.publish();
} finally {
  if (production) production.close();
  else fs.rmSync(output, { recursive: true, force: true });
}
