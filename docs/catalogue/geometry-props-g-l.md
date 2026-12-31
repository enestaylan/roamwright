---
title: geometry/props, g-l
---

# geometry/props, g-l

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/props/` whose name begins with g to l, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A board game with cups and stones, a pile of counters or coins, or a playing card with a picture on it

`pitBoard` of `geometry/props/game-parts.js` ([Parts](part.md)). What games are played with, on a table, a doorstep or the ground beside a fire: a board with rows of cups, in which seeds or stones are counted round, the round counters that are won and lost, and cards of wood or paper with a picture on them.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { card, counters, pitBoard } from 'roamwright/geometry/props/game-parts.js';

const into = new GeometryBuilder();
const { cups, beside } = pitBoard(into, { wide: 0.7, cups: 6, sown: [4, 0, 3, 5, 1, 0] });
counters(into, { at: beside.at, count: 6 }); // what one has won
card(into, { at: beside.at, border: 0.08, face: 0x4b4d50, lines: [[[-0.6, 0.9], [-0.6, -0.4], [0.6, -0.4], [0.6, 0.9]]], ink: 0xd8d2c0 }); // a gate on it
console.log(cups.length); // 12: where each cup is, for a hand to reach into
```

## A bracket on a wall, a lantern, a fire basket, a wick, a glowing globe, a ring of gas jets, or a flame that stands still, for a lamp of my own

`bracket` of `geometry/props/light-parts.js` ([Parts](part.md)). What lamps and lanterns are put together from: a bracket on a wall, a post with an arm, a lantern's body, a basket for a fire and a wick; a globe that glows with no fire in it, and a ring of jets. Splayed legs, chains, coals and torches are in `fire-parts.js`; bowls, shafts and cups are `vessel` (vessel-parts.js). What burns gives back the joint `flame`, where its fire is: `lamp` (geometry/rooms/room-flames.js) lights a room from there, and any other fire or light can stand on it.

```js
import { GeometryBuilder } from 'roamwright';
import { bracket, stillFlame, wick } from 'roamwright/geometry/props/light-parts.js';

const lamp = new GeometryBuilder();
const { hold } = bracket(lamp, { high: 0.4, reach: 0.45, braced: true, hangs: 0 }); // out from the wall behind it, along +z
stillFlame(lamp, { at: hold.at, high: 0.3 }); // for one of many lights along a street, which no moving fire can stand for
wick(lamp, { at: hold.at });
```

## A branch, a tooth, a tusk or a rope along a line of my own

`bentLine` of `geometry/props/limb.js` ([Parts](part.md)). What grows and is not straight: a limb that bends and thins from its foot to its tip, and a bole whose girth is not round. Roots, boughs, stalks and driftwood are written with them, and so are a tooth, a peg or a rope.

```js
import { GeometryBuilder } from 'roamwright';
import { bentLine, limb } from 'roamwright/geometry/props/limb.js';

const wood = new GeometryBuilder(),
  chance = () => 0.5;
limb(wood, bentLine(chance, { long: 2, steps: 5, rise: 0.6 }), { thick: 0.12, chance }, [0.2, 0.14, 0.09]);
```

**Gives back:** Its points, `steps + 1` of them.

## A cloth spread on the ground, a banner pinned to it

`laidCloth` of `geometry/props/laid-cloth.js` ([Parts](part.md)). A cloth that lies on the ground: a blanket, a banner pinned out, a map, a hawker's sheet. It has creases, edges as torn as it is worn, and what is painted or sewn on it.

```js
import { laidCloth } from 'roamwright/geometry/props/laid-cloth.js';

laidCloth(into, { wide: 1.4, deep: 0.9, cloth: 0x5a2430, worn: 0.7, pegs: true, figures: [{ shape: 'star', wide: 0.4, color: 0xd8ccb0 }] });
```

## A curtain, a banner, a flag or an awning's poles for a thing of my own

`hanging` of `geometry/props/hanging-parts.js` ([Parts](part.md)). What hangs and what flies: a cloth from its upper edge (a curtain, a banner, a tapestry, washing), a flag from its pole, and what they are carried by: a rod, a pole with its yard, a frame of four posts. All of it is told how the wind takes it, so a cloth material moves it (rendering/materials/cloth-material.js) and any other lets it hang still.

```js
import { flag, hanging, pole } from 'roamwright/geometry/props/hanging-parts.js';

const { hoist, yard } = pole(into, { high: 5, yard: 1.2 });
hanging(into, { at: yard.at, fits: yard, long: 2.4, hem: 'swallow', cloth: 0x5a2430, border: 0.08, figures: [{ shape: 'disc', wide: 0.6 }] });
flag(into, { at: hoist.at, long: 1.8, high: 1 });
```

## A door of today: flush, panelled or glazed, one leaf or two, with its case, handle and closer

`hungLeaf` of `geometry/props/hung-doors.js` ([Parts](part.md)). Doors of a school, an office, a shop or a flat: a leaf with its panes, its grille, its handle and its closer, and the case it hangs in. The leaf is a part by itself, so that whatever swings or slides doors moves it, and it looks as it should from both its sides.

