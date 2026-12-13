# Resume

Edit only `noahsong-resume.html`. It is the canonical content and print layout.
The existing public PDF was checked against this source; its URL remains
`/files/noahsong-resume.pdf`. The former TeX edition is retained byte-identically
in `/Users/noahs/Backups/site-cleanup-20261210/before/resume/`.

Generate a candidate with an explicitly selected Chromium-compatible browser:

```sh
npm run resume -- --browser /absolute/path/to/chromium --output /absolute/path/to/candidate.pdf
pdftoppm -png /absolute/path/to/candidate.pdf /absolute/path/to/resume-preview
```

Inspect every page for clipping and compare extracted text with the HTML. After
review, replace `src/files/noahsong-resume.pdf` with that candidate and run `npm test`.
This is a local source change, not deployment. Browser/font versions can change
rendering and PDF metadata; retain the browser version when reproducing an edition.
The current accepted edition's verification is in the local cleanup receipt.
