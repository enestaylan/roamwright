---
title: How Roamwright is put together
---

# How Roamwright is put together

Read this if you want to build a world of your own on Roamwright, or change the engine itself. If you want to begin at once, follow [Make a world](make-a-world.md) and come back. It says what each part is for, who may use whom, and which few rules hold everywhere. The [API reference](https://enestaylan.github.io/roamwright/docs/) tells you about each function, and the [examples](https://enestaylan.github.io/roamwright/) show them.

The world can be any place: a real city, a town of long ago, a land that never was. The engine knows how to build a house, a horse, a river, a crowd. It does not know which house stands where, or who lives in it. That is yours to say. So a world is a thin wrapper around Roamwright: the engine gives all the building blocks, on six levels of abstraction, and the less a world has to write, the better the engine is.

## Levels, and how a component is used

Roamwright is a generic worldbuilding engine which perfects the capabilities required to create a world. A world takes a component whole (a building, a tool, a person), or takes parts of it (a hand, a wall, a walk) to make a kind of its own.

![How Roamwright is put together: six levels, each built from the one below (matter, a part, a whole, a place, a world, a page), and worlds that may enter at any level](https://raw.githubusercontent.com/enestaylan/roamwright/main/docs/levels.svg)

Each level is built from the one below it, through what that one gives to everybody. Nothing reaches into another component's inside, and nothing knows what is built from it. `make lint` holds both (`scripts/levels.mjs`): it refuses a module that imports from a level above the one its `@level` says, and a module or a world that takes from a folder what is not public there. A module is public when an `index.js` names it, when another folder or an example imports it, or when an option takes its kinds by name. A public module says what it is needed for (`@need`) and shows its smallest example; `make lint` refuses a new one that does not (`scripts/catalogue.mjs`). Every module says its level, also one that is inner work: then it has the level of what it is a part of, and the catalogue names it under the component it is made for. What did so before the check stands in `scripts/levels.yaml`, a list that may only shrink; a world keeps such a list of its own with `runLevels`. The [catalogue](catalogue/README.md) lists the components by level and every module by folder, all from the comments in the code.

**Four ways to use a component:**

1. **As it is,** with what it needs and no more: `seatPerson(0)` is a person who sits.
2. **Varied by its options:** age, build, storeys, style, wear, seed.
3. **With one part swapped:** another cut of coat on the body, another form of house in the same street.
4. **As parts for a new kind.** This windmill is the engine's round wall and pointed roof with its sails. It stands in a street like any other house, with windows and a door, a few blocks far away, and as solid as it is wide:

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { coneRoof, drumWall } from 'roamwright/geometry/towns/house-parts.js';
import { millSail, windTurned } from 'roamwright/geometry/towns/mill-parts.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('house', 'mill', {
  title: 'Windmill',
  recipe: {
    walls: { part: drumWall, high: 9.5, wide: 7, narrows: 0.72, wall: 0xd9d0bb },
    roof: { part: coneRoof, on: 'walls.eaves', rise: 3 },
    sails: { part: millSail, on: 'roof.axle', long: 6.2 },
  },
  moves: { sails: windTurned() },
});
const houses = createHouseKit({ shapes: createUnitShapes() });
const { kits } = houses.housesFromSpecs([{ x: 0, y: 0, z: 0, rot: 0, form: 'mill', seed: 3 }]);
```

**Every part is parametric.** What a world may want different is a parameter with a good default: a hand's skin, size and age; a wall's stone, height and wear. A parameter has the same name on every level, so that a person passes its skin on to face, hands and feet. No part is copied to change it.

The words for them are the same everywhere: [Make a new kind](make-a-new-kind.md) lists them. Some older calls still have words of their own.

**Parts fit together by one contract:**

- lengths in metres, Y up, a figure or a front facing `+z`;
- a named place where they join: wrist, neck, hilt, hinge, eaves, axle;
- a seed, and a material that can be replaced;
- detail for near, middle and far;
- a way to let them go (`dispose`), where they hold anything.

**Movement is not tied to one body.** A walk, a grip or a fall is told the limbs' lengths and the joints' names, so that a child, a giant and a creature with four arms can use it.

**A new kind is worth as much as a built-in one.** Once the engine is told of it, crowds, streets, films, collisions, shadows and detail by distance take it as their own.

[Make a new kind](make-a-new-kind.md) shows it on a tool: a word changed, a part swapped, a part of your own. [Make a house of your own](make-a-house.md) shows it on the windmill.

The last three are the rule for everything new. Not every older component keeps it yet: "What is not there yet" says which do not.

## What the engine gives, and what a world brings

| The engine gives                                                                                                                     | A world brings                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| Ground, rivers, lakes, coasts, cliffs, caves and roads from a height function and a few lines                                        | That function and those lines: where the hills, the water and the ways are |
| Kits for houses of long ago and of today, streets, town walls, rooms, ships, tents and furniture                                     | A plan: what stands where, in which style and colours                      |
| People of any build and face in the dress of older days, and what they can do: walk, ride, work, fight, fall, speak with their hands | Who they are, how they look, and where each spends the day                 |
| Horses, cattle, dogs and their kin, birds, fish, snakes, insects, dragons                                                            | Which of them live there, and breeds of its own                            |
| Crowds, herds, traffic on roads and ships on courses                                                                                 | How many, along which ways, at which hours                                 |
| Sky, sun and moon, weather, fire, smoke, light at night, and sound made without recordings                                           | The climate, the colours of the sky, which sites burn or smoke             |
| A visitor who walks, and flies as a bird; scenes with cameras; a map, search and pages                                               | The story, the texts, the names                                            |
| What holds the frame rate on a desk and on a phone                                                                                   | Which presets it offers                                                    |

### What is not there yet

Plan for these, or build them on top:

- **Some parts by themselves.** Heads, hair, hands, arms, legs, feet, clothes and a way of moving can be had by themselves ([Make a new people](make-a-new-people.md) leads to each); the trunk of a person's body cannot yet. A house's walls, roofs, doors and windows can be had by themselves ([Make a house of your own](make-a-house.md)).
- **One call for one house, one cart.** A person is one call (`createPerson`, `rendering/people/person.js`) and so is a creature (`createCreature`). A house is a kit and its meshes: the [catalogue](catalogue/whole.md) leads to the calls.
- **Telling the engine of a new kind once, for everything.** `defineKind` ([Make a new kind](make-a-new-kind.md)) is read by the tools, the crowds and their streets, a film's cast, the house kit, the ships, the creatures, the carts and wagons, the machines that turn, lift and open, the vehicles of today with their traffic, and the search. Tools, machines, ships, creatures, people and most houses are made of parts.
- **A graph as a part of a world.** `createWorld` brings the map, the search, the settings, the title, the loading page and, with `wiki`, a wiki ([Make a wiki](make-a-wiki.md)): the catalog of articles in `runtime/wiki/` knows no page, its parts give HTML and its page puts them on the screen, so each can be had alone. A graph is a call of its own (`createGraphPage`, [Draw a graph](draw-a-graph.md)), in the same layers. So are a family tree, a timeline, a chart and a small map (`createTree`, `createTimeline`, `createChart`, `createPlaceMap`): plain numbers for where everything stands, text a build can write, an element that lives in a page, and a form that a wiki takes as a list or under an article. You put these beside the world yourself.
- **Reading map files, and places without an edge.** Heights, shores, rivers, streets and house plans go in as plain numbers ([From map data to a world](map-data.md)). Opening an elevation file or asking a map server is yours to do. A place comes as one piece, some tens of square kilometres at the most: its houses and trees are cut into tiles, but its ground is one sheet and is not loaded as you travel.
- **A whole modern city.** Streets, houses, offices and towers of today are there (`geometry/towns/street-plan.js`, `geometry/towns/city-building.js`, `geometry/towns/city-quarter.js`), and so are trees, lamps and signs in the pavement. Import them by their own path, as the example does: they are not in the package's `index.js`, so that a world without them does not carry them. So are its cars, vans, lorries, buses, bicycles, a tram and a ferry (`geometry/vehicles/vehicle-build.js`, `geometry/vehicles/ferry.js`), each a smooth shell cut into panels, panes and lamps along drawn lines (`geometry/meshes/cut-shell.js`), which are recipes of parts ([Make a machine](make-a-machine.md)) and drive by lanes and lights (`motion/towns/street-traffic.js`), and its people (`geometry/people/crowd-today.js`, `motion/towns/street-walkers.js`). A quarter with its light, its traffic, its river, its river wall and its skyline are one call each (`rendering/towns/city-in-world.js`, `rendering/vehicles/city-traffic.js`, `rendering/towns/city-river.js`, `geometry/towns/city-embankment.js`, `geometry/towns/city-skyline.js`), so that a world gives them only data. None carries a maker's name or badge. A building or a bridge of the world's own stands among the houses by a maker it gives (`planQuarter({ landmarks })`); a domed hall, a stepped tower and a footbridge show how (`geometry/towns/landmark-hall.js`, `geometry/towns/landmark-tower.js`, `geometry/towns/landmark-bridge.js`). A building one walks into, with its rooms and stairs, is told as data too ([A building one walks into](walk-in-buildings.md)). Bridges that traffic drives over, and lifts, are not there.
- **Modern clothes.** Some thirty looks of today (`geometry/people/crowd-today.js`: shirts, jeans, a suit, coats, a dress), and what they hold (`geometry/people/held-things-today.js`: a cup, an umbrella, a stick, a child's carriage, a dog's lead), are there. They are cut from the patterns of the wardrobe. A cut that is not among them you may add as a pattern of your own ("How to extend a kit").
- **Spoken words.** There are voices as sound, and lips, hands and heads that move as in speech, but no speech from a text.
- **A game.** No tasks, no belongings, no saved games, no other players. The engine shows a world and lets one visitor move through it.

## The folders

![The modules: rendering on geometry and motion, those on runtime, all on math; scripts, tools and examples beside them](https://raw.githubusercontent.com/enestaylan/roamwright/main/docs/modules.svg)

A module may use what stands below it, and what stands beside it. Only `rendering/` needs a page and a graphics card. What `geometry/` and `motion/` work out is mostly plain arrays, for a page, a worker or a test alike. `scripts/` builds, checks and serves a world; `tools/` measures one and takes its pictures; both run in Node.js and never on a page. `examples/` are whole small worlds. `examples/small-place/world.js` is the one to begin with, a world in one call, and `examples/small-world.js` puts one together by hand from the parts.

Four rules hold for every module, and `make lint` checks them:

1. **`math/` and `runtime/` never import Three.js**, so that a worker or a test can load them at once.
2. **No module imports itself round a corner.** There are no import cycles.
3. **No module imports from a floor above its own.**
4. **Every module says what it is for and its level, and every export what it takes and gives.** See [Contributing](https://github.com/enestaylan/roamwright/blob/main/CONTRIBUTING.md).

`geometry/` and `motion/` stand side by side because a body and its movement share one skeleton: `geometry/bodies/figure-bones.js` numbers a person's bones and `motion/animals/quadruped.js` a beast's, and the shapes are hung on those numbers. What both need of a thing stands in `geometry/` (the bones, how a cloth is held, the tops of furniture); what moves stands in `motion/`. In `geometry/`, seven folders serve all (`bodies/`, `meshes/`, `stones/`, `builder/`, `shapes/`, `cloth/` and `ground/`), and each subject has its own. `land/`, `plants/`, `animals/` and `ships/` take from those seven alone and not from one another. `props/` may also take from `vehicles/`, since a cart that stands about loaded is one of its things; `people/` from `props/`, which they hold and wear; `vehicles/` from `people/`, whose hands and seats they fit; `machines/`, `rooms/`, `towns/` and `maps/` from what they are made of or stand on. `make lint` holds this too: the list is in `scripts/layers.mjs`. A sum that more than one module needs is written once: vectors in `math/numbers/vectors.js`, eases and bells in `math/numbers/scalar.js`, the noise a builder falls back on in `geometry/builder/defaults.js`. `make lint` refuses a module, other than an `index.js`, that only passes on what others hold.

### Folders by subject

Every module stands in the folder of its subject. In `math/`, `runtime/`, `motion/` and `rendering/` a folder may take from those above it in this list and not from those below; in `geometry/` this holds for the first seven, and the paragraph above tells of the rest:

| Folder                 | What stands there                                                                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `math/numbers/`        | Sums everything else is written with: noise, chance, limits and blends, vectors, colours, turns.                                                  |
| `math/plane/`          | Shapes on the ground plan: outlines, rectangles, curves, ways, and a map laid flat.                                                               |
| `math/people/`         | The skin and the limbs of a person, in numbers: the grain, the creases of a hand, a limb of two bones.                                            |
| `math/land/`           | Relief as heights: mountains and their spurs, water cut into slopes, a heap that is stood on.                                                     |
| `math/light/`          | Light and sight reckoned without a graphics card: the baked light of a room, lamps on a town, what a line of sight meets.                         |
| `math/textures/`       | Pictures worked out in code: stone, cloth, clouds, letters, painted walls.                                                                        |
| `runtime/kinds/`       | A world's own kinds, and the checks that tell its author what is wrong with a row or an option.                                                   |
| `runtime/frames/`      | The frame loop, and work shared out so that no frame waits: pacing, budgets, long work in steps, what is measured.                                |
| `runtime/device/`      | The device a page is on and the quality that fits it, chosen, kept and moved a step at a time.                                                    |
| `runtime/workers/`     | Work on other cores: the pool, its workers, bakes of ground and bodies, and what is handed over.                                                  |
| `runtime/pages/`       | What stands on a page round the world: its look, panels, buttons, keys, articles, addresses.                                                      |
| `runtime/loading/`     | Coming to a place and seeing that it loads: the title, the bar, the dark, parts fetched and built late.                                           |
| `runtime/sound/`       | A world's sound: a soundscape, voices, footfalls and the calls of a place.                                                                        |
| `runtime/search/`      | A world's search by near spelling: its index, its box, and where a visitor is set down.                                                           |
| `runtime/wiki/`        | A world's wiki: articles, their lists, their pages, and the wiki joined to its world.                                                             |
| `runtime/graph/`       | Drawings of what is linked: a graph, ties, a family tree, a timeline, a chart.                                                                    |
| `runtime/maps/`        | A map without its picture: its views, its relief, what lies near a place.                                                                         |
| `runtime/towns/`       | A town as it is lived in: its buildings' bodies, its districts, fires and stalls.                                                                 |
| `runtime/films/`       | A film as it is told: its script, its clock, its player and its captions.                                                                         |
| `runtime/visitor/`     | The visitor: how they walk, fly and travel, where they are set down and how they find their way.                                                  |
| `geometry/bodies/`     | What bodies share, a person's and a beast's: bones and their lengths, the field a creature's skin is drawn over, and the tags its material reads. |
| `geometry/meshes/`     | Meshes as arrays: cut, joined, made finer or thinner, tiled, given their normals, and handed to the card.                                         |
| `geometry/stones/`     | Loose stone and living rock: how a stone parts, breaks and wears, and how it lies on the ground.                                                  |
| `geometry/builder/`    | The builder everything is put together with: unit shapes, parts and wholes made of them, parts that move, colours, and copies of one model.       |
| `geometry/shapes/`     | Shapes that serve every kind of thing: rods, tubes, sheets, vessels, chains, and forms pushed by hand.                                            |
| `geometry/cloth/`      | Cloth that hangs: sheets, sails and awnings, lines of banners, and the tags by which the wind moves them.                                         |
| `geometry/ground/`     | Measuring the ground plan: how far a way, a shore or an outline is, what stands near, and what one can stand on.                                  |
| `geometry/land/`       | The ground: heights, slopes, water, coasts, cliffs and caves, rock and ice, and what lies on it.                                                  |
| `geometry/plants/`     | Trees, shrubs, grasses, reeds and crops, and where they grow.                                                                                     |
| `geometry/people/`     | A person's shape: body, head, face, hair, hands and clothes, and the looks of a crowd.                                                            |
| `geometry/animals/`    | Beasts, birds, fish, insects and creatures of any kind, by their skeletons, hides, wings and tack.                                                |
| `geometry/ships/`      | Ships and boats: hull, rig, sails, oars and what is on deck.                                                                                      |
| `geometry/props/`      | Things that stand about or are carried: furniture, vessels, tools, arms, food, lamps.                                                             |
| `geometry/machines/`   | Machines of parts that turn, lift, open and throw: gates, gears, cranes, what works a mine, the engines of a siege.                               |
| `geometry/vehicles/`   | Carts, wagons, coaches, cars and trams, of parts.                                                                                                 |
| `geometry/rooms/`      | Rooms from a description: walls, furniture, halls, and where each thing stands.                                                                   |
| `geometry/towns/`      | Houses and their parts, walls, streets, bridges, harbours, farms, ruins and camps, and a town of today.                                           |
| `geometry/maps/`       | A place made from its map: its ground, its streets and its houses from plain numbers.                                                             |
| `motion/physics/`      | Things that move by themselves by weight and push: a fall, a throw, a roll, what topples, what breaks, a drift without weight.                    |
| `motion/weather/`      | Weather as numbers: wind, rain and damp, the waves the wind raises, and cloth that hangs in it.                                                   |
| `motion/solids/`       | Where one can stand and what is in the way: floors, decks, walls and houses as solids, and ways round them.                                       |
| `motion/bodies/`       | What any moving body rests on: limbs brought to a place and eased there, tables of poses, skins read back from their bones.                       |
| `motion/visitor/`      | The visitor in the first person: walking, flying, coming to a place, and being at rest.                                                           |
| `motion/machines/`     | Machines and the moving parts of any whole: what turns, lifts and opens, and when.                                                                |
| `motion/vehicles/`     | How a vehicle rolls on its way, where its axles are, and who rides aboard.                                                                        |
| `motion/ships/`        | Ships and boats: how a hull lies and rolls on the water, how she sails, what hangs aboard.                                                        |
| `motion/animals/`      | How animals move: four legs, two and none, wings and fins, each alone or in a swarm, and what a horse does of its own.                            |
| `motion/walking/`      | How a person walks and runs: strides, feet on uneven ground, manners of walking, and ways that curve.                                             |
| `motion/fights/`       | Fights hand to hand: blows, parries, how far apart two stand, and what a blow does.                                                               |
| `motion/people/`       | What a person does with the whole body: poses, acts, gestures, hands and what they hold, speech, sitting, riding, falling, getting up.            |
| `motion/rooms/`        | Doors, the free air of a room, the ways out, and narrow passages one crawls through.                                                              |
| `motion/crowds/`       | The many: who they are, their rounds, halts and talk, how they keep apart, and their poses.                                                       |
| `motion/troops/`       | Companies on the march and in battle: their order, their steps, their volleys.                                                                    |
| `motion/herds/`        | Herds and flocks: how they stand, graze, go to water and run, and the beasts of streets and yards.                                                |
| `motion/towns/`        | A town and its roads by day: lanes, lights and traffic, people on foot, teams in the fields.                                                      |
| `motion/acting/`       | Beasts and creatures of every build as the cast of a film: what a scene asks by a pose, done in each one's own way.                               |
| `motion/films/`        | A film's cast and stage, its visitor and what is heard of it, and where everyone and everything of a scene will be, reckoned ahead.               |
| `rendering/gpu/`       | What all drawing rests on: the renderer, its buffers, its textures, and what is freed again.                                                      |
| `rendering/materials/` | What surfaces look like: stone, wood, cloth, skin, hide, hair, bark and glass, in one surface material and beside it.                             |
| `rendering/loading/`   | What a world shows later, made ready before it is shown: shaders, pipelines and buffers.                                                          |
| `rendering/picture/`   | The picture as it leaves the lens: passes after the scene, sharp edges, depth of field, the eye.                                                  |
| `rendering/mirrors/`   | What mirrors: still water, a looking-glass, standing metal.                                                                                       |
| `rendering/batches/`   | Many things in few draws: detail by distance, cells, pieces and copies of one mesh, trees as pictures.                                            |
| `rendering/shadows/`   | Shadows: the sun's near and far, a lamp's, and the dark under what stands.                                                                        |
| `rendering/light/`     | What gives light: flames, lamps, glowing panes, and the light of rooms and of the open sky.                                                       |
| `rendering/sky/`       | The sky and its weather: sun, moon, stars, clouds, haze, rain and storm, through day and night.                                                   |
| `rendering/water/`     | Water: seas, shores, streams, falls and the wakes on them.                                                                                        |
| `rendering/land/`      | The ground: its material, its rock and ice, its roads, and the marks left on it.                                                                  |
| `rendering/plants/`    | Plants: woods, beds, single stands, and grass that is trodden down.                                                                               |
| `rendering/bodies/`    | What any moving body is drawn with, of beasts and of people: tables of poses, bones, bounds.                                                      |
| `rendering/animals/`   | Animals: beasts, birds, fish, insects and creatures of any kind, alone, in herds and in swarms.                                                   |
| `rendering/people/`    | People: one person, a figure held still, crowds and troops.                                                                                       |
| `rendering/effects/`   | What flares, drifts and strikes: particles, fire, smoke, blood, spells.                                                                           |
| `rendering/props/`     | Things that stand about, hang, break or are left behind.                                                                                          |
| `rendering/ships/`     | Ships as meshes, moored and boarded.                                                                                                              |
| `rendering/rooms/`     | Rooms: their surfaces, light, doors and the dust in their sunbeams.                                                                               |
| `rendering/towns/`     | Towns: houses near and far, streets, lamps, doorways, ruins, and a town of today.                                                                 |
| `rendering/machines/`  | Machines that work by themselves where they stand.                                                                                                |
| `rendering/vehicles/`  | Carts, cars and trains: one that moves, a fleet, the traffic of a road and a street.                                                              |
| `rendering/measure/`   | A page that measures itself: what a frame costs and where it goes.                                                                                |
| `rendering/maps/`      | A world's map, whole and in its parts: sheets, relief, glyphs, labels, its list and panel.                                                        |
| `rendering/marks/`     | Names and marks over the world: nameplates, place names, beacons.                                                                                 |
| `rendering/camera/`    | Cameras: a film's shots and what keeps their sight clear, and one turned by hand.                                                                 |
| `rendering/films/`     | What a film brings with it: its cast, props, lights, beams and arrows.                                                                            |
| `rendering/pages/`     | Pictures for a page: the sky behind a title, portraits.                                                                                           |
| `rendering/world/`     | A whole world in one call, and the parts it is made of.                                                                                           |

Each folder has an `index.js`, its face: what it gives to `roamwright` and to other folders. (`geometry/machines/`, `geometry/vehicles/` and `geometry/maps/` give theirs to other folders alone.) A module that its face does not name, and that says no `@need`, is inner work, for a world as for the other folders. `make lint` holds the order (`scripts/layers.mjs`) and the faces (`scripts/levels.mjs`), and refuses a module that stands loose beside these folders, and a name that two faces give at once, since JavaScript then gives it from neither. `math/` is all sums, so any module there may be taken straight. Only a face gives on names that other modules make: `scripts/levels.mjs` refuses it anywhere else, so that a name has one place to be taken from besides its folder's face.

To move modules, write a table with a row for each, the old path and the new, and run `node scripts/moved-paths.mjs --move <table>`. It moves them with git, adds the rows to `scripts/moved-modules.txt` and rewrites every path in the engine and in the world around it. A branch that still has the old paths takes this in with `node roamwright/scripts/moved-paths.mjs`. No old path is kept. When part of a module goes to another while the module itself stays, add a row to `scripts/moved-names.txt`: the old module, the new one, and the names that went. The same command then has every import take them from there.

## How a world is put together

Everything starts from the ground, because everything else stands on it. Each step below needs only what the steps above it made.

1. **The land.** Write a function that gives the height at any place, in metres. `geometry/land/land-sheet.js` bakes it into one grid of heights, slopes and whatever else you want to know of each point (its colour, how wet it is). `geometry/land/land-waters.js` cuts rivers and lakes into it, and `geometry/land/coastline.js` gives it a shore. The mesh, the player, the plants and the map all read this one grid, so they never disagree.
2. **What grows and lies there.** Scatterers ask the land what a place is like, and set trees, grass, reeds and rocks where they belong (`geometry/land/scatter-tiles.js`, `rendering/batches/scatter-instances.js`).
3. **Ways and towns.** A plan says where streets and lots lie (`geometry/towns/town-plan.js`, `geometry/towns/town-lots.js`), or you list the houses yourself, or they come from [the map of a place](map-data.md). A house is a line of data: its place, size, form and style. `geometry/towns/house-kit.js` builds it.
4. **Rooms.** `geometry/rooms/room-kit.js` furnishes one from a description. `motion/solids/spaces.js` keeps the ground, the decks and the walls of each space, so that nobody walks through them.
5. **People and animals.** A person is a _look_: a few words and colours, with a seed. `geometry/people/figure-body.js` builds the body, `rendering/people/figure-skeleton.js` hangs it on bones, `motion/people/figure-pose.js` moves it. Many people are a crowd (`rendering/people/crowd-system.js`), which draws hundreds for what a few would cost.
6. **Sky, weather and sound.** `rendering/sky/day-cycle.js`, `motion/weather/weather.js` and `runtime/sound/soundscape.js`.
7. **Stories.** `runtime/films/scene-script.js` reads a scene's written directions, `runtime/films/scene-director.js` plays it and puts the world back. Before it plays, `rendering/camera/shot-sight.js` foresees where its people go: the lens steps clear of what would hide them, and what stands about them is told to them (`rendering/camera/stage-tops.js`), so that no hand goes into a table or a stone.

All lengths are metres, all angles radians, Y is up. A colour a builder takes is linear; one written as `0xrrggbb` is sRGB, and `C` of `geometry/builder/primitives.js` turns the second into the first.

## The page and its workers

Building takes long: a town is seconds of arithmetic. A page that did it at once would stand still, so the work is done elsewhere and only its result comes to the page.

- **Work is written once, as plain arithmetic over arrays**, with no page and no graphics card in it. Long work is a generator that pauses every fraction of a millisecond (`runtime/frames/in-steps.js`); many long jobs at once share one budget of each frame (`runtime/frames/shared-turns.js`).
- **A worker runs it to its end.** `runtime/workers/pool.js` hands jobs to whichever worker is free, and the finished arrays are moved to the page, not copied.
- **A worker does not keep what it built from.** What finished jobs leave behind is collected late, and on a phone three workers held more than the page did. So a pool lets a worker go once it has worked for `wornMs` and has nothing left to do, and the next job starts a fresh one: `createWorldWorkers` does so on a phone by itself. End a stage whose grids the next has no use for with `pool.renew()`. A world is raised by as many workers as the device has cores to spare; once it stands, `createWorld` keeps fewer (`pool.keepFewer()`, `workersWhileMoving`), so that the frame, the sound and the system have cores of their own and what the others built from goes with them.
- **An array never stands twice.** Let one that grows do so by `roomier`, and hand back one you are done with by `letGo` (`math/numbers/array-room.js`): both free it at once, where the browser's collector may take seconds. `tools/memory-peak.cjs` says what a page's worst moment is made of.
- **A page that is only looked at takes few cores.** A tool that opens pages and measures nothing tells them so before their scripts run (`tools/few-cores.cjs`), and the pool goes by it (`coresToUse`): three of ten cores, four of fifteen. A visitor's page and a measured one take all, and the level of quality a page opens at does not go by it.
- **Where there is no worker, the page runs the same code a few milliseconds of each frame.** The result is the same to the last bit.
- **The page alone makes meshes, materials and textures** from those arrays, and lets go of its copy once the card has it. `cityMesh` and `createVehicleFleet` do so by themselves; a mesh of your own does with `cardOnly` (`geometry/rooms/card-only.js`). What is read or cut later is kept by `keepArrays`. What nobody has looked at yet is sent once the first picture stands, a little in each frame and the nearest first (`createSentAhead`, by `createWorld`): the frame that first shows it then waits for nothing.

So a function that builds a shape gives _arrays_, and `geometryOf` of `geometry/meshes/geometry-view.js` makes them a geometry. Functions named `…Work` are the ones to give to a worker; the same name with `AtOnce` is for a test or a tool, where no frame waits.

## How a frame runs

`runtime/frames/frame-loop.js` calls your world once for each refresh of the screen, with the seconds since the last. A step longer than a tenth of a second is cut to that. The order is yours; this one works, since each part needs what the one before it decided:

1. **The clock** moves the time of day, the weather and the scene that is playing.
2. **The player and the camera** move, and stay out of walls and ground.
3. **What is near is chosen**: which chunks of ground, which houses, plants and people are drawn, and how finely.
4. **What moves is posed**: figures near the camera bone by bone, crowds through arrays the card reads.
5. **Something new may be built**, for as many milliseconds as are left over: `runtime/loading/lazy-sets.js`.
6. **The picture is drawn**: shadows (what stands still may keep its own, and a closed sky casts none: `rendering/shadows/still-sun-shadow.js`), what still water or a wet street mirrors (`rendering/mirrors/planar-reflection.js`: a mirror may show vehicles and trees in a plainer form than the eye sees), then the world, then glass, water and particles, then the finishing (`rendering/picture/post.js`). Where a thing is many leaves deep, its depth may be drawn before its colour (`rendering/materials/depth-first.js`), and for a large picture the ambient occlusion may read a small depth of its own (`rendering/picture/post-small-depth.js`).

Nothing in steps 1 to 4 makes a new object, or the browser would stop now and then to clear them away. And no mark of ours is written on an object of three.js that is read for each corner (an attribute, its buffer, a vector or a box): once such a loop meets objects of more than four different sets of fields it runs about eight times slower, wherever in the page it stands. What is to be known of them stands beside them in a `WeakSet` or `WeakMap`, as `holdAlone` and `keepOnPage` of `geometry/meshes/geometry-view.js` do. No shader is first built in the middle of a frame: `rendering/loading/shader-warmup.js` has them ready before a place is shown.

## How detail falls with distance

A thing is built in several levels, and what is far takes the cheapest one that still looks the same. Every pair of levels has two distances, one for coming and one for going, so that nothing flickers between them. A camera with a long lens counts as nearer.

- **Ground** (`geometry/land/terrain-chunks.js`). Near: every point of the grid. Farther: every second, fourth, … point of a chunk. Far: the land past the map's edge, in ever wider squares.
- **People** (`rendering/people/crowd-levels.js`). Near: a face and fingers, to 16 m; a plainer body to 26 m. Farther: a light body to 40 m. Far: one shared walker for all, in stored poses.
- **Houses** (`rendering/towns/settlement-quarter.js`). Near: every part, block by block. Farther: the shell without its small parts. Far: plain blocks with windows drawn on.
- **Plants and rocks** (`rendering/batches/cell-lod.js`). Near: leaves. Farther: a light model, many to one draw. Far: a flat picture that turns to the camera.

The ground's levels go by its shape too: a chunk whose triangles would miss the ground by more than 2 m at a kilometre is drawn finer, so a summit on the skyline is round and not a spike, and a plain costs no more.

A river's banks keep the fine ground further than the open land does (`geometry/land/held-lines.js`): in a coarse mesh the shore jumps, then the river falls dry in stretches.

What is shown by its distance alone goes through `isInReach`, which keeps it 5 % beyond its reach, so nothing comes and goes at the edge. A pattern in a shader fades, its relief too, before its period is a few pixels.

A world's presets move these distances; they do not change the rule. On a desk everything is shown at its best, and nothing is thinned. What is done for a phone is an option, off unless the world asks for it.

## How to extend a kit

You do not change the engine to add a kind of house, dog or movement. A kit takes _rows_: plain objects of numbers, colours and names. Yours stand beside the engine's own, and most need only say how they differ.

```js
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';

