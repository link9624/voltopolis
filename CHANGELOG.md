# Changelog

Versions follow [semantic versioning](https://semver.org/): while Voltopolis is pre-1.0, a minor bump (0.x.0) means new features, a patch bump (0.x.y) means fixes.

## 0.7.3 — 2026-11-28

- **Tour: new "Plant details" step** after "Your biggest supplier". It scrolls the panel to the plant's facts (size, 2023 output, distance, age, operator) and the links below them (satellite view, Google Maps, EIA plant data, Wikipedia, website search). On phones the panel grows taller for this step so they all fit.
- The tour's "Your home" step mentions zooming (pinch, or + and −) and outlines the zoom buttons.
- **Regions mode turns off at full zoom.** Zooming all the way in while in Regions mode switches back to power plants, with a short notice.
- **Regions button stands out when on:** bright yellow, with an ✕ in place of the map icon, and a short pulse when it turns on, so it's clear where to tap to turn it off.

## 0.7.2 — 2026-11-28

- **The tour is offered every time you enter a ZIP**, not just the first time. That includes a reload or a shared link. The welcome card now has **Not now** (closes it this time), **Show me around**, and a **Don't ask again when I enter a ZIP** checkbox. Finishing or skipping the tour no longer turns the offer off; only that checkbox does.
- About has a matching **Offer the tour when I enter a ZIP** switch to turn it back on. **Take the tour** in About and `?tour` always work.
- Entering a new ZIP while the tour is running closes the tour first.
- `tourcheck.py` checks the offer comes back for the next ZIP, plus "Not now", "Don't ask again" and the About switch.

## 0.7.1 — 2026-11-28

- **Data sources pop-up.** Every source in one list, with links and a line on what each is used for: plants and grid regions, imported power, prices and the map. Open it from the end of the tour ("Learn more about the sources"), from About, from the new "About & tour · Data sources" links at the bottom of Your power, or from the start screen.
- **Tour cards no longer cover what they're showing.**
  - Each step is now one or two short lines.
  - Each step lists what must stay visible (the plant on the map, the import plants, the region map, the mix rows or price comparison), and the card goes where it covers the least of it.
  - On phones the bottom panel sits lower during the tour so the card fits above it, and plants are moved into view above the panel.
  - **Hide** on the card (or a tap on the dimmed screen) tucks it away so you can see everything; tap again to bring it back.
  - The title bar names the step.
- After the tour, the panel goes back to **Where it comes from** instead of staying on the cost tab.
- The "Blue-tagged plants: regions you import from" hint under the switch is now blue, to match the import tags.
- `tourcheck.py` also checks how much of each step's context the card covers, Hide/Show, the sources button and the tab after the tour.

## 0.7.0 — 2026-11-28

- **Guided tour for new visitors.** After you enter a ZIP (and pick your power company, if asked), a welcome card offers a one-minute tour, or "I've been here before" to skip it for good. The tour drives the real app, highlighting each part with the rest of the screen dimmed:
  1. The big picture: the whole country by grid region, with the color key.
  2. Your grid region: what it makes, its main fuels and how much it imports.
  3. Your home on the map.
  4. Imported or not: the My region / + Imports / All switch, naming the regions you import from.
  5. Your biggest supplier: the plant that makes the most of your ZIP's power.
  6. An imported supplier, when there is one.
  7. Your power mix.
  8. What it costs.
  9. You're all set.
- At the end, or if you close it partway (✕ or Esc), the app returns to its normal screen with your settings as they were. It works on phones and desktops, with arrow keys and Esc on desktop.
- Replay it from **About → Take the tour** (on phones: "About the data and method" at the bottom of Your power), or by adding `?tour` to the link.
- New test `tools/tourcheck.py` walks the tour for 5 ZIPs on phone and desktop. It checks every highlight is on screen and not covered by the card, the screen is restored at the end, the tour doesn't return on reload, and "I've been here before" and closing partway both work. `spotcheck.py` now skips the tour.

## 0.6.2 — 2026-11-27

- **Fuel filters are exact.** Plants that overlap at a zoom level merge into one sprite with a "+N" count. Before, a merged sprite stayed lit if any plant in it matched the filter, so a wind farm could show under "natural gas". Now matching plants are placed first and only merge with each other, so every lit sprite is the fuel you picked. Checked across 5 ZIPs, phone and desktop, every filter and several zoom levels.
- **"At this spot" list in plant details.** When other plants share the same sprite, you see how many and what types (with sprites), then a row per plant: name, type, size in MW, and its share of your ZIP's power (or "imported", "not your supply", "storage"). Every type gets at least one row. If the plant you picked is hidden under another sprite, it says which one the map shows.

## 0.6.1 — 2026-11-27

- **Regions is now a mode that stays on.** Tap Regions (or zoom all the way out) and the map shades every grid region. It stays that way as you zoom in, using the full-detail terrain, until you tap Regions again, pick a plant, or use "Zoom in on this region". Turning it off returns to plants where you are, or near home if you were looking at the whole country. A new ZIP always starts on plants.
- The map notes in the mix tab and the About page mention the Regions button and the imports estimate.

## 0.6.0 — 2026-11-27

- **Imported power in the mix.** The "Where it comes from" tab now runs: power company (no white box), summary bar, then an **Include imported power** checkbox (on by default, remembered). When it's on, each source of imports is its own row, e.g. "Imported from Canada 9%" next to Hydro and Nuclear, with that region's main fuels. Local fuels are scaled to the share made inside your region, so the rows add up to 100% of what your region uses. When it's off, you see only power made inside your region (EPA's mix). The summary bar and the phone's bottom strip follow the checkbox.
- The long imports explanation is now behind a **Learn more** link.
- **Phone: swipe the panel down** (by its title bar, or from the top of its content) to tuck it into a slim bar at the bottom and see the map. Tap the bar or swipe up to bring it back. The tucked bar shows the selected plant or region. Selecting something else reopens it.
- **Regions button** next to the ZIP jumps to the whole-country region view; tap it again to return to your area. On narrow phones, Share becomes an icon to make room.
- In region details, import rows all look the same, with share bars. A note explains that Canadian and Mexican plants aren't on the map.
- Fixed a strip of content showing between the panel title and the tabs on phones.

