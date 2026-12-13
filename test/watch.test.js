const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');

async function until(predicate, child, log) {
  const end = Date.now() + 15000;
  while (Date.now() < end) {
    if (predicate()) return;
    if (child.exitCode !== null) throw new Error(`Watcher exited: ${log()}`);
    await delay(50);
  }
  assert.fail(`Watch event timed out: ${log()}`);
}

test('real watcher adapter delivers edit, create, asset and deletion events', { timeout: 60000 }, async t => {
  const root = path.resolve(__dirname, '..');
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'site-watch-'));
  fs.symlinkSync(path.join(root, 'node_modules'), path.join(fixture, 'node_modules'), 'dir');
  for (const name of ['tools', 'lib', 'provenance', 'src/files', 'src/THIRD-PARTY-NOTICES.txt', '.eleventy.js', 'src/_includes', 'src/_data', 'src/posts/posts.json'])
    fs.cpSync(path.join(root, name), path.join(fixture, name), { recursive: true });
  fs.mkdirSync(path.join(fixture, 'src/files'), { recursive: true });
  const post = path.join(fixture, 'src/posts/Watch.md');
  const content = body => `---\npublishedDate: "2026-01-01"\ndraft: false\n---\n${body}`;
  fs.writeFileSync(post, content('INITIAL'));
  let log = '';
  const child = spawn(process.execPath, ['tools/eleventy.js', '--watch'], { cwd: fixture, env: { ...process.env, SITE_OUTPUT: path.join(fixture, 'output') } });
  child.stdout.on('data', data => { log += data; });
  child.stderr.on('data', data => { log += data; });
  t.after(async () => {
    if (child.exitCode === null) {
      child.kill('SIGTERM');
      await Promise.race([new Promise(resolve => child.once('exit', resolve)), delay(3000)]);
      if (child.exitCode === null) { child.kill('SIGKILL'); await new Promise(resolve => child.once('exit', resolve)); }
    }
    fs.rmSync(fixture, { recursive: true, force: true });
  });
  const wait = predicate => until(predicate, child, () => log);
  const rendered = path.join(fixture, 'output/writing/watch/index.html');
  await wait(() => log.includes('SITE_WATCH_READY'));
  fs.writeFileSync(post, content('EDITED'));
  await wait(() => fs.existsSync(rendered) && fs.readFileSync(rendered, 'utf8').includes('EDITED'));
  fs.writeFileSync(path.join(fixture, 'src/files/new.png'), 'new asset');
  fs.writeFileSync(path.join(fixture, 'src/posts/New.md'), content('![new](/files/new.png)'));
  await wait(() => fs.existsSync(path.join(fixture, 'output/files/new.png')));
  fs.writeFileSync(path.join(fixture, 'src/files/new.png'), 'updated asset');
  await wait(() => fs.readFileSync(path.join(fixture, 'output/files/new.png'), 'utf8') === 'updated asset');
  fs.writeFileSync(post, content('EDITED').replace('draft: false', 'draft: true'));
  await wait(() => !fs.existsSync(rendered));
  fs.unlinkSync(path.join(fixture, 'src/posts/New.md'));
  await wait(() => !fs.existsSync(path.join(fixture, 'output/writing/new/index.html')) && !fs.existsSync(path.join(fixture, 'output/files/new.png')));
});
