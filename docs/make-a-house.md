---
title: Make a house of your own
---

# Make a house of your own

A house is a line of data: where it stands, how large it is, its style and its form. The [house kit](catalogue/whole.md) builds it. A form that the engine does not have is a kind of yours, put together from the engine's walls and roofs and parts of your own. [Make a new kind](make-a-new-kind.md) has the rules that all kinds keep.

## A windmill

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { coneRoof, drumWall } from 'roamwright/geometry/towns/house-parts.js';
import { millSail, windTurned } from 'roamwright/geometry/towns/mill-parts.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('house', 'windmill', {
  title: 'Windmill',
  also: ['mill'], // what else a search finds it by
  recipe: {
    walls: { part: drumWall, high: 9.5, wide: 7, narrows: 0.72, storeys: 3, wall: 0xd9d0bb }, // with windows and a door
    roof: { part: coneRoof, on: 'walls.eaves', rise: 3, over: 0.35, roof: 0x5b4a3c },
    sails: { part: millSail, on: 'roof.axle', long: 6.2 },
  },
  moves: { sails: windTurned() },
});

const houses = createHouseKit({ shapes: createUnitShapes() });
const mill = { form: 'windmill', x: 40, y: 0, z: -12, rot: 0.6, seed: 8 };
const { kits } = houses.housesFromSpecs([mill]); // among a street's other houses
```

It is a house of the kit in all things. Its windows are drawn from its seed and lit at night. Far away it is a few blocks, with the same windows (`farPitched`, `geometry/towns/town-pitched.js`). It is solid as wide as its walls stand, and `houses.footprint(mill)` says so.

A windmill and a watermill are in the engine too. `tellMills(['waterMill'])` (`geometry/towns/mill-kinds.js`) tells a world of the ones it wants, and `form: 'waterMill'` stands one: its wheel is on the right-hand side, as high as `parts: { bearing: { high: 5, dips: 0.6 } }` says, and turns with its stream.

What the place says (`w`, `d`, `h`, `n`, `rise`, `col`, `rc`) is offered to the parts, and a word in the recipe goes before it. So this mill is 7 m wide wherever it stands; leave `wide` out, and the place says how wide. `parts` in a house's line changes one part of that house alone: `parts: { roof: { rise: 5 }, sails: null }`.

## Change one of the kit's own

`HOUSES` (`geometry/towns/house-kinds.js`) has the recipes of the kit's own: the gabled, the hipped and the flat-roofed house, the towers, the round houses and the domed hall. Their parts are in `house-parts.js` and `roof-parts.js` beside it.

```js
import { HOUSES } from 'roamwright/geometry/towns/house-kinds.js';
import { domeRoof } from 'roamwright/geometry/towns/house-parts.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

const { walls, head } = HOUSES.tower.recipe;
defineKind('house', 'observatory', { title: 'Observatory', recipe: { walls, head, roof: { part: domeRoof, on: 'head.top' } } });
```

## Houses of one kind of land

A longhouse, a keep, a hut of reeds and a round house under turf are in `geometry/towns/land-houses.js`. The kit does not know them by itself, so a world that stands none does not load them. Tell the ones you want in a module that the page and its workers both import:

```js
import { crenellatedHead } from 'roamwright/geometry/towns/keep-parts.js';
import { HOUSES } from 'roamwright/geometry/towns/house-kinds.js';
import { tellLandHouses } from 'roamwright/geometry/towns/land-houses.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