## 0.5.1 — 2026-11-27

- **Plant details show how much of your power the plant supplies:** "Share of the power used in ZIP 20120 ≈ 6.5%", with a one-line explanation. For plants in your region it's the plant's share of the region's output times the part of your region's power made locally. For plants in regions you import from, it's the plant's share of that region times that region's share of your power. Other plants show 0%, with the reason.
- Imported plants spell out the math, e.g. "6.6% of Mid-Atlantic's output × 22.0% of your power comes from Mid-Atlantic = 1.5% of the power used in your ZIP", and explain how imports reach you.
- "Biggest plants supplying you" in the mix tab ranks local and imported plants together by share of your ZIP's power. Imported ones are marked (in Manhattan, two upstate plants make the top five). Tapping one while on "My region" switches the map to "+ Imports" so it's visible.
- No more bare dashes in plant details. Missing values say "Not listed" or "None reported", and a note explains negative or missing output and storage sites.

## 0.5.0 — 2026-11-27

- **New terrain, closer to SimCity.** Mostly green land with gentle shading instead of loud color blocks:
  - Mountains are real hillshaded relief (light from the northwest) with forested slopes, grey rock higher up and snow only on the peaks. The striped Appalachians are now wooded ridges.
  - Forests are drawn as little pixel trees.
  - Farmland is large, soft fields, mostly green with some wheat and plowed ones, instead of a busy patchwork.
  - The plains are olive green, drying gradually to the west, instead of a big yellow band.
  - Desert is a muted sand with scattered shrubs.
  - Biome edges wander naturally instead of following straight lines.
