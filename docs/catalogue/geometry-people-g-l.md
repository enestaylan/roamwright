---
title: geometry/people, g-l
---

# geometry/people, g-l

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/people/` whose name begins with g to l, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A bow wave and foam that meet the side of my ship exactly

`hullCollar` of `geometry/people/hull-collar.js` ([Parts](part.md)). The water about a hull: the line her side cuts through the surface, and a collar of water laid along it, fine at her planking and coarser outward, for the waves to be raised in where they meet her. Plain arithmetic, for workers and the page alike.

```js
import { hullCollar } from 'roamwright/geometry/people/hull-collar.js';

const outline = Array.from({ length: 24 }, (_, i) => [Math.sin(i / 3.82) * 2, Math.cos(i / 3.82) * 8, 1]).flat();
const collar = hullCollar(outline);
```

**Gives back:** `position` flat at height 0; `hull`, four to a vertex: metres off her side, the way out from it (x, z), and how high her side stands there.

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

## A face of its own: a strong jaw, a long nose, narrow eyes

`headWarp` of `geometry/people/head-traits.js` ([Parts](part.md)). One person's own head: the sculpted one (head-form.js) moved by what sets that person apart. A trait is one or a few soft touches of the hand (a place, how far about it is felt, and which way it moves, swells or turns), so any number of them, and a little unevenness between the two sides, leave the surface whole, with no hole or crease at any strength.

```js
import { headWarp } from 'roamwright/geometry/people/head-traits.js';

const warp = headWarp({ jaw: 0.6, nose: -0.4 });
const [x, y, z] = warp([0, -60, 80], [0, 0, 0]); // where a point of the sculpted head goes
```

**Gives back:** Writes where a point of the sculpted head lies on this person's.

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

## A gardener, a guard, a cook, a sweeper or a teacher dressed for their work

`STAFF_LOOKS` of `geometry/people/looks-staff.js` ([Parts](part.md)). Those who keep a place of today going, as looks beside those of its visitors: a gardener, a sweeper in a bright vest, a guard, a cook and a server of a canteen, one behind the bar of a café, one at the till of a shop or a market, one who fills its shelves, a butcher, two at the stand of a club, two from a laboratory in white coats, four who teach and an imam in a gown. These are worn by role or by the `look` of a post (`createPosts`, motion/towns/at-posts.js).

```js
import { STAFF_LOOKS } from 'roamwright/geometry/people/looks-staff.js';

const cook = STAFF_LOOKS.find(({ name }) => name === 'cook');
```

**Shown by:** [bilkent/life/entrances.js](../../examples/bilkent/life/entrances.js), [bilkent/life/indoors-south.js](../../examples/bilkent/life/indoors-south.js).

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

## A hand with three fingers, or six, or longer ones

`chainsOf` of `geometry/people/hand-bones.js` ([Parts](part.md)). The bones of a hand: four fingers of three each (or as many as it is asked for, of as many bones as its joints say) and a thumb of three, each a chain from its knuckle, how thick the flesh is about them, and the poses that say which way every bone runs. Plain arithmetic, for the pool's workers and the page alike.

```js
import { chainsOf } from 'roamwright/geometry/people/hand-bones.js';

const hand = chainsOf([0.05, 0.03, 0.024], 3); // three fingers, of three bones each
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

## A turban, a tall felt cap, a beret, a brimmed hat or a fur cap on somebody's head

`crownOfOld` of `geometry/people/headwear-of-old.js` ([Parts](part.md)). What was worn on heads before the caps of today: a cloth wound round and round over a cap, a tall cap of felt, one whose end falls down the back, a skullcap, a soft flat bonnet, a round hat with a brim, a cap edged with fur. Each is a crown of numbers with a wound cloth, a rolled edge, a brim or a fall to it, so that other numbers make another: a rank's, a trade's, a people's. A look has one as `has: [['turban', 0xe8e2d4, { turns: 9 }]]` (crowd-today.js).