```js
import { GeometryBuilder } from 'roamwright';
import { doorCase, hungLeaf } from 'roamwright/geometry/props/hung-doors.js';

const into = new GeometryBuilder(),
  { leaves } = doorCase(into, { wide: 1.8, high: 2.3, leaves: 2, color: 0x222427 }); // each joint says how wide, how high, and which hand
for (const fits of leaves) hungLeaf(into, { at: fits.at, fits, panes: [1, 1], handle: 'pull', color: 0x222427, open: 0.6 });
hungLeaf(into, { wide: 1, handle: 'bow', grip: 1.1, metal: 0x514236 }); // a short arched pull on each face
```

## A field littered with bones, or a mound of bones and skulls under a throne or a gate

`litterBones` of `geometry/props/littered-bones.js` ([Parts](part.md)). Bones by the hundred: single ones littered over a wide ground, and a mound of them with skulls among them, that something may stand on. Both go into any sink that takes a shape and its place: a kit's builder, or `createRemains`, which draws them as instances. A few bones strewn about are the thing `strewnBones` (docs/make-a-thing.md).

```js
import { createUnitShapes } from 'roamwright';
import { scatteredPlaces } from 'roamwright/geometry/ground/scattered-places.js';
import { boneMound, litterBones } from 'roamwright/geometry/props/littered-bones.js';
import { createRemains } from 'roamwright/geometry/props/remains.js';

const bones = createRemains();
const shapes = createUnitShapes();
const colorOf = () => [0.7, 0.66, 0.56];
litterBones(bones, shapes, scatteredPlaces({ count: 900, area: [-20, -8, 20, 8] }), { colorOf });
boneMound(bones, shapes, { x: 0, z: 30, wide: 8, rise: 0.6, colorOf });
console.log(bones.count);
```

## A figure or a line of boulders laid out on the ground: a stone serpent, an alignment, the edge of a plot; a rough wall against the wind; a vein of quartz over rock

`stoneLine` of `geometry/props/laid-stones.js` ([Parts](part.md)). What is laid out over the ground in a line: boulders that somebody rolled together into the body of a beast, with moss and cobbles between them; a rough wall of them to break the wind; and a vein of paler stone that runs over bare rock. Each lies on the ground wherever that goes.

```js
import { GeometryBuilder } from 'roamwright';
import { dryWall, stoneLine, stoneVein } from 'roamwright/geometry/props/laid-stones.js';

const into = new GeometryBuilder();
const points = Array.from({ length: 13 }, (_, i) => [0.5 * Math.sin(i * 0.8), -i / 2]);
stoneLine(into, { points, from: 0.04, to: 0.53, head: 0.9 }); // a serpent, its head at the far end
stoneVein(into, { points: [[-3, 1], [3, 2.6]] });
dryWall(into, { points: [[-3, 4], [0, 5], [3, 4]], high: 1.1 });
```

## A fume cupboard, a reagent shelf, the legs of a bench with sockets, gas taps, a rack of test tubes, an emergency shower

`serviceShelf` of `geometry/props/lab-parts.js` ([Parts](part.md)). What a laboratory has beside its benches and cases: the shelf for reagents that stands along a bench, its taps for gas and water, the cabinet whose air is drawn off behind a sliding pane, a rack of glass tubes, and the shower one steps under when something was spilt. A frame of square legs with sockets in its apron bears the top of a bench for experiments. All but the frame, the shower and the cabinet stand on a top.

```js
import { GeometryBuilder } from 'roamwright';
import { drawnCabinet, serviceShelf } from 'roamwright/geometry/props/lab-parts.js';

serviceShelf(new GeometryBuilder(), { wide: 3, tiers: 2 }); // over the middle of a bench 3 m long
drawnCabinet(new GeometryBuilder(), { wide: 1.2, open: 0.6, duct: 0 }); // its pane pushed up more than half way
```

## A glass front with doors in it, straight or curved, for a hall, a shop or a station

`glazedFront` of `geometry/props/glazed-front.js` ([Parts](part.md)). A wall of framed panes with doors in it: the front of a school's hall, a shop, a station or a winter garden, or a glass wall between two rooms. Its columns and rows are told as data, it stands straight or bent to a round, and it is planned by itself (`planGlazedFront`) for whoever draws its panes in another way, cuts its hole or needs to know where nobody walks through.

```js
import { GeometryBuilder } from 'roamwright';
import { glazedFront } from 'roamwright/geometry/props/glazed-front.js';
import { hungLeaf } from 'roamwright/geometry/props/hung-doors.js';

const into = new GeometryBuilder(),
  tints = { colours: [0x36945a, 0x415ac5], from: 1, layout: [[0, 0, 1, 0, 0]] },
  { leaves } = glazedFront(into, { tints, wide: 5, high: 3.4, across: 5, up: [2.3, 1.1], doors: [{ column: 2, leaves: 2, columns: 2 }] });
for (const fits of leaves) hungLeaf(into, { at: fits.at, fits, panes: [1, 1], handle: 'pull', color: 0x232528 });
```

## A glass lean-to, a winter garden, a conservatory or a glazed shop front built out from a wall

`glazedLeanTo` of `geometry/props/glazed-lean-to.js` ([Parts](part.md)). A glazed lean-to against the foot of a wall: a low wall, a front of panes on it, a pane at either end cut to the slope, and a roof of sheet metal that falls to the front. A shop, a café or a winter garden puts one on.