- The Layers terrain key now shows real crops of the map.
- **Spot checks:** `tools/spotcheck.py` opens 22 ZIPs across the country (every grid region plus Alaska, Hawaii, Puerto Rico and the no-price cases) at desktop and phone sizes. It checks for JS errors, plants and the YOU marker, mix totals, overlapping labels, believable prices and the region view, and saves screenshots and contact sheets. All 44 runs pass.
- Detroit (ZIPs listed under the old city utility) now uses DTE's price.

## 0.4.1 — 2026-11-27

- When there's no price for your power company (or you chose "Mine isn't listed"), the cost tab now says so right under the bill estimate and lists your company as "no price on file" in the comparison, instead of only in the fine print.
- Fixed the bill box being clipped (it shared a style name with the start screen), which also stacked the start screen's sprites.
- Start screen mentions what your power costs.

## 0.4.0 — 2026-11-27

- **What it costs.** The "Your power mix" panel is now **Your power**, with two tabs: *Where it comes from* (the mix, as before) and *What it costs*.
  - A typical monthly bill for your ZIP, using your power company's residential average price (EIA-861 for 2024 via NREL, brought up to date with your state's change since) and your state's average use. A slider sets your own monthly kWh, remembered on this device.
  - Your company vs your state vs the U.S. (last 12 months through September 2026, EIA-861M), with the monthly cost of each at your usage, and where your state ranks.
  - Price history since 2010 for your state and the U.S., **adjusted for inflation by default** (BLS CPI-U, today's dollars) with a switch to show prices as paid at the time.
  - Notes for states with retail choice and for utilities not in the rate data (state average used).
- Phone: the bottom strip now reads "Your power" and shows an estimated monthly bill.
- New tool: `prices.py` builds `docs/data/prices.json`; source summaries are in `tools/data/`.

## 0.3.0 — 2026-11-27

- **Made elsewhere.** New estimate of how much of each region's 2023 power came in from neighboring regions, and from where, based on EIA's hourly grid data (EIA-930 demand, generation and metered flows between grid operators). Shown in your power mix, in every region's details, and as arrows in the region view. Alaska, Hawaii and Puerto Rico are marked as island grids.
- **Three-way plant switch: My region / + Imports / All.** "+ Imports" (the new default) adds plants in the regions yours buys power from, with blue dashed name tags. "All" adds everything else in gray.
- **Power company not listed?** Every ZIP now has a "Not your company?" button and a "Mine isn't listed" choice, for city, village and co-op utilities missing from EPA's ZIP list (for example Endicott Municipal Light in 13760).
- Low-zoom "+N" badges now show only on your own region's clusters, to cut clutter.
- New tools: `eia930_annual.py` (download and sum EIA-930 for a year) and `flows.py` (the import/export estimate); the 2023 summary is in `tools/data/`.

## 0.2.0 — 2026-11-27

- **Whole-US map.** The map now covers the entire lower 48 at every zoom instead of a ~700-mile window around your ZIP. Alaska, Hawaii and Puerto Rico each get their own map. Terrain is pre-rendered into tiles that load as you pan, so phones stay fast.
- **Region view.** Zoom all the way out to see every grid region shaded by its biggest source, each with a mini mix bar. Tap a region for its full mix, plant count, capacity and biggest plants, or zoom in on it.
- **My region / All plants.** The map starts with only your grid region's plants. "All plants" adds everyone else's in gray, and gray plants never get grouped with yours.
- Version number shown on the start screen, in the top bar and in the About box (replaces "Prototype").
- Puerto Rico ZIPs now show PREPA (operated by LUMA Energy) as the power company instead of "Utility #0".
- ZIPs outside the map (Guam, American Samoa and the other Pacific territories) get a clear message.

## 0.1.0 — 2026-11-27

First public version.

- ZIP code → electric company → eGRID grid region (EPA Power Profiler), with a picker when several companies serve a ZIP.
- Grid-region fuel mix from EPA eGRID2023, with plant counts and capacity per fuel.
- 12,612 plants as animated pixel sprites, collision-free at every zoom, pinch zoom, phone layout.
- Plant details with satellite view, Google Maps, EIA record, Wikipedia and web-search links.
