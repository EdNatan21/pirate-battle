# Runtime assets

The build uses 68 files from the challenge's art and audio package. PixiJS loads 44 arena PNGs from `public/assets/arena/`. Vite imports 19 interface PNGs and five WAVs directly from the selected paths under `reference/assets/`. The [runtime input manifest](evidence/phase-07/runtime-inputs.txt) lists those 24 build imports.

## Runtime arena subset

| Runtime group | Source from `reference/assets/png/default/` | Use |
| --- | --- | --- |
| `water.png` | `tiles/tile_73.png` | Repeated water texture |
| `island-green-*.png` | Tiles 6–9, 22–25, 38–41 and 54–57 in row order | Grass island |
| `island-sand-*.png` | Tiles 1–3, 17–19 and 33–35 in row order | Sand island |
| `small-palm.png`, `palm.png`, `rock.png`, `tower.png` | Tiles 70, 71, 65 and 13 respectively | Island details |
| `player-ship*.png`, `chaser-ship*.png`, `shooter-ship*.png` | Ships 2/8/14, 3/9/15 and 5/11/17 respectively | Hull sprites at three damage levels |
| `cannonball.png`, `muzzle-flash.png`, `explosion-*.png` | `ship_parts/cannon_ball.png`, `effects/fire_2.png` and `effects/explosion_1.png` through `explosion_3.png` | Shots and effects |

The arena texture catalog names the files used by the static scene and the dynamic ship, projectile and effect views. PixiJS shares the texture lease while the arena is mounted. The React interface uses the supplied title and panel art, button artwork and HUD icons. The Retina panel border uses the original logical dimensions converted to pixel slices.

## Audio

Web Audio loads five WAVs after player interaction: `cannon_fire_1.wav`, `cannon_broadside.wav`, `ship_wood_hit_1.wav`, `ship_explosion_1.wav` and `game_start.wav`. Each is a 44.1 kHz, 16-bit PCM source from the package.

## Provenance and gaps

Jungle Gaming supplied the original materials through its official Pirate Battle challenge repository. [Official challenge repository](https://github.com/junglegaming/game-developer-challenge) · [Supplied assets](https://github.com/junglegaming/game-developer-challenge/tree/main/assets).

The arena sprites and tiles are byte-for-byte copies of supplied PNGs. The build selects the runtime inputs. The full originals, including unused variants, reference screenshots, atlases and editable sources, are preserved in the local workspace. The [integrity manifest](evidence/phase-07/reference-sha256.txt) records all 521 original files, including the challenge brief.

The supplied package gives no standalone license or attribution notice. Confirm the terms and required credit for the published build, the source delivery and any separate distribution of original material. [Distribution scope](RELEASE.md#distribution-scope).
