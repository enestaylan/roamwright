---
title: geometry/people
---

# geometry/people

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/people/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A bare foot, in any skin

`foot` of `geometry/people/foot-part.js` ([Parts](part.md)). A bare foot by itself, with its toes and their nails, up to where the shin begins: for a leg of your own making, a statue, or a giant.

```js
import { GeometryBuilder } from 'roamwright';
import { foot } from 'roamwright/geometry/people/foot-part.js';

const into = new GeometryBuilder();
foot(into, { skin: 0x3f6fae, side: 'left', toes: 4 });
```

**Shown by:** [scenes-bench.js](../../examples/scenes-bench.js).

## A basket, a jug, a mallet, a water seller's skin or a porter's load for somebody of a crowd in another time

`carriedNumbers` of `geometry/people/carried-of-old.js` ([Parts](part.md)). What people carried before there were bags from shops: a basket or a jug in the left hand, a mallet in the right, a load on a porter's back: a corded bale, a cask, a sack or a skin of water. Each takes other numbers, so that a basket is a fisher's creel or a flower girl's, and a load a pedlar's pack or a hay carrier's bale. They are named among a person's things as those of today (carried-today.js) and dressed people have them by a row (rendering/world/dressed-people.js).

```js
import { carriedNumbers } from 'roamwright/geometry/people/carried-of-old.js';
import { carriedToday } from 'roamwright/geometry/people/carried-today.js';

const has = [['back load', 0x8a7a5e, { wide: 0.34, high: 0.8 }], ['hand basket', 0x9a7d4e]];
const sellsWater = [['back load', 0x3a2618, { of: 'skin', high: 0.7 }]];
carriedToday(has, 0.2); // parts for `crowdArrays`
carriedNumbers('jug', { high: 0.4 }); // all of a taller one
```

**Gives back:** Its numbers, those told over the usual ones.

## A belt, and things to hang on it

`beltWith` of `geometry/people/belt-part.js` ([Parts](part.md)). A belt by itself, and with what hangs on it: round clothes on a stand, round a body of your own, or lying on a table.

```js
import { GeometryBuilder } from 'roamwright';
import { beltWith } from 'roamwright/geometry/people/belt-part.js';
import { buildTool } from 'roamwright/geometry/props/build-tool.js';

const into = new GeometryBuilder();
const { belt } = beltWith(into, { colour: 0x33261a, pouch: { colour: 0x7a4a2a } });
buildTool(into, 'hammer', { at: belt.leftHung.at });
```

**Gives back:** The joints of each part by its name. **Shown by:** [scenes-tailor.js](../../examples/scenes-tailor.js).

## A book, a laptop, a sandwich or a tray for whoever sits there

`pastimeThing` of `geometry/people/pastime-things.js` ([Parts](part.md)). What people have in their hands and laps as they rest (motion/people/pastimes.js), as small light bodies of which a crowd has many: a book that lies open, a notebook and a pen, a laptop, a ring of bread, a paper cup, a meal on its tray, a bag set down on the ground. Each lies with its middle in the origin, its reader at -z.

```js
import * as THREE from 'three';
import { pastimeThing } from 'roamwright/geometry/people/pastime-things.js';

const [red, blue] = pastimeThing('book'); // one geometry for each cover
new THREE.InstancedMesh(red, new THREE.MeshStandardMaterial({ vertexColors: true }), 40);
```

**Gives back:** With `position`, `normal` and `color`; about 40 to 600 triangles.

## A bracelet, a bound sleeve or a ring on somebody

`bandRound` of `geometry/people/worn-bands.js` ([Parts](part.md)). Bands round a limb as it is, clothed or bare: bracelets, bindings on a sleeve, rings on fingers. Each is measured on the points of what it goes round, so it lies on any body, sleeve or hand, and it bends with them.

```js
import { bandRound } from 'roamwright/geometry/people/worn-bands.js';

// points of a limb a metre long and eight centimetres thick, each with how far down it lies and the bones it follows
const points = Array.from({ length: 900 }, (_, i) => ({ at: [0.04 * Math.cos(i), 1 - i / 900, 0.04 * Math.sin(i)], bones: [0, 1], down: i / 900 }));
bandRound(into, points, { down: 0.6, wide: 0.012, thick: 0.002, colour: { color: 0xcecabd, of: 'plate' } });
```

**Gives back:** False where there was nothing to put it round.

## A bust or a cast hand as true as a living one

`lifeCast` of `geometry/people/life-casts.js` ([Parts](part.md)). Casts in plaster taken from life, for a school of art, a museum or a sculptor's yard: a head on its neck and block, with the face the people of the world have, and a hand that stands up from its wrist. `castsFromLife` makes the engine's plaster kinds so: a world with people hands them to `defineKind`, and every room that has a cast has one from life.

```js
import { castsFromLife, lifeCast } from 'roamwright/geometry/people/life-casts.js';
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { THINGS } from 'roamwright/geometry/props/thing-kinds.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

lifeCast(new GeometryBuilder(), { shows: 'head', of: 'woman' });
for (const [name, row] of Object.entries(castsFromLife(THINGS))) defineKind('thing', name, row, { replace: true });
```

**Shown by:** [bilkent/dress.js](../../examples/bilkent/dress.js).

## A cloak to throw on and cast off

`hoodedCloak` of `geometry/people/loose-garment.js` ([Parts](part.md)). What somebody throws on over all they wear and casts off again: a wide cloak with an open hood. It hangs from the foot of the neck, so that it can be put on, taken off and left on the ground.

```js
import { GeometryBuilder } from 'roamwright';
import { hoodedCloak } from 'roamwright/geometry/people/loose-garment.js';

const into = new GeometryBuilder();
hoodedCloak(into, { cloth: 0x968467, detail: 1 });
```

## A closed helm with a mesh over the eyes and a neck guard

`lamedHelm` of `geometry/people/lamed-helm.js` ([Parts](part.md)). A helm that hides the whole head: a rim over the brow, a slit closed with mesh, plates down the cheeks with breaths cut between them, and a neck guard of lames that lie one over the other down the nape. Built onto the head of a figure that is being made, from `worn` of `createFigureBuilder` (figure-body.js).

```js
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { lamedHelm } from 'roamwright/geometry/people/lamed-helm.js';

const { buildBody } = createFigureBuilder({ worn: figure => lamedHelm(figure, { metal: 0xa08250, lames: { many: 5 } }) });
const champion = buildBody({ garb: 'armor', helm: 1 }, 2, 0);
```

## A crowd of the undead, mourners or pilgrims in shrouds that reach out for one

`shroudedFigure` of `geometry/people/shrouded-figure.js` ([Parts](part.md)). One of the risen dead, a mourner, a leper or a ghost in a torn shroud: stooped under its hood, its bare skull lifted, its arms held out for what goes by. It stands still, so that a crowd of hundreds is a few of them drawn as copies.

```js
import { GeometryBuilder } from 'roamwright';
import { shroudedFigure } from 'roamwright/geometry/people/shrouded-figure.js';

shroudedFigure(new GeometryBuilder(), { high: 1.7, reach: 0.9, stoop: 0.5, cloth: 0x5b544c });
```

## A face alone, for a mask or a relief

`faceSculpt` of `geometry/people/face-grid.js` ([Parts](part.md)). The grid a head is sculpted on: rows by height and columns by angle round from the front, crowded where a face needs them (the lids, the nose, the lips). Behind the face only some of the rows go on, joined to the rest without a gap.

```js
import { faceSculpt } from 'roamwright/geometry/people/face-grid.js';
import { FACE_COARSE } from 'roamwright/geometry/people/figure-face-grids.js';
import { HEAD_PRESETS } from 'roamwright/geometry/people/head-presets.js';
import { headFn } from 'roamwright/geometry/people/head-shape.js';

const { P, N, idx } = faceSculpt(headFn(HEAD_PRESETS.man, false), FACE_COARSE); // positions, normals and triangles
```

**Gives back:** Positions, normals, channels and triangles.

## A face sculpted from its features

`headFn` of `geometry/people/head-shape.js` ([Parts](part.md)). The face of a figure drawn from its features: brow, eyes, nose, lips, jaw, ears' roots, and the marks of age and scars.

```js
import * as THREE from 'three';
import { HEAD_PRESETS } from 'roamwright/geometry/people/head-presets.js';
import { headFn } from 'roamwright/geometry/people/head-shape.js';

const face = headFn({ ...HEAD_PRESETS.woman, nose: 1.2 }),
  at = new THREE.Vector3();
face(new THREE.Vector3(0, 0, 1), at, {}); // where the face lies straight ahead, metres from the head's middle
```

**Made of:**

- `geometry/people/head-bumps.js`: The small forms a face is modelled with: a rise that falls away on both sides, and two surfaces that melt into each other.
- `geometry/people/head-features.js`: The shape of a nose, and of the one eye of a being that has but one, for `geometry/people/head-shape.js`.
- `geometry/people/head-profile.js`: The profiles of a bare head (head-shape.js), by height in millimetres from the head's middle, which is the level of the eyes: its slices' width, reach to the front and the back, middle and squareness, and the nose along the face's middle.
- `geometry/people/head-scars.js`: The marks a blade leaves on a face: an old scar's pale seam, and a wound's torn flesh, fresh or closed.

## A face, in any skin and of any cast

`face` of `geometry/people/face-part.js` ([Parts](part.md)). A face by itself, with the skull and the neck it goes on into: the one sculpted head everybody in the engine has, in any skin, of any age, build and cast. The seed makes it somebody's, and a few words of its traits a whole people's. Its eyes and its hair are parts of their own (eye-part.js, hair-part.js), which stand on its joints; head-part.js puts all of them together.

```js
import { GeometryBuilder } from 'roamwright';
import { eye } from 'roamwright/geometry/people/eye-part.js';
import { face } from 'roamwright/geometry/people/face-part.js';

const into = new GeometryBuilder(),
  { eyes } = face(into, { skin: 0x3f6fae, earPoint: 1, traits: { cheek: 1.5, jaw: 0.2 } });
for (const fits of eyes) eye(into, { iris: 0xc9a13b, at: fits.at, fits });
```

**Shown by:** [scenes-tailor.js](../../examples/scenes-tailor.js).

## A figure of my own packed small enough to stand in a crowd by the hundred, its clothes dyed for each

`crowdArrays` of `geometry/people/crowd-weld.js` ([Parts](part.md)). Welds a sculpted figure's attribute arrays and optional over-clothes into the compact, instanced crowd layout, of `CROWD_BONES` bones (position, byte normal/colour, palette slot, garment tag, two joint indices, blend weight, and index). Pure typed-array arithmetic; worker-safe.

```js
import { CROWD_DYE, CROWD_PANTS, crowdArrays } from 'roamwright/geometry/people/crowd-weld.js';

const { parts } = buildBody({ garb: 'tunic', c1: CROWD_DYE, c2: CROWD_PANTS }, 3, 2); // each person's own two colours take the place of these
const packed = crowdArrays(parts);
```

**Gives back:** `position`, `normal`, `color`, `aPalette`, `aTag`, `aJoints`, `aWeight`, `index`, `aSewn`, `aCut`, `aMore`. **Shown by:** [istanbul-1580/people.js](../../examples/istanbul-1580/people.js).

## A gardener, a guard, a cook, a sweeper or a teacher dressed for their work

`STAFF_LOOKS` of `geometry/people/looks-staff.js` ([Parts](part.md)). Those who keep a place of today going, as looks beside those of its visitors: a gardener, a sweeper in a bright vest, a guard, a cook and a server of a canteen, one behind the bar of a café, one at the till of a shop, and four who teach. Nobody else wears these: who does is told by the `look` of a post (`createPosts`, motion/towns/at-posts.js).

```js
import { STAFF_LOOKS } from 'roamwright/geometry/people/looks-staff.js';

const cook = STAFF_LOOKS.find(({ name }) => name === 'cook');
```

