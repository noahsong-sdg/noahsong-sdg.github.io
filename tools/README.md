# Writing a post

For voice rules, visual sourcing, quantitative `styleprofile` verification, KaTeX currency escaping, and the blog-styled Plannotator review loop, see [../STYLE-GUIDE.md](../STYLE-GUIDE.md).

Create a Markdown file in `src/posts`. Its filename becomes the title unless you add a `title` field. Start from `tools/Blog post.md`; Obsidian's Templates command fills its date placeholder when this folder is selected as the template folder. When copying manually, replace the placeholder with a quoted date such as `"2026-10-07"`.

Write public text between `<!-- PUBLIC ESSAY START -->` and `<!-- PUBLIC ESSAY END -->`. Anything before or after those markers is omitted from the generated article. Both markers are required when either is present; a malformed pair stops the build instead of risking publication. Older posts without markers continue to publish in full. The GitHub repository is public, so do not commit genuinely private notes inside `src/posts`; keep those in the parent Obsidian vault outside this repository.

Keep `draft: true` while writing. Set `draft: false` to publish. A valid `publishedDate` in `YYYY-MM-DD` format is required. Future dates publish immediately; they do not schedule publication. Posts appear newest first by this date. The display date and URL are generated automatically. Once a post is published, preserve its filename/title or set an explicit `permalink` to preserve its URL.

Run `npm start` to preview, `npm test` to build and verify, and `npm run build` for production output. Only `src` becomes site content. Verification builds into a process-owned temporary directory and removes it after tests. Every preview owns its own temporary output (printed at startup), removed on normal shutdown; concurrent checks cannot clear it. Production builds stage fresh output and replace `public` only after success, withdrawing stale draft pages and assets. A `.site-build-lock` refuses competing production writers and `npm run clean`; after an interrupted build, verify its process is stopped before removing the lock and abandoned `.site-build-*` directory. `node tools/test.js --publish` publishes only the exact output that passed tests and is used by release CI. No command deploys locally.

Use Node 26.5.0 (`.node-version`) and npm 11.17.0; package engines accept Node 26.5+ within 26 and npm 11.17+ within 11. npm rejects unsupported engines through `.npmrc`. Explicit `SITE_OUTPUT` is reserved for caller-owned disposable output, such as fixture tests; do not point it at a preview owned by another process.

## Dependency compatibility

The overrides use Chokidar 4 and argparse 2 to remove vulnerable `braces` and `sprintf-js` dependency chains while retaining Eleventy 3.1.6. Eleventy 3 supplies watcher globs, so the development runner converts those targets to directories for Chokidar 4. Use `npm start` for this adapter. Build output, Markdown/YAML parsing, editing existing posts, creating new posts, and the development server were checked with these overrides.

## Updating an imported essay

`npm run import-post -- /absolute/note.md --force` replaces that essay as a draft.
Ownership records under `tools/imported-assets/` identify images created by the
importer. Reimport removes only unchanged owned images no longer selected and not
referenced elsewhere in source. Modified, shared, manual, and old imports without
ownership records are preserved. Conflicting replacement of manual or shared images
fails before publication; rename the selected image or review that conflict manually.
Input validation completes before writes, and a failed publication rolls back files.
Review the returned `removed` and `preserved` lists. Ownership metadata does not
authorize deleting unrelated attachments or private vault content.