tellLandHouses(['longhouse', 'keep']);
// { form: 'longhouse', w: 8, d: 20, h: 3.2, rise: 3.6, hangings: 'shields' }
// { form: 'keep', w: 30, d: 30, h: 21, keep: { roof: 'dome', steps: 4 } }
defineKind('house', 'watchtower', {
  title: 'Watchtower',
  recipe: { walls: HOUSES.tower.recipe.walls, head: { part: crenellatedHead, on: 'walls.eaves' } }, // a keep's battlements on a tower
});
```

A row like `KEEP` has two words that others do without. `words(spec, house)` says what a house's line tells the parts, where it has words of its own (`keep`, `hangings`). `oneStream: true` lets all parts draw from the house's one chance, one after another; without it each has its own, and a part more does not change the others.

## A temple, a palace or a great hall

For a flight made from squared `post` timbers, set `walked: true` on each tread. Its visible top supplies the walking joint, which `raiseHouses` passes to the set's `floor`.

What is larger than a house has its own parts beside the house's: `stonework-parts.js` (a mass of wall with its bands, a drum, a pillar, steps, a wall round a yard), `block-parts.js` (stacked blocks, corner stones, a tower's broken head, rubble), `front-parts.js` (rows of windows, their heads square, round (`arched: true`) or a lancet's (`arched: 'pointed'`), a door of one or two leaves, a balcony, barred shutters, a slit in a thick wall (`slitWindow`), an arch's stones, stains, and `wallSoot` over an opening whose fire has blackened the wall), `woodwork-parts.js` (posts, struts, a frame with braces, a fence, boards or `round` poles and reeds, a ladder, broken wood), `masonry-parts.js` (a wall in courses, a wall with an arched way through it (a flat arch where it is told its `rise`), a stepped buttress, a round tower, a long flight of steps, a floor of flags, a parapet with merlons; `trimmed` cuts a course clean at an opening), `yard-bound-parts.js` (a low wall of field stones and a gate of iron bars), `coursed-tower.js` (a round tower laid block by block, for one seen from near), `floor-parts.js` (a floor of eight-sided flags, cut with figures, scored and torn up), `turned-parts.js` (a round mass turned to an outline, as a lighthouse or a dome is, and splinters of rock in a ring or a heap), `raked-parts.js` (a squat tower of rough slabs, its four faces raked, bowed and hunched over, with openings left in them and places on them, and the fossils that stand out of its stone), `waterside-parts.js` (a quay's front, a stone jetty with bollards, a bank with a walk on piles), `wall-marks.js` (carved writing, a drawing, the print of a hand), `carved-parts.js` (a stone beast on a pillar, a statue in a robe, masks up a doorway, a coil cut on a wall) `winding-stair.js` (a stair that winds up inside a round tower or bare in a ruin), `slab-parts.js` (a headstone, a tablet or a throne's high back) and `yard-parts.js` (crates, a bench or any prop you have a function for, the ground worn before a door, washing on a line, and shade strung over a lane). `raiseHouses` (`raised-houses.js`) stands such houses on a set from rows of data, with what stops a visitor; what is told `onGround` in one follows the set's ground. A mass of wall, a floor of flags and a flight of steps carry a visitor when they are told `walked: true`: `raiseHouses` hands each to the set's `floor`. Earth heaped round them comes from `geometry/land/earth-forms.js`: `moundRows` (level round what stands in it, a way in left open), `bankRows`, `driftRows`, laid by `layEarthRows`, with `smooth` as one rounded surface. Footprints, grit and the broken slabs round the lip of a hole come from `geometry/land/ground-litter.js`, and `geometry/ground/scattered-places.js` says where many things stand, by chance, in ragged rows or round a middle (`asPlaces` makes them the `places` of one part). `geometry/ground/stepped-lengths.js` cuts a wall or a fence into lengths that step with the ground, and measures how uneven that is under a foot. `math/plane/drawn-edges.js` draws a cliff's edge, a mesa or a fan of scree from a few points, and `geometry/land/lava-flow.js` lays what a fire mountain left. The split walls and the roof of a gorge or a cavern are laid by `geometry/land/rock-cleft.js`. The inside of a house that stands in the open takes the light of its own lamps and windows with `createIndoorKit` (`rendering/rooms/indoor-kit.js`), and `paintedPanels` (`rendering/rooms/painted-panels.js`) hangs paintings on its walls, flat or round. Then there are: Every one of them takes `uncut: true` where it is one mass of living rock or of earth, with no courses in it.

- `battered-parts.js`: the wall of a city or a fort with a sloping face, in bays and courses;
- `gate-parts.js`: the great gate of a palace, a recipe of the parts above whose rows can be changed or left out by name, and `archway`, the way through a town's wall, and `archLeaf`, a leaf of planks cut to a flat arch, shut or thrown open;
- `round-wall-parts.js`: the wall of a round court or an arena, in bays between pilasters, for as much of the circle as it is told;
- `dome-parts.js`: a dome of ribs or of leaded panes, seen from without or from within;
- `garden-parts.js`: a creeper up a wall, weeds, reeds at the water's edge, tubs on a roof, fruit trees in tubs, beds walled in stone, a clipped hedge. The plants go into the site's `plant` (`createPlantList`), and `vinesOver` (`geometry/plants/plant-ways.js`) lattices both faces of a whole wall for it;
- `fallen-roof.js`: a roof that has come down into the house, its boards hanging from the plates that still stand;
- `refuse-parts.js`: a heap of rubbish in an alley: boards, broken crates, rags, sherds and peelings on muck;
- `rough-parts.js`: what nobody clears up: tipped spoil, a cart's wheel, a flagged path, an old road's heaved paving, a street's cobbles, a burial mound, a dead limb or a root;
- `slope-parts.js`: the ways up a hill: a stair with landings at its corners and its parapet, and a path cut into the slope between two low walls;
- `arbour-parts.js`: a pergola over a walk, with what climbs on it;
- `buildClayOven` (`geometry/towns/clay-kiln.js`): the domed bread oven of a yard;
- `sootOnHouses` (`rendering/towns/burned-houses.js`): the black over every opening and under the parapets of a street that burned and still stands;
- `raiseTownYards`, `growTownGroves`, `raiseCleftHarbour` and `raiseTownCliff` (`geometry/towns/town-yards.js`, `town-groves.js`, `town-cliffs.js`): a town's craft yards and corrals, its old trees and nurseries, and the rock a port stands in, each from rows of its plan;
- `burned-parts.js`: what a fire leaves standing: a broken corner of two walls, and charred rafters with the last of the roof on them;
- `bridge-landings.js`: how a long bridge (`arcade-bridge.js`) comes down to its banks, and the decks that carry a visitor over it;
- `basin-parts.js`: a pool with its kerb and its tiles, which says where its water lies;
- `market-parts.js`: a board on trestles and the odds and ends on it;
- `arcade-parts.js`: a course on arches, with water in it or dry;
- `cliff-parts.js`: a town cut into rock: the hill's rock walls, and the galleries on their face;
- `causeway-parts.js`: a raised way of slabs on piers, its crowns and hollows eased (`slabWay`), and a gate of two leaning piers under a lintel (`leaningGate`);
- `log-parts.js`: walls of logs or driftwood (`logWalls`) and a walk of branches (`branchWalk`);
- `timber-jetty.js`: a jetty on piles, sound or broken off (`timberJetty`);
- `boardwalk-parts.js`: a walk of boards on piles along a bank or round a pond;
- `terrace-parts.js`: a balustrade round a terrace, urns, a stone bench, a garden basin with its fountain, and `fountainTiers`, the bowls one over another whose water `createFountainWater` (`rendering/towns/fountain-water.js`) pours;
- `belfry-parts.js`: a bell under its beam, a hatch over the head of a stair;
- `placedThing` (`geometry/towns/placed-thing.js`): any of the engine's things by its name, a bed, a stool, a cauldron;
- `placedMachine` (`geometry/machines/placed-machine.js`): any of its machines by its name, standing still: an engine on a wall, a crane on a quay;
- `placedTool` (`geometry/towns/placed-tool.js`): a tool or a weapon by its name, standing, leaning (`tip`) or laid down (`lies`).

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { standingGround } from 'roamwright/geometry/ground/standing-ground.js';
import { leafDoor, windowRows } from 'roamwright/geometry/towns/front-parts.js';
import { buildHouse } from 'roamwright/geometry/towns/house-kinds.js';
import { gableRoof } from 'roamwright/geometry/towns/house-parts.js';
import { doorSteps, pillar, wallMass } from 'roamwright/geometry/towns/stonework-parts.js';
import { defineKind, toldKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('house', 'riverTemple', {
  title: 'River temple',
  usual: { stone: 0xc6b597, wall: 0xb39d82, roof: 0x895544 }, // for every part whose row says nothing else
  recipe: {
    hall: { part: wallMass, wide: 12, deep: 18, high: 9, bands: [[8.4, 0.5, 0.25]] },
    roof: { part: gableRoof, on: 'hall.top', rise: 3, lights: false },
    windows: { part: windowRows, on: 'hall.front', columns: [-4, 0, 4], sills: [1.4, 5], arched: true, but: [[1, 0]] },
    door: { part: leafDoor, on: 'hall.front', up: 0.57, leaves: 2, wide: 2, high: 3, jamb: 0.4 },
    steps: { part: doorSteps, on: 'hall.front', wide: 5, count: 3 },
    pillars: { part: pillar, ahead: 11.6, aside: 3, pair: true, high: 8 },
  },
});

const houses = createHouseKit({ shapes: createUnitShapes() });
const site = houses.site(houses.kitNew(), { seed: 4 });
const { recipe, usual } = toldKind('house', 'riverTemple');
const { solids, treads } = standingGround(buildHouse(site, recipe, { seed: 4 }, { usual })); // for the world's colliders
```

