const path = require('node:path');
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const { temporaryOutput, productionOutput } = require('./output');
const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const watching = args.includes('--serve') || args.includes('--watch');
const production = !watching && !process.env.SITE_OUTPUT ? productionOutput(root) : null;
const output = production?.output || process.env.SITE_OUTPUT || temporaryOutput();
process.env.SITE_OUTPUT = output;
if (watching) {
  (async () => {
    const { default: Eleventy } = await import('@11ty/eleventy');
    const { adaptWatchTargets } = require('./watch-targets');
    const serve = args.includes('--serve');
    const eleventy = new Eleventy(undefined, output, { runMode: serve ? 'serve' : 'watch' });
    adaptWatchTargets(eleventy);
    await eleventy.init();
    const rebuild = await eleventy.watch();
    // Eleventy 3 updates its search cache on unlink but does not rebuild.
    eleventy.watcher.on('unlink', file => {
      rebuild(file).catch(error => { console.error(error); process.exitCode = 1; });
    });
    if (serve) {
      const portArg = args.find(arg => arg.startsWith('--port='));
      await eleventy.serve(portArg ? Number(portArg.slice(7)) : undefined);
    }
    console.log(`SITE_WATCH_READY ${output}`);
    for (const signal of ['SIGINT', 'SIGTERM']) {
      process.once(signal, async () => {
        await eleventy.stopWatch();
        if (!process.env.SITE_KEEP_OUTPUT) fs.rmSync(output, { recursive: true, force: true });
        process.exit(0);
      });
    }
  })().catch(error => { console.error(error); process.exitCode = 1; });
} else {
  try {
    const result = spawnSync(process.execPath, [path.join(root, 'node_modules/.bin/eleventy'), ...args], {
      cwd: root, stdio: 'inherit', env: process.env,
    });
    if (result.error) throw result.error;
    process.exitCode = result.status ?? 1;
    if (!process.exitCode) production?.publish();
  } finally { production?.close(); }
}
