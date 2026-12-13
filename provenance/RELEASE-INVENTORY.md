Release inclusion and rights inventory (2026-12-10)

This records the observed source/build boundary, not a legal clearance.
`package.json` declares ISC but no root LICENSE establishes its intended scope;
this inventory does not grant rights over essays, PDFs, figures or third-party
material. No original author license has been invented.

- KaTeX 0.19.1 is the only node_modules content copied by configuration:
  dist/katex.min.css and dist/fonts. The installed package's MIT LICENSE names
  Khan Academy and other contributors (2013–2020); the build now includes that
  exact text at /css/KATEX-LICENSE.txt and the root notice. Build libraries are
  not copied into the static release.
- `please-upgrade-node` 3.2.0 and `semver-compare` 1.0.0 lack lock metadata, but
  their installed LICENSE files contain MIT grants. These are build-time tools,
  not redistributed browser assets. This is license-file evidence, not an
  assertion that absent metadata means absent rights.
- Google Fonts Source Serif 4 / Space Grotesk CSS and configured PostHog scripts
  are remote references in base.njk. Their bytes are not local release assets.
- CSS, browser JavaScript and ASCII art are site source. No new third-party
  browser dependency or remote image has been introduced by these fixes.
- The five Marathon PNGs retain the source edition/hash receipt in
  multifluid-figures.json. Original run inputs are unavailable. Receipt identity
  is separate from scientific validation and rights.
- Referenced resume and TQFT PDFs are distributed as authored documents;
  no license beyond their existing source records is asserted here.
- The superconductivity article's referenced photos/figures/SVGs retain their
  existing captions and footnote sources, including stated CC BY and CC
  BY-NC-SA terms. Those existing assertions were inventoried from source,
  not independently re-licensed. Manufacturer/institution photographs and
  generated diagrams do not inherit the package ISC field. Unresolved source
  rights remain unresolved; provenance/attribution alone is not permission.

The publication walker includes only local files reachable from rendered pages,
including nested SVG references. Draft/unreferenced images are not release
assets. The implementation report records the independently built release's
actual file inventory and hashes; it must be refreshed for a different release.