Each of these parts can stand anywhere on its joint, and many times over: `aside`, `up` and `ahead` move it, `turn` turns it, `pair` sets another on the other side, `row` and `gap` a line of them, and `places` lists where each goes and what is different there (`places: [{ aside: 3 }, { aside: -3, high: 5 }]`). `spread` fills what a row stands on, so many metres in from its ends, `ring` sets so many in a circle, and `onGround` counts the height from the ground, where the site has `groundAt(x, z)`; `onGround: 'laid'` tips it with the slope as well, for what lies there. `placedPart` (`geometry/builder/placed-part.js`) makes a part of your own that can do the same. `stand`, beside it, is a joint and nothing else: a roof over walls that are several pieces stands on it. A gable's slopes sag with age, which costs some 180 triangles; `aged: false` lays them straight, for a town with many of them.

Ordinary houses that stand by themselves, an inn or a manor within its walls, are a list too: `standHouses` (`geometry/towns/single-houses.js`) takes `{ form: 'hip', x, z, turn, wide, deep, high, rise, wall, roof, seed }` and tells the town each house as it is near by and from afar.

`frontageBays(ends, about)` (`math/plane/frontage.js`) cuts the fronts along a street into bays of a like width, for a row of arches, stalls or shutters: where each stands, how wide it is, and whether a front begins or ends with it.