const houses = createHouseKit({
  shapes: createUnitShapes(),
  styles: { fishers: { material: 'wood', storey: 2.6, shutters: 0.8, trim: 0x2f5d73, door: 0x8a2f24 } },
});
const kit = houses.kitNew();
houses.genHouse(kit, { x: 0, y: 0, z: 0, w: 7, d: 6, h: 4.5, rot: 0, style: 'fishers', form: 'gable', col: [0.7, 0.66, 0.58], rc: [0.2, 0.12, 0.1], seed: 3 });
```

| To add                                  | Give                                                                                                                                                                                |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a kind of house                         | `defineKind('house', name, { title, recipe, moves })` ([Make a house of your own](make-a-house.md))                                                                                 |
| a style or a part of a house            | `styles`, `builds`, `extras` of `createHouseKit` (`geometry/towns/house-kit.js`)                                                                                                    |
| a face, a mask, a people's kind of head | `heads`, `faces`, `masks` of `createFigureBuilder` (`geometry/people/figure-body.js`)                                                                                               |
| a tool or a weapon                      | `defineKind('tool', name, row)`, a row of parts ([Make a new kind](make-a-new-kind.md))                                                                                             |
| a garment, a kind of clothes            | `defineKind('garment', name, row)`, `defineKind('garb', name, row)`; on a stand, a doll or a body of your own `garment`, `clothes`, `belt`; [Clothes](garments.md)                  |
| a cut of hair, a beard                  | `hairCuts`, `beards` of `createFigureBuilder`, by rows like those of `geometry/people/hair-cuts.js`                                                                                 |
| a hand or an arm in any skin            | `hand` and `arm` (`geometry/people/hand-part.js`, `arm-part.js`), parts of their own; [Hands and arms](hands.md)                                                                    |
| a face, an eye, hair or a whole head    | `head`, `face`, `eye`, `hair`, `beard` (`geometry/people/head-part.js` …), parts of their own; [Heads](heads.md)                                                                    |
| a bare foot or leg in any skin          | `foot` and `leg` (`geometry/people/foot-part.js`, `leg-part.js`), parts of their own; [Feet and legs](feet.md)                                                                      |
| a neck slight or strong, long or bent   | `neck` in a look, and `neckLong` and `neckLean` in its `proportions`; [The neck](neck.md) has every number and tells of necks on bodies of your own                                 |
| a people                                | `defineKind('people', name, row)` (`motion/crowds/crowd-kinds.js`)                                                                                                                  |
| the hours a crowd keeps                 | `getAwayShare` of `createCrowdSystem` (`motion/crowds/crowd-hours.js`)                                                                                                              |
| what a crowd's people wear and carry    | a look's `gear`: a tool by its name, or `pieces` of your own beside `CROWD_GEAR` (`geometry/people/crowd-dress.js`)                                                                 |
| a form of palace or keep                | `forms` of `createTownQuarter` (`geometry/towns/town-quarter.js`)                                                                                                                   |
| a movement                              | `defineKind('movement', name, row)`; one had alone, for any skeleton: `createMovement` (`motion/people/movement.js`); [Movement](movement.md)                                       |
| a film, a verb of its script            | rows for `films` of `createWorld`, `verbs` of its stage (`rendering/films/film-stage.js`); [Make a film](make-a-film.md)                                                            |
| a breed of horse or cattle              | `AnimalKitOptions` (`geometry/animals/animal-options.js`)                                                                                                                           |
| a breed of dog, bird or fish, a beast   | `defineKind('creature', name, row)`: a breed of one that is there, or a recipe of the parts in `geometry/animals/creature-parts.js` ([Make a new creature](make-a-new-creature.md)) |
| a cart or a wagon that sells            | `defineKind('cart', name, row)`, a row of numbers that may begin from another form (`geometry/towns/cart-forms.js`)                                                                 |
| a ship                                  | `defineKind('ship', name, row)`, a row of parts or of numbers ([Make a machine](make-a-machine.md))                                                                                 |
| a crane, a gate, an engine of war       | `defineKind('machine', name, row)`: a recipe, how its parts move and what it does by itself ([Make a machine](make-a-machine.md))                                                   |
| a creature that no part is like         | a body as parts of a field (`geometry/bodies/creature-field.js`), which `geometry/animals/creature-skin.js` makes one skin                                                          |

When no row can say what you need, build with the parts: a `GB` (`geometry/builder/builder.js`) takes boxes, tubes and surfaces, and everything the kits make is made with it. If any other world could use what you built, bring it here; if only yours could, keep it at home. `npx roamwright check` ([Make a world](make-a-world.md#7-check-it)) tells you which is which, and how much of your world is still made by hand.

## The same seed gives the same world

With the same seed and the same settings, every hill, house and face comes out the same on every visit. A link to a place shows everyone that place, a worker and the page agree, and a test can compare two runs byte by byte (in one browser: two of them may differ in the last digit of a sine). This holds as long as four rules are kept:

1. **Chance comes from a seed.** Use `mulberry32` (`math/numbers/random.js`) for a run of numbers, and `createHash` (`math/numbers/random.js`) or `createNoise` (`math/numbers/noise.js`) for a number that belongs to a place. A builder takes its chance as an argument. Some fall back on `Math.random` when given none: always give one.
2. **Each thing has its own run of numbers.** Seed a house from its own place, not from the run its neighbour used, or one more house changes the whole street.
3. **Nothing asks the clock or the frame rate.** A pose is worked out from the time it is given, so that a scene can be wound back.
4. **Order does not matter.** Work divided among workers gives the same as work done in a row.

## Where to look

| You want to change                       | Look in                                                                                                             |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| how a thing is shaped                    | `geometry/`, in the folder of its subject                                                                           |
| how it moves                             | `motion/`, in the folder of its subject: a stride in `walking/`, a blow in `fights/`, an act or a hand in `people/` |
| the poses an animal's herd is cast in    | `rendering/animals/`: `animal-…-cast`, `still-herd`                                                                 |
| how it is lit, coloured or drawn         | `rendering/`: a surface in `materials/`, the rest in the folder of its subject                                      |
| when it is loaded, or what the page does | `runtime/loading/`, `runtime/pages/`                                                                                |
| chance, noise, curves, colours, a maze   | `math/numbers/`, `math/plane/`                                                                                      |
| how a world is built, checked and served | `scripts/`, with `scripts/world.mk` for its Makefile                                                                |
| what a frame costs                       | `tools/`, and `rendering/measure/perf-probe.js`                                                                     |
