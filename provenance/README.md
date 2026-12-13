The five multifluid figures are historical retained copies. The receipt records
current byte identity to research commit 9d00a2e7892902af0b79ee1c7cba9466ef592697,
not a rerun or a scientifically validated result. Original solver/experiment
inputs under the retired Developer checkout are unavailable. Normal builds
validate only the site copies and need no research checkout.

For an explicitly authorized new source edition, generate a review candidate:

    node tools/refresh-figure-receipt.js --source-root /approved/edition/figures --edition EDITION_ID --output /tmp/new-figure-receipt.json

The command reads the source and exclusively creates a new receipt. It never
copies figures or replaces the accepted receipt. Review the source edition,
scientific limitations and rights, then deliberately update the copied figures
and accepted receipt together. Hash equality proves copying, not computational
reproducibility; do not remove the unavailable-input limitation without evidence.