A town's great buildings are then a list. `createLandmarks` (`geometry/towns/landmarks.js`) raises each on its plot from a row, `{ plot: 'market', kind: 'riverTemple', seed: 4, turn, waiting, lamps, fires, trees }` (`up` sets it on a wall's head or a roof), and tells the town what stops a walker, what carries one, who waits there and what burns; `settled` makes one that has sunk and leans. Without a `plot` its `at` counts from the plan's own middle, for a bridge or a post in the street, and `y` says how high in the world its foot is where the ground has no say. `tops` names the parts people lean on or lay things on, each with how thick its board is. What is never entered goes into the town's own far builders: a part whose `stuff` is `farStone`, `farRock`, `farWood`, `farEarth` or `grey`.

The same recipes stand indoors: `raiseInRoom` (`geometry/towns/room-houses.js`) raises a gate over a throne or a row of columns in a room, in the room's own surfaces, and notes what bars the way.

A palace or a keep on a height stands on `batteredPlatform` (`battered-parts.js`), a hill raised by hand with four sloping sides; its row in `createLandmarks` says `level: [wide, deep]`, so that it is as high as the highest corner of its ground, and a `stairFlight` with `to` climbs to its top from whatever ground its foot has. `pierBridge` (`waterside-parts.js`) carries a way over a hollow on piers that each go down to their own ground. A wall is made old with `fadedWash` and `stoneWound` (`aged-parts.js`), a burned town's black with `sootWalls` (`burned-walls.js`); `fallenDome` (`dome-parts.js`) is a dome whose crown is gone, `wedgeCap` (`stonework-parts.js`) a roof of stone slabs with no eaves, and `blindMass` (`blind-parts.js`) a block with no window and no door, its upper body thrust out to one side.

Round and curved buildings have parts of their own: `round-hall-parts.js` (tiers of seats round a floor, a cone of a roof with its smoke hole), `vault-parts.js` (the round roof of a barn, a net of strands and stones under a vault). `timber-yard-parts.js` stacks logs (`burnt` chars a share of them) and holds a hull on its slip. What is open to its rafters, a smithy or a barn, has the `beamRoof` of `shed-parts.js`; `plankBridge` (`bridge-parts.js`) crosses a ditch on piles that reach whatever ground is under them, or arches over it with `rise`, its rails on `posts`; `laidHide` (`yard-parts.js`) covers a seat or a floor; `soakingPit` (`pit-parts.js`) is a tanner's or a dyer's; and a `railFence` told `follows` goes up and down with its ground.

## A great tower, a town wall and the houses inside it

Each of these is one call, and each is made of parts that stand by themselves too:

