# Voltopolis

**Where does your power come from?** Enter a US ZIP code and Voltopolis draws the power plants on your part of the grid as a retro, city-builder-style pixel map, along with your grid region's fuel mix, plant counts, and links for every plant.

![Voltopolis map of the Denver area](.github/screenshot.png)

**Live site:** https://link9624.github.io/voltopolis/

## What it does

- **ZIP → power company → grid region.** Looks up the electric companies serving a ZIP code (EPA Power Profiler). If more than one serves it, it asks which one is yours, with an "I don't know" option.
- **Your power mix.** The official EPA eGRID2023 fuel mix for your grid region (eGRID subregion), with the number of plants and the total capacity behind each fuel.
- **The map.** A pannable pixel-art map of the whole lower 48 (Alaska, Hawaii and Puerto Rico get their own), with 12,612 US power plants as animated 16-bit sprites at their real locations. Dashed lines run to your home from the 12 plants that make the most of your region's electricity. Sprites and labels never overlap at any zoom: crowded plants are nudged apart or grouped into "+N" clusters.
- **My region / All plants.** By default only your grid region's plants are drawn. Switch to "All plants" to add everyone else's in gray: they're nearby, but they aren't part of your mix.
- **Region view.** Zoom all the way out to see every grid region shaded by its biggest source, with a mini mix bar on each. Tap one for its full mix, plant count and biggest plants.
- **Plant details.** Capacity, 2023 output, operator, year online, share of your region, plus links to a satellite view, Google Maps, the plant's EIA record, Wikipedia and a web search.
- **Works on phones.** Pinch zoom, bottom sheets and pop-ups, no page scrolling.
- **Shareable.** `…/voltopolis/#80202` opens straight to that ZIP.

## Repository layout

```
docs/     The website. Plain HTML, CSS and JS with no build step. GitHub Pages serves this folder.
  index.html, app.js, style.css   app shell, logic and styling
  terrain.js                      pixel-art terrain renderer (used by tools/ and the start screen)
  terrain/                        pre-rendered map tiles: L48, AK, HI, PR (+ water animation frames)
  data/                           plants, grid regions, utilities, ZIP lookups, geography, map worlds (JSON)
  sprites/                        animated GIF sprites, still PNGs, sprite bounding boxes
  fonts/                          self-hosted Pixelify Sans and VT323 (with their OFL licenses)
tools/    Scripts that regenerate docs/data and docs/sprites from the source data.
```

## Run locally

The data loads with `fetch`, so serve the folder rather than opening the file directly:

```sh
cd docs
python3 -m http.server 8000
# open http://localhost:8000  (or http://localhost:8000/#80202)
```

## Deploy

**GitHub Pages:** in the repo, go to **Settings → Pages → Build and deployment**, set Source to **Deploy from a branch**, then pick Branch **`main`** and folder **`/docs`** and click **Save**. About a minute later the site is at https://link9624.github.io/voltopolis/. Every push to `main` redeploys it.

Any other static host works too (Netlify, Cloudflare Pages, Vercel): publish the `docs/` folder with no build command.

## Data sources and caveats

- **Plants:** [EPA eGRID2023](https://www.epa.gov/egrid) rev2. 12,612 plants with 2023 capacity, net generation, operator, location and grid region, built from EIA forms 860 and 923.
- **ZIP → power company → grid region:** [EPA Power Profiler](https://github.com/USEPA/power-profiler) ZIP lookup.
- **Fuel mix:** eGRID2023 subregion resource mix. It counts electricity *generated inside* the region in 2023. Power traded with neighboring regions isn't included, and it isn't a utility's own contract mix.
- **Map:** state lines from US Census via [us-atlas](https://github.com/topojson/us-atlas). Canada, Mexico and lakes from [Natural Earth](https://www.naturalearthdata.com/) via world-atlas and @geo-maps/earth-lakes-10m. The grid-region outline is EPA's representational subregion map. Mountains, deserts and farmland are hand-drawn for looks, not elevation or land-use data.
- **ZIP centroids:** the [zipcodes](https://github.com/davglass/zipcodes) npm package.

## Versions and releases

The current version is set in one place, the `<meta name="app-version">` tag in `docs/index.html`, and shows on the start screen, in the top bar and in the About box. See [CHANGELOG.md](CHANGELOG.md) for what changed in each version.

To release a new version (from `tools/`):

```sh
node bump-version.mjs 0.3.0      # updates the version and the ?v= cache-busting links in docs/index.html
# add a "## 0.3.0" section to CHANGELOG.md, then:
git commit -am "Release 0.3.0" && git tag v0.3.0 && git push --follow-tags
```

## Updating the data

Everything in `docs/data` and `docs/sprites` can be rebuilt from source. From `tools/`:

```sh
npm ci                                   # Node 18+
pip install -r requirements.txt          # Python 3.10+

node geo.mjs                             # docs/data/geo.json (states, Canada/Mexico, lakes)

# Put the source data in tools/raw/ (git-ignored):
#   raw/egrid2023_data_rev2.xlsx   from https://www.epa.gov/egrid/detailed-data
#   raw/power-profiler/            git clone https://github.com/USEPA/power-profiler raw/power-profiler
python3 prep_egrid.py                    # plants.json, regions.json, utilities.json, zips/

node sprites.mjs                         # redraws every sprite into docs/sprites

node terrain_tiles.mjs && python3 tiles.py   # re-renders the map tiles into docs/terrain + docs/data/worlds.json
```

Run `terrain_tiles.mjs` again after changing `docs/terrain.js` or `geo.json`. It renders each map once (about 3 seconds for the lower 48) and `tiles.py` cuts it into 512-pixel exact-palette PNG tiles, so phones never have to draw the terrain themselves.

When EPA publishes a new eGRID year, point `prep_egrid.py` at the new workbook and update the sheet names (`PLNT23`, `SRL23`, `GEN23`) and the year labels in the app.

## Credits and licenses

- EPA eGRID and Power Profiler data are US government works (public domain).
- Natural Earth data is public domain. us-atlas, world-atlas and topojson-client are ISC-licensed (© Mike Bostock). earth-lakes-10m is MIT-licensed.
- ZIP centroids come from the zipcodes package (BSD license, © 2007 Dav Glass).
- Pixelify Sans and VT323 are under the SIL Open Font License 1.1. The license texts are in `docs/fonts/`.
- The sprites and terrain art are original pixel art made for this project.
