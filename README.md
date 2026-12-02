[![Buy me a Redbull](https://img.buymeacoffee.com/button-api/?text=Buy%20me%20a%20Redbull&emoji=%E2%98%95&slug=SFidelisFPV&button_colour=5F7FFF&font_colour=ffffff&font_family=Bree&outline_colour=000000&coffee_colour=5F7FFF)](https://www.buymeacoffee.com/SFidelisFPV)

<p align="center">
  <img src="docs/banner.svg" alt="MS Factory Blueprint" width="100%">
</p>

<p align="center">
  <a href="https://xxalex3xx97.github.io/ms-factory-blueprint/"><img alt="Live site" src="https://img.shields.io/badge/live%20site-open-22d3ee?style=for-the-badge"></a>
  <a href="LICENSE"><img alt="License: PolyForm Noncommercial 1.0.0" src="https://img.shields.io/badge/license-PolyForm%20NC%201.0.0-f5a524?style=for-the-badge"></a>
  <a href="https://github.com/xxalex3xx97/MSBlueprintUnit"><img alt="Companion mod" src="https://img.shields.io/badge/mod-Blueprint%20Unit-7dd3fc?style=for-the-badge"></a>
</p>

<p align="center">
  Browser tool to plan a station factory for <b>Main Sequence</b>: a top-down grid of station blocks, plus the factory floor inside them (machines, belts, ports, doors, recipes and items/min rates).<br>
  Static page, no build step, opens from <code>file://</code>.
</p>

<p align="center"><b><a href="https://xxalex3xx97.github.io/ms-factory-blueprint/">Open the live site</a></b> · <a href="https://xxalex3xx97.github.io/ms-factory-blueprint/m.html">Mobile / tablet version</a></p>

---

## How it works

<p align="center">
  <img src="docs/flow.svg" alt="Plan on the site, export the JSON, paste it in Blueprint Unit, built in the game" width="100%">
</p>

Plan here, export the JSON, and the companion mod [Blueprint Unit](#companion-mod-blueprint-unit) builds it on your station in the game.

## Features

<table>
<tr>
<td width="50%" valign="top">

### Layout and floor
- Station block layout with the in-game palette, rotation, move, copy, delete.
- Internal factory floor per block (14x14, 14x30, 30x30) with doorways.
- Floor view shows a dashed footprint one level up for tall blocks.
- Overlap marks, undo / redo, hotbar, autosave in your browser.
- Item and block icons.

### Machines and belts
- Machines and belts with toggleable ports, belt link overlay, underground length warnings.
- Inspector ports **All off / All on**: one click per machine.
- Splitters: the input side is a small chevron (not a port); the three output ports (right, front, left, rotating with the machine) are toggleable and exported in the game's byte order. Splitters pull from adjacent containers and machines.
- Configurable containers (items, amounts, infinite source).

</td>
<td width="50%" valign="top">

### Recipes and simulation
- Recipe selection per machine, items/min rates and belt speed (Mk1-3) checks.
- Live simulation: play / pause, 1x / 10x / 60x; containers, machines (idle / working / starved / blocked), splitters, balancers, merges and undergrounds.
- Bottlenecks view: Flow / Blockage colours from the plan or the live simulation.
- Recipe supply vs need.

### Build factory and planner
- **Build factory**: pick a final recipe and get machines, belts and docks laid out for it. Choose which recipe parts to build (the rest become containers), preview the material cost, set dock item filters, rotate or flip the result.
- **Planner**: item picker with icons and search, rate fields that accept calculations, "inputs I already have", one node per consumer, built-checklist.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### Analyzer and sketching
- **Analyzer**: Cost and Power windows.
- **Flow**: belt-tier arrows, overflow band and an Upgrade window.
- **Sketch tools**: CAD-style planning marks on the plan (desktop and touch).

</td>
<td width="50%" valign="top">

### Save, export and mobile
- **Import save** (`.sav`): pick a station from a savegame; stations, container inventories, dock filters and underground lengths come in.
- **Download `.sav`** design with the game's real machine classes.
- JSON export / import. Export guards: no underground tunnel longer than its tier allows, no connector blocks (Blueprint Unit cannot place them).
- **Mobile / tablet version** (`m.html`): touch placing with a central ghost, long-press hotbar, undo / redo, Upgrade and Sketch.

</td>
</tr>
</table>

## Companion mod: Blueprint Unit
[**MSBlueprintUnit**](https://github.com/xxalex3xx97/MSBlueprintUnit) turns a plan from this site into a real factory in Main Sequence. Its page is linked from the Help dialog (**?** in the site header).

**What it does**
- Adds a **Blueprint Unit** station block (researched under Computation Science).
- You export the JSON here (File > Export), open the unit in the game and paste it in.
- The window shows the net **modification cost** before anything is built.
- **Build** places the machines, belts and ports on your station. Parts that already match are kept, different ones are changed in place, stale ones are removed and refunded to the unit. A splitter whose ports differ is replaced.
- With the optional **Station Build** checkbox the unit also places the station blocks of the JSON first (a block in the way is removed, research and cost are checked).

**What you need:** Main Sequence and MSCore (installed with MSCoreManager): MSCore 0.7.6 or newer, 0.8.0 for Station Build, 0.8.1 so hand deconstruction refunds into your own inventory. Install steps are in the mod's README.

## Roadmap
- [x] Savegame station selection: load a save and pick one of its stations to plan or edit.
- [x] In-game blueprint construction: see the Blueprint Unit mod above.

## License
[PolyForm Noncommercial 1.0.0](LICENSE): free to use, modify and share, but not for commercial use. Copyright (c) 2026 SFidelis.

## Notes
Game data and icons belong to the Main Sequence developers. This is an unofficial fan tool; the license above covers only the code written here.

<details>
<summary><b>File map (for contributors)</b></summary>

- `index.html`: markup only (header, panels, dialogs). Loads `css/style.css` and the `js/*.js` scripts.
- `css/style.css`: all styles.
- `js/*.js`: classic scripts, global scope (no modules, no IIFE). `<script defer>` in this order: catalog, core, model, sim, draw, input, snippets, palette, inspector, planner, panel, io, simui, panels, autosave, boot. Order matters; boot.js last (sets `window.__fb`, restores autosave, first draw).
- `js/catalog.js`: generated `CATALOG` line (icon data URIs). EA data pipeline, in order: `powershell extract/decode_bpo.ps1` (all BuildingBlocks to a temp dir) -> `python -I extract/ea_floors.py <dir>` (floors.json) -> `python -I extract/ea_blocks.py` (shapes_src.json: station blocks, levels) -> `python -I extract/gen_shapes.py` (js/shapes.js) -> `python -I extract/ea_catalog.py` (recipes, research, items, toggleable containers) -> `MS_MODS_ROOT=<EA root> python -I extract/hd_icons.py --catalog js/catalog.js`.
- Tests: `node tests/harness.mjs`, `node tests/snippets-planner.mjs`.

</details>