- `greatTower` (`great-tower.js`): a round tower of any age. Rows of windows, slits and gun holes, bands of brick, a gallery with merlons or an iron rail, a set-back drum, a roof of seamed sheets with dormers, a door high in the wall and a stair to it. A lighthouse and a squat keep are the same call with other numbers. Its parts: `piercedDrum` (`pierced-drum.js`), whose openings are truly let into the wall, `galleryRing`, `seamedCone` and `stairAround` (`tower-head-parts.js`).
- `townWall` (`town-wall.js`): a wall along any line over any ground, with its towers (`square`, `half` or `round`, open or under a cone) and its gates, their leaves ajar or shut. `rampart` (`rampart.js`) is a stretch of it, sound, robbed or fallen: a yard's low wall as well.
- `oldTownHouse` (`overhung-houses.js`): a house of a steep old quarter, of one of the kinds in `OVERHUNG_HOUSES`, which `defineKind('house', ...)` takes too. `rubbleStorey`, `overhungStorey` and `ridgedRoof` (`overhung-parts.js`) make a stone ground floor with barred windows, timber floors thrust out over the street on struts, with a bay, lattices and shutters, and a low roof with broad eaves that sags a little. For a whole quarter `mixedTownHouse` (`old-town-mix.js`) gives the words of one house after another by chance: tell it which share is of stone, plastered or under a hipped roof, and the colours of walls, tiles, doors and posts.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { greatTower } from 'roamwright/geometry/towns/great-tower.js';
import { oldTownHouse } from 'roamwright/geometry/towns/overhung-houses.js';
import { townWall } from 'roamwright/geometry/towns/town-wall.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const site = houses.site(houses.kitNew(), { seed: 4 });
greatTower(site, { wide: 9, high: 24, bands: [{ up: 8 }], cone: 9, door: 3 });
const line = [[-50, 14], [0, 20], [45, 10]]; // prettier-ignore
const { gates, walk } = townWall(site, {
  line,
  high: 8,
  courses: {}, // of brick, as many as it has room for
  towers: [{ at: 20 }, { at: 78, form: 'half' }],
  gates: [{ at: 50, wide: 3.2, ajar: 1.2 }],
});
const parts = { upper: { storeys: 2, wall: 0x8c4a36, bay: { wide: 2.6, out: 0.6 } } };
oldTownHouse(site, { aside: 30, wide: 7, deep: 8, seed: 3, parts });
```

Around them stand, each as one call that fits any place by its numbers:

- `domedHall` (`domed-hall.js`): four walls under a dome of lead, with a pierced drum, a porch of arches and a slender tower where you ask for them. It is a small mosque, a church, a bathhouse lit by the holes of its dome, or a tomb. `sheetDome` and `domedPorch` are its parts.
- `greatDomedHall` (`great-domed-hall.js`): a dome high over a square on a ring of windows, with half-domes against the sides you name in `halves`, a court, turrets, piers (`buttresses`) and slender towers (`towers`). An emperor's mosque, a cathedral, a parliament. With `detail: 1` it is light enough to stand across a valley.
- `buildFarCity` (`far-city.js`): a whole city over the water: such halls with their courts and tombs, and round them the quarters, walls, towers and smaller domes of `buildFarShore`. A quarter or a wall may follow a shore. For a city of today leave `halls` out and give towers of glass.
- `gabledHall` (`gabled-hall.js`): a long hall under a roof of tiles, with an arched gable for bells and a round end where you ask for them: a church of friars, a barn, a guildhall.
- `slenderTower` (`slender-tower.js`): a many-sided shaft on a square foot, with balconies on corbels and a pointed cap: a minaret, the chimney of a works, a harbour light. `finial` (`finial.js`) is the ball, cross, crescent or vane on top of a roof.
- `wallFountain` (`wall-fountain.js`): a niche with its spouts over a trough, at a street's corner or where a herd drinks.
- `openGraves` (`open-graves.js`): graves in the open, as they were dug, their stones told by weight: slabs, turbans of stone, crosses, or cairns.
- `planCloseRows` (`close-rows.js`): the plots of houses that stand close along crooked lanes, and which of them are empty.
- `planBackYards` and `standYards` (`back-yards.js`): the ground behind those houses parted into yards, and `houseYard` (`house-yard.js`) in each: a wall or a fence, a well, a vine, washing, beds of greens, firewood, hens. What grows there stands once `createWorldGarden` (`rendering/world/world-garden.js`) has drawn it.
- `landingStage` (`landing-stage.js`): a jetty in use, with goods in lots (`cargoLot`) on it and on the shore. `planLandings` and `standLandings` (`landing-plan.js`) set a row of them along a shore, and `aboutLandings` sends porters between them and the gates.
- `strewGround` (`strewn-ground.js`): loose stones, brush and litter such as straw on open ground, off its ways (`but`) and with nothing growing in its paving (`bare`).
- `planMarket` (`market-rows.js`): stalls in rows along lines of your own, each with its trade (`MARKET_GOODS`), sellers behind them and buyers before; it gives the things and the people as rows.
- A stage with a `berth` has a vessel alongside: `planBerths` moors it and lays the planks, `standPlanks` stands them, and `aboutLandings({ file: 6 })` sends the porters over them one behind another. Give the stages to the land as `land: { floors: [...] }`, so that people and the visitor walk on the planks. `planLots` (`cargo-lot.js`) strews lots of goods along a line, and `passersAlong` (`motion/towns/people-rows.js`) sends people up and down it.

A house across the valley is the same house with `detail: 1`: a thousand of them are a million triangles.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { planBackYards, standYards } from 'roamwright/geometry/towns/back-yards.js';
import { planCloseRows } from 'roamwright/geometry/towns/close-rows.js';
import { domedHall } from 'roamwright/geometry/towns/domed-hall.js';
import { oldTownHouse } from 'roamwright/geometry/towns/overhung-houses.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const site = houses.site(houses.kitNew(), { seed: 5 });
domedHall(site, { aside: -30, wide: 10, porch: 3, tower: 19 });
const lanes = [{ line: [[0, 0], [30, 8], [55, 40]], width: 3 }]; // prettier-ignore
const plots = planCloseRows({ lanes, empty: 0.15, keepEmpty: true, seed: 5 });
for (const { x, z, wide, deep, turn, isEmpty } of plots)
  if (!isEmpty) oldTownHouse(site, { aside: x, ahead: z, turn, wide, deep, detail: 1 });
standYards(planBackYards({ plots, lanes }), () => site, { groundAt: () => 0, words: () => ({ detail: 1 }), seed: 5 });
```