**Shown by:** [bilkent/life/indoors-south.js](../../examples/bilkent/life/indoors-south.js), [bilkent/life/indoors.js](../../examples/bilkent/life/indoors.js).

## A garment of my own, told once and worn by anybody

`garmentOf` of `geometry/people/garment-kinds.js` ([Parts](part.md)). The garments there are, by the name a look's `wears` or a part's `cut` calls them: the engine's own, and those a world told of (`defineKind('garment', name, row)`). A garment is most often one of the engine's with other numbers.

```js
import { GARMENTS, garmentOf } from 'roamwright/geometry/people/garment-kinds.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('garment', 'surcoat', { ...GARMENTS.tunic, title: 'Surcoat', usual: { hem: 0.36, sleeve: 0, cuffs: false } });
defineKind('garb', 'squire', look => [{ cut: 'hose', colour: 0x2a2622 }, { cut: 'surcoat', colour: look.c1 }]); // and who wears it
const { usual } = garmentOf('surcoat'); // what it is like, by its name
```

**Gives back:** Its row.

## A giant, or a people heavier than others, who is not just a large man

`giantBuild` of `geometry/people/giant-build.js` ([Parts](part.md)). How somebody larger or heavier than a common person is built. A giant told by height and breadth alone is a stout man made larger, with a waist as broad as his chest and a head too small for him; a few measures here give the rest that goes with them.

```js
import { giantBuild } from 'roamwright/geometry/people/giant-build.js';

const troll = { person: {}, h: 1.5, w: 1.1, garb: 'fur', proportions: giantBuild({ heads: 6.4, shoulders: 1.25, chest: 1.2, waist: 1.05, limbs: 1.3, neck: 1.1 }) };
```

## A haircut with clipped sides, a parting and a front line of one's own

`cutOf` of `geometry/people/hair-choice.js` ([Parts](part.md)). Which hair somebody has: the cut and the beard their look asks for, a parting of their own, how long it is, how a barber clipped its sides and which side it is combed over to.

```js
import { cutOf } from 'roamwright/geometry/people/hair-choice.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const wearing = hair => scene.add(createPerson({ person: { hair } }).group);
wearing({ cut: 'combed', combed: 'left', fade: { from: 98, to: -6, sides: 9 }, quiff: 7 }); // brushed up and over, the sides clipped
wearing({ cut: 'combed', combed: 'right', hairline: { temples: 6 } }); // flat to the other side, all of one length
wearing({ cut: 'curly', fade: { from: 60, to: 5, least: 0.5 }, hairline: { square: 1, edge: 4 } }); // curls over a high fade, lined with a blade
cutOf({ cut: 'short', fade: { from: 60, to: 5 } }).long(76, 10, -20); // how long it is over the ear, millimetres, for a cap to sit on
```

**Gives back:** The cut; null for a bald head.

## A hand cut off, lying about or thrown

`severedHand` of `geometry/people/severed-hand.js` ([Parts](part.md)). A hand cut off, for a scene that shows one lying about or thrown: a part, its grip at the origin.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { severedHand } from 'roamwright/geometry/people/severed-hand.js';

const into = new GeometryBuilder();
severedHand(into, { skin: 0x8a5a3c });
```

## A hand, empty or round what it holds

`hand` of `geometry/people/hand-part.js` ([Parts](part.md)). A hand by itself: the one sculpted hand everybody in the engine has, of any skin, size, age and build, with two to six fingers, at rest or closed on what it holds. A statue, a puppet, a glove on a shelf or a people of one's own takes it as it is; the bodies of the engine's own people end in it too (figure-hands.js).

```js
import { GeometryBuilder } from 'roamwright';
import { hand } from 'roamwright/geometry/people/hand-part.js';
import { haft } from 'roamwright/geometry/props/tool-parts.js';

const into = new GeometryBuilder();
hand(into, { skin: 0x3f6fae }); // a blue hand
const { held } = hand(into, { skin: 0x3f6fae, grip: 0.0145, side: 'left' }); // closed on a stick 29 mm thick, whose middle is at held.at
haft(into, { at: held.at });
```

**Shown by:** [scenes-bench.js](../../examples/scenes-bench.js), [scenes-tailor.js](../../examples/scenes-tailor.js).

**Made of:**

- `geometry/people/hand-scars.js`: Old scars across the back of a hand: thin raised seams that lie on the skin as it is in the hand's pose, and go where the skin goes.

## A hat, a cap or a helmet of my own over a head

`onCrown` of `geometry/people/headwear-crown.js` ([Parts](part.md)). The crown of what is worn on a head, as numbers and as a sheet of cloth laid on it: what caps of today (headwear-today.js) and what was worn before them (headwear-of-old.js) are both made with.

```js
import { onCrown } from 'roamwright/geometry/people/headwear-crown.js';

const shape = { half: [0.09, 0.106], middle: 0, top: 1.82, rim: () => 1.7, round: [0.6, 1] };
const brow = onCrown(shape, 0, 0); // the middle of its rim before the forehead: [x, y, z], metres on somebody 1.8 m high
```

**Gives back:** [x, y, z], metres on somebody 1.8 m high.

## A head with its face, eyes, hair and beard, in any skin

`head` of `geometry/people/head-part.js` ([Parts](part.md)). A head of one's own: a face, its eyes, its hair and its beard put together, each of which may be told something of its own, or have another in its place. It stands on the foot of its neck, for a statue, a doll, a puppet, or a people whose bodies are your own.

```js
import { GeometryBuilder } from 'roamwright';
import { head } from 'roamwright/geometry/people/head-part.js';

const into = new GeometryBuilder();
head(into, { skin: 0x3f6fae, hairColour: 0xe8e4da, cut: 'long', earPoint: 1, eyes: { iris: 0xc9a13b } });
head(into, { age: 65, beardCut: 'full', grey: 0.6, hair: null, seed: 7 }); // an old man, bald
```

**Gives back:** The joints of each part by its name: a hat stands on `face.crown`, a horn on `face.brow`. **Shown by:** [scenes-bench.js](../../examples/scenes-bench.js), [scenes-tailor.js](../../examples/scenes-tailor.js).

## A hood, a helmet, a hat or horns on somebody's head

`boneHelm` of `geometry/people/figure-headwear.js` ([Parts](part.md)). What is worn on a head and what grows out of it besides hair: hoods, helmets and hats, horns, antlers, tusks.

```js
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { boneHelm } from 'roamwright/geometry/people/figure-headwear.js';

const { buildBody } = createFigureBuilder({ bareSkull: (fig, head) => boneHelm(fig, head) }); // what a skull without hair wears
const { parts } = buildBody({ skull: 1, hairStyle: 'bald' }, 0, 1);
```

**Made of:**

- `geometry/people/helmet.js`: The plates of a helmet that lie before a face, beaten to the round of the head they guard: over the cheeks, and down the nose.

## A leg, with a foot on it

`leg` of `geometry/people/leg-part.js` ([Parts](part.md)). A leg by itself, bare, from the hip to the ankle: the leg of the sculpted body everybody in the engine has, of any skin, size, build and length, straight or bent at the knee. A foot stands under its ankle and takes on its form there, so that the two are one skin.

```js
import { GeometryBuilder } from 'roamwright';
import { assemble } from 'roamwright/geometry/builder/assemble.js';
import { foot } from 'roamwright/geometry/people/foot-part.js';
import { leg } from 'roamwright/geometry/people/leg-part.js';

const into = new GeometryBuilder(),
  { ankle } = leg(into, { skin: 0x3f6fae, bend: 0.4 }); // a blue leg, bent
foot(into, { skin: 0x3f6fae, at: ankle.at, fits: ankle }); // and its foot
// the same as a recipe, told once
assemble(into, { leg: { part: leg, bend: 0.4 }, foot: { part: foot, on: 'leg.ankle' } }, { skin: 0x3f6fae });
```

**Shown by:** [scenes-bench.js](../../examples/scenes-bench.js).

## A long beard with an outline of my own, or a moustache over it

`beardOutline` of `geometry/people/beard-outline.js` ([Parts](part.md)). The outline of a long beard: where a lock ends that springs from a place of the jaw, by a few numbers. The hairs of one that is seen near by are laid to it (facial-hair.js), the closed body it is from afar is hung in it (far-beard.js), and a moustache lies on its face (moustache.js).

```js
import { beardOutline } from 'roamwright/geometry/people/beard-outline.js';
import { createHair } from 'roamwright/rendering/people/hair.js';

// a spade: short at the cheeks, long on the chin, cut nearly straight below
const shape = { cheek: 6, jaw: 40, narrow: 0.8, round: 4 };
createHair({ beardCut: { parts: {}, long: 90, full: 10, bend: 0.75, lift: 0.7, shape }, moustacheCut: 'handlebar' });
beardOutline(90, shape).low; // how far under the eyes such a beard ends (millimetres), for a chain or a collar worn below it
```

**Gives back:** `endOf` by the root and by how deep within the beard the lock lies (0 to 1); `frontAt` how far forward its front stands at a height, `halfAt` half its breadth there.

## A neck of my own on a person, slight or a wrestler's, smooth or corded, young or old

`neckNumbers` of `geometry/people/neck-form.js` ([Matter and motion](matter.md)). The neck of every person, near or far, by numbers: the column that leans from the shoulders to the skull, the two bands from behind the ears to the pit of the throat, the cords of the nape with the furrow between them, the slopes to the shoulders, the voice box, the hollows over the collarbones and the last vertebra. The sculpted head (head-form.js) and the sculpted body (body-form.js) are both made with a middling one, so that they are one there; what a person's own differs by is neck-shape.js's to put on their body, their clothes and the skin of their head.

```js
import { neckNumbers, neckParts } from 'roamwright/geometry/people/neck-form.js';

const wrestler = neckParts(neckNumbers({ w: 1.15, proportions: { neck: 1.2, muscle: 1.2 } }, 0)); // parts for createCreatureField
```

## A pendant, a charm or an amulet on a chain round somebody's neck, or on a table

`pendant` of `geometry/people/pendant-part.js` ([Parts](part.md)). A pendant: a small picture in relief on a loop, for a chain round somebody's neck, a key ring or a jeweller's tray. The head of an eagle, a leaf, a sun, a drop and a plain disc are the engine's; any other is drawn in strokes of your own (geometry/shapes/drawn-relief.js).

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { pendant } from 'roamwright/geometry/people/pendant-part.js';

const into = new GeometryBuilder();
pendant(into, { form: 'eagle', metal: 0xb9bcc0, dark: 0.8 }); // of old silver, 28 mm high
pendant(into, { form: 'sun', high: 0.034, deep: 0.003, metal: 0xc9a13b, dark: 0.3 }); // broad and thin, of gold
pendant(into, { form: 'leaf', high: 0.05, wide: 0.7, looks: 'left', metal: { color: 0x8a5a34, of: 'iron' } }); // long, of copper
pendant(into, { strokes: [{ line: [[0, 0], [0, 1]], wide: [0.2, 0.05], high: 0.15 }] }); // one stroke of one's own
```

## A person who sits in a vehicle, seen through its windows

`seatPerson` of `geometry/people/seated-person.js` ([Wholes](whole.md)). People of today as they sit: a figure of the crowd (`crowd-today.js`) bent into a seat once and for all, its hands on a steering wheel or in its lap, with its clothes, skin and hair dyed. A still thing of a few thousand triangles, for who sits in a vehicle and is seen through its windows. Worker-safe.

```js
import { seatPerson } from 'roamwright/geometry/people/seated-person.js';

const driver = seatPerson(0, { hands: [0.46, 0.34] });
driver.position; // metres from the hip joints, facing +z
```

**Gives back:** A figure facing +z with its hip joints at the origin, metres; its colours are linear.

## A pouch or a satchel at a belt

`pouch` of `geometry/people/bag-parts.js` ([Parts](part.md)). What hangs from a belt: a pouch, and a satchel with its flap and buckle. Each hangs from the joint it is given, its front along +z.

