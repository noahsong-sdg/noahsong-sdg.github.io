# Noah Song's website

Personal website and technical writing, built with Eleventy. Originally based on
[smol 11ty starter](https://github.com/5t3ph/smol-11ty-starter).

Run `npm ci`, then `npm test` to build and check publication. `npm start` serves
the site locally. The Pages workflow runs the same tests before uploading the
generated `public/` directory.

Use `npm run import-post -- /absolute/note.md` to import a selected essay as a
draft with its referenced images. Review the imported content before publishing.

Only assets referenced by rendered public pages, stylesheets, or script imports
are copied from `src/files/`. Public-safe draft figures can stay in source;
genuinely private notes and attachments belong outside this public Git repository.
Missing published asset references fail the build; shared files such
as the resume retain their existing URLs.

The [resume](resume/README.md) has one HTML authoring source and an explicit PDF
generation command. `npm run clean` removes only generated `public/`; it preserves
source, dependencies, and the published PDF source asset.

For blog voice, visual sourcing, `styleprofile` verification, and Plannotator review workflow, see [STYLE-GUIDE.md](STYLE-GUIDE.md) and [tools/README.md](tools/README.md).