Age shows in a wall by three words of `rampart`, `townWall` and its towers: `courses: { whole: 0.5 }` leaves half of the bands of brick, `mended: { color, share }` patches it with another stone, `joints: { grows: ['shieldFern'], every: 12 }` roots tufts in it. A house's lower floor may have plaster over a bare foot: `coat: { from: 0.8, color }`, or `share: { coated: 0.6 }` for a whole town of `mixedTownHouse`. Stones in rough rows are the tile `coursed rubble` (`stuffs: { looks: { rubble: { tex: 'coursed rubble' } } }`).

The kit's kind `brick` holds the courses in such a wall and any wall of nothing but brick.

## A part of your own

```js
import { definePart, inFrame, jointAt } from 'roamwright/geometry/builder/assemble.js';
import { HOUSES } from 'roamwright/geometry/towns/house-kinds.js';
import { paint } from 'roamwright/geometry/builder/stuff.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

const lantern = definePart('lantern', { high: [2.5, 0.5, 10, 'm'], glass: [0xffd9a0] }, (into, own) => {
  const wide = (own.fits?.wide ?? 2) * 0.4; // `fits` is the joint it stands on
  inFrame(into, own, () => {
    into.stone.box(0, 0, 0, wide, 0.4, wide, paint(into, 0x8b867c));
    into.lit.box(0, 0.4, 0, wide * 0.8, own.high - 0.4, wide * 0.8, paint(into, own.glass));
  });
  return { top: jointAt(own, 0) };
});
defineKind('house', 'lighthouse', {
  title: 'Lighthouse',
  recipe: { walls: { ...HOUSES.round.recipe.walls, high: 16, narrows: 0.7 }, lamp: { part: lantern, on: 'walls.eaves' } },
});
```

A part of a house stands upright on its joint: +y is up, and its front looks to +z. `into` is the kit's builders by what they hold: `wall`, `wood`, `stone`, `roof`, `cloth`, `lit` and the others of `KIT_KEYS`. `into.houseOf(own.seed)` gives the style and the colors of the house.

Far away a part is told `detail: 2`, and says its blocks itself: `into.far.add('box', { wide, high, deep, color })`. One that says nothing, as this lantern does, is a box as large as it is near, in the mean of its colors.

## What moves

`moves` names the parts that turn, each with a function that is told `{ time, wind, gust, run, water, phase }` and gives radians about the part's joint. `run` is how many metres of wind have gone by; what the wind drives follows that, because `wind * time` would leap with each gust. `windTurned(rate)` is such a function, and this is one of your own: `({ time, gust, phase }) => 0.2 * gust * Math.sin(time * 2 + phase)`, a sign that swings.