```js
import { GeometryBuilder } from 'roamwright';
import { glazedLeanTo } from 'roamwright/geometry/props/glazed-lean-to.js';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';

const into = new GeometryBuilder();
glazedLeanTo(into, { wide: 6, deep: 1.6, high: 2.2, rise: 0.6, across: 5 }); // closed, for plants
glazedLeanTo(into, { wide: 8, across: 6, doors: [{ column: 2, columns: 2, high: 2.1, leaves: 0 }] }); // with an open way through it

buildThing(new GeometryBuilder(), 'glazedLeanTo', { wide: 9, across: [1, 1, 1.8, 1, 1, 1.8], signs: [0, 1, 3, 4], sign: { color: 0xd9692a } }); // a café, its round signs on the narrow panes
```

## A grave or a barrow of my own shape

`graveMound` of `geometry/props/grave-parts.js` ([Parts](part.md)). The mound over a grave: earth thrown up long and low along x, the head to +x, with joints for what is set up at the head and the foot.

```js
import { graveMound } from 'roamwright/geometry/props/grave-parts.js';

const { head } = graveMound(into, { long: 2, wide: 0.9, earth: 0x5d4a35 });
```

## A gym machine with a weight stack, a cross trainer

`stackMachine` of `geometry/props/gym-machines.js` ([Parts](part.md)). The machines of a conditioning room, one for each muscle: a seat of pads in a braced frame before a stack of plates, its cam and its arms, and the trainer one strides on with a flywheel in its case.

```js
import { stackMachine, strideTrainer } from 'roamwright/geometry/props/gym-machines.js';

stackMachine(into, { metal: 0xe9e8e4, pad: 0x9e2c32 }); // arms to push away, from the breast
stackMachine(into, { arms: 'down', high: 2.1 }); // to pull down from over the head
stackMachine(into, { arms: 'legs', lean: 0.7 }); // a roll before the shins
strideTrainer(into, { shown: null }); // switched off
```

## A hand that takes a thing where a hand would

`holdOf` of `geometry/props/hold-of.js` ([Matter and motion](matter.md)). How a thing is taken in the hand, read off its shape, for one that nobody told it of: by its middle where a hand goes round it there, by its neck, its stem or its ring where that is the narrower, and in both arms where no hand goes round it at all.

```js
import { holdOf } from 'roamwright/geometry/props/hold-of.js';

const staff = holdOf([0, 0, 0.02, 0.02, 0, -0.02, 0, 1.6, 0, -0.02, 0, -0.02, 0, 0, 0.02, 0, 1.6, 0]); // its corners, three to a triangle
staff.cup.held; // 0.83 metres up it. On a mesh's `userData`, `createSceneProps` has the mesh held so
```

**Gives back:** What `createSceneProps` reads from an object's `userData`.

## A heap of severed heads, on a deck, before a gate or at a gallows' foot

`headHeap` of `geometry/props/head-heap.js` ([Parts](part.md)). A low heap of heads struck from their bodies, as a conqueror or an executioner leaves one: most lie face up or on a cheek, their faces turned out of the heap. Their eyes are told, for irises that follow whoever goes by (`createWatchingEyes`, rendering/people/watching-eyes.js).

```js
import { GeometryBuilder, createUnitShapes } from 'roamwright';
import { headHeap } from 'roamwright/geometry/props/head-heap.js';

const builder = new GeometryBuilder();
const eyes = headHeap(builder, createUnitShapes(), { count: 64, wide: 1.3, looks: [{ skin: 0x1f1c1c, braids: 6 }, { skin: 0x9a7a62 }] });
console.log(eyes.length); // 128
```

**Gives back:** Their eyes, in the sink's frame.

## A helm with a mail visor, greaves, vambraces, gauntlets, a quilted gambeson folded on a stool

`visoredHelm` of `geometry/props/harness-parts.js` ([Parts](part.md)). The pieces of a plate harness as they lie on a table or hang on a stand once they are taken off: a helm with a skirt of plates over the nape, mail before the eyes and hinged cheeks; a guard for a shin or a forearm; a gauntlet; and the quilted cloth worn under it all, folded. A breastplate is `cuirass` (arms-parts.js).

```js
import { GeometryBuilder } from 'roamwright';
import { standing } from 'roamwright/geometry/props/craft.js';
import { gauntlet, limbGuard, quiltedCloth, visoredHelm } from 'roamwright/geometry/props/harness-parts.js';

const into = new GeometryBuilder();
visoredHelm(into, { color: 0xe1a151, edge: 0xffda87 });
limbGuard(into, { at: standing(0.4, 0, 0), long: 0.435, wide: 0.17, knee: 0.045 });
gauntlet(into, { at: standing(0.7, 0, 0) });
quiltedCloth(into, { at: standing(1.2, 0, 0), layers: 3 });
```

## A hunt's meat, hides and bones being worked in the open

`dryingRack` of `geometry/props/hunters-camp.js` ([Parts](part.md)). The work of a people after a great hunt, out on the open ground: meat cut thin and hung on racks over a slow fire, hides pegged out to scrape, bones boiled for their fat in a skin slung in a ring of stones. Each stands on the ground of its place, on a slope too.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { boilingPit, dryingRack, peggedHide } from 'roamwright/geometry/props/hunters-camp.js';