```js
import { GeometryBuilder } from 'roamwright';
import { pouch } from 'roamwright/geometry/people/bag-parts.js';

pouch(new GeometryBuilder(), { colour: 0x7a4a2a, form: [0.14, 0.12, 0.05] });
```

**Shown by:** [scenes-tailor.js](../../examples/scenes-tailor.js).

## A prisoner's irons, or some of them

`shackles` of `geometry/people/shackles.js` ([Parts](part.md)). The irons a prisoner wears: a strap round the waist, cuffs on wrists and ankles, and a press that holds the jaw shut.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { shackles } from 'roamwright/geometry/people/shackles.js';

const into = new GeometryBuilder();
shackles(into, { ankles: false, iron: 0x7a4a2c }); // on a person at rest
```

## A profile with a natural nose, lips and chin, of one's own

`toProfile` of `geometry/people/face-profile.js` ([Parts](part.md)). The line of a face seen from the side, in measures: how far forehead, brow, root and tip of the nose, lips and chin stand before or behind the foot of the nose, for a man, a woman and a child, with what people differ by. `toProfile` gives a head's traits (head-traits.js) those of one person and leaves the measures it has from before (face-measures.js) as they are.

```js
import { toProfile } from 'roamwright/geometry/people/face-profile.js';
import { headWarp } from 'roamwright/geometry/people/head-traits.js';

const plain = toProfile({}, 'men'), // the middle one
  fleeing = toProfile({}, 'women', { told: { chin: -9, forehead: -18 } }), // a chin that flees, under a forehead that does
  snub = toProfile({}, 'children', { told: { tipUp: 13 } });
[plain, fleeing, snub].map(traits => headWarp(traits)([0, -105, 95], [0, 0, 0])); // where each has the chin
```

**Gives back:** The same traits.

## A statue, a scarecrow, a doll or a body broken in pieces on the ground

`breakBody` of `geometry/people/broken-body.js` ([Parts](part.md)). A body broken in pieces: a statue thrown down, a straw man torn apart, a warrior of dry bone and hide that was struck to bits. The figure is modelled whole and standing, cut by a rule of its own, and each piece laid on its back where it fell.

```js
import * as THREE from 'three';
import { GeometryBuilder } from 'roamwright';
import { breakBody, layPiece } from 'roamwright/geometry/people/broken-body.js';

const body = new THREE.CapsuleGeometry(0.3, 1.2).translate(0, 0.9, 0), // or `posedFigureGeometry(figure, attitude)`
  { head, trunk } = breakBody(body, (x, y) => (y > 1.4 ? 'head' : 'trunk')),
  lying = new GeometryBuilder();
layPiece(lying, trunk, { yaw: 1.9, pivot: [0, 0.7, 0], crushed: { above: 0.9, to: 0.3 } });
layPiece(lying, head, { x: -2, yaw: 2.6, pivot: [0, 1.5, 0], torn: [{ at: [0, 1.4, 0] }] });
```

## A student or another young person of today who is seen from near by

`todaysPeople` of `geometry/people/young-today.js` ([Parts](part.md)). Somebody of today between eighteen and twenty-five who is seen from near by, told by what is their own: how tall they are, their face, hair and clothes. What the young share is laid under it: soft cheeks, clear skin, hair that grows low at the brow, fingers that bend.

```js
import { shoes, wear } from 'roamwright/geometry/people/looks-today.js';
import { todaysPeople, youngToday } from 'roamwright/geometry/people/young-today.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const words = youngToday({ seed: 31, fem: true, tall: 1.68, age: 21, hairStyle: 'wavy', wears: [shoes('sneaker', 0xd9d8d2), wear('jeans', 0x5f7896), wear('jersey', 0x7d2f34)] });
scene.add(createPerson(words, todaysPeople()).group);
```

**Gives back:** `kinds`, `kit`. **Shown by:** [bilkent/graduate-company.js](../../examples/bilkent/graduate-company.js).

## A thing of my own on a figure's bone: a standard, a strap, a trophy

`part` of `geometry/people/gear-part.js` ([Parts](part.md)). A part of what a person wears or carries, laid on a bone: shapes, rods and tubes in a frame of its own on the body.

```js
import * as THREE from 'three';
import { HAND_R } from 'roamwright/geometry/bodies/figure-bones.js';
import { part } from 'roamwright/geometry/people/gear-part.js';

const pole = part(into, HAND_R, new THREE.Matrix4()); // into the figure's builder
pole.rod([[0, 0.015, 0.015, [0.14, 0.07, 0.03]], [1.8, 0.012, 0.012, [0.14, 0.07, 0.03]]]); // rings along z: where, how thick, how broad, its colour
```

**Gives back:** The part, each method returning it again.

## A torn banner on the spear somebody carries

`tornBanner` of `geometry/people/torn-banner.js` ([Parts](part.md)). A banner in the hand of whoever carries its pole, torn from the outer edge back: bands of cloth sewn one under the other, each ending where it gave way. Built onto a figure that is being made and holds a spear or a staff, from `worn` of `createFigureBuilder` (figure-body.js). A whole flag on a pole of its own is `flag` (geometry/props/hanging-parts.js).

```js
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { tornBanner } from 'roamwright/geometry/people/torn-banner.js';

const { buildBody } = createFigureBuilder({ worn: figure => figure.L.item && tornBanner(figure, { bands: [0x6b2a24, 0xb8a98a] }) });
const bearer = buildBody({ garb: 'leather', item: 'spear' }, 6, 0);
```

## A turban, a tall felt cap, a beret, a brimmed hat or a fur cap on somebody's head

`crownOfOld` of `geometry/people/headwear-of-old.js` ([Parts](part.md)). What was worn on heads before the caps of today: a cloth wound round and round over a cap, a tall cap of felt, one whose end falls down the back, a skullcap, a soft flat bonnet, a round hat with a brim, a cap edged with fur. Each is a crown of numbers with a wound cloth, a rolled edge, a brim or a fall to it, so that other numbers make another: a rank's, a trade's, a people's. A look has one as `has: [['turban', 0xe8e2d4, { turns: 9 }]]` (crowd-today.js).

```js
import { crownOfOld } from 'roamwright/geometry/people/headwear-of-old.js';

// a wide hat of straw for work in the field, from the numbers of a round one
const look = { name: 'reaper', does: ['walk'], wears: [{ cut: 'tunic', colour: 0x8a7a5a }], has: [['round hat', 0xc8a860, { cloth: 'knit', brim: { out: 0.17, droop: 0.03 } }]] };
const { half } = crownOfOld('round hat'); // half its breadth and half its depth, metres
```

## A waiter with a tray, a street seller, a street musician, a police officer, a ticket seller or an angler among a town's people

`tradesOf` of `geometry/people/street-trades.js` ([Parts](part.md)). Those whose work is in the streets of today, as looks beside the everyday ones (looks-today.js): a waiter with a tray, sellers in their aprons' colours, a player with a long-necked lute, one in a cap and one in a scarf, anglers with their rods, police with belt and cap, and who sells tickets in red to those who pass. They are met only where a world puts them, by the part they have there: a seat whose `role` is `serve`, `sell`, `play`, `fish`, `guard` or `hawk`, or whose `look` names them (`createOpenWalkers`' `seats`).

```js
import { tradesOf } from 'roamwright/geometry/people/street-trades.js';

const trades = tradesOf('waiter', 'lute player'); // for `createStreetLife({ characters: trades, ... })`
const seats = [{ x: 4, z: 2, yaw: 0, role: 'serve' }, { x: 9, z: -3, yaw: 1.2, role: 'play' }];
const mine = { ...trades[1], name: 'my player', has: [['lute', 0x3a2a1c], ['cap', 0x7a2f2a]] }; // another player, by a row of one's own
```

**Gives back:** For `characters` of `createStreetLife` or `todaysCrowd`. **Shown by:** [istanbul-today/life.js](../../examples/istanbul-today/life.js), [times-square/crowd.js](../../examples/times-square/crowd.js).

## A wound where a blade or an arrow went in, on a body or a carcass

`wound` of `geometry/people/wound-part.js` ([Parts](part.md)). An open wound on somebody, or on a beast: torn flesh with a ragged rim, dark and wet at its middle, that stands a little proud of the skin round whatever made it. It lies on what it is worn on; blood soaked into cloth is `soakedStain` (geometry/props/worn-parts.js).

```js
import { GeometryBuilder } from 'roamwright';
import { wound } from 'roamwright/geometry/people/wound-part.js';

const into = new GeometryBuilder();
wound(into, { wide: 0.03 }); // where an arrow went in
wound(into, { wide: 0.02, high: 0.09, ragged: 0.4 }); // a cut
```

## An arm, with a hand on it

`arm` of `geometry/people/arm-part.js` ([Parts](part.md)). An arm by itself, bare, from the shoulder to the wrist: the arm of the sculpted body everybody in the engine has, of any skin, size, age, build and length, straight or bent at the elbow. A hand stands on its wrist and takes on its form there, so that the two are one skin.

```js
import { GeometryBuilder } from 'roamwright';
import { assemble } from 'roamwright/geometry/builder/assemble.js';
import { arm } from 'roamwright/geometry/people/arm-part.js';
import { hand } from 'roamwright/geometry/people/hand-part.js';

const into = new GeometryBuilder(),
  { wrist } = arm(into, { skin: 0x3f6fae, bend: 0.6 }); // a blue arm, bent
hand(into, { skin: 0x3f6fae, at: wrist.at, fits: wrist }); // and its hand
// the same as a recipe, told once
assemble(into, { arm: { part: arm, bend: 0.6 }, hand: { part: hand, on: 'arm.wrist' } }, { skin: 0x3f6fae });
```

**Shown by:** [scenes-bench.js](../../examples/scenes-bench.js).

## An eye, in a face or by itself

`eye` of `geometry/people/eye-part.js` ([Parts](part.md)). An eye by itself: the ball with its clear dome, its white, iris and pupil. It lies between the lids of a face (face-part.js), or in whatever else has an eye: a doll, a mask, a third one in a brow, a beast of one's own.

```js
import { GeometryBuilder } from 'roamwright';
import { eye } from 'roamwright/geometry/people/eye-part.js';

const into = new GeometryBuilder();
eye(into, { iris: 0xc9a13b, pupil: 'slit' }); // a cat's
```

## An iron cap to put on and take off

`skullcap` of `geometry/people/skullcap.js` ([Parts](part.md)). An iron cap that is put on and taken off. It stands on its brim, where it meets the head.

```js
import { GeometryBuilder } from 'roamwright';
import { skullcap } from 'roamwright/geometry/people/skullcap.js';

skullcap(new GeometryBuilder(), { iron: 0x645f54 });
```

## Another head, hand, arm, leg or foot for a person, or horns, a tail and wings beside them

`putParts` of `geometry/people/person-parts.js` ([Parts](part.md)). What a person is put together from: the trunk, and on its joints the head, the arms with their hands and the legs with their feet. A people's row (motion/crowds/crowd-kinds.js) or a single look has `parts`: another part in the place of any of these, words for the engine's own (a hand with three fingers), null for none, or parts beside them, each on the joint it names. The body is built as it always is, what stands in for one of its parts takes that one's place on its bones, and everything else is the person's own: clothes, face, size, and the way they move.

```js
import { BONES } from 'roamwright/geometry/bodies/figure-bones.js';
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { hand } from 'roamwright/geometry/people/hand-part.js';
import { putParts } from 'roamwright/geometry/people/person-parts.js';