In [`createWorld`](make-a-world.md) a row names the house as its `form`, and what moves of it turns in the world's wind. A house kit of your own builds houses that stand still. One made with `movingApart: true` leaves what moves out of its houses, and `createHouseMovers` (`rendering/towns/house-movers.js`) draws it. All the sails of one shape are one draw for each material, however many mills there are. `examples/small-world-mill.js` is the mill above, in the street of the small world.

A leaf that a script opens, in a film or for one who may come in, is a group of your own on the joint of its hinge, and `createCalledDoor` (`motion/rooms/called-door.js`) swings it: `const door = createCalledDoor({ width: 2 }, angle => (hinge.rotation.y = angle))`, then `door.open()` on the cue, `door.open(0)` to let it fall to, and `door.tick(seconds)` each frame.

## Inside a room

`raiseInRoom` (`geometry/towns/room-houses.js`) stands the same kinds in a room (`startRoom`), written into the room's own surfaces: a partition, a gallery, built-in woodwork. What stops a walker comes from its parts; `shades` names the boxes that keep the room's baked light from what is behind them.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { raiseInRoom } from 'roamwright/geometry/towns/room-houses.js';
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { wallMass } from 'roamwright/geometry/towns/stonework-parts.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('house', 'cellPartition', {
  title: 'Partition',
  recipe: { wall: { part: wallMass, wide: 3, deep: 0.2, high: 2.4, sunk: 0, stuff: 'wood' } },
});
const houses = createHouseKit({ shapes: createUnitShapes() });
const room = startRoom('cells', { x: 500, z: 0 });
raiseInRoom(room, [{ kind: 'cellPartition', x: 1, z: -2, shades: [[0, 0, 0, 3, 2.4, 0.2]] }], houses);
```

## A wall or a roof by itself

A part needs no house, and no recipe:

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { boxWall, wallDoor } from 'roamwright/geometry/towns/house-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const kit = houses.kitNew();
const into = houses.site(kit, { x: 4, z: 2, rot: 0.3, seed: 5 });
boxWall(into, { wide: 6, deep: 4, high: 3, storeys: 1, wall: 0xb9ae98 }); // no roof on it yet
wallDoor(into, { color: 0x3f6fae }); // and a blue door
```

Its kinds become meshes in weathered stuffs, or in others of yours. `into.metal` takes sheets of lead, copper or tin for a roof, a dome or a finial:

```js
import { Group } from 'three';
import { createHouseKit, createUnitShapes } from 'roamwright';
import { TRS } from 'roamwright/geometry/builder/primitives.js';
import { createBuildingStuffs } from 'roamwright/rendering/towns/building-stuffs.js';
import { createHouseKitMeshes } from 'roamwright/rendering/towns/house-kit-meshes.js';

const shapes = createUnitShapes(),
  kit = createHouseKit({ shapes }).kitNew(),
  stuffs = createBuildingStuffs({ age: 0.3 }),
  tower = new Group();
kit.rubble.add(shapes.cyl16, [0.42, 0.39, 0.32], TRS(0, 0, 0, 4, 6, 4));
kit.metal.add(shapes.cone, [0.11, 0.12, 0.13], TRS(0, 6, 0, 4.6, 3, 4.6));
createHouseKitMeshes({ materials: stuffs.materials }).kitStatic(kit, tower);
await stuffs.ready;
```

A whole town goes through `createTownSite(world, { seed })` (`rendering/world/town-site.js`) in the `build` of `createWorld`: `siteAt(x, z)` gives each part its site, `stand` keeps what stops a walker and hides the view, `done` draws it all by squares of the plan, and `later(rows, build)` are the steps for `overFrames` of what the first picture does not show.

A roof that is stood upon, or seen from close by, is laid tile by tile with `tiledSlope` (`geometry/towns/tiled-slope.js`), a hole through it where you say:

```js
import { GeometryBuilder } from 'roamwright';
import { tiledSlope } from 'roamwright/geometry/towns/tiled-slope.js';

const roof = new GeometryBuilder();
tiledSlope(roof, { wide: 9, long: 4.6, pitch: 0.54, hole: { x: 1, up: 2.6, wide: 2, long: 1.6 } }); // its eaves at the origin, falling to the front
```
