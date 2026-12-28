# Used assets — exact names, source and changes

- `01-Terrain/SBS-Floor-Tiles/SBS - Isometric Floor Tiles - Small 128x64/Small 128x64/Interior/Wood/Floor_Wood_02-128x64.png` — Screaming Brain Studios, [Isometric Tiles - Floor Pack](https://screamingbrainstudios.itch.io/isotilepack), CC0 1.0. Unprojected tile samples 2, 3, 7, 11, 15, 16, recolored, scaled and repeated on walls/ribs/beams, floor and the repair plank. Original License.txt preserved.
- `04-Props/Medieval-Props/medieval_props_sheets/medieval_props_128x64_no_shadow.png` — rubberduck, [Isometric Medieval Props](https://opengameart.org/content/isometric-medieval-props), CC0 1.0, includes components by Daniel Andersson, yd, Lucian Pavel. Exact cells 128×128, 8 columns, 6 rows. Transparent margins trimmed; adjusted brightness/color, scaled, foot anchored. Used cargo cells and shelf props; shadows added. See creator's credits at source.
- `04-Props/WorkTools/hammer.png` — zisongbr (uploader), fmoreira (original attribution notice), [Stylized Low Poly Tools](https://opengameart.org/content/stylized-low-poly-tools), CC0 1.0. Trimmed, scaled and rotated for hammer animation.
- `07-Characters/Vinish-Pirates/pirate-swordswoman-256px-sheet-idle.png`, `pirate-swordswoman-256px-sheet-walk.png`, `pirate-swordswoman-256px-sheet-run.png`, with accompanying `pirate-swordswoman-256px-idle.json`, `pirate-swordswoman-256px-walk.json`, `pirate-swordswoman-256px-run.json` (same pack; may be extracted into a `pirate-swordswoman` subdirectory). Pirate Swordswoman by [vinish.dev](https://vinish.dev/free-3d-models/pirates), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Rendered by the project from the original 3D model into 2D sprite sheets and animation metadata. Prototype scales frames and selects directional animations from supplied metadata/pivots. Attribution in game Credits and attached original team license notice.
- Water jet, splash, droplets and progress-driven flooding: original procedural Canvas code. No Water Effect 01 or other Pimen sprite is embedded or included in the archive; no third-party water file is needed. The prior custom license therefore does not apply to this effect.

CC0 license: https://creativecommons.org/publicdomain/zero/1.0/.

All other structural geometry, cutaway interior sill, drainage grates, cargo pallets, flood rendering, nail drawings, lamps, lantern reflections, rope ladder, netting, ropes, pulley and anchor illustrations are original procedural Canvas code, not new external artwork. All audio (wood creaks, positional water noise, splashes, hammer hits and unlock feedback) is synthesized by original Web Audio code, with no external audio assets. Licensed assets retain their original terms. Phaser 3.90.0 — MIT, see attached license. The two project asset register files are included unchanged as reference; this list specifies only assets actually used.

## Repository paths (hold phase integration)
- Floor: `client/public/assets/tilesets/ship-repair/Floor_Wood_02-128x64.png`.
- Props: `client/public/assets/sprites/props/ship-repair/medieval_props_128x64_no_shadow.png`.
- Hammer: `client/public/assets/sprites/props/ship-repair/hammer.png`.
- Player PNGs and JSONs: reuse existing `client/public/assets/sprites/player/`. Do not duplicate.
- Preserve the three local original license notices and the existing player license. Shared registers are not overwritten. Verify these sources and associated credits are included in the project's accessible credits before final release; preview credits below.
- The integrated game uses the repository's Phaser dependency (4.2.1 declared). The separate v8 reference used Phaser 3.90.0. No second engine distribution is included.
