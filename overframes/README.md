# YugiFaux custom overframes

Use the importer for every new card and replacement. It prepares a full-resolution WebP and updates [manifest.json](manifest.json) locally. Damned King Aldones stays on its approved [original JPEG](5995215-v1.jpg), revision 1. The importer refuses replacements for that ID.

## Import artwork

Run these commands from the website repository root with Node.js 24. Install the pinned encoder once per checkout.

```sh
npm ci --prefix tools/overframes --ignore-scripts
```

Supply the DuelingBook card link or numeric ID and a path to a still PNG, JPEG or WebP. Replace both example values with the intended card and file.

```sh
node tools/overframes/add.js "https://www.duelingbook.com/card?id=1234567" "path/to/frame.png"
node tools/overframes/check.js
```

The importer preserves the displayed dimensions and uses WebP quality 92 with smart chroma subsampling. Clean WebPs are copied without another compression pass. The next revision follows both the manifest and any existing files, including withdrawn cards. The input stays untouched. Keep private sources outside the public website.

Use a full, text-free frame. DuelingBook draws it at 813 × 1185 before scaling. Leave space for the native name, attribute, stars, effect, type, stats and scale numbers. Align Pendulum gems with the native frame. Preview the result in the Companion and check that the text stays readable.

## Publish in order

1. Publish only the new `overframes/<id>-v<revision>.webp` first. Keep all previous images available for cached manifests.
2. Once GitHub Pages deploys, verify the exact image URL printed by the importer, including its revision query.
3. Publish `overframes/manifest.json`. The Companion reads this file directly from `main`, which can update faster than Pages. Choose **Check league data** or wait for the 15-minute refresh.

To withdraw an overframe, remove its manifest entry. An empty `cards` object is valid. Run `npm test --prefix tools/overframes` for the importer tests and a check of all active files. The read-only GitHub check reports invalid mappings on pushes and pull requests. It does not rewrite uploads or publish files.
