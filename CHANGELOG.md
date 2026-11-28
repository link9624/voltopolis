# Changelog

Versions follow [semantic versioning](https://semver.org/): while Voltopolis is pre-1.0, a minor bump (0.x.0) means new features, a patch bump (0.x.y) means fixes.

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
