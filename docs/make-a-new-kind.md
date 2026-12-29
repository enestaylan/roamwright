---
title: Make a new kind
---

# Make a new kind

A kind of your own is most often one of the engine's with a word changed, a part swapped, or a part of yours beside the engine's parts. This page shows each of these on a tool, and gives the rules that every part keeps. [How Roamwright is put together](architecture.md) tells what stands on which level, and which kits take rows of your own. For furniture, vessels and rooms by their use there is a page of its own, [Make a thing](make-a-thing.md), and one for [houses](make-a-house.md).

## Change a word

```js
import { GeometryBuilder } from 'roamwright';
import { buildTool } from 'roamwright/geometry/props/build-tool.js';

const into = new GeometryBuilder();
buildTool(into, 'hammer', { wood: 0x3f6fae }); // a blue handle
buildTool(into, 'hammer', { haft: { ahead: 0.6 }, head: { size: 1.6 } }); // a sledge
const hammers = into.build();
```

A word that stands by itself goes to every part that takes it: `wood`, `iron`, `detail`. The name of a part changes that part alone. A colour is painted into the shape, so it costs nothing: no draw, no material and no time in a frame.

## Blue hands for a whole people

A people, a creature, a house and a ship are told in the same way, and what reads them is what you already use: a crowd, a cast, a street, the search. This is the smallest people; [Make a new people](make-a-new-people.md) gives them another build, a head, more arms, horns or a tail.

```js
import { SHIP_PRESETS } from 'roamwright/geometry/ships/ship-presets.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('people', 'dyers', {
  title: 'Dyers', // and `also: ['guild']`, other words that the search finds them by
  looks: ['apron', 'cap', 'basket'],
  look: { hands: { skin: 0x3f6fae } }, // blue hands for every one of them, whatever each of them wears; people of today too
  gait: 'loping',
  pace: 0.8, // a little slower than they are sent
  apart: 1, // metres they keep from whoever they step round
});
defineKind('creature', 'crane', { title: 'Crane', high: 1.2, sight: 160, footShade: 'none' });
defineKind('house', 'boathouse', { title: 'Boathouse', form: 'gable' }); // or a recipe of parts
defineKind('ship', 'blackCog', { ...SHIP_PRESETS.cog, hull: 0x23262a });
```

`crowds.addCrowd(list, { tones, x, z, range, kind: 'dyers' })` then has them on the street, and in [`createWorld`](make-a-world.md) a person's `kind` and a house's `form` name them. The color of their hands is painted into the bodies that all of them share, so it costs no draw and no time in a frame. The rows' other words are told in `motion/crowds/crowd-kinds.js` (peoples), `motion/bodies/cast-kinds.js` and `motion/herds/crowd-beasts.js` (creatures), `geometry/towns/house-kit.js` (houses) and `geometry/ships/ship-kinds.js` (ships).

## Swap a part, or make one

A tool is a _recipe_: a table of parts by name, each with the joint it stands on. This rake has the engine's haft and a head of its own.

```js
import { GeometryBuilder } from 'roamwright';
import { definePart, inFrame, jointAt } from 'roamwright/geometry/builder/assemble.js';
import { buildTool } from 'roamwright/geometry/props/build-tool.js';
import { haft } from 'roamwright/geometry/props/tool-parts.js';
import { paint } from 'roamwright/geometry/builder/stuff.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

const rakeHead = definePart(
  'rakeHead',
  { teeth: [9, 3, 24], wide: [0.42, 0.1, 1.5, 'm'], wood: [0x6b5236] }, // default, least, most, unit
  (into, own) => {
    const { teeth, wide } = own,
      color = paint(into, own.wood);
    // built from the joint it stands on, and moved by what moves that
    inFrame(into, own, () => {
      into.box(0, -0.02, 0, wide, 0.04, 0.035, color);
      for (let i = 0; i < teeth; i++) into.box(wide * ((i + 0.5) / teeth - 0.5), -0.1, 0, 0.012, 0.08, 0.012, color);
    });
    return { back: jointAt(own, 0.02, wide, 0.04) };
  },
);

defineKind('tool', 'rake', {
  title: 'Hay rake',
  recipe: { haft: { part: haft, ahead: 1.3, behind: 0.4 }, head: { part: rakeHead, on: 'haft.top' } },
});

const into = new GeometryBuilder();
buildTool(into, 'rake', { head: { teeth: 14 } });
const { head } = buildTool(into, 'rake'); // where its parts stand: head.back.at
```