const place = { shapes: createUnitShapes(), groundAt, random: mulberry32(5) };
dryingRack(into, { x: 4, z: -9, turn: 0.2, ...place });
peggedHide(into, { x: 0, z: -5, turn: 0.4, ...place });
boilingPit(into, { x: 2, z: 1, ...place });
```

## A kind of tree, stump or mushroom of my own, or one of the engine's on open ground

`standGrown` of `geometry/props/growth-kinds.js` ([Wholes](whole.md)). The recipes of what a wood is strewn with: stumps, dead and fallen trees, driftwood, roots, mushrooms, tufts of grass, dry palm fronds and the nests of ants, each a row of parts.

```js
import { standGrown } from 'roamwright/geometry/props/growth-kinds.js';

standGrown(kit, 'snag', { x: 4, z: 2, high: 5 }); // what grows, and no beds or shelves fetched with it
```

**Gives back:** The joints of its parts.

## A lift door, an elevator, its call button, the number of the floor over it

`liftFront` of `geometry/props/lift-parts.js` ([Parts](part.md)). What of a lift is seen from the floor: its opening with the leaves that slide, the plate with its buttons, the lamp that tells where it is. All have the wall behind them at z = 0 and the floor at y = 0. The leaves stand as far open as they are told; behind them is the car.

```js
import { GeometryBuilder } from 'roamwright';
import { liftButtons, liftFront } from 'roamwright/geometry/props/lift-parts.js';

const into = new GeometryBuilder(),
  { plate, head } = liftFront(into, { wide: 1.1, open: 0.4 });
liftButtons(into, { at: plate.at, ways: 2, lit: [0] });
```

## A lump of ice, or icicles under an eave

`iceBlock` of `geometry/props/ice-parts.js` ([Parts](part.md)). Ice by the piece: a block of it half sunk in the ground, and icicles along an edge. Both go into a builder drawn with `createIceMaterial` (`rendering/land/ice-material.js`), whose colours are no colours: how white a place is with rime, how much dirt is in it, how stained it is, each 0 to 1.

```js
import { GeometryBuilder } from 'roamwright';
import { iceBlock, icicles } from 'roamwright/geometry/props/ice-parts.js';

const into = { ice: new GeometryBuilder() };
iceBlock(into, { wide: 5, high: 2.6, deep: 4, dirt: 0.4 });
icicles(into, { wide: 6, up: 4, count: 20, long: 1.8 }); // under the edge of a roof
```

## A plant in a pot, ivy that hangs from a balcony or a shelf

`archingLeaves` of `geometry/props/house-plant.js` ([Parts](part.md)). Green indoors: the arching leaves of a plant in a pot, and stems that hang over an edge with their leaves on them.

```js
import { GeometryBuilder } from 'roamwright';
import { archingLeaves, hangingStems } from 'roamwright/geometry/props/house-plant.js';

const green = new GeometryBuilder();
archingLeaves(green, { high: 1.6, leaves: 26 }); // a tall one with broad leaves on stalks
archingLeaves(green, { high: 0.5, leaves: 30, stalk: 0, broad: 0.08 }); // blades from the ground, as a spider plant has
archingLeaves(green, { high: 1.4, leaves: 26, stalk: 0.14, broad: 0.23, trunk: 0.8 }); // one over another up a stem, as a rubber plant's
hangingStems(green, { wide: 2, long: 1.4 }); // ivy over a rail
```

## A prisoner grown into a wall, a statue that struggles out of the stone, or a beast held by roots

`heldCaptive` of `geometry/props/held-captive.js` ([Parts](part.md)). Somebody or something taken into a wall and held there: a gaunt body straining out of it at the waist, its head bowed or thrown back, a man's or a beast's, horned or not, arms that claw at the air, and what holds it wound over its breast and throat.

```js
import { standing } from 'roamwright/geometry/props/craft.js';
import { heldCaptive } from 'roamwright/geometry/props/held-captive.js';

heldCaptive(into, { at: standing(0, 0, 0.4), size: 2.1, seed: 9 });
```

## A ring of light over a table or a hall, or a wheel of candles

`hangingHoop` of `geometry/props/hoop-parts.js` ([Parts](part.md)). A hoop that hangs level by its cords: of loose strips wound round each other with light between them, of one plain band, or of a timber rim that candles stand on. It hangs at its joint, on the ceiling, y up.

```js
import { GeometryBuilder } from 'roamwright';
import { hangingHoop } from 'roamwright/geometry/props/hoop-parts.js';

hangingHoop(new GeometryBuilder(), { wide: 1.6, drop: 2.2, strips: 16 });
```

## A ring of stones round a fire's ash, or a felled log to sit on

`stoneHearth` of `geometry/props/hearth-parts.js` ([Parts](part.md)). What a fire on open ground is made from: a ring of stones round its ash and embers, and a felled log to sit on beside it. The legs, the pot and the chain over it are parts of light-parts.js and vessel-parts.js.

```js
import { stoneHearth, trunk } from 'roamwright/geometry/props/hearth-parts.js';
import { standing } from 'roamwright/geometry/props/craft.js';

