# Voltopolis

**Where does your power come from?** Enter a US ZIP code and Voltopolis draws the power plants on your part of the grid as a retro, city-builder-style pixel map, along with your grid region's fuel mix, plant counts, and links for every plant.

![Voltopolis map of the Denver area](.github/screenshot.png)

**Live site:** https://link9624.github.io/voltopolis/

## What it does

- **ZIP → power company → grid region.** Looks up the electric companies serving a ZIP code (EPA Power Profiler). If more than one serves it, it asks which one is yours, with an "I don't know" option.
- **Your power: where it comes from.** The official EPA eGRID2023 fuel mix for your grid region (eGRID subregion), with the number of plants and the total capacity behind each fuel.
- **Your power: what it costs.** A typical monthly bill at your power company's price (adjustable usage slider), your company vs state vs U.S. price per kWh, and price history since 2010, inflation-adjusted by default.
- **The map.** A pannable pixel-art map of the whole lower 48 (Alaska, Hawaii and Puerto Rico get their own), with 12,612 US power plants as animated 16-bit sprites at their real locations. Dashed lines run to your home from the 12 plants that make the most of your region's electricity. Sprites and labels never overlap at any zoom: crowded plants are nudged apart or grouped into "+N" clusters.
- **Made elsewhere.** An estimate of how much of your region's power came in from neighboring regions in 2023, and from where (EIA-930 grid data), shown in the mix panel and as arrows in the region view.
- **Guided tour.** Each time you enter a ZIP, the app offers a one-minute tour of the real app: the whole country, your house, your biggest supplier, the mix and the cost. "Don't ask again" (or the switch in About) stops the offer, and you can replay it from About anytime.
- **Imported power in the mix.** An "Include imported power" checkbox (on by default) adds "Imported from …" rows to the fuel mix, so it covers everything your region uses, not just what it makes. Plant details show each plant's estimated share of the power used at your ZIP, local or imported.
- **My region / + Imports / All.** "+ Imports" (default) draws your region's plants plus those in the regions it imports from (blue dashed tags). "My region" hides the imports; "All" adds every other plant in gray.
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
- **Imports and exports between regions:** our estimate from [EIA-930](https://www.eia.gov/electricity/gridmonitor/) hourly data for 2023 (demand, generation, interchange between balancing authorities), mapped to eGRID subregions with eGRID plant locations. Flows inside multi-region markets (PJM, MISO, SPP, NYISO) aren't metered, so those are assigned to nearby parts of the same market that had a surplus. See `tools/flows.py`.
- **Prices:** state and U.S. residential averages from [EIA-861M](https://www.eia.gov/electricity/data/eia861m/) (monthly, 2010 – Sep 2026); utility residential averages from EIA-861 2024 as compiled by NREL ([OpenEI, CC BY 4.0](https://data.openei.org/submissions/8563)); inflation adjustment with BLS CPI-U. Averages are total residential revenue divided by kWh sold, so individual rate plans differ.
- **ZIP centroids:** the [zipcodes](https://github.com/davglass/zipcodes) npm package.

## Testing

`tools/spotcheck.py` runs the app in headless Chrome for 22 ZIPs across the country, at desktop and phone sizes. It checks:

- no JavaScript errors
- plants and the YOU marker are drawn
- the mix adds up to about 100%
- no labels overlap
- the bill and price are believable
- the region view works

Screenshots, contact sheets and `report.json` go to `tools/out/spotcheck/`:

```sh
pip install playwright pillow && python3 -m playwright install chromium
cd tools && python3 spotcheck.py            # or: python3 spotcheck.py 20120 80202
```

`tools/tourcheck.py` walks the guided tour for 5 ZIPs at phone and desktop sizes. It checks:

- every highlighted element is on screen and not covered by the tour card
- "Done" restores the normal screen
- the tour doesn't come back after a reload
- "I've been here before" and closing partway both work

Screenshots of each step go to `tools/out/tourcheck/`.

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

python3 eia930_annual.py 2023            # downloads and sums EIA-930 into tools/data/eia930_2023_annual.json
python3 flows.py                         # docs/data/flows.json (imports/exports by region)
python3 prices.py                        # docs/data/prices.json (add --from-raw <HS861M xlsx> <iou csv> <non-iou csv> to refresh the summaries)
```

Run `terrain_tiles.mjs` again after changing `docs/terrain.js` or `geo.json`. It renders each map once (about 3 seconds for the lower 48) and `tiles.py` cuts it into 512-pixel exact-palette PNG tiles, so phones never have to draw the terrain themselves.

When EPA publishes a new eGRID year, point `prep_egrid.py` at the new workbook and update the sheet names (`PLNT23`, `SRL23`, `GEN23`) and the year labels in the app.

## Credits and licenses

- EPA eGRID and Power Profiler data are US government works (public domain).
- Natural Earth data is public domain. us-atlas, world-atlas and topojson-client are ISC-licensed (© Mike Bostock). earth-lakes-10m is MIT-licensed.
- ZIP centroids come from the zipcodes package (BSD license, © 2007 Dav Glass).
- Pixelify Sans and VT323 are under the SIL Open Font License 1.1. The license texts are in `docs/fonts/`.
- The sprites and terrain art are original pixel art made for this project.
