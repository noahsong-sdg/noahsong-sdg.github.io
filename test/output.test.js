const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { productionOutput, temporaryOutput } = require('../tools/output');

test('verification and competing builds cannot clear published output; failure preserves it', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'site-owner-'));
  const verify = temporaryOutput();
  t.after(() => { fs.rmSync(root, { recursive: true, force: true }); fs.rmSync(verify, { recursive: true, force: true }); });
  fs.mkdirSync(path.join(root, 'public'));
  fs.writeFileSync(path.join(root, 'public/old'), 'last valid preview');
  const build = productionOutput(root);
  assert.throws(() => productionOutput(root), /EEXIST/);
  assert.throws(() => require('../tools/clean').clean(root), /EEXIST/);
  fs.writeFileSync(path.join(verify, 'check'), 'isolated');
  const server = require('node:http').createServer((request, response) => {
    response.end(fs.readFileSync(path.join(verify, 'check')));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}`;
  assert.equal(await (await fetch(url)).text(), 'isolated');
  build.close();
  assert.equal(fs.readFileSync(path.join(root, 'public/old'), 'utf8'), 'last valid preview');
  const next = productionOutput(root);
  fs.writeFileSync(path.join(next.output, 'new'), 'new publication');
  next.publish(); next.close();
  assert.ok(!fs.existsSync(path.join(root, 'public/old')));
  assert.equal(fs.readFileSync(path.join(root, 'public/new'), 'utf8'), 'new publication');
  assert.equal(fs.readFileSync(path.join(verify, 'check'), 'utf8'), 'isolated');
  assert.equal(await (await fetch(url)).text(), 'isolated');
  fs.rmSync(path.join(root, 'public'), { recursive: true });
  fs.symlinkSync(verify, path.join(root, 'public'), 'dir');
  assert.throws(() => productionOutput(root), /aliased/);
});

test('runner failure preserves the last public build; success replaces stale pages', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'site-build-fixture-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const site = path.resolve(__dirname, '..');
  fs.cpSync(path.join(site, 'tools'), path.join(root, 'tools'), { recursive: true });
  fs.symlinkSync(path.join(site, 'node_modules'), path.join(root, 'node_modules'), 'dir');
  fs.mkdirSync(path.join(root, 'src'));
  fs.mkdirSync(path.join(root, 'public'));
  fs.writeFileSync(path.join(root, 'public/stale.html'), 'last valid publication');
  fs.writeFileSync(path.join(root, 'src/index.md'), '# Fresh page');
  const config = path.join(root, '.eleventy.js');
  const build = () => {
    const env = { ...process.env };
    delete env.SITE_OUTPUT;
    return require('node:child_process').spawnSync(process.execPath, ['tools/eleventy.js'], {
      cwd: root, env, encoding: 'utf8', timeout: 10000,
    });
  };
  fs.writeFileSync(config, 'throw new Error("fixture build failure");');
  const failed = build();
  assert.notEqual(failed.status, 0);
  assert.match(failed.stderr, /fixture build failure/);
  assert.equal(fs.readFileSync(path.join(root, 'public/stale.html'), 'utf8'), 'last valid publication');
  assert.ok(!fs.existsSync(path.join(root, '.site-build-lock')));
  fs.writeFileSync(config, 'module.exports = () => ({ dir: { input: "src", output: process.env.SITE_OUTPUT } });');
  const passed = build();
  assert.equal(passed.status, 0, passed.stderr);
  assert.ok(fs.readFileSync(path.join(root, 'public/index.html'), 'utf8').includes('Fresh page'));
  assert.ok(!fs.existsSync(path.join(root, 'public/stale.html')));
});