// a camp's fire at [4, 7] on `groundAt`, and a charred log beside it, in a kit of builders
stoneHearth(kit, { at: standing(4, groundAt(4, 7), 7) });
trunk(kit, { at: standing(5.4, groundAt(5.4, 7), 7, 1.2), long: 1.8, bark: 0x1e1a17 });
```

## A round tent of hides, a wigwam or a bender, whole, burnt or fallen in

`hoopTent` of `geometry/props/hoop-tent.js` ([Parts](part.md)). A round tent of hides on bent poles, as people build who carry it on their backs: poles stuck in the ground in a ring, bent in at the shoulder and tied together at the crown, and hides hung between them, open at the front. One that has been burnt and thrown down shows its poles.

```js
import { GeometryBuilder } from 'roamwright';
import { hoopTent } from 'roamwright/geometry/props/hoop-tent.js';

const into = new GeometryBuilder();
hoopTent(into, { wide: 3.9, high: 2.5 });
hoopTent(into, { wide: 3.9, high: 2.5, burnt: 0.45, gone: 0.3, fallen: 0.8, seed: 3 });
```

## A row of folding seats, for a lecture hall, a theatre, a cinema or a stand; the long desk before one

`tipSeats` of `geometry/props/hall-seat-parts.js` ([Parts](part.md)). What an audience sits in: a row of seats that tip up, bolted to the floor, and the long desk before them. Both run along a straight row or a bent one, so they stand on the joints of `raisedRows` with nothing told.

```js
import { rowDesk, tipSeats } from 'roamwright/geometry/props/hall-seat-parts.js';

const { seats } = tipSeats(into, { wide: 6, filled: 'padded', cloth: 0x7a2430, arms: true, tipped: 0.4 }); // a cinema's, some of them up
tipSeats(into, { wide: 3, high: 0.5, tall: 0.75, tipped: 1, foot: 'none', wood: 0x3d2718 }); // choir stalls, hung from the wall behind
rowDesk(into, { wide: 6 }); // a lecture hall's, with a skirt before the knees
rowDesk(into, { wide: 3, front: 'open', slope: 0.3, high: 1, wood: 0x3d2718 }); // a lectern as long as a pew
```

## A saddle off its horse, or a bit, to lie about or be held

`looseSaddle` of `geometry/props/hand-props.js` ([Wholes](whole.md)). A horse's bit and saddle: things a hand is given that are no tools (props/tool-kinds.js), each a part with its grip at the origin.

```js
import * as THREE from 'three';
import { looseSaddle } from 'roamwright/geometry/props/hand-props.js';

looseSaddle(into, { at: new THREE.Matrix4().makeTranslation(0, 0.9, 0) });
```

## A shelf with somebody's things on it, a storage box, a pair of shoes, a rack to dry clothes on, fairy lights, prints pinned to a wall, a soft toy

`keptThings` of `geometry/props/lived-parts.js` ([Parts](part.md)). What makes a room somebody's own: what is kept on a shelf, a box with its lid, shoes put off, a rack where the washing dries, a line of small lights, prints pinned up over a bed, a soft toy. Each stands upright at its joint, its front to +z.

```js
import { GeometryBuilder } from 'roamwright';
import { keptThings } from 'roamwright/geometry/props/lived-parts.js';

keptThings(new GeometryBuilder(), { wide: 0.45, deep: 0.27, high: 0.3, full: 1, seed: 4 }); // books, a box, clothes or a few small things
```

## A stand of fruit and vegetables, a bed of ice with fish, a pile of goods on a pallet

`layGoods` of `geometry/props/laid-goods.js` ([Parts](part.md)). Goods that lie: fruit heaped in crates that lean to whoever buys, loaves in a basket, fish on ice, packs in a freezer; and the stands they lie on.

```js
import { layGoods, leaningBeds } from 'roamwright/geometry/props/laid-goods.js';

const LEMONS = { form: 'ball', wide: 0.062, high: 0.07, deep: 0.058, color: 0xe6c02f },
  APPLES = { form: 'ball', wide: 0.075, high: 0.073, deep: 0.07, color: 0xb3261e };
const { beds } = leaningBeds(into, { wide: 2.4, rows: 2 });
beds.forEach((bed, i) => layGoods(into, { at: bed.at, fits: bed, goods: [LEMONS, APPLES], seed: i }));
```

## A stove, a steel worktop, a hood, a sink, wire shelves or a refrigerator, for a kitchen, a laundry or a laboratory

`stoveBody` of `geometry/props/kitchen-parts.js` ([Parts](part.md)). What a large kitchen is put together from: a worktop on legs, a stove with its burners, a hood that draws off the steam, a sink with its tap, a rack of wire shelves and a cold cabinet. Each stands upright at its joint, x across and its front, where the cook stands, to +z.

```js
import { GeometryBuilder } from 'roamwright';
import { burners, stoveBody } from 'roamwright/geometry/props/kitchen-parts.js';

const into = new GeometryBuilder(),
  { top } = stoveBody(into, { wide: 1.6, ovens: 2 });
burners(into, { at: top.at, fits: top, across: 4 }); // where pots stand: its `rings`
```

## A sword on a table, a spear leaning on a wall, tools on their pegs

`looseTool` of `geometry/props/hung-tools.js` ([Wholes](whole.md)). Tools and weapons out of their owners' hands: hung up by their guards on the pegs of a rack or a rail (`armsFrame`, arms-parts.js), lying on a table or the ground, or leaning on a wall.

```js
import { GeometryBuilder } from 'roamwright';
import { looseTool } from 'roamwright/geometry/props/hung-tools.js';