const parts = { feet: { toes: 3 }, leftHand: null, third: { part: hand, on: 'trunk.back' } };
const body = createFigureBuilder({ putParts }).buildBody({ garb: 'tunic', parts }, 7, 1); // for all it builds: the look has them
const other = createFigureBuilder().buildBody({ garb: 'tunic' }, 7, 1); // or on one body, by itself
const bends = { left: -1, right: -1, bones: BONES }; // no fingers of theirs bend
putParts(other, { parts }, { detail: 1, seed: 7, skin: [0.6, 0.4, 0.3], bends, hand: { count: 4 }, larger: 1 });
console.log(other.joints.head.crown);
```

## Cloth, leather or armour of my own shaped round somebody's body

`loft` of `geometry/people/figure-sculpt.js` ([Matter and motion](matter.md)). The sculptor figures and their gear are built with: rings lofted round a path and shapes sculpted over a sphere, tagged as garments (`garment-tags.js`) so that the figure's material weaves cloth, leather and plate. What is in the builder's `tagCol` (the skin) is tagged 1; a colour the builder's `tags` names keeps its tag; else the loft's crease, of its kind. One shared instance: `setCoarseness(level)` sets how coarse every loft and sculpt is cut until it is set again.

```js
import { loft } from 'roamwright/geometry/people/figure-sculpt.js';

loft(into, 0, 0, 0, [[1.1, 0.2, 0.14, 0, 0, [0.2, 0.1, 0.05], 0, 0, 1], [1.4, 0.24, 0.16, 0, 0, [0.2, 0.1, 0.05], 0, 0, 1]], 16); // rings from the waist up: height, half its breadth and depth
```

## Clothes with nobody in them, or on a body of my own

`clothes` of `geometry/people/garment-part.js` ([Parts](part.md)). Clothes by themselves, cut and hung as those of the engine's people are: one garment, or all that somebody wears, one thing over another. For a stand in a shop, a scarecrow, a doll, a statue, or a body of your own.

```js
import { GeometryBuilder } from 'roamwright';
import { clothes, garment } from 'roamwright/geometry/people/garment-part.js';

const into = new GeometryBuilder();
garment(into, { cut: 'coat', colour: 0x3f6fae, hem: 0.3, buttons: 0xc9a13b });
clothes(into, { wears: [{ cut: 'hose', colour: 0x2a2622 }, { cut: 'tunic', colour: 0x7a4a2a }, { cut: 'belt', colour: 0x33261a }] });
```

**Shown by:** [scenes-tailor.js](../../examples/scenes-tailor.js).

## Embers or stones for eyes

`eyeEmbers` of `geometry/people/eye-embers.js` ([Parts](part.md)). Lights in the sockets of a dried face or a bare skull, instead of eyes: embers, stones, candle flames. Built onto a figure that is being made, from `worn` of `createFigureBuilder` (figure-body.js).

```js
import { eyeEmbers } from 'roamwright/geometry/people/eye-embers.js';
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';

const { buildBody } = createFigureBuilder({ worn: figure => eyeEmbers(figure, { colour: 0x9fd6ff }) });
const wight = buildBody({ skull: 1, garb: 'robe' }, 9, 0);
```

## Everyday clothes of today for a person or a crowd

`wear` of `geometry/people/looks-today.js` ([Parts](part.md)). How everyday people of a big city of today are dressed, as rows for the crowd (crowd-today.js), and how often each is met: by the city, the season and the quarter. A world adds rows of its own, changes the numbers, or takes a few by name.

```js
import { shoes, wear } from 'roamwright/geometry/people/looks-today.js';
import { todaysGarments } from 'roamwright/geometry/people/wardrobe-today.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const wears = [shoes('sneaker', 0xd9d8d2), wear('jeans', 0x2f3d55), wear('crew tee', 0x7d2f34, { hem: 0.94 })]; // the innermost first
scene.add(createPerson({ wears }, { kinds: todaysGarments() }).group);
```

**Gives back:** For a look's `wears`. **Shown by:** [bilkent/graduate-company.js](../../examples/bilkent/graduate-company.js).

## Gear or tattoos that few of my people have, not in the first load

`createRareGear` of `geometry/people/rare-gear.js` ([Parts](part.md)). What only a few of a world's people wear or paint on themselves, fetched with the first of them who is to be built: a crown, a harness, a clan's tattoos. Nobody else's page or worker waits for it.

```js
// gear-of-mine.js, which every page and worker may load at once
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { createRareGear } from 'roamwright/geometry/people/rare-gear.js';

export const gear = createRareGear({ words: ['tattoo', 'crown'], load: () => import('./crowns.js') });
export const { buildBody } = createFigureBuilder({ paints: gear.paints, worn: gear.worn, finish: gear.finish });

// crowns.js, which only the crowned wait for
gear.tell({ worn: { crown: (figure, words) => crown(figure.body, words) }, paints: { clan: { colour: [0, 0, 0.2], at: () => 1 } } });
```

## Glasses of any outline, on a face or on a shelf

`glasses` of `geometry/people/glasses-part.js` ([Parts](part.md)). Glasses: two rims round lenses of any outline, the bridge between them and the arms to the ears. Reading glasses, a round wire pair, dark ones for the sun and goggles for work are one part with other numbers.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { glasses } from 'roamwright/geometry/people/glasses-part.js';

const into = new GeometryBuilder();
glasses(into, { frame: 0x111111, tint: 0xc8641e }); // for a show case
glasses(into, { lens: [0.046, 0.046], square: 0, rim: 0.0012, frame: { color: 0xb8a878, of: 'iron' } }); // round, of wire
glasses(into, { lens: [0.054, 0.028], square: 0.9, flat: 0.6, lenses: false, frame: 0x5a2c1c }); // narrow and square, with no glass in them
```

## Hair or a beard on a head made of parts

`hair` of `geometry/people/hair-part.js` ([Parts](part.md)). The hair of a head and a beard, as shapes painted in one builder with the head they lie on: for a doll, a statue, a puppet, a crowd of one's own. They lie on the engine's face (face-part.js), or on a head of your own. For hair seen from close by as single strands there is rendering/people/hair.js, a mesh with a material of its own; the words are the same.

```js
import { GeometryBuilder } from 'roamwright';
import { beard, hair } from 'roamwright/geometry/people/hair-part.js';

const into = new GeometryBuilder();
hair(into, { cut: 'long', hairColour: 0x7a4a34 }); // a wig, where the head would be
beard(into, { beardCut: 'full', hairColour: 0x7a4a34, grey: 0.4 });
```

## One person of my own in clothes of today: shirts, trousers, jackets and coats, cut as I say

`todaysGarments` of `geometry/people/wardrobe-today.js` ([Parts](part.md)). The patterns clothes of today are cut by, as kinds of garment beside the engine's older ones (garment-kinds.js): cut straight from the breast to the hem where those are drawn in at the waist, close at the shoulder and the sleeve, closed by a collar at the neck, with their seams told to the material (sewn-lines.js). A look says what someone wears by their names and numbers.

```js
import { todaysGarments } from 'roamwright/geometry/people/wardrobe-today.js';
import { sewnClothes } from 'roamwright/rendering/materials/sewn-clothes.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const kinds = todaysGarments(),
  dressed = shirt => createPerson({ wears: [{ cut: 'trousers', colour: 0x18181b }, { cut: 'buttoned shirt', ...shirt }] }, { kinds, material: sewnClothes() });
dressed({ colour: 0xe9ebee, hem: 0.8, curved: 0.05, lined: 0.3, pocket: true, cuffs: true }); // loose, with round tails and buttoned cuffs
dressed({ colour: 0x35506e, hem: 0.99, wide: 0.98, open: false }); // tucked in and closed to the neck
dressed({ colour: 0xb4502c, sleeve: 0.24, arms: 1.4, open: [[1.47, 0.05], [1.3, 0.002], [1.29, -0.01]] }); // of short wide sleeves, open far down
```

**Shown by:** [bilkent/graduate.js](../../examples/bilkent/graduate.js), [bilkent/statue.js](../../examples/bilkent/statue.js).

**Made of:**

- `geometry/people/bags-today.js`: Bags worn on the body, laid on it once it is dressed: a small bag at the hip by a strap across the breast, a larger one at the side by another, a pack on the back by two.
- `geometry/people/cloth-under.js`: How high a garment stands along a line through it, for what is laid on it: a collar whose place is known from the points about it alone sinks into the cloth wherever that rises between them, and its edge looks torn.
- `geometry/people/collars.js`: What closes a garment of today at the neck, laid on it once it hangs: a rib or a rolled neck (folded-collar.js has those that fold, hood-down.js a hood).
- `geometry/people/folded-collar.js`: Collars that stand up round the neck, fold and fall: a shirt's with its two points, a zipped jacket's, and a coat's, which runs on past its notch into the lapels.
- `geometry/people/front-opening.js`: How a garment opens before: a gap that closes downward, in the middle or, as a shirt's does, under the strip its buttonholes are in.
- `geometry/people/hood-down.js`: A hood thrown back: a bag of cloth, open above, that hangs from the garment's neck down the upper back and lies about the neck in a soft roll.
- `geometry/people/laid-patch.js`: What is sewn on a jacket or comes out of it: a pocket's flap, its welt, a handkerchief folded into a breast pocket.
- `geometry/people/lies-over.js`: What is laid on a garment once that is made, a collar or a hood, holds off whatever is worn over it: a strap runs over it and not through.
- `geometry/people/neck-line.js`: Where a garment ends round the neck of whoever wears it, which every collar is sewn to.
- `geometry/people/shoes-today.js`: Shoes of today: an upper drawn over the foot from toe to heel, a sole with a wall and a tread that stand on the ground, and for a boot the shaft up the ankle.
- `geometry/people/trunk-girth.js`: How far it is round the trunk of each sex at every height, and round an arm all the way down it: what a cut that falls straight is measured by, for a body goes in at the waist and an arm at the elbow, and such cloth does not.

## One person, of any build, face and dress, as a body on bones

`createFigureBuilder` of `geometry/people/figure-body.js` ([Wholes](whole.md)). A person's body as one skinned geometry from their look (createFigureBuilder): the trunk, the head, the arms and hands, the legs and boots, with what they wear and carry, in a near version and a far one of about a sixth of the triangles.

```js
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';

const people = createFigureBuilder();
const smith = people.buildBody({ person: {}, age: 0.5, garb: 'smith', c1: 0x884422 }, 5, 0);
```

**Gives back:** buildBody(look, seed, lod): lod 1 is the far version, of about a sixth of the triangles, 2 one lighter yet, and for a look with a `person` 3 one between the near and the far; it returns the geometry's arrays (`parts`, GB.parts) and what the skeleton needs of them (rendering/people/figure-skeleton.js). **Shown by:** [scenes.js](../../examples/scenes.js).

**Made of:**

