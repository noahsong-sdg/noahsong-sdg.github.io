const fs = require('node:fs');

// Eleventy 3 supplies globs; Chokidar 4 accepts files and directories.
// Watch each glob's directory so edits and newly created posts trigger builds.
function directoryTargets(targets) {
  return [...new Set(targets.map(target => {
    const glob = target.search(/[*?{[]/);
    return glob < 0 ? target : target.slice(0, target.lastIndexOf('/', glob)) || '.';
  }))];
}
function adaptWatchTargets(eleventy) {
  const getTargets = eleventy.getWatchedFiles.bind(eleventy);
  // Chokidar 4.0.3 decrements _readyCount twice on ENOENT targets, emitting
  // "ready" before existing directories finish scanning; filter missing paths.
  eleventy.getWatchedFiles = async () => directoryTargets(await getTargets()).filter(target => fs.existsSync(target));
}
module.exports = { directoryTargets, adaptWatchTargets };