const into = new GeometryBuilder();
looseTool(into, { tool: 'axe' }); // lying flat
looseTool(into, { tool: 'spear', leans: 1.3 }); // its butt on the ground, its head on what is before it
looseTool(into, { tool: 'sword', leans: 1.2, down: 'head' }); // on its point
```

## A thing hung from a cord, a hook or a beam

`hungThing` of `geometry/props/hung-thing.js` ([Parts](part.md)). Any thing hung up by one of its ends: a bundle by its neck, a skull or a jug on a cord, feathers with their quills up, hams under a beam.

```js
import { hungThing } from 'roamwright/geometry/props/hung-thing.js';
import { hangingRope } from 'roamwright/geometry/props/rope-parts.js';
import { THINGS } from 'roamwright/geometry/props/thing-kinds.js';
import { assemble } from 'roamwright';

assemble(into, {
  cord: { part: hangingRope, long: 0.6, thick: 0.012, loose: 0 },
  charm: { part: hungThing, on: 'cord.end', thing: THINGS.bundle, by: 'right', told: { long: 0.3 } },
});
hungThing(into, { thing: THINGS.jug, by: 'foot' }); // by itself, upside down
```

## A trunk, a bough, a root, a stalk or a cap, for a plant or a dead tree of my own

`bole` of `geometry/props/growth-parts.js` ([Parts](part.md)). What grows, and what is left of it: a trunk whole, sawn or snapped, standing or fallen, its boughs and roots, the plate of earth a storm tears up with them, a stalk and a mushroom's cap. Each goes on from its joint: a bough and a root along its front, the rest upright.

```js
import { bole, bough } from 'roamwright/geometry/props/growth-parts.js';

const { boughs, roots } = bole(into, { high: 5, thick: 0.4, boughs: 6, roots: 5, top: 'whole' });
for (const fits of boughs) bough(into, { at: fits.at, fits, forks: 3 });
```

## A turnstile with three arms, a card gate of a library, a station or a sports hall

`armGate` of `geometry/props/gate-parts.js` ([Parts](part.md)). What stands across a way in and lets one through at a time: a case with three arms that turn, or with panes that slide aside, and a place to hold a card to.

```js
import { armGate } from 'roamwright/geometry/props/gate-parts.js';

armGate(into, {}); // the way is at its right, as one goes towards -z
armGate(into, { closed: 'pane', pane: 0.45 }); // a library's
armGate(into, { closed: 'none', shown: 0xb8402c }); // the last of a row, or one that is out of use
```

## A wall with round-headed openings in tiers, a barrel skylight, the parapet or rail of a gallery, a terrace or a stair

`piercedWall` of `geometry/props/hall-parts.js` ([Parts](part.md)). What gives a hall of several storeys its shape: a wall with openings in tiers, their heads round, pointed, flat or a shallow bow; a skylight over it, round like a barrel or pitched; and the edge of a gallery or a stair, a solid parapet, rails, bars or glass, along any line. Stations, arcades, stores, cloisters, palm houses and schools are made of these.

```js
import { GeometryBuilder } from 'roamwright';
import { barrelSkylight, edgeRail, piercedWall } from 'roamwright/geometry/props/hall-parts.js';

piercedWall(new GeometryBuilder(), { wide: 18, high: 10.5, across: 5, tiers: [{ foot: 0, high: 3 }, { foot: 3.5, high: 3 }, { foot: 7, high: 3 }] });
piercedWall(new GeometryBuilder(), { wide: 3, high: 6, across: 1, thick: 0.4, tiers: [{ foot: 0.8, high: 4.8 }], bars: [3, 6] }); // one tall window
const { solids } = piercedWall(new GeometryBuilder(), { wide: 3, high: 3, across: 1, tiers: [{ foot: 0, high: 2.4, head: 'flat' }] }); // two piers and a lintel
barrelSkylight(new GeometryBuilder(), { wide: 8, long: 20 });
edgeRail(new GeometryBuilder(), { line: [[-4, 0, 0], [4, 0, 0], [4, 0, 6]], make: 'solid' });
```

## An exercise bicycle, a cable machine, a pile of mats, a mirror along a wall, a trophy

`pedalBike` of `geometry/props/gym-parts.js` ([Parts](part.md)). What fills a room to train in, beside the weights and the belts of sport-parts.js: a bicycle that stays where it is, a tower with a cable to pull, a pile of mats, a mirror along a wall, and the cup that was won.

```js
import { pileOfMats, pedalBike, pullTower, wallMirror, wonCup } from 'roamwright/geometry/props/gym-parts.js';

pedalBike(into, { shown: 0x7fb7c8 }); // its joint is the floor under its middle; who rides it faces -z
pullTower(into, { seat: 0 }); // without its bench, to stand at
pileOfMats(into, { many: 9, colors: [0x2f5f9a, 0x2b2d33] });
wallMirror(into, { wide: 6, panes: 4 }); // its joint is the middle of its own foot, the wall behind it: hang it as high as it is to be
wonCup(into, { high: 0.42 });
```

## An oscilloscope, a power supply, a rack of machines, a mixing desk or a microphone, for a laboratory, a studio, a bridge of a ship

`instrumentCase` of `geometry/props/instrument-parts.js` ([Parts](part.md)). Instruments with a face to read and knobs to turn: a case for a bench with its lit screen, a frame full of such cases, a desk of sliders and a microphone on its arm. What stands on them is worked out from a few words, so that no two in a row need be alike. Each stands upright at its joint, its face to +z.

```js
import { GeometryBuilder } from 'roamwright';
import { instrumentCase, sliderDesk, rackUnit } from 'roamwright/geometry/props/instrument-parts.js';

