# Roamwright

[![npm version](https://img.shields.io/npm/v/roamwright)](https://www.npmjs.com/package/roamwright)

**Roamwright is a procedural worldbuilding engine for Three.js.** Start with a seed and a height field. Use that same ground to carve a river valley, plant trees along its banks and place the piers of a bridge. Add weather and daylight, give characters routes through the landscape, and explore the world on foot or in flight.

![A sunlit coastal valley with a walled harbour town, moored ships, sailing cog, river mouth, grazing pasture and wooded hills](https://raw.githubusercontent.com/enestaylan/roamwright/main/docs/small-world.jpg)

**[A small world](https://enestaylan.github.io/roamwright/examples/small-world.html?seed=42).** A coastal valley, winding river, walled harbour town with houses and street lamps, walking market crowd, grazing pasture, moored and sailing ships, woodland and a passing day/night sky—built from plain data and Roamwright's public API alone. [Explore the example source](examples/small-world.js).

## Building an explorable world

- **Landscapes and structures.** Generate repeatable mountain ranges, eroded slopes and rock outcrops. Terrain-aware placement keeps scenery on the ground. Buildings and bridges can use modular geometry and tileable stone, timber and roof textures.
- **Water, light and weather.** Rivers support directional flow, lakes support reflections, and water surfaces respond to rain with ripples. Volumetric clouds, sun and moon cycles, wind and haze let the same landscape take on different weather and lighting conditions.
- **Characters and exploration.** Bipeds and quadrupeds have procedural gaits, and crowds can follow daily routes. First-person movement covers walking, jumping and flight, including collision checks and support for raised surfaces such as bridge decks.
- **Large scenes.** Background geometry generation, batched scenery, instanced crowds, distance-based levels of detail and adaptive rendering quality help manage the cost of dense forests, crowds and long views.

## Install

```sh
npm install roamwright
```

npm resolves the Three.js peer in a new project. Roamwright targets Three.js **0.187.0** (`npm install roamwright three@0.187.0`). The renderer requires WebGL 2.

## Built with Roamwright

[Malazan](https://enestaylan.com/malazan/) is an explorable world built with Roamwright. Fly over Darujhistan, Pale, and the Rhivi Plain from _Malazan Book of the Fallen_.

## Examples

Browse all twenty-five examples on the [live showcase](https://enestaylan.github.io/roamwright/).

| Live example                                                                                        | What the example shows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Source                                              |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------- |
| [A small world](https://enestaylan.github.io/roamwright/examples/small-world.html?seed=42)          | A coastal valley with a walled harbour town, lamps, market crowd, pasture herds, ships and a passing day/night sky.                                                                                                                                                                                                                                                                                                                                                                                                            | [small-world.js](examples/small-world.js)           |
| [Towns](https://enestaylan.github.io/roamwright/examples/towns.html?seed=7)                         | A village streaming in block by block along a winding valley road, with street lamps and windows lit after dark, and a hamlet the fire went through.                                                                                                                                                                                                                                                                                                                                                                           | [towns.js](examples/towns.js)                       |
| [Town fittings](https://enestaylan.github.io/roamwright/examples/town-fittings.html?seed=42)        | Walled courtyard gardens with instanced shrubs (one raised on terraces and dry), harbour works and breakwater moles, a palace and a fort, a domed temple on a stepped dais and domes with spires on a rise, shipwrights' slipways, timber and drying racks on the beach, a fishers' strand of huts, net frames and shacks on stilts, street lamps, a desert storm wall, a walled quarter with sand across its streets and drifts banked at its walls and doorsteps, and a hillside terraced stair seated with ground footings. | [town-fittings.js](examples/town-fittings.js)       |
| [Fortification](https://enestaylan.github.io/roamwright/examples/fortification.html?seed=11)        | Walled coastal or inland town with towers, battlements, vaulted gatehouses, wall-walk and portal in four styles (one of brick-faced stone), weathered soot and streak stain skins on walls and towers, on the coast a mole with a beacon at its head, and inland a canal beside the road from its gate.                                                                                                                                                                                                                        | [fortification.js](examples/fortification.js)       |
| [Harbour of ships](https://enestaylan.github.io/roamwright/examples/ships.html?seed=42)             | Every preset of the ship kit moored stern-on to a stone harbour quay while a cog and rowing boat tack offshore.                                                                                                                                                                                                                                                                                                                                                                                                                | [ships.js](examples/ships.js)                       |
| [Alpine viaduct](https://enestaylan.github.io/roamwright/examples/viaduct.html?seed=42)             | Watch an electric train cross eight stone arches above a forested alpine river from valley, trackside or riverbank.                                                                                                                                                                                                                                                                                                                                                                                                            | [viaduct.js](examples/viaduct.js)                   |
| [Crowds and herds](https://enestaylan.github.io/roamwright/examples/crowds.html?seed=17)            | Instanced market crowd, patrolling camp walkers, street dogs, field teams, a packed circular gathering using press-depth far forms, and grazing cattle and poultry with crowd alarms.                                                                                                                                                                                                                                                                                                                                          | [crowds.js](examples/crowds.js)                     |
| [Animal kit](https://enestaylan.github.io/roamwright/examples/animals.html?seed=42)                 | Horses (one a barded warhorse), cattle, sheep, a pack camel, dogs and a cat animated on procedural quadruped skeletons in a fenced paddock, with dragons and a serpent.                                                                                                                                                                                                                                                                                                                                                        | [animals.js](examples/animals.js)                   |
| [Figure motion](https://enestaylan.github.io/roamwright/examples/figure-motion.html?seed=11)        | Full-body procedural locomotion on uneven ground: walk, run, sit, bow, draw and sheathe a blade, and mount a horse.                                                                                                                                                                                                                                                                                                                                                                                                            | [figure-motion.js](examples/figure-motion.js)       |
| [Rooms](https://enestaylan.github.io/roamwright/examples/rooms.html?seed=42)                        | A furnished beamed room and a domed arcaded hall with baked window, lamp and hearth light by day or night.                                                                                                                                                                                                                                                                                                                                                                                                                     | [rooms.js](examples/rooms.js)                       |
| [House kit](https://enestaylan.github.io/roamwright/examples/house-kit.html?seed=42)                | Every built-in architectural form — gable, hip, flat, tower, round, dome and courtyard — arranged round a town square, with a battered, buttressed keep above it.                                                                                                                                                                                                                                                                                                                                                              | [house-kit.js](examples/house-kit.js)               |
| [Props and plants](https://enestaylan.github.io/roamwright/examples/props-and-plants.html?seed=42)  | Camp, market, farm and road props, a timber scaffold that can be tipped, and the trees, shrubs, grass, reeds and palms of the plant kit.                                                                                                                                                                                                                                                                                                                                                                                       | [props-and-plants.js](examples/props-and-plants.js) |
| [Effects by day and night](https://enestaylan.github.io/roamwright/examples/effects.html?seed=3)    | Budgeted campfires and light pools, drifting smoke shadows, hollow mist and particle bursts that scorch the ground.                                                                                                                                                                                                                                                                                                                                                                                                            | [effects.js](examples/effects.js)                   |
| [Soundscape](https://enestaylan.github.io/roamwright/examples/soundscape.html?seed=42)              | Synthesised spatial audio and surface-aware stride foley across a lakeside shore of water, mud, sand, stone and earth.                                                                                                                                                                                                                                                                                                                                                                                                         | [soundscape.js](examples/soundscape.js)             |
| [A baked land](https://enestaylan.github.io/roamwright/examples/land.html?seed=7)                   | One height sheet baked row by row with erosion, coast, river ford, banked road, cliff-faced tel, quarry, upland mere, and an iced river deep in a gorge under a stone arch.                                                                                                                                                                                                                                                                                                                                                    | [land.js](examples/land.js)                         |
| [Island](https://enestaylan.github.io/roamwright/examples/island.html?seed=42)                      | Fractal terrain shapes a coastline, sandy coves, weathered boulders and coastal pines in turquoise shallows.                                                                                                                                                                                                                                                                                                                                                                                                                   | [island.js](examples/island.js)                     |
| [A cleft harbour](https://enestaylan.github.io/roamwright/examples/cleft-harbour.html?seed=42)      | A harbour without docks cut through a cliff-top town: worked sides, pier ledges with mooring rings, stairs, causeways with parapets along the rims, and nets across the cut carrying huts and sheds; a bedded sea cliff along the front.                                                                                                                                                                                                                                                                                       | [cleft-harbour.js](examples/cleft-harbour.js)       |
| [World map and wayfinding](https://enestaylan.github.io/roamwright/examples/world-map.html?seed=42) | Shaded atlas relief, baked terrain sheets with a mini-map and a layer legend, collision-free lettering, interactive pan/zoom/tap and a live compass strip.                                                                                                                                                                                                                                                                                                                                                                     | [world-map.js](examples/world-map.js)               |
| [Knowledge graph](https://enestaylan.github.io/roamwright/examples/knowledge-graph.html?seed=42)    | A world's people, places, events and lore as one graph laid out by ForceAtlas2: fuzzy search, kinds by colour, an age filter and a card for each node.                                                                                                                                                                                                                                                                                                                                                                         | [knowledge-graph.js](examples/knowledge-graph.js)   |
| [Scenes](https://enestaylan.github.io/roamwright/examples/scenes.html?seed=42)                      | Melee duels with blade trails, flying bolts, energy beams, props, scene markers, camera cuts, the posed fallen of a fight, a staged rain, and a company flight drop with ride camera and scene-only markers.                                                                                                                                                                                                                                                                                                                   | [scenes.js](examples/scenes.js)                     |
| [Troop formations](https://enestaylan.github.io/roamwright/examples/troops.html?seed=42)            | Staggered infantry ranks, carried standards, mounted lancers, ox-drawn wagons, cattle herd, ballistic volleys, archers on a rampart and the dead heaped in a mound.                                                                                                                                                                                                                                                                                                                                                            | [troops.js](examples/troops.js)                     |
| [Set pieces](https://enestaylan.github.io/roamwright/examples/set-pieces.html?seed=42&view=pit)     | Quarry benches, loaded ore tubs, spoil tips, ploughs, outcrops, roots, a fountain, an ice cliff, a grotto, a camp, siege lines, a horde's shelters drawn in full near the eye and as far forms beyond, a battle's aftermath of strewn dead and instanced bones, cracks, a dome and a quay wall.                                                                                                                                                                                                                                | [set-pieces.js](examples/set-pieces.js)             |

### Run locally

With Node.js, npm and Python 3 installed, run the following commands.

```sh
git clone https://github.com/enestaylan/roamwright.git
cd roamwright
npm ci
npm run demo
```

Open the address printed in the terminal for the example you want to explore. Drag to orbit and scroll or pinch to zoom. Change the integer after `?seed=` to generate a different landscape.

## Render your first mesh

Use an ES module bundler, or provide a browser import map as in the example. Supply a canvas with a CSS width and height.

```js
import * as THREE from 'three';
import { createRenderContext, GeometryBuilder } from 'roamwright';

const canvas = document.querySelector('canvas');
const { renderer, scene, camera, worldGroup } = createRenderContext(canvas);
const blocks = new GeometryBuilder();
blocks.box(0, 0, 0, 2, 3, 2, [0.3, 0.55, 0.44]);
blocks.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), worldGroup, false);

renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
camera.aspect = canvas.clientWidth / canvas.clientHeight;
camera.updateProjectionMatrix();
camera.position.set(6, 4, 6);
camera.lookAt(0, 1, 0);
renderer.render(scene, camera);
```

## Modules

Import modules by path, for example `roamwright/geometry/builder.js`. Browse the [API reference](https://enestaylan.github.io/roamwright/docs/) for signatures, usage notes and source links.

| Area                     | Main modules                                                                                                                                                                                                            |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Seeded generation        | `math/noise.js`, `math/random.js`                                                                                                                                                                                       |
| Geometry and terrain     | `geometry/builder.js`, `geometry/heightfield.js`, `geometry/terrain-chunks.js`                                                                                                                                          |
| Static geometry assembly | `geometry/builder-frame.js`, `geometry/builder-cells.js`, `geometry/part-ranges.js`, `geometry/footing.js`, `geometry/stone-skin.js`, `geometry/stone-stairs.js`, `geometry/remains.js` with `rendering/remains.js`     |
| Rendering                | `rendering/context.js`, `rendering/sky.js`, `rendering/water-material.js`                                                                                                                                               |
| Interiors                | `geometry/room-kit.js`, `rendering/room-materials.js`, `rendering/room-space.js`, `rendering/room-light.js`                                                                                                             |
| Movement                 | `motion/player.js`, `motion/biped-stride.js`                                                                                                                                                                            |
| Scene playback           | `runtime/cue-cursor.js`, `runtime/scene-script.js`, `runtime/lazy-sets.js`, `motion/melee-combat.js`, `motion/company-flight.js`, `rendering/camera-track.js`, `rendering/scene-shots.js`, `rendering/scene-markers.js` |
| Background jobs          | `runtime/pool.js`, `runtime/worker.js`, `runtime/grid-rows.js`                                                                                                                                                          |
| Look checks              | `tools/stills.cjs` (stills and sweeps), `math/ground-samples.js` (open country, coast and road points to sweep)                                                                                                         |
| Pages and addresses      | `runtime/site-pages.js`, `runtime/url-router.js`, `runtime/page-first.js`, `runtime/panel-shell.js`                                                                                                                     |
| A world's toolchain      | `scripts/world.mk` (make recipes), `scripts/serve.py` (local server), `scripts/dev-engine.py` (unreleased engine)                                                                                                       |

## Static delivery

After adding retained builds, use `precompressAssets` from `roamwright/scripts/precompress.mjs` with a predicate for immutable paths. The helper writes Brotli and gzip siblings. If the build persists an encoding cache, give it a dedicated directory outside the static output. Pass the same predicate to `verifyPublishedSite` as `precompressed` to check the decoded bytes.

Configure the host to serve the selected sibling with its content encoding, the original media type and `Vary: Accept-Encoding`. `verifyAssetDelivery` from `roamwright/scripts/verify-delivery.mjs` uses curl to compare served bytes and headers with the packaged output.

## Contributing and license

See the [contributor guide](CONTRIBUTING.md) for local checks and release instructions. Use [GitHub Issues](https://github.com/enestaylan/roamwright/issues) for bugs and feature requests, or [report a vulnerability privately](https://github.com/enestaylan/roamwright/security/advisories/new).

Roamwright is distributed under the [MIT license](LICENSE). Notices for adapted components are in [licenses](licenses).
