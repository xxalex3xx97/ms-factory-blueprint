# MS Factory Blueprint

Browser tool to plan a station factory for **Main Sequence**: a top-down grid of station blocks, plus the factory floor inside them (machines, belts, ports, doors, recipes and items/min rates).

**Live site:** https://xxalex3xx97.github.io/ms-factory-blueprint/

## Features
- Station block layout with the in-game palette, rotation, move, copy, delete.
- Internal factory floor per block (14x14, 14x30, 30x30) with doorways.
- Machines and belts with toggleable ports, belt link overlay, underground length warnings.
- Splitters: the input side is drawn as a small chevron (not a port); the three output ports (right, front, left, rotating with the machine) are toggleable and exported in the game's byte order. Importing a station block file keeps the block positions as in the file.
- Recipe selection per machine, items/min rates and belt speed (Mk1-3) checks.
- Live simulation: play/pause, 1x/10x/60x; containers, machines (idle/working/starved/blocked), splitters, balancers, merges and undergrounds.
- Bottlenecks view: Flow / Blockage colours from the plan or the live simulation.
- Configurable containers (items, amounts, infinite source), recipe supply vs need, hotbar, autosave in your browser.
- Item and block icons.
- **Build factory**: pick a final recipe and the tool lays out machines, belts and docks for it. Choose which recipe parts to build (the rest become containers), preview the material cost, set dock item filters, rotate or flip the result.
- **Planner**: item picker with icons and search, rate fields that accept calculations, "inputs I already have", one node per consumer and a built-checklist.
- **Analyzer**: Cost and Power windows, plus Flow with belt-tier arrows, an overflow band and an Upgrade window.
- **Sketch tools**: CAD-style planning marks on the plan (desktop and touch).
- **Savegame import / export**: import a `.sav` design with its stations, container inventories, dock filters and underground lengths; download a `.sav` design with the game's real machine classes.
- **Mobile / tablet version** (`m.html`): touch placing with a central ghost, long-press hotbar, undo/redo, Upgrade and Sketch.
- Export guards: no underground tunnels longer than their tier allows, no connector blocks in the JSON (Blueprint Unit cannot place them).
- Inspector ports **All off / All on**, floor view dashed footprint for tall blocks, overlap marks, splitters that pull from adjacent containers and machines.
- JSON export / import. Static page (index.html + css/ + js/ plain scripts), no build step, opens from file://.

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
- [x] In-game blueprint construction: see the Blueprint Unit mod below.

## License
[PolyForm Noncommercial 1.0.0](LICENSE): free to use, modify and share, but not for commercial use. Copyright (c) 2026 SFidelis.

## Notes
Game data and icons belong to the Main Sequence developers. This is an unofficial fan tool; the license above covers only the code written here.

## File map
- `index.html`: markup only (header, panels, dialogs). Loads `css/style.css` and the `js/*.js` scripts.
- `css/style.css`: all styles.
- `js/*.js`: classic scripts, global scope (no modules, no IIFE). `<script defer>` in this order: catalog, core, model, sim, draw, input, snippets, palette, inspector, planner, panel, io, simui, panels, autosave, boot. Order matters; boot.js last (sets `window.__fb`, restores autosave, first draw).
- `js/catalog.js`: generated `CATALOG` line (icon data URIs). EA data pipeline, in order: `powershell extract/decode_bpo.ps1` (all BuildingBlocks to a temp dir) -> `python -I extract/ea_floors.py <dir>` (floors.json) -> `python -I extract/ea_blocks.py` (shapes_src.json: station blocks, levels) -> `python -I extract/gen_shapes.py` (js/shapes.js) -> `python -I extract/ea_catalog.py` (recipes, research, items, toggleable containers) -> `MS_MODS_ROOT=<EA root> python -I extract/hd_icons.py --catalog js/catalog.js`.
- Tests: `node tests/harness.mjs`, `node tests/snippets-planner.mjs`.