const into = new GeometryBuilder();
instrumentCase(into, { shows: 'trace', knobs: [2, 4], sockets: 4 }); // an oscilloscope
rackUnit(into, { high: 0.43, units: [{ kind: 'monitor', glass: 0x303638 }] }); // tube monitor
rackUnit(into, { wide: 0.48, high: 0.12, units: [{ kind: 'deck', color: 0x8d8271 }] }); // tape transport
rackUnit(into, { units: [{ kind: 'patch', cords: [[1, 12, 0.2, 0xc7aa89]] }] }); // telephone exchange
sliderDesk(into, { wide: 1.4, strips: 24 });
```

## Barnacles, mussels or other growth on the hull of a ship that has long been at sea

`hullShells` of `geometry/props/hull-growth.js` ([Parts](part.md)). What the sea has set on a hull: shells in clusters along the waterline, each a small cone with its mouth open, turned as the planks under it turn. They follow a ship's lines, so that they sit on her whatever her shape.

```js
import { GeometryBuilder } from 'roamwright';
import { hullShells } from 'roamwright/geometry/props/hull-growth.js';
import { shipLines } from 'roamwright/geometry/ships/ship-lines.js';

const into = new GeometryBuilder(), lines = shipLines({ L: 16, beam: 3.8, draught: 2.4, waist: 2 });
hullShells(into, { lines, clusters: 60, along: [-11, 11], up: [-1, 0.4] });
```

## Cargo on a deck or a cart, covered and tied down

`lashedCover` of `geometry/props/lashed-cover.js` ([Parts](part.md)). A cover of canvas drawn over cargo and lashed down: what is under it shows only as a swelling with creases across it. Two cords go over it, and its hem has eyelets with their ends of line.

```js
import { GeometryBuilder } from 'roamwright';
import { lashedCover } from 'roamwright/geometry/props/lashed-cover.js';

lashedCover(new GeometryBuilder(), { wide: 2.7, deep: 3, high: 0.8 });
```

## Cast-off shackles, leg irons on the floor of a cell or a slave pen

`looseIrons` of `geometry/props/irons-part.js` ([Parts](part.md)). Irons nobody wears: two cuffs and the chain between them, where they were struck off and thrown down. For those on a body see `shackles` (geometry/people/shackles.js), for a chain by itself `linkedChain` (geometry/shapes/chain-links.js).

```js
import { GeometryBuilder } from 'roamwright';
import { looseIrons } from 'roamwright/geometry/props/irons-part.js';

looseIrons(new GeometryBuilder(), { open: 0.9 }); // leg irons as they fell; { cuff: 0.066, links: 5 } for a wrist's
```

## Fibres or rags of bark hanging from a tree

`hungBark` of `geometry/props/hung-bark.js` ([Parts](part.md)). Bark that peels: long pale fibres that hang in loops and rags from the lower bole of a tree, as on a cedar, a melaleuca or an old birch.

```js
import { GeometryBuilder } from 'roamwright';
import { hungBark } from 'roamwright/geometry/props/hung-bark.js';

hungBark(new GeometryBuilder(), { high: 1.4, girth: 0.22, strips: 9 });
```

## Grass and flowers on a mound, a roof or a plot, and the nest of ants; a heap of mud that slumps; a stain of blood, soot or mud on a deck or a floor

`sward` of `geometry/props/ground-parts.js` ([Parts](part.md)). What grows and is thrown up on open ground: tufts of grass with flowers among them, over a mound or on the level, the nest of a colony of ants with its runs, a heap of wet earth, and what has run or been trodden into a floor.

```js
import { graveMound } from 'roamwright/geometry/props/grave-parts.js';
import { antNest, sward } from 'roamwright/geometry/props/ground-parts.js';

const { back } = graveMound(into, { long: 2.2 });
sward(into, { at: back.at, fits: back, count: 20, flowers: 0.3 });
antNest(into, { wide: 0.7 });
```

## Leaves on a tree or a shrub of my own, a dry palm frond on the ground

`leafClump` of `geometry/props/leaf-parts.js` ([Parts](part.md)). Leaves on a bough, for a tree that is written into the same shape as what stands about it: a clump of single leaves near by, and one soft mass of them from afar. (The trees of a wood, drawn by the thousand, are `growTree`'s: geometry/plants/tree-grow.js.)

```js
import { bole, bough } from 'roamwright/geometry/props/growth-parts.js';
import { leafClump } from 'roamwright/geometry/props/leaf-parts.js';