- `geometry/people/cloth-folds.js`: How cloth lies on a body: the fields of folds a loft is given by whoever builds a sleeve, a trouser leg, a tunic's body or a skirt.
- `geometry/people/ear.js`: A person's ear, shaped as a shell and set on the side of the head.
- `geometry/people/far-beard.js`: A long beard as it is seen from farther off: one closed body in the outline its locks end in near by (beard-outline.js), hung under the raised jaw of a far head (person-far.js).
- `geometry/people/figure-arms.js`: A person's arms: each one surface lofted from its shoulder down, bending smoothly at the elbow, its sleeve's cloth and cuff, and the hands at their ends (figure-hands.js).
- `geometry/people/figure-cloak.js`: A person's cloak: a heavy cape hanging from the shoulders on bones of its own, clear of what is worn under it.
- `geometry/people/figure-clothes.js`: What a person wears over the body: the belt or a robe's sash, a cuirass with its pauldrons, furs, mantles and what hangs from the belt (figure-skirts.js).
- `geometry/people/figure-feet.js`: The bare feet of a body: the foot everybody has (foot-part.js) at the end of each bare leg, in the form of that leg's end and as finely as the body is built.
- `geometry/people/figure-hands.js`: The hands of a body of the plain kind (figure-body.js), in the body's own skin: the hand everybody has (hand-part.js) at the end of each arm, as finely as the body is built.
- `geometry/people/figure-head-features.js`: What a figure's head carries besides its skin (figure-head.js sculpts the skull and face): the balls of the eyes, brows and lashes, ears and teeth.
- `geometry/people/figure-head.js`: A figure's head: the sculpted skull and face in the person's own skin, weighted to the bones that work the face (jaw, lids, brows, the corners of the mouth, the eyes), then the eyes themselves, brows and lashes of hair, ears, teeth and the neck (figure-head-features.js).
- `geometry/people/figure-legs.js`: A person's legs: each one surface lofted from the hip down, bending smoothly at the knee, and the boots.
- `geometry/people/figure-person.js`: The head of someone whose own face is known, set on a figure (figure-body.js): a look's `face` names it among the kit's `faces`.
- `geometry/people/figure-skirts.js`: What hangs from a person's belt: a tunic's or a fur coat's skirts, a jerkin's, a robe or a gown, ragged or whole.
- `geometry/people/figure-trunk.js`: The trunk of a person's body, from the fork of the legs to the foot of the neck: its rings for a build, and the form laid over them.
- `geometry/people/hand-poses.js`: How the hands of a figure lie as it is built: open, slack, flat, or closed on what each holds.
- `geometry/people/neck-chain.js`: A chain round somebody's neck with a pendant on it (geometry/people/pendant-part.js).
- `geometry/people/neck-plain.js`: The neck of a plain figure's head (figure-head.js): the sculpted one (neck-form.js) in rings from under the collar up onto the skull.
- `geometry/people/person-dress.js`: Someone dressed as a figure's builder asks for it (figure-body.js): their own build (body-build.js), what their look says they wear, put on (dressing.js), and what that leaves bare of them; with the measures of the dressed body, which what is carried is hung on by (figure-gear.js).
- `geometry/people/person-far.js`: A known person's head as it is seen from farther off: the same sculpted head in a coarse net (far-face.js), moved by their own traits and put into the body's one skin.
- `geometry/people/person-flesh.js`: What of someone's body their clothes leave bare: the neck and throat under a known person's own head, their arms, and their hands (hand-form.js) and feet (figure-feet.js), as living flesh beside the head's (flesh-mesh.js) on a near body, and in the body's own skin on a far one.
- `geometry/people/shoulder-form.js`: The shoulders and back a head stands on, as long hair meets them: one rounded form, in the head's millimetres, that hair is laid over and falls before or behind.

## One skinned body from two, or what of it goes with a bone

`shareOn` of `geometry/people/skinned-arrays.js` ([Matter and motion](matter.md)). Work on a skinned body's arrays (geometry/builder/builder.js, `parts`) once it is built: how much of a point follows some bones, and one body's points put after another's. Plain arithmetic, for the workers.

```js
import { HEAD } from 'roamwright/geometry/bodies/figure-bones.js';
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { appended, shareOn } from 'roamwright/geometry/people/skinned-arrays.js';

const { buildBody } = createFigureBuilder(),
  [rider, child] = [buildBody({ garb: 'tunic' }, 7, 2).parts, buildBody({ garb: 'tunic', child: true }, 8, 2).parts];
const both = appended(rider, child); // one mesh, whose last points are the child's
const onHead = shareOn(both, 0, new Set([HEAD])); // 0 to 1: how much of its first point goes with the head
```

## Paint, tattoos or a pattern on the skin of a body

`mixSkin` of `geometry/people/skin-paint.js` ([Parts](part.md)). Colour laid on the bare skin of a body that is built already: a paler front, the grain of bark, coils drawn round the arms, hands of another stuff. It goes into the colours of the points, so it costs a frame nothing, and it is as fine as the points are; what must be fine near by is a pattern of the skin's own material (skin-pattern-tags.js).

```js
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { frontShare, mixSkin } from 'roamwright/geometry/people/skin-paint.js';

const { buildBody } = createFigureBuilder({ finish: parts => mixSkin(parts, 0xd8c38e, frontShare({ breadth: 1 })) });
const swimmer = buildBody({ bare: 1, skin: 0x2f4a78 }, 3, 0);
```

## People in the same clothes who are not each other's doubles

`personsOf` of `geometry/people/persons-today.js` ([Parts](part.md)). The persons one look of today is worn by: the same clothes on up to four people, each with a face, an age, a cut of hair and a beard of their own, so that nobody stands beside their double. They are the look's choices (`either`, crowd-either.js): one body for the graphics card, of which each person's row says whose head it wears, near and far.

```js
import { TODAY_CUTS, personsOf, wornBy } from 'roamwright/geometry/people/persons-today.js';

const student = { name: 'student', hairStyle: 'curls', age: 0.1, wears: [], does: ['walk'] };
personsOf(student, 7); // four of them: { faceSeed, hairStyle, beard, stubble, has, person }, the first as the look has it
personsOf(student, 7, { count: 2, cuts: { ...TODAY_CUTS, man: { young: ['crew', 'fade'] } } }); // two, shorn as a barber near by does it
personsOf(student, 7, { cuts: null }); // four faces and ages, all with the hair and the beard the look says, as in another time
wornBy({ ...student, hairStyle: 'bald' }, 7); // the look with its choices: under a headscarf no hair is told, only four faces and ages
```

**Gives back:** What each has over the look: `faceSeed` (person-of.js), `hairStyle`, `beard`, `stubble`, `has`, and as `person` how old the face is and how broad its neck, which is one for all of them: the same collar goes round it. **Shown by:** [bilkent/life/people.js](../../examples/bilkent/life/people.js).

**In `TODAY_CUTS`:** `man`, `woman`, `boy`, `girl`.

## People of one crowd who differ in hair, hood or pelt without a body for each

`looksOf` of `geometry/people/crowd-either.js` ([Parts](part.md)). One body for all the people of a look that differ in what they wear: a look names groups of choices (`either`: braids or a shaven head, a pelt or none), a body is built with each, and what they have in common is kept once. Every point says in which choices it is not seen, and the crowd's vertex shader leaves those out by the person's own row (geometry/people/crowd-own.js): many figures in one draw.

```js
import { looksOf } from 'roamwright/geometry/people/crowd-either.js';

const look = { person: {}, either: [[{ hairStyle: 'bun' }, { hairStyle: 'cropped' }]] };
const bodies = looksOf(look).map(({ choice, look: one }) => [choice, one]); // the first choice whole, then the other alone
```

**Gives back:** The first has the group -1.

## People with four arms, or six

`growArms` of `geometry/people/more-arms.js` ([Parts](part.md)). Further pairs of arms, for a people whose row says at which heights its `shoulders` are: [1.43, 1.2] is somebody with four arms. Each pair is the person's own arms once more, with their skin, their sleeves and their hands, on bones of its own.

```js
import { BONES } from 'roamwright/geometry/bodies/figure-bones.js';
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { growArms } from 'roamwright/geometry/people/more-arms.js';

const built = createFigureBuilder().buildBody({ garb: 'tunic' }, 7, 1);
growArms(built, [1.43, 1.24], { bends: { left: -1, right: -1, bones: BONES }, fingers: 4 }); // the first height is that of the arms it has
```

## Scales, stripes or spots on somebody's skin, on the parts I choose

`applySkinPattern` of `geometry/people/skin-pattern-tags.js` ([Matter and motion](matter.md)). Vertex tag constants and helpers for procedural per-pixel skin patterns on figures.

```js
import { applySkinPattern } from 'roamwright/geometry/people/skin-pattern-tags.js';

const { parts } = buildBody({ garb: 'tunic', skin: 0x6f8f5a }, 3, 1);
applySkinPattern(parts, (x, y) => (y > 1.5 ? 1 : 0.4)); // strongest on the face
```

**Gives back:** Number of skin vertices tagged.

## Somebody in a costume with a big soft head

`plushCostume` of `geometry/people/costume-heads.js` ([Parts](part.md)). The heads of costumes: a large soft one worn over one's own, of no known character. A row of numbers makes a bear, a rabbit, a horned thing or one with a fin, for who plays to the public in a square or hands out leaflets before a shop. With clothes of one colour and `skin` of the same (looks-today.js) the whole figure is of one stuff.

```js
import { plushCostume } from 'roamwright/geometry/people/costume-heads.js';

const bear = plushCostume({ name: 'bear', colour: 0x3f7fc1, face: 0xe9dcc0 });
const imp = plushCostume({ name: 'imp', colour: 0xb8322f, ears: 'horns', trim: 0x2b2320, snout: 0.2, eyes: 0.05 });
const hare = plushCostume({ name: 'hare', colour: 0xd9d2c4, ears: 'long', snout: 0.6, does: ['sell'] }); // before a shop, with leaflets
// `createStreetLife({ characters: [bear, imp, hare], ... })`, and a seat of `createOpenWalkers` with `role: 'beckon'` or 'sell'
```

**Gives back:** The character: a look as looks-today.js has them. **Shown by:** [times-square/crowd.js](../../examples/times-square/crowd.js).

## Straps, blades or a pendant on a person's breast

`chestStrap` of `geometry/people/chest-gear.js` ([Wholes](whole.md)). What is worn before the breast: straps across it that follow the clothes, tools slung there with or without their sheaths, a pendant on a cord. Each is built onto a figure that is being made, from `worn` of `createFigureBuilder` (figure-body.js).

```js
import { chestStrap, pendant, slungAtChest } from 'roamwright/geometry/people/chest-gear.js';
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';

const { buildBody } = createFigureBuilder({
  worn(figure) {
    for (const side of [-1, 1]) chestStrap(figure, { side, off: side < 0 ? 0.008 : 0.005 });
    slungAtChest(figure, 'knife', { side: 1 });
    pendant(figure, { colour: 0xc4b393 });
  },
});
```

## Students and teachers of a university, dressed as they are today

`STUDENT_LOOKS` of `geometry/people/looks-students.js` ([Parts](part.md)). How the people of a university of today are dressed: students in jeans and jerseys, some with a backpack on who are on their way, some who have put theirs down and sit, a few who teach or work there, and those in shorts and tights, worn only by a figure `dressedFor` sport. For `wardrobeOf` or `dressedPeople` in place of the looks of a city (looks-today.js).

```js
import { STUDENT_LOOKS } from 'roamwright/geometry/people/looks-students.js';
import { wardrobeOf } from 'roamwright/geometry/people/peoples-today.js';

const looks = wardrobeOf({ city: 'turkish', season: 'warm', looks: STUDENT_LOOKS });
```

**Shown by:** [bilkent/life/people.js](../../examples/bilkent/life/people.js).

## The bodies of my people and beasts made on a worker, not in a frame

`crowdJobs` of `geometry/people/crowd-jobs.js` ([Groups and places](place.md)). The bodies of a world's people and beasts made on a worker: some tenths of a second to a look, which no frame has.

```js
import { riderHorseWork } from 'roamwright/geometry/animals/animal-horse-body.js';
import { canineWork } from 'roamwright/geometry/animals/canine-body.js';
import { crowdJobs } from 'roamwright/geometry/people/crowd-jobs.js';

// people alone need no options; here with beasts of the world's own, and a horse under whoever rides one
const jobs = crowdJobs({
  beasts: { hound: look => canineWork(look) },
  beside: { horse: look => look.horse && riderHorseWork(look) },
});
// in the worker: attachWorker({ port: self, jobs }); (runtime/workers/worker.js)
```

**Gives back:** The jobs by name, for `attachWorker`: each gives its arrays, a promise of them, or work in steps.

## The bodies of one kind of person in a crowd, near and far, made on a worker

`createCrowdLookBuilder` of `geometry/people/crowd-look.js` ([Wholes](whole.md)). Builds a crowd look as pure typed arrays (worker-safe): its far body for skeleton assembly and its three welded instanced figures (near, medium, and light) with their gear attached.

```js
import { createCrowdLookBuilder } from 'roamwright/geometry/people/crowd-look.js';
import { DEFAULT_CROWD_LOOKS } from 'roamwright/geometry/people/crowd-looks.js';

const build = createCrowdLookBuilder({ buildBody });
const [, look] = DEFAULT_CROWD_LOOKS[0];
const bodies = build(look, 1); // its near, middle and light figure, as plain arrays
```