To change one of the engine's recipes for good, spread it: `{ ...TOOLS.hammer.recipe, head: { part: rakeHead, on: 'haft.top' } }`. In a call, `{ head: { part: rakeHead } }` swaps the head once and keeps the joint, and `{ head: null }` leaves it out.

## Put it in a hand

A row's `hold` says how it is carried. Then your weapon is one of the engine's: a person's `item`, a piece of a crowd's `gear`, or a thing that lies about.

```js
import { GeometryBuilder, createFigureBuilder, crowdGearParts } from 'roamwright';
import { bladeKind } from 'roamwright/geometry/props/blade-kind.js';
import { buildTool, lyingFlat } from 'roamwright/geometry/props/build-tool.js';
import { BLADE_LINES } from 'roamwright/geometry/props/tool-parts.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

const wide = { long: 1.1, wide: 0.12, guard: 0, steel: 0x6c7a86, line: BLADE_LINES.knapped };
defineKind('tool', 'glassSword', bladeKind('A sword of glass', wide, { r: 0.017, stow: 'back' }));

createFigureBuilder().buildBody({ garb: 'tunic', item: 'glassSword' }, 7, 0); // in the hand, and across the back
crowdGearParts(['glassSword', { tool: 'axe', on: 'belt', wood: 0x3f6fae }], 0.21); // on somebody of a crowd
buildTool(new GeometryBuilder(), 'glassSword', { at: lyingFlat() }); // on the ground
```

`r` is half the thickness of its grip, and the fingers close on that. `stow` is where it is worn until it is drawn: `hip`, `belt` or `back`; without one it stays in the hand. The other words (`both`, `up`, `plant`, `lies`, `loops`) are told in `ToolHold` (`geometry/props/tool-kinds.js`). In a fight `reach` says how far it strikes, `cuts` how it is swung, `couched` that it is fought with as a spear; `shoots` says what leaves it. A person's own leather, wood and steel go to every part whose row does not name a colour. A blade's `line` is how it runs from the hilt to the point: one of `BLADE_LINES`, rows of numbers, or a function of yours.

## Take only the level you need

Each level works without the one above it, and a world may use several at once. A part writes into any builder, with no recipe and no tool round it:

```js
import { Matrix4 } from 'three';
import { GeometryBuilder } from 'roamwright';
import { haft } from 'roamwright/geometry/props/tool-parts.js';

const statue = new GeometryBuilder(); // whatever you build yourself
haft(statue, { at: new Matrix4().makeTranslation(0.4, 1.1, 0.2), wood: 0x9a968c }); // and our haft in its hand
```

The parts of a body are such parts too: [Hands and arms](hands.md), [Heads](heads.md) with their faces, eyes and hair, and [Feet](feet.md) with a leg above them. So are [Clothes](garments.md), a belt, and what hangs on it.

`assemble` builds a recipe that no one was told of, `buildTool` one by its name, and a name is only needed where something is placed by name. With `assemble` a word said of the whole beats the recipe's row; with `assembleFitted`, which builds furniture and vessels, the row keeps its own word, so a cork is no wider for a wider jar.

## Change how it behaves

How a thing moves, answers and is paced is a parameter like its shape: a number or a choice first, with a default that looks right. Where a number does not reach, a function of yours stands in its place and is told what it needs: the time, the wind, the seed. It works its answer out from these alone, keeps nothing from one frame to the next, and makes no new object in a frame. So a scene can be wound back.

A movement of your own is a row of moments. This greeting raises the right arm, and calls a function of yours half way:

```js
import { createFigurePose } from 'roamwright';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

const heard = [];
defineKind('movement', 'hail', {
  title: 'Hail',
  act: [1.8, 'right', [[0.3, { ra: -2.4, nod: 0.1 }], [0.7, { ra: -2.2 }]], [0.5, actor => heard.push(actor.kind)]],
});
const motion = createFigurePose();
motion.startAct(actor, 'hail');
```

[Movement](movement.md) tells how the same row moves a doll, a giant or somebody in a crowd, and how a movement that goes on is told.

## What a part keeps to

A part is a plain function, `(into, options) => joints`, made with `definePart` (`geometry/builder/assemble.js`).

- **Measures.** Metres and radians, Y up. A part goes out from its joint along +z, as a blade points and a figure faces.
- **Place.** It is told `at`, the frame it stands in, and `bone`, what moves it. `fits` is the joint itself, with how `wide` and how `deep` it is there.
- **Joints.** It gives back the places where others can stand on it, each by a name: `top`, `wrist`, `eaves`, `axle`. A name may stand for a list, such as an axle's two ends; then one part is built on each.
- **Parameters.** Whatever a world may want otherwise is in its table, with a default. No colour, number of fingers or thickness is hidden in its code. It never needs to be copied.
- **Behaviour.** What moves it is told the joints' names and the lengths between them, never one body's numbers. How fast, how heavily and how it answers are parameters too, or a function in their place.
- **Natural.** Nothing has a knife edge, few sides or flat facets where life has none: see [Nothing sharp](#nothing-sharp) below.
- **One job.** It loads only what it is made of, knows nothing of what is built from it, and shares no hidden state. A part that is hard to use elsewhere is taken apart and made clean, not wrapped, and what it replaces goes.
- **Chance.** It takes chance from `seed` alone. In a whole each part gets a seed of its own, so that one part more does not change the others.
- **Detail.** `detail` is 0 near, 1 in the middle and 2 far. The part knows its own far shape.
- **Letting go.** A part holds nothing. Only what makes a mesh of it has something to dispose of.

## Nothing sharp

Hands, wheels, frost and rain round every edge, and no lathe or bough has eight sides. The engine does this by itself, without an option:

- **Edges are worn round by the light.** What `CityFaces` or the house kit builds finds its own outward edges (`wornSides`, `wornParts` in `geometry/meshes/`), and the materials of a town of today (`createCityMaterial`) and of old (`surfaceMaterial`, `createBuildingStuffs`) turn the light over the last millimetres, more here and less there. It costs no vertex. A stuff says by how much: `worn`, in metres; 0 leaves a blade sharp. A mesh of your own gets it from `geometryOf(wornParts(parts))`. While the visitor can see the work, use `await builder.mesh(material, group, true, { breathe })` or `await inBreaths(wornPartsWork(parts), breathe)`. The paced house kits do this for every material. The faces still meet across steps.
- **Round is round.** Ask `sidesFor(radius)` (`geometry/meshes/round-sides.js`) for the number of faces and leave out `sides` where a builder has a default. Light a round thing by the way it bulges, not face by face.
- **By shape where the outline shows it.** Light cannot round a silhouette. What stands within arm's reach, as a table's edge or a chair's arm, is eased in its shape: `timber`, `bentTimber` and `flatPiece` for wood, `workedStone` for a block, which has no more corners than a box. For mouldings fixed to a wall, use the unit shapes `jamb` upright, `lintel` across and `sill` below. The house kit uses them near the eye. For example, `put(kit.stone, shapes.sill, stone, 0, 1, 0.11, 1.4, 0.11, 0.22)` lays a sill against the wall.
- **Lines on the ground bend.** A path, a kerb or a shore turns in many small steps, never at one point, unless a mason meant the corner.

Measure it: `node scripts/page-looks.mjs <page> <look> --forms`, or `npx roamwright tool natural-forms <address>` over a built world, lists what looks geometric within 60 metres of the eye, the worst first. The engine's own examples are held by `scripts/natural-forms.yaml`, whose numbers may only fall.

## The words for parameters

One thing has one name, on every level.

| Word                                                                                        | Measure           | Notes                                     |
| ------------------------------------------------------------------------------------------- | ----------------- | ----------------------------------------- |
| `seed`                                                                                      | a whole number    | chance                                    |
| `detail`                                                                                    | 0, 1, 2           | near, middle, far                         |
| `size`                                                                                      | times, 1 as it is | the whole of it, larger or smaller        |
| `build`                                                                                     | times, 1 for most | how broad a person or an animal is        |
| `age`                                                                                       | years             |                                           |
| `wear`                                                                                      | 0 new to 1 worn   |                                           |
| `skin`, `hair`, `eye`, `cloth`, `wood`, `iron`, `edge`, `stone`, `plaster`, `roof`, `glass` | `0xrrggbb`        | the color of that stuff                   |
| `color`                                                                                     | `0xrrggbb`        | where a part is of one stuff alone        |
| `steel`, `leather`, `metal`                                                                 | `0xrrggbb`        | a blade, a binding, fittings              |
| `wide`, `deep`, `high`, `long`, `thick`                                                     | metres            | whole breadths, never half ones           |
| `fingers`, `teeth`, `storeys`, `arms`                                                       | a count           | a plural is a number, or a list of places |

A colour may also be a stuff, `{ color: 0x3d3a37, of: 'iron', worn: 0.6 }`, which a person's body then shows as what it is.

A new part takes these. Older components still have names of their own here and there.

## When something is wrong

A name that is not known, or a number out of its range, is refused at once, before anything is built, and the message has the nearest right name: `This whole has no "wod". Did you mean "wood"?`

Where many things are placed, one bad row must not cost the whole land. `placeEach` leaves that one out and says so as an error in the console, once for each different fault:

```js
import { GeometryBuilder } from 'roamwright';
import { buildTool } from 'roamwright/geometry/props/build-tool.js';
import { placeEach } from 'roamwright/runtime/kinds/kinds.js';

const yard = [{ tool: 'hammer' }, { tool: 'hammer', wood: 0x8a6a44 }];
const into = new GeometryBuilder();
placeEach('tools of the yard', yard, ({ tool, ...options }) => buildTool(into, tool, options));
```

## Telling the engine

`defineKind(family, name, row)` (`runtime/kinds/kinds.js`) tells the engine of a kind once. The families are `tool`, `thing`, `house`, `people`, `garment`, `garb` (what somebody wears together), `creature`, `vehicle`, `ship` and `machine`. A name is told once: a second time is an error, unless you say `{ replace: true }`, which is also how a kind of yours takes the place of one of the engine's.

Write all your kinds in one module that your page and your workers both import. A row may hold functions, and those cannot be sent to a worker; the name can.

Two worlds on one page keep a list each, so that neither finds the other's kinds:

```js
import { GeometryBuilder } from 'roamwright';
import { TOOLS } from 'roamwright/geometry/props/tool-kinds.js';
import { buildTool } from 'roamwright/geometry/props/build-tool.js';
import { createKindList, defineKind } from 'roamwright/runtime/kinds/kinds.js';

const list = createKindList();
defineKind('tool', 'sledge', { recipe: { ...TOOLS.hammer.recipe, haft: { ...TOOLS.hammer.recipe.haft, ahead: 0.7 } } }, { list });
buildTool(new GeometryBuilder(), 'sledge', {}, { list });
```

A list of kinds that you add to the engine itself is a component too: its module says a `@need`, and its example shows one of the kinds in use. The catalogue then prints all their names.

## What is not there yet

- **What is worn and not held** (a sack, a rope, a shield) is not made of parts yet, but for clothes, a belt, a pouch and a satchel ([Clothes](garments.md)). For a crowd give yours as `pieces`; for a person, as the kit's `worn`.
- **A bow** in an archer's hand is the engine's own, whatever its row says of its parts, because its string and its arrow move on bones.
- **More behaviour in a kind's own row.** A house's row says how its parts move (`moves`: [Make a house of your own](make-a-house.md#what-moves)). A person's own movement is a kind (`movement`, above). A creature's row names what builds and moves it in a film (`cast`: [Make a new creature](make-a-new-creature.md#in-a-film)). Skirts and coats do not answer the wind yet; hanging hair and cloaks do, as much as a people's `wind` says.