const { boughs } = bole(into, { high: 5, thick: 0.4, boughs: 6, top: 'whole' });
for (const fits of boughs) leafClump(into, { at: bough(into, { at: fits.at, fits }).tip.at, wide: 1.8, leaf: 0x5a6a34 });
```

## Living roots that seize a man, a house or a grave; a burnt body

`graspingRoots` of `geometry/props/grasping-roots.js` ([Parts](part.md)). What closes on a thing and drags it down: roots that weave in and out of the soil from one place to another and rise there round what lies in their grasp; and the burnt, twisted body of one who was caught by fire, his limbs drawn up and embers still in his cracks.

```js
import * as THREE from 'three';
import { GeometryBuilder } from 'roamwright';
import { burntRemains, graspingRoots } from 'roamwright/geometry/props/grasping-roots.js';

const wood = new GeometryBuilder(), char = new GeometryBuilder(), flame = new GeometryBuilder();
graspingRoots({ wood }, { reach: 12, count: 5 }); // from the origin along +z
burntRemains({ cloth: char, flame }, { at: new THREE.Matrix4().makeTranslation(0, 0, 12) }); // in their grasp: `at`, the frame it lies in
```

## Roots, boughs or withies in a shape of my own; threads or webs slung between branches; vines, creepers or lianas hung between two trees

`bentLimbs` of `geometry/props/line-parts.js` ([Parts](part.md)). What is told by its lines alone: roots, withies or boughs that have grown or were bent into a shape of one's own; and fine strands slung from place to place, spiders' threads, gossamer, blown fleece; and a web of vines sagging from one tree to the next.

```js
import { GeometryBuilder } from 'roamwright';
import { bentLimbs, slungThreads, vineWeb } from 'roamwright/geometry/props/line-parts.js';

bentLimbs(new GeometryBuilder(), { limbs: [{ points: [[0, 0, 0], [0.1, 0.9, 0], [0.6, 1.4, 0]], thick: 0.12 }], bark: 0x382b22 });
vineWeb(new GeometryBuilder(), { from: [-3, 4.4, 0], to: [3, 3.8, 0], ropes: 9 });
slungThreads(new GeometryBuilder(), { points: [[0, 2, 0], [3, 2.4, 1], [6, 2.1, 0]], strands: 3 });
```

## Shelves full of goods, books or bottles, in a shop or a store room

`shelfGoods` of `geometry/props/goods-shelves.js` ([Parts](part.md)). Shelves of a shop with their goods: books, boxes, tins, bottles, cakes or folded cloth, in runs of one kind as a shop has them.

```js
import { displayShelves, shelfGoods } from 'roamwright/geometry/props/goods-shelves.js';

const { boards } = displayShelves(into, { sides: 2, goods: null }); // bare ones, to be filled shelf by shelf
shelfGoods(into, { at: boards[0].at, fits: boards[0], goods: 'books' });
displayShelves(into, { goods: 'bottles', wide: 1.2, high: 2, metal: 0x4a3626 }); // a wine merchant's
displayShelves(into, { wide: 1.8, bays: 0.9, says: ['TEA', 'COFFEE'], sign: 0x1f3b30 }); // with a name over each stretch
```

**Made of:**

- `geometry/props/shelf-books.js`: Stands books on a shelf, each unlike the next (`shelveBooks`): told, where the room has a painter for its goods, and else as solids.

## Something to hold that is neither a tool nor a weapon

`tankard` of `geometry/props/held-parts.js` ([Parts](part.md)). Parts of what is held that is neither haft nor blade: a pipe's bowl, a tankard, a tray, a book, tongs, a throwing star's points, a grapnel and its line. In the frame of the hand, as tool-parts.js says.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { tankard } from 'roamwright/geometry/props/held-parts.js';

const into = new GeometryBuilder();
tankard(into, { pewter: 0x9a8a6a });
```

## Splinters, torn twigs or dry needles on the ground of a wood, under a felled tree, about a chopping block

`woodLitter` of `geometry/props/litter-parts.js` ([Parts](part.md)). What falls in a wood and stays: splinters and torn twigs, needles, bark. It lies on the ground however that rises, thicker towards a place if told, and leaves free what is to stay bare. For stones on the ground there are `stones`, for leaves the wind drives `createBlownLeaves`.

```js
import { woodLitter } from 'roamwright/geometry/props/litter-parts.js';

woodLitter(into, { groundAt, wide: 30, deep: 20, count: 300, long: [0.2, 1.4], sprays: 4 }); // splinters
woodLitter(into, { groundAt, wide: 12, deep: 12, count: 1500, long: [0.09, 0.2], thick: 0.012, colors: [0x806545, 0x4d392e], seed: 2 }); // needles
```

## The cabin of a lift and its plate of buttons

`buttonPlate` of `geometry/props/lift-cabin.js` ([Parts](part.md)). What a lift is made from: the cabin with its lamp, its rail, its looking-glass and its floor, and the plate of buttons that stands in it and beside its doors. Its doors are `hungLeaf` (`hung-doors.js`), its own and those of each landing.

```js
import { GeometryBuilder } from 'roamwright';
import { buttonPlate, liftCabin } from 'roamwright/geometry/props/lift-cabin.js';

const into = new GeometryBuilder(),
  { plate } = liftCabin(into, { wide: 1.4, deep: 1.5, walls: 'wood' });
const { buttons } = buttonPlate(into, { at: plate.at, names: ['-1', '0', '1', '2'] }); // the middle of each, for whoever presses it
console.log(buttons.length); // 4
```