## The bodies of who is on a screen are built on a worker

`screenActorJobs` of `geometry/people/screen-actor-jobs.js` ([Wholes](whole.md)). The bodies of people who are filmed for screens (`rendering/people/screen-actors.js`), built on workers: one in the clothes of today takes some tenths of a second near by, which no page that is drawn has to spare.

```js
import { screenActorJobs } from 'roamwright/geometry/people/screen-actor-jobs.js';

// a world's worker: attachWorker({ port: self, jobs: { ...worldJobs(), ...screenActorJobs() } })
const [far, near] = screenActorJobs()['screen person']({ look: { person: {}, wears: [] }, seed: 3 });
```

**Gives back:** The job by name, for `attachWorker`: `'screen person'` gives the far body and the near one of `{ look, seed }`.

## The clothes of a world's people hung when it is built, not when they are first seen

`clothesAhead` of `geometry/people/clothes-ahead.js` ([Wholes](whole.md)). Everything the clothes of a world's people hang from, and the nets of their heads, sorted into parts a world makes when it is built and a worker fetches when somebody who wears them is first made: the bodies' meshes and all the garments seen far off by the sex they are cut for, and each garment seen near by itself (garment-data.js reads them).

```js
import { clothesAhead, createClothesFetch } from 'roamwright/geometry/people/clothes-ahead.js';
import { DEFAULT_CROWD_LOOKS } from 'roamwright/geometry/people/crowd-looks.js';

const parts = clothesAhead(DEFAULT_CROWD_LOOKS); // when the world is built: what makes each part, by its name
const fetchClothes = createClothesFetch(async () => parts); // in a worker, for `crowdJobs({ fetches: [fetchClothes] })`
```

**Gives back:** What makes each part: texts by name, for garment-data.js's keepMade.

## The clothes, skins and hair a crowd is made of, to add my own to

`DEFAULT_CROWD_LOOKS` of `geometry/people/crowd-looks.js` ([Wholes](whole.md)). How the people of a crowd look, as rows a world adds its own to: their clothes, what they wear and carry over them, and the skins and hair they are dyed with. Which kind of crowd wears which look is in motion/crowds/crowd-kinds.js.

```js
import { DEFAULT_CROWD_LOOKS } from 'roamwright/geometry/people/crowd-looks.js';

const [[, walker]] = DEFAULT_CROWD_LOOKS;
const looks = [...DEFAULT_CROWD_LOOKS, ['smoker', { ...walker, item: 'pipe' }]]; // a row of a world's own beside the engine's
```

## The dress of a place or a time, used by many looks

`tailor` of `geometry/people/tailor.js` ([Parts](part.md)). The clothes of a people under their own names: each a garment of the engine or of the world's with the numbers it is always cut to there, so that a look names it with its colour alone.

```js
import { tailor } from 'roamwright/geometry/people/tailor.js';

const { gown, sash } = tailor({ gown: { cut: 'robe', hem: 0.16, belted: 0.1 }, sash: { cut: 'sash', wide: 0.1 } });
const looks = [{ name: 'townsman', does: ['walk'], wears: [gown(0x713229), sash(0xa9843c, { end: 0 })] }];
```

**Gives back:** For each a function that gives a row of a look's `wears`, in that colour, with numbers of its own in place of the usual ones. **Shown by:** [istanbul-1580/people.js](../../examples/istanbul-1580/people.js).

## The look of one of my people, with what their row says of all of them

`ofPeople` of `geometry/people/people-look.js` ([Parts](part.md)). What the row of a people (motion/crowds/crowd-kinds.js) says of the bodies of its people: the words all of them share, and the heads they have. Whoever builds, stands up or moves somebody of theirs asks here, so that a people is told once and is the same in a crowd and in a film.

```js
import { ofPeople } from 'roamwright/geometry/people/people-look.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('people', 'fullers', { title: 'Fullers', look: { build: 1.1, hands: { skin: 0x3f6fae } }, face: { man: { nose: 1.3 } } });
const look = ofPeople({ people: 'fullers', garb: 'tunic' }); // `w: 1.1` and blue hands, and the tunic it was told
```

## The looks a crowd's people are picked from, by their kind

`createCrowdDresser` of `geometry/people/crowd-dresser.js` ([Wholes](whole.md)). Who wears what in a crowd: for each people (motion/crowds/crowd-kinds.js) in its dress or another's, the looks its members are picked from, and its skin, hair and cloth. Looks a people brings with it, and those it changes, join the crowd's table of looks after the ones that are there, so that no look that stands is given another seed.

```js
import { createCrowdDresser } from 'roamwright/geometry/people/crowd-dresser.js';
import { DEFAULT_CROWD_LOOKS } from 'roamwright/geometry/people/crowd-looks.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('people', 'pilots', { title: 'Pilots', looks: [{ garb: 'tunic', item: 'torch' }] });
const { looks, dress } = createCrowdDresser({ looks: DEFAULT_CROWD_LOOKS });
const place = dress({ kind: 'pilots' }).lookOf({}, 0, (index, salt, list) => list[index % list.length]);
looks[place][1].gear; // ['torch']
```

**Gives back:** `looks` is the table, a seed after the look of each that joined it; `dress` gives what a crowd is dressed by, and is asked before a crowd's rows are planned. A crowd with a `uniform` wears the looks of the people so named, and stays its own people in the words of its row's `look`. Of the looks named in `without` nobody in it is given one by chance; whose row names one has it still.

## The net a face is sculpted on, near or far

`withSkullDetail` of `geometry/people/figure-face-grids.js` ([Parts](part.md)). The grids a face is sculpted on: its rows from the chin up and its columns across, near and far, and where a point of the face lies on them.

```js
import { faceSculpt } from 'roamwright/geometry/people/face-grid.js';
import { FACE, withSkullDetail } from 'roamwright/geometry/people/figure-face-grids.js';
import { HEAD_PRESETS } from 'roamwright/geometry/people/head-presets.js';
import { headFn } from 'roamwright/geometry/people/head-shape.js';

const net = withSkullDetail(FACE); // that of a face near by, with the back of the head as fine
faceSculpt(headFn(HEAD_PRESETS.skull), net); // its points, their normals and its triangles
```

**Gives back:** The finer grid, made once.

## The people of a town of today made on a worker, so that the page never stops for them

`todayJobs` of `geometry/people/crowd-today-jobs.js` ([Wholes](whole.md)). The bodies and the near heads of people of today, and the pixels of their skin and clothes, made on a worker: some tenths of a second each, which no frame has. The worker of a page without a bundler is told where the packages are that this imports (runtime/workers/worker-imports.js).

```js
// the worker
import { todayJobs } from 'roamwright/geometry/people/crowd-today-jobs.js';
import { attachWorker } from 'roamwright/runtime/workers/worker.js';

attachWorker({ port: self, jobs: todayJobs() });
```

**Gives back:** The jobs by name, for `attachWorker`. **Shown by:** [bilkent/worker.js](../../examples/bilkent/worker.js), [istanbul-1580/worker.js](../../examples/istanbul-1580/worker.js).

## The same face for somebody in all their clothes and years, and faces for everybody else

`giveKnownPeople` of `geometry/people/known-people.js` ([Groups and places](place.md)). The heads and bodies of a whole cast at once: everybody who can have one gets a face of their own from their seed and the words of their look, and whoever a world knows more of has that in every guise, the same person in each.

```js
import { giveKnownPeople } from 'roamwright/geometry/people/known-people.js';

const cast = { ada: { name: 'Ada', look: { garb: 'robe', skin: 0xb98f6e, h: 1 } }, ada_old: { name: 'Ada', look: { garb: 'fur', skin: 0xb98f6e, h: 0.97 } } };
giveKnownPeople(cast, { rows: { ada: { age: 0.6, traits: { nose: 1.3 } } }, called: { Ada: 'ada' } });
cast.ada_old.look.person.age; // 0.6, and her `faceSeed` is that of `ada`
```

**Gives back:** The same cast.

## The severed head of a person of my own

`severHead` of `geometry/people/severed-head.js` ([Wholes](whole.md)). The head of somebody of the cast, cut off: his own face, sculpted from his own look, its sockets empty or its eyes dull, and its hair as he wore it. A nameless one, for a heap or a spike, is `severedHead` of geometry/props/remains.js.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { severHead } from 'roamwright/geometry/people/severed-head.js';

const head = new GeometryBuilder();
severHead(head, { head: { preset: 'skull' }, skin: 0x6b4e35, hair: 0x7a5a3c }, { name: 'the hunter' });
// cut off a while ago, its eyes half open
severHead(new GeometryBuilder(), { skin: 0x8a7a70, hair: 0x2a2220 }, { name: 'the sailor', preset: 'long', eyes: 0x9a9a92, lips: 0x6a5550 });
```

## The shape of a man's, a woman's, a child's or a heavy face, to vary for my own people

`HEAD_PRESETS` of `geometry/people/head-presets.js` ([Parts](part.md)). The kinds of human head a figure's face is varied from (`HEAD_PRESETS`: man, woman, child, heavy, skull), and the skull that caps, helmets, hoods and hair lie over (`SKULL`). A world adds heads of its own peoples beside these (figure-body.js, `heads`).

```js
import { HEAD_PRESETS } from 'roamwright/geometry/people/head-presets.js';

const broadJawed = { ...HEAD_PRESETS.woman, jaw: 0.6, brow: 0.3 };
```

## What people wear in the streets of a city of today, by season and quarter

`wardrobeOf` of `geometry/people/peoples-today.js` ([Parts](part.md)). Who lives in a big city of today: the peoples of it, the colours of their skin and hair, and what somebody of an age wears (looks-today.js).

```js
import { wardrobeOf } from 'roamwright/geometry/people/peoples-today.js';

const looks = wardrobeOf({ city: 'american', season: 'wet', quarter: 'office' }); // umbrellas are up
```

**Gives back:** For `todaysCrowd` (crowd-today.js); of those who alone do something, the riders and those with a dog, there are always some among them. **Shown by:** [bilkent/life/people.js](../../examples/bilkent/life/people.js).

## What tool or weapon somebody has with them, by their look

`toolCarried` of `geometry/people/figure-gear.js` ([Wholes](whole.md)). What a person carries: things worn on the body, and a tool or a weapon in the hand or put away at the hip, on the belt or across the back. Its row (props/tool-kinds.js) says what it is made of and how it is carried; a world's own rows are told once (runtime/kinds/kinds.js).

```js
import { toolCarried } from 'roamwright/geometry/people/figure-gear.js';

const tool = toolCarried({ item: 'axe' });
if (tool) console.log(tool.title);
```

**Gives back:** Its row, or null for one who carries nothing, or only something worn.

## Wings, a visor or trim on somebody's helmet

`raisedVisor` of `geometry/people/helm-crests.js` ([Parts](part.md)). What stands on a helmet or belongs to one: a pair of ribbed wings at the temples, a visor raised over the brow, trim down the cheeks. Each is built onto the head of a figure that is being made, from `worn` of `createFigureBuilder` (figure-body.js).

```js
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { helmWings, raisedVisor } from 'roamwright/geometry/people/helm-crests.js';

