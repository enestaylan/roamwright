# Roamwright

[![npm version](https://img.shields.io/npm/v/roamwright)](https://www.npmjs.com/package/roamwright)

**Roamwright is a generic worldbuilding engine which perfects the capabilities required to create a world.** It gives all the building blocks, on [six levels of abstraction](docs/architecture.md) (matter, a part, a whole, a place, a world, a page), and a world is a thin wrapper around them: its own places, words, people and colours, and little else. Everything is made in code, on Three.js, with no models, pictures or recordings to load. Start with a seed and a height field. Use that same ground to carve a river valley, plant trees along its banks and place the piers of a bridge. Add weather and daylight, give characters routes through the landscape, and explore the world on foot or in flight.

![A street of a town of today: stone and brick houses, planes in the pavement, towers beyond](https://raw.githubusercontent.com/enestaylan/roamwright/main/docs/modern-town.jpg)

**[A town](https://enestaylan.github.io/roamwright/examples/modern-town/index.html).** Streets, shops, flats and towers by a river, with their traffic and people, by day, in rain and at night, built with Roamwright's public API alone. [Explore the example source](examples/modern-town/world.js).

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

The [live showcase](https://enestaylan.github.io/roamwright/) leads to Istanbul 1580, to Istanbul today, to New York today, and to a town, and to two whole worlds with addresses of their own: [Bilkent University](https://enestaylan.com/bilkent/), its main campus in Ankara, whose source lies in `examples/bilkent`, and [Malazan](https://enestaylan.com/malazan/). `npx roamwright new` lays [a small place](https://enestaylan.github.io/roamwright/examples/small-place/index.html) to begin your own world with; `npx roamwright check` and `npx roamwright build` hold it to what a world is and make the page to publish.

| Live example                                                                                   | What the example shows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Source                                                                                        |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| [Istanbul 1580](https://enestaylan.github.io/roamwright/examples/istanbul-1580/index.html)     | The hill of Galata in its walls: the great tower with its prison, gates over a ditch, lanes of stone and timber houses with overhanging floors, mosques, a church, baths, markets and burial grounds, people of many nations in the dress of their time, and the galleys and sails of the Golden Horn before the old city. Walked or flown over by day and by night.                                                                                                                                                                    |
| [A small world](https://enestaylan.github.io/roamwright/examples/small-world.html)             | A coastal valley with a walled harbour town, lamps, market stalls covered at night, market crowd, pasture herds, ships and a passing day/night sky.                                                                                                                                                                                                                                                                                                                                                                                     | [small-world.js](examples/small-world.js)                                                     |
| [Camps and villages](https://enestaylan.github.io/roamwright/examples/camps-and-villages.html) | An army tent city in ordered lanes round a stone well with standards, pickets, supply wagons and horse lines, a highland village of round stone-footed timber huts with moss-matted roofs, a nomad ring camp with its herd, a palisaded longhouse village with brick beehive stores, and a lane of poor people's shelters with a travellers' camp behind it, and an old quarry under its rock face.                                                                                                                                     | [camps-and-villages.js](examples/camps-and-villages.js)                                       |
| [A town](https://enestaylan.github.io/roamwright/examples/modern-town/index.html)              | A quarter of a made-up town by a river: streets with kerbs, crossings, signs, lights and trees laid from a plan, and terraces, flats, shops, offices and towers built by rule, no two in a row alike, round a domed hall, a stepped tower and a footbridge that a world can put its own in the place of, with cars, buses, trams and bicycles that keep to their lanes and lights, a ferry, and people who walk, shop, wait and cross, by day, in rain and at night.                                                                    |
| [Bilkent University, Ankara](https://enestaylan.com/bilkent/), a whole world                   | The main campus, held against photographs of it, on its true ground: every road, path, stair, pool and building by the map, the square with its statue, the terraces with their counted steps, and the first buildings to walk into, each room furnished. Being built. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL; heights: Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA.          | [bilkent/](https://github.com/enestaylan/roamwright/tree/main/examples/bilkent)               |
| [New York today](https://enestaylan.github.io/roamwright/examples/times-square/index.html)     | Times Square from 42nd to 47th Street on its true ground plan: blocks by their kerbs, plazas, crossings and lanes, the red steps, some 180 houses and towers at their real heights with the skyline beyond, the walls of moving pictures that light the square by night, and the crowd under them, with its cabs, buses, food carts and red chairs, by day and by night, to walk and to fly, as plain data on the engine's parts. Being built. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. | [times-square/](examples/times-square/world.js)                                               |
| [From a map](https://enestaylan.github.io/roamwright/examples/from-map.html)                   | A harbour town built from a page of plain numbers (heights, a shore, a river, streets and house plans), beside the map they draw, with the faults found in them; and a whole district by the same calls.                                                                                                                                                                                                                                                                                                                                |
| [Istanbul today](https://enestaylan.github.io/roamwright/examples/istanbul-today/index.html)   | The streets round the Galata Tower, from open map data: every house on its own outline and slope, shops and painted signs in Turkish, cafés under their parasols, cats and dogs, lanterns, and across the water a bridge, ferries and the domes of the old city.                                                                                                                                                                                                                                                                        | [istanbul-today/](https://github.com/enestaylan/roamwright/tree/main/examples/istanbul-today) |
| [Scenes](https://enestaylan.github.io/roamwright/examples/scenes.html)                         | Melee duels with blade trails, flying bolts, energy beams, props, scene markers, camera cuts, the posed fallen with blood pools, figures walking on a tied rope, a staged rain, and a company flight drop with ride camera and scene-only markers.                                                                                                                                                                                                                                                                                      | [scenes.js](examples/scenes.js)                                                               |

### Run locally

With Node.js, npm and Python 3 installed, run the following commands.

```sh
git clone https://github.com/enestaylan/roamwright.git
cd roamwright
npm ci
npm run demo
```

Open the address printed in the terminal for the example you want to explore. Drag to orbit and scroll or pinch to zoom.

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

## Documentation

- **[Make a world](docs/make-a-world.md):** from an empty folder to a street of ten houses and twenty people, walked and flown through. Begin here.
- **[I need …](docs/catalogue/README.md):** what a world can take, from a surface of wood to a whole quarter of a town, each with its smallest call, and every module of the engine by its folder.
- **[How Roamwright is put together](docs/architecture.md):** the levels, how a component is varied, swapped or taken apart for a kind of your own, and what is not there yet.
- **[Make a house](docs/make-a-house.md), [a building one walks into](docs/walk-in-buildings.md), [a thing](docs/make-a-thing.md), [a machine](docs/make-a-machine.md), [a creature](docs/make-a-new-creature.md):** from what stands ready to one of your own.
- **[Make a new kind](docs/make-a-new-kind.md):** one of the engine's with a word changed, a part swapped, or a part of yours.
- **[Make a new people](docs/make-a-new-people.md):** people of your own, from their build, skin and faces to what they wear and how they move.
- **[Movement](docs/movement.md), [heads](docs/heads.md), [hair](docs/hair.md), [necks](docs/neck.md), [hands](docs/hands.md), [feet](docs/feet.md) and [garments](docs/garments.md):** the parts of a person, each to be varied, swapped or used alone.
- **[Make a film](docs/make-a-film.md):** people who come, speak, ride and fight in your world, told in rows, with a camera that finds its own pictures.
- **[Make a wiki](docs/make-a-wiki.md):** your people, places and things as articles that link to each other, over your world and as plain pages.
- **[Draw a graph](docs/draw-a-graph.md):** who knows whom, and what belongs to what, as a graph to walk through.
- **[Make the page round a world](docs/make-a-page.md):** its title over a drawn picture of your place, and the loading told step by step.
- **[Quality that fits the device](docs/quality.md):** what each part of a picture gains and what the eye loses by it, measured on a phone's picture.
- **[From map data to a world](docs/map-data.md):** a real place from its heights, shores, streets and house plans.
- **[API reference](https://enestaylan.github.io/roamwright/docs/):** every function, with links to the source.

Import modules by path, for example `roamwright/geometry/builder/builder.js`, or the common ones from `roamwright`.

![How Roamwright is put together: six levels, each built from the one below (matter, a part, a whole, a place, a world, a page), and worlds that may enter at any level](https://raw.githubusercontent.com/enestaylan/roamwright/main/docs/levels.svg)

The modules, and what each folder may import:

![The modules: rendering on geometry and motion, those on runtime, all on math; scripts, tools and examples beside them](https://raw.githubusercontent.com/enestaylan/roamwright/main/docs/modules.svg)

## Static delivery

`buildStaticSite` from `roamwright/scripts/site.mjs` lays a built world out as a site a host only has to send: a page for every address, a service worker, and one folder, `parts/`, that lasts from build to build. A part is named by its own text, and a part that many others import is imported by a word that the page's import map leads to its file. So a build that changes one module changes the names of the few files that hold its text, and those few are all that a publish uploads and a returning visitor fetches. The words need Chrome 105, Safari 16.4 or Firefox 108.

`retainBuilds` from `roamwright/scripts/keep-builds.mjs` brings the files of the builds before into the new site, for the pages still open on them, and `builds.json` lists what each build needs. The site is written anew for each publish: a part that no kept build lists is in it no more. The service worker keeps the parts of its last two builds by the same rule. It fetches ahead what every visit needs, and a land, a scene or an article only when the visitor asks for it. All that was opened once opens without a network.

After adding retained builds, use `precompressAssets` from `roamwright/scripts/precompress.mjs` with a predicate for immutable paths. The helper writes a Brotli copy beside each: every browser that can run a world asks for it. If the build persists an encoding cache, give it a dedicated directory outside the static output. Pass the same predicate to `verifyPublishedSite` as `precompressed` to check the decoded bytes.

Configure the host to serve the selected sibling with its content encoding, the original media type and `Vary: Accept-Encoding`. `verifyAssetDelivery` from `roamwright/scripts/verify-delivery.mjs` uses curl to compare served bytes and headers with the packaged output.

## Contributing and license

See the [contributor guide](CONTRIBUTING.md) for local checks and release instructions. Use [GitHub Issues](https://github.com/enestaylan/roamwright/issues) for bugs and feature requests, or [report a vulnerability privately](https://github.com/enestaylan/roamwright/security/advisories/new).

Roamwright is distributed under the [MIT license](LICENSE). Notices for adapted components are in [licenses](licenses).