```js
import { crownOfOld } from 'roamwright/geometry/people/headwear-of-old.js';

// a wide hat of straw for work in the field, from the numbers of a round one
const look = { name: 'reaper', does: ['walk'], wears: [{ cut: 'tunic', colour: 0x8a7a5a }], has: [['round hat', 0xc8a860, { cloth: 'knit', brim: { out: 0.17, droop: 0.03 } }]] };
const { half } = crownOfOld('round hat'); // half its breadth and half its depth, metres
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

## Everyday clothes of today for a person or a crowd

`wear` of `geometry/people/looks-today.js` ([Parts](part.md)). How everyday people of a big city of today are dressed, as rows for the crowd (crowd-today.js), and how often each is met: by the city, the season and the quarter. A world adds rows of its own, changes the numbers, or takes a few by name.

```js
import { shoes, wear } from 'roamwright/geometry/people/looks-today.js';
import { todaysGarments } from 'roamwright/geometry/people/wardrobe-today.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const wears = [shoes('sneaker', 0xd9d8d2), wear('jeans', 0x2f3d55), wear('crew tee', 0x7d2f34, { hem: 0.94 })]; // the innermost first
scene.add(createPerson({ wears }, { kinds: todaysGarments() }).group);
```

**Gives back:** For a look's `wears`. **Shown by:** [bilkent/graduate-company.js](../../examples/bilkent/graduate-company.js), [bilkent/lojmans/people.js](../../examples/bilkent/lojmans/people.js).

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

## Hair on a beast or a hat of my own drawn with strands as a person's is

`thinHair` of `geometry/people/hair-tags.js` ([Matter and motion](matter.md)). The numbers by which a figure's material knows hair and draws its strands.

```js
import { thinHair } from 'roamwright/geometry/people/hair-tags.js';

const tag = thinHair(0.4); // far hair that covers so much of the skin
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

## Haircuts of today: short, cropped, a fringe, a bun, a bald head

`HAIR_TODAY` of `geometry/people/hair-today.js` ([Parts](part.md)). Cuts of hair as people of today wear them, for a figure builder's `hairCuts` (figure-body.js) beside the kit's own (hair-cuts.js).

```js
import { HAIR_TODAY } from 'roamwright/geometry/people/hair-today.js';

const cuts = Object.keys(HAIR_TODAY);
```

## Skin that is darker where hair grows out of it

`rootsOf` of `geometry/people/hair-shade.js` ([Parts](part.md)). How dark the skin is under hair: where it stands on a head by its look, for whatever paints that skin.

```js
import { rootsOf } from 'roamwright/geometry/people/hair-shade.js';

const thickness = rootsOf({ hair: 0x2a1c14 });
```

**Gives back:** The thickness at a place, 0 to 1.

## Somebody who is left-handed, or a scar on the right side of a face

`isRightHanded` of `geometry/people/handedness.js` ([Parts](part.md)). Which hand is a person's own, and what a look marks on one side of the face, as the body is built: a right-handed one is built the other way round (motion/bodies/body-side.js says why).

```js
import { isRightHanded } from 'roamwright/geometry/people/handedness.js';

const isRight = isRightHanded({ hand: 'left' });
```

## Students and teachers of a university, dressed as they are today

`STUDENT_LOOKS` of `geometry/people/looks-students.js` ([Parts](part.md)). How the people of a university of today are dressed: students in jeans and jerseys, some with a backpack on who are on their way, some who have put theirs down and sit, a few who teach or work there, and those in shorts and tights, worn only by a figure `dressedFor` sport. For `wardrobeOf` or `dressedPeople` in place of the looks of a city (looks-today.js).

```js
import { STUDENT_LOOKS } from 'roamwright/geometry/people/looks-students.js';
import { wardrobeOf } from 'roamwright/geometry/people/peoples-today.js';

const looks = wardrobeOf({ city: 'turkish', season: 'warm', looks: STUDENT_LOOKS });
```

**Shown by:** [bilkent/life/people.js](../../examples/bilkent/life/people.js), [bilkent/lojmans/people.js](../../examples/bilkent/lojmans/people.js).

## The engine's hair and beards on a head I made myself

`fitHead` of `geometry/people/head-fit.js` ([Parts](part.md)). The sculpted head's places on a head of any other shape: what is made for the one (hair, geometry/people/person-hair.js) then stands on the other. The other head is measured once, from its middle outward, and a point keeps its height over the skin.

```js
import { fitHead } from 'roamwright/geometry/people/head-fit.js';
import { headMesh } from 'roamwright/geometry/people/head-mesh.js';

const { at, index } = headMesh(2); // or a head of your own, and where its eyes are
const { warp, unit } = fitHead({ position: at, index, eyes: [0, 0, 72] });
const [x, y, z] = warp([0, 90, 0], [0, 0, 0]); // where a point of the engine's crown lies on it
```