const { buildBody } = createFigureBuilder({
  worn(figure) {
    raisedVisor(figure, { colour: 0x695339, bright: 0xb29263 });
    helmWings(figure, { bright: 0xb29263, web: [0x8f724d, 0x695339] });
  },
});
const herald = buildBody({ garb: 'armor', helm: 1 }, 4, 0);
```

## Public, without an example yet

- `geometry/people/body-proportions.js`: The proportions a look can name for its body (`proportions`), where its breadth alone (`w`) would only make it stout: how many of its own heads tall it stands, how broad and how deep it is at each height of the trunk, how thick its neck and limbs are and how large its hands.
- `geometry/people/cloth-colour.js`: Keeps cloth from passing for bare skin: from across a street, a tunic of its wearer's own colour is a naked body.
- `geometry/people/crowd-dress.js`: Procedural over-clothes and carried gear for instanced crowd figures (aprons, baskets, sacks, caps, fur mantles, armour straps, satchels, swords, shields, and firewood billets), output as worker-safe `GB.parts(true)` typed arrays ready for `crowdArrays`.
  - `geometry/people/crowd-arms.js`: The arms and packs a crowd's people wear about them, as pieces of gear (crowd-dress.js): what hangs at a belt, lies across a back or is strapped to an arm, each to be known by its outline.
  - `geometry/people/crowd-pelts.js`: The pelts a crowd's people wear who have no clothes cut for them, as pieces of gear (crowd-dress.js): a hide shaped to the body and its hair in locks, in the wearer's own second colour.
- `geometry/people/crowd-far.js`: Simplified distant and remote crowd figure impostors shared across all crowd kinds when baking faraway walk clips (`bakeCrowdWalks`).
- `geometry/people/crowd-geometry.js`: A crowd figure's welded arrays as a geometry, and a geometry's arrays as the weld takes them.
- `geometry/people/crowd-own.js`: What each one of a crowd has of their own, by their own seed: the shape of the face, how stout and how broad they are, how full their hair is, a second colour of cloth, how worn their clothes are, and which of a look's choices they wear.
- `geometry/people/crowd-today.js`: The people of a town of today for the engine's crowd (`createCrowdSystem`): the bodies of their looks (looks-today.js), dressed and with what they carry, and which of them do what.
  - `geometry/people/carried-today.js`: What people of today have about them beside their clothes: what is in their hands, a phone, and what is on their heads (headwear-today.js), for the figures of a crowd (`crowd-today.js`) as parts that `crowdArrays` welds to a body.
  - `geometry/people/duty-things.js`: What those on duty have about them, for the figures of a crowd (carried-today.js): a broad belt with its pouches, a torch and a holster, and a radio whose cord goes up to the shoulder.
  - `geometry/people/headwear-today.js`: What people of today wear on their heads: a cap with a peak, a service cap, a flat cap, a knitted cap, a rider's helmet, glasses, headphones.
  - `geometry/people/held-things-today.js`: What people of today hold as they go, made to be held (motion/crowds/held-things.js): a paper cup, an umbrella up or furled, a stick, a child's carriage, a dog's lead, a waiter's tray, a lute with a long neck, a fishing rod.
- `geometry/people/face-marks.js`: What is drawn on a face and the old scars across it, as one small image that a near head's skin is coloured by (rendering/materials/person-skin.js): a line's edge is finer than the net of the skin, whose points alone would leave it a smear.
- `geometry/people/figure-bow.js`: An archer's bow: a recurved stave with a bound grip, its string in two halves, each on a bone at a tip of the stave so that it can run to wherever the string is drawn, an arrow nocked on the string, and the same bow slung across the back while it is not in the hand.
- `geometry/people/figure-folds.js`: The skin of a forearm or a shin that folds halfway down, bound to the joint there (motion/people/figure-folds.js hangs and moves it).
- `geometry/people/figure-limbs.js`: What a person's arms and legs share: how thick a limb is for a build, and the rings a limb is lofted through.
- `geometry/people/figure-mask.js`: A mask that covers a figure's face, cut to that very face.
- `geometry/people/flesh-mesh.js`: The arrays of a living thing's near surface (a head's skin, its eyes, the strands of its hair) as they are filled: each point with a normal fine enough for skin's smooth shine, its colour, the bones it follows, and four numbers its material reads (rendering/materials/person-skin.js, rendering/materials/person-strands.js).
- `geometry/people/hair-shade.js`: How dark the skin is under hair: where it stands on a head by its look, for whatever paints that skin.
- `geometry/people/hair-tags.js`: The numbers by which a figure's material knows hair and draws its strands.
- `geometry/people/hair-today.js`: Cuts of hair as people of today wear them, for a figure builder's `hairCuts` (figure-body.js) beside the kit's own (hair-cuts.js).
- `geometry/people/hand-bones.js`: The bones of a hand: four fingers of three each (or as many as it is asked for, of as many bones as its joints say) and a thumb of three, each a chain from its knuckle, how thick the flesh is about them, and the poses that say which way every bone runs.
- `geometry/people/hand-skin.js`: A hand's skin on a figure's body: the sculpted hand (hand-form.js) in its pose, on the bones of the arm it ends, in its owner's skin.
- `geometry/people/handedness.js`: Which hand is a person's own, and what a look marks on one side of the face, as the body is built: a right-handed one is built the other way round (motion/bodies/body-side.js says why).
- `geometry/people/head-fit.js`: The sculpted head's places on a head of any other shape: what is made for the one (hair, geometry/people/person-hair.js) then stands on the other.
- `geometry/people/head-form.js`: The sculpture every head is made from: the skull, the muscles, the fat, the cartilage of the nose and the lids over the eyes of a grown person, put together as one field of parts (creature-field.js), and where its features lie on it.
  - `geometry/people/face-depths.js`: How far forward each place of a face lies, from cheek to cheek and brow to chin, how far out its sides stand before the ears, and the drawing of a sculpted solid onto those depths and breadths.
- `geometry/people/head-mesh.js`: The mesh laid once over the sculpted head (head-form.js): points in rings along the lids, the fold over them, the edge of the lips, the line where they meet and the rims of the nostrils, and between the rings as many as the form needs, joined into one surface from the crown to the root of the neck.
  - `geometry/people/head-mesh-text.js`: The net of the sculpted head (head-mesh.js) as text, so that a world has it made when it is built and the first person met does not wait for it (garment-data.js keeps it by its name).
- `geometry/people/head-traits.js`: One person's own head: the sculpted one (head-form.js) moved by what sets that person apart.
- `geometry/people/hull-collar.js`: The water about a hull: the line her side cuts through the surface, and a collar of water laid along it, fine at her planking and coarser outward, for the waves to be raised in where they meet her.
- `geometry/people/person-eyes.js`: The eyes of a person's near head (person-head.js): the ball with its clear dome, the lids' edges and the wet line along them, the red flesh at the inner corner, and how the upper lid turns to shut.
- `geometry/people/person-hair.js`: The hair of one person's near head (person-head.js), grown from their own skin: brows, lashes, the head's hair in its cut (hair-cuts.js) and a beard.
  - `geometry/people/hair-hangs.js`: Hair that is gathered: a tail that hangs from its tie, a plait, a bun, and long hair worn in several thin plaits.
- `geometry/people/person-skin-colour.js`: The colour of a person's skin at a place of the sculpted head (person-head.js up close, person-far.js from farther off): blood near the surface at the cheeks, the nose, the ears and the lids, a paler brow, a cooler jaw, the red of the lips, what is drawn on it and its old scars.
- `geometry/people/sewn-lines.js`: Where a garment's seams and edges run, told to its material as numbers at each of its points: a stitch is a millimetre broad and the points of a cloth stand centimetres apart, so what is sewn is drawn between them by the light (rendering/materials/clothes-surface.js).

## Inner parts that several share

- `geometry/people/back-loops.js`: The loops of a harness a hafted weapon is carried in on the back: each a sleeve of hide about the haft with a foot down to the back, where a patch sews it on.
- `geometry/people/belts.js`: A belt with its buckle and the end that hangs from it, a sash wound round the waist, and a strap over one shoulder, laid over whatever is worn already.
- `geometry/people/body-build.js`: One person's build given to the body's forms (body-form.js): their breadth, their belly, how wasted they are, moved over any mesh of a form (`shaped`); what moves each point (`shares`); and the poses between which such a mesh goes: held out as it was sculpted, standing at ease, where cloth is draped, and hanging straight, where the skeleton binds it (`stood`, `hung`).
- `geometry/people/body-form.js`: The body every person's is made from: a grown man's and a grown woman's bones and muscles as one field of parts (creature-field.js), standing, with the arms held out from the sides so that the arm and the ribs are apart; and the plain forms a loose garment is cut on, the same body with its legs closed into one (a skirt, a robe), with legs that go on straight to the ground (trousers), with a trunk that falls straight from the breast to the ground (a shirt, a coat), and a bell from the neck over the shoulders and arms to the ground (a cloak).
- `geometry/people/body-muscles.js`: The muscles and bones that show under the skin of a man who goes bare to the waist, as a relief on the sculpted body (body-form.js): how far each point of it stands out, metres, or lies in.
- `geometry/people/body-net.js`: The skins of the body's forms (body-form.js) as meshes of even triangles, both sides together, at any spacing: what a person's own body is moved from and what their clothes are cut out of.
- `geometry/people/boot-soles.js`: The soles under a pair of boots: a welt a little wider than the foot, cut to its outline, and a heel.
- `geometry/people/carried-parts.js`: What the things people carry are made of beside a loft: a ring of one, and a handle that goes through a hand.
- `geometry/people/carried-tools.js`: Where a tool lies on whoever carries it, by its row's `hold`: in a hand, at the hip, at the belt or across the back; the same for a person built one by one and for a crowd's.
- `geometry/people/close-rim.js`: Closes the open end of a limb made by itself: an arm at its shoulder, a neck or a foot at the end that lies hidden in whatever body it stands on.
- `geometry/people/cloth-cut.js`: Cutting a garment out of a body's mesh (body-net.js): the part of it on one side of a line, with the triangles the line crosses clipped where it runs, so that a hem or a neck's edge is a clean seam and not the mesh's teeth.
- `geometry/people/cloth-drape.js`: Cloth hung on a body until it lies still: a mesh of threads as long as the cloth was cut, larger than the body under it, let fall against the body in many small steps, so that it hangs from the shoulders, gathers over a belt, stacks on a cuff and falls in folds of its own where there is more of it than room.
- `geometry/people/cloth-edges.js`: Evening the edges of a cloth that has come to rest, as a seam sewn double keeps them: an opened front falls in one long line and a hem runs level.
- `geometry/people/cloth-hangs.js`: Cloth that hangs from the fullest place above it.
- `geometry/people/clothes-of.js`: What someone wears, as the pieces their clothes are cut in (wardrobe.js), from the words of their look: what kind of clothes they are (`garb`), their colours, and what goes with them.
- `geometry/people/crowd-hands.js`: The near hands of one of a crowd: the hand a known person has, with fingers that bend, for the few nearest the eye (rendering/people/crowd-heads.js draws them with the head).
- `geometry/people/crowd-head.js`: The near head of one of a crowd (rendering/people/crowd-heads.js draws it): what figure-body.js builds for a known person's head, without the body under it, and with as many of the hair's locks as are ever drawn at the distance people of a crowd are met at.
- `geometry/people/crowd-own-form.js`: One's own face and girth (crowd-own.js) on points that are made for them alone, as the near head of one of a crowd is (crowd-head.js): what the crowd's vertex shader does to the body all of a look share (rendering/people/crowd-own-shader.js, OWN_BODY), measure for measure, so that the head one has near by is the head one had from afar.
- `geometry/people/dressed-hull.js`: Someone as they stand dressed, arms and all, as what is thrown over them touches them: at every height a line drawn taut round them (taut-line.js), so that a cloak spans the hollow of a back and the gap between an arm and a side, as cloth does, and never falls in among the clothes under it.
- `geometry/people/dressing.js`: Clothes put on somebody, one over another, and written into a builder: each garment fitted to their build over what they wear already, what is laid round them, collars, buttons, studs and clasps, and the measures of the dressed body.
- `geometry/people/ear-form.js`: An ear, sculpted as a relief on its own leaning plane: the rolled rim (helix) with the furrow inside it, the ridge that forks above (antihelix), the bowl (concha) with the rim's root running into it, the two small flaps that guard the ear's hole, and the lobe; behind, the shell that turns back to the head.
- `geometry/people/face-hair.js`: The short hair of a near face (person-hair.js): the brows, each person's in a line of their own, and the lashes along the lids.
- `geometry/people/face-kinds.js`: The kinds of eyes, brows and resting mouths a crowd's faces are of, over the measures each has of its own (face-measures.js, face-profile.js).
- `geometry/people/face-measures.js`: The measures of living faces: the middle and the spread published for grown men and women, how the measures of one face hang together, and between which places of the sculpted head (head-form.js) each is taken.
- `geometry/people/facial-hair.js`: A beard that has a form of its own: what person-hair.js grows for a beard whose row in hair-cuts.js says its `shape`.
- `geometry/people/far-face.js`: A head in a coarse net, as it is seen from farther off (person-far.js) and as the parts of a head are made (face-part.js, hair-part.js): the sculpted head at that fineness with its owner's traits, how thick their hair stands at each point of it, the colour of their skin there, and what closes its nostrils.
- `geometry/people/far-features.js`: The features of a head in a crowd that a coarse net cannot hold and that are read from a few metres off: an eye with its white, iris and pupil, and an ear.
- `geometry/people/far-hair.js`: The hair of a head seen from farther off (person-far.js): what hangs from it, and, for one seen in a crowd near by, the shell of hair and beard over the skin.
- `geometry/people/figure-beard.js`: A beard grown from the skin: the face's own surface, where a beard grows, pushed out by the length of the hair and hanging a little, in strands.
- `geometry/people/figure-hair-far.js`: The hair of a far body (and of the light one a crowd draws furthest off): one close layer over the scalp, as full as a near head's hair with its locks, ending in the hairline; the fall of long hair as one sheet; and what a tied cut gathers behind the head, each a plain rope or knot.
- `geometry/people/figure-hair-hangs.js`: Hair that hangs below the nape on a near body: long falls of locks that swing on the hair's bone.
- `geometry/people/figure-hair-patch.js`: Hair laid on a figure as patches of points and triangles, each point weighted to the figure's bones (between the head and the body below the nape, or as a skin function says), and the masses of hair (shells over the skull) built that way.
- `geometry/people/figure-hair.js`: The hair of a head, in the cut the look names.
- `geometry/people/figure-skin.js`: A body's skin shared out between the bones its builders do not name, once it is built, so that it folds smoothly at the joints.
- `geometry/people/figure-straps.js`: Straps laid round someone over what they wear: a belt, a baldric.
- `geometry/people/flesh-sheet.js`: Sheets of a near head's flesh that are not part of its skin (flesh-mesh.js): the lids' edges, the shell of a nostril, the insides of the mouth, each a net of points in rows.
- `geometry/people/foot-form.js`: A bare foot as one skin (creature-field.js, creature-net.js): made once for each number of toes and each level of detail, and kept.
- `geometry/people/foot-place.js`: The sculpted foot (foot-form.js) as one person's: of its size and breadth, on its side, its toes bent, its end in the form of the leg above.
- `geometry/people/foot-solid.js`: The form of a bare foot as one field of distances, by measure: the heel, the arch that is hollow on its inner side, the instep, the bones at the ankle's two sides, the pads it stands on, and its toes, each with its root, its bend and its pad. foot-form.js draws a skin over it.
- `geometry/people/garment-data.js`: Hung garments (garment-sew.js) and the body's meshes they are cut from (body-net.js) as text, so that a world can have them made when it is built and nobody waits while cloth falls: a garment is where each of its points came to rest beside where it was cut, told apart from the points about it, which moved much as it did.
- `geometry/people/garment-finish.js`: What makes a draped garment (garment-sew.js) a worn one, and part of a figure: its edges turned in with a hem's thickness, the shade in its hollows and the wear on its ridges and edges, the dust it gathers near the ground; the bones each of its points follows; and what of it is hidden under what is worn over it left out.
- `geometry/people/garment-fit.js`: Garments put on whoever wears them.
- `geometry/people/garment-fittings.js`: What is fastened to a garment once it hangs (garment-sew.js): studs through its hide, the buttons down its edge, and the clasp and chain that hold a cloak at the neck.
- `geometry/people/garment-lining.js`: The inner side of a garment, drawn where one looks into it: the whole of one that nobody wears (garment-part.js), and of one that is worn the part near a hem that hangs loose, where past the tail of a shirt one sees the inside of its other side.
- `geometry/people/garment-sew.js`: A garment made on a body of middling build: cut out of the body's own forms (cloth-cut.js), given its room, and hung there until it lies still (cloth-drape.js), first in a few hundred pieces, where it finds its folds, then in as many as are drawn.
- `geometry/people/hair-combed.js`: Hair combed to one surface: over from a parting, and up off the brow at the front, where it ends in one swept edge.
- `geometry/people/hair-cuts.js`: Where hair grows on the sculpted head, and the cuts it is worn in.
- `geometry/people/hair-gathers.js`: Hair gathered into something: a tail, a plait, a knot, the fall down a back.
- `geometry/people/hair-locks.js`: Locks of a near head's hair.
- `geometry/people/hair-over-cloth.js`: Long hair over what their wearer has on: a near head is made without a body (crowd-head.js), so its hair would hang through a collar, a roll neck or a scarf.
- `geometry/people/hair-patch.js`: Packs hair into the arrays a figure is drawn from, each point with where across the strands it lies.
- `geometry/people/hair-ribbon.js`: One lock of hair, as plain numbers: its path from the root as it is combed, falls and lies on what it meets, and the narrow ribbon drawn along it, across which the material (rendering/materials/person-strands.js) draws the single hairs.
- `geometry/people/hair-roots.js`: Where hair springs from the skin and what every kind of it shares (person-hair.js, facial-hair.js): roots spread over a zone of the sculpted head, the bones the skin there follows, and the locks of a head going grey.
- `geometry/people/hair-shell.js`: Short hair as one shell over the skull, cut off along the hairline.
- `geometry/people/hair-single.js`: The hairs of a head that grow each by itself: the fine short ones its hairline is made of, and the grey ones among the dark.
- `geometry/people/hand-form.js`: A person's hand as one skin (creature-field.js, creature-net.js): the palm with the balls of the thumb and of the little finger, the knuckles, the cords over its back, its fingers with their joints, and the thumb.
- `geometry/people/hand-places.js`: What a place of the sculpted hand is: which finger it is of and where on it, which bones it follows, where it lies in the chart of lines and nails, how much blood shows there, and where it comes to in a broader, an older or a child's hand (hand-form.js asks for each point).
- `geometry/people/hand-plain.js`: The hand of somebody of a crowd or far off, for few triangles: a palm of a few flat sides and five fingers, laid along the joints of the sculpted hand (hand-form.js), each corner on its skin.
- `geometry/people/hand-solid.js`: The form of a person's hand as one field of distances, by measure: the wrist, the palm with the balls of the thumb and of the little finger, the pads under the fingers and the hollow between them, the skin between thumb and first finger, and five fingers, each with its own breadth, back and belly from the knuckle to the tip. hand-form.js draws a skin over it.
- `geometry/people/head-finer.js`: The near head's mesh divided finer along a line on it: where hair thins out over the skin, a shade told point by point would end in steps as long as the triangles are.
- `geometry/people/head-lines.js`: Where the lines of a face lie, in millimetres from the level of the eyes: the rows of its grid along the lids, the meeting of the lips and the furrows of the brow.
- `geometry/people/head-look.js`: Whose head it is, from the words the parts of a head are told (face-part.js, hair-part.js): a skin, an age in years, a build, a cut of hair.
- `geometry/people/head-mesh-ease.js`: What evens the head's mesh (head-mesh.js) once its points are joined: the points drawn into even triangles, the way out at each, and the shade of its hollows spread so that it has no edge.
- `geometry/people/head-mesh-folds.js`: The lines a face's mesh follows (head-mesh.js): the edge of each lid, the fold over it, the wing of the nose and where the lips roll in.
- `geometry/people/head-near.js`: The sculpted head (head-form.js) as what grows on it asks for it, tens of thousands of times a head: measured once on a lattice about it, each point of which is kept the first time it is wanted, and read between them.
- `geometry/people/head-paint.js`: Writes a head that is worked out in the millimetres of the sculpted one into a plain builder, with its colours painted in: the parts of a head (face-part.js, hair-part.js) are made with it.
- `geometry/people/head-seats.js`: Where on a head the things lie that are worn on it: the bridge of the nose, and the root of an ear, over which the arm of a pair of glasses goes, and the skull behind it, along which the arm ends.
- `geometry/people/laid-sheet.js`: A sheet of cloth or hide laid on someone who is dressed (a collar, a lapel, the upper of a shoe): rows of points where it lies on them standing at ease, joined into one surface, each point following the bones of what is under it.
- `geometry/people/limb-colour.js`: The colours of a hand's and a foot's skin: redder where blood shows, paler where they grasp and tread, and their nails.
- `geometry/people/limb-end.js`: The form of a limb where a hand or a foot takes over from it: how far out its skin lies, by which way round it is.
- `geometry/people/moustache.js`: A moustache, combed out from under the nose along a line of its own: what person-hair.js grows for a look with a `moustache`, alone or over a beard (facial-hair.js).
- `geometry/people/mouth-form.js`: What is behind the lips and in the nostrils of the sculpted head: the inside of the lips and the mouth's hollow, the teeth in their arches with the gums, the tongue.
- `geometry/people/neck-follow.js`: What the skin of a neck follows as the head turns, by where it is: the head, the neck's own bone (motion/bodies/neck-turn.js) or the chest.
- `geometry/people/neck-join.js`: The join of a head and the neck it stands on: below the jaw and the skull a head's skin is laid on the body's neck, and lit and lined as the body is, so that the two skins are one.
- `geometry/people/neck-shape.js`: Gives the sculpted body and what is worn on it a person's own neck (neck-form.js): how much further out than the middling one's the skin of theirs lies, asked for along lines that run out from the middle of the neck and rise to the sides, so that they cross the slopes to the shoulders and do not run along them.
- `geometry/people/neck-within.js`: A near head's neck fitted to the body it stands on: the near one is modelled as a neck is, broad where it goes over into the back, and the plainer body of a crowd has it narrower there, with a collar as close as that.
- `geometry/people/outfit.js`: What goes for everyone who wears the same clothes, whoever they are and in whatever colours: the pieces they are cut in, what each hides of those under it, and each finished (garment-finish.js).
- `geometry/people/person-head.js`: One person's near head, as a mesh of living flesh (flesh-mesh.js): the sculpted head (head-mesh.js) moved to their own form (head-traits.js), coloured by where blood, sun and beard lie, weighted to the bones that work the face, with everything that makes its openings whole: the lids' thickness and wet line, the inner corners of the eyes, the balls of the eyes, the ears, the nostrils, the lips' insides, teeth and tongue.
- `geometry/people/person-of.js`: Someone's face from the few words of their look: a woman's or a man's bones or a child's, their people's cast of them, a spread of chances that is their own, and what the look says of them; how old they are, what weather has done to them, how their hair is cut.
- `geometry/people/scarf-wound.js`: A scarf wound twice round the neck of someone who is dressed: one long roll of gathered wool, its pleats running along it, the lower turn slack over the breast, and its ends falling from under the roll in pleats of their own to a fringe.
- `geometry/people/scarves-today.js`: Cloth tied about the neck and the head of someone who is dressed: a scarf wound round, a headscarf pinned under the chin, a tie.
- `geometry/people/size-at-age.js`: How large a part of a body is at an age beside a grown one's, from a few ages and what it measures at each.
- `geometry/people/soft-bag.js`: A bag of hide or canvas as a soft box, which the bags of today and a pouch at a belt are made of.
- `geometry/people/trinkets.js`: The small things somebody wears about them: charms, teeth, bones and beads strung at the neck and hung from a belt, and a kerchief pushed into a cuff.
- `geometry/people/wardrobe.js`: The patterns clothes are cut by (garment-sew.js): for each kind, what of the body's forms it covers, how much more cloth there is than body and where it is bound, from a few numbers a look gives.
- `geometry/people/worn-bones.js`: Builds what is made for the engine's figure on whatever bones the caller has, in any frame.
