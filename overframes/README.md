# YugiFaux custom overframes

The Companion reads [manifest.json](manifest.json) from this folder on `main`. The file is also available at [the public website](https://xtremetyler.github.io/yugifaux-banlist/overframes/manifest.json). The demo maps [Polyflora Hexbloom](https://www.duelingbook.com/card?id=5945201) to [revision 1](5945201-v1.png).

## Add or update a card

1. Use the numeric ID from the DuelingBook card link.
2. Save the full, text-free frame as `<id>-v<revision>.png` or `.webp` here. DuelingBook displays it at 813 × 1185 before scaling. Keep the name, attribute, stars, effect text, type, stats and scale numbers off the art. For Pendulum cards, align the scale gems with the native frame. The Companion keeps your gems visible and shows the native background behind the Pendulum effect so decorations cannot obscure the text.
3. Add an entry in `manifest.json` under `cards`. Use the absolute HTTPS URL in this website’s `/yugifaux-banlist/overframes/` directory. Use a positive integer revision and a new filename for each replacement. The Companion adds its own revision query.
4. Publish the artwork and the manifest together. Once Pages finishes deploying, choose **Check league data** in the Companion, or wait for the next 15-minute refresh. Keep previous images available for players who still use a cached manifest.

To withdraw an overframe, remove its entry. An empty `cards` object is valid. Avoid uploading private images here. Everything in this folder is public.