**Gives back:** `warp` writes where a point of the sculpted head (millimetres) lies on the other into its second argument and returns it. A number of it is `unit` long in the other's measure, counted from `origin`: a giant's hair is as much the coarser as his head is larger.

## The points of the human head, laid along its lids and lips

`headName` of `geometry/people/head-mesh.js` ([Parts](part.md)). The mesh laid once over the sculpted head (head-form.js): points in rings along the lids, the fold over them, the edge of the lips, the line where they meet and the rims of the nostrils, and between the rings as many as the form needs, joined into one surface from the crown to the root of the neck. It is open at the eyes, the mouth and the nostrils, whose edges turn inward.

```js
import { headName } from 'roamwright/geometry/people/head-mesh.js';

const name = headName(2); // what its mesh is kept by
```

**Gives back:** The name.

**Made of:**

- `geometry/people/head-mesh-text.js`: The net of the sculpted head (head-mesh.js) as text, so that a world has it made when it is built and the first person met does not wait for it (garment-data.js keeps it by its name).

## The same face for somebody in all their clothes and years, and faces for everybody else

`giveKnownPeople` of `geometry/people/known-people.js` ([Groups and places](place.md)). The heads and bodies of a whole cast at once: everybody who can have one gets a face of their own from their seed and the words of their look, and whoever a world knows more of has that in every guise, the same person in each.

```js
import { giveKnownPeople } from 'roamwright/geometry/people/known-people.js';

const cast = { ada: { name: 'Ada', look: { garb: 'robe', skin: 0xb98f6e, h: 1 } }, ada_old: { name: 'Ada', look: { garb: 'fur', skin: 0xb98f6e, h: 0.97 } } };
giveKnownPeople(cast, { rows: { ada: { age: 0.6, traits: { nose: 1.3 } } }, called: { Ada: 'ada' } });
cast.ada_old.look.person.age; // 0.6, and her `faceSeed` is that of `ada`
```

**Gives back:** The same cast.

## The sculpted human head as a shape, to measure or to build on

`headForm` of `geometry/people/head-form.js` ([Matter and motion](matter.md)). The sculpture every head is made from: the skull, the muscles, the fat, the cartilage of the nose and the lids over the eyes of a grown person, put together as one field of parts (creature-field.js), and where its features lie on it. Its breadths, heights and depths are the middle values published for adults, between a man's and a woman's; one person's head is this one moved by their traits (head-traits.js).

```js
import { headForm } from 'roamwright/geometry/people/head-form.js';

const out = headForm.distance(0, 0, 200); // millimetres from the skin, below 0 within
```

**Made of:**

- `geometry/people/face-depths.js`: How far forward each place of a face lies, from cheek to cheek and brow to chin, how far out its sides stand before the ears, and the drawing of a sculpted solid onto those depths and breadths.

## The shape of a man's, a woman's, a child's or a heavy face, to vary for my own people

`HEAD_PRESETS` of `geometry/people/head-presets.js` ([Parts](part.md)). The kinds of human head a figure's face is varied from (`HEAD_PRESETS`: man, woman, child, heavy, skull), and the skull that caps, helmets, hoods and hair lie over (`SKULL`). A world adds heads of its own peoples beside these (figure-body.js, `heads`).

```js
import { HEAD_PRESETS } from 'roamwright/geometry/people/head-presets.js';

const broadJawed = { ...HEAD_PRESETS.woman, jaw: 0.6, brow: 0.3 };
```

## What a hand looks like by age, weather and work

`handLines` of `geometry/people/hand-skin.js` ([Parts](part.md)). A hand's skin on a figure's body: the sculpted hand (hand-form.js) in its pose, on the bones of the arm it ends, in its owner's skin. Everybody's hand is this one: a known person's, in living flesh beside their head's (person-flesh.js), and that of a body of the plain kind (figure-hands.js), near by and far off.

```js
import { handLines } from 'roamwright/geometry/people/hand-skin.js';

const depth = handLines({ age: 0.8, weather: 0.6 }); // 0 smooth to 1 deeply lined
```

**Gives back:** 0 to 1.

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

## Inner parts that several share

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
