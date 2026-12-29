---
title: geometry/people, a-f
---

# geometry/people, a-f

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/people/` whose name begins with a to f, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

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

## A mesh of skin or hair to fill point by point

`FleshMesh` of `geometry/people/flesh-mesh.js` ([Matter and motion](matter.md)). The arrays of a living thing's near surface (a head's skin, its eyes, the strands of its hair) as they are filled: each point with a normal fine enough for skin's smooth shine, its colour, the bones it follows, and four numbers its material reads (rendering/materials/person-skin.js, rendering/materials/person-strands.js). Plain numbers, so that a worker can fill them.

```js
import { FleshMesh } from 'roamwright/geometry/people/flesh-mesh.js';

const mesh = new FleshMesh(200);
```

## A person who is not of the common build: long legs, broad shoulders, a short neck, a child's head

`proportionsOf` of `geometry/people/body-proportions.js` ([Parts](part.md)). The proportions a look can name for its body (`proportions`), where its breadth alone (`w`) would only make it stout: how many of its own heads tall it stands, how broad and how deep it is at each height of the trunk, how thick its neck and limbs are and how large its hands. Each is a share of what the body has without it, but `heads`, which is a count; each is held within what a person's or a giant's body can be, and one left out changes nothing.

```js
import { proportionsOf } from 'roamwright/geometry/people/body-proportions.js';

const proportions = proportionsOf({ proportions: { shoulders: 1.15, heads: 7 } }); // held within what a body can be
```

**Gives back:** Every girth, 1 where the look says nothing, and `heads` and `muscle` if they are named; null for a look that names none.

## A pouch or a satchel at a belt

`pouch` of `geometry/people/bag-parts.js` ([Parts](part.md)). What hangs from a belt: a pouch, and a satchel with its flap and buckle. Each hangs from the joint it is given, its front along +z.

```js
import { GeometryBuilder } from 'roamwright';
import { pouch } from 'roamwright/geometry/people/bag-parts.js';

pouch(new GeometryBuilder(), { colour: 0x7a4a2a, form: [0.14, 0.12, 0.05] });
```

**Shown by:** [scenes-tailor.js](../../examples/scenes-tailor.js).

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

## A tunic that does not look like bare skin from across the street

`apartFromSkin` of `geometry/people/cloth-colour.js` ([Matter and motion](matter.md)). Keeps cloth from passing for bare skin: from across a street, a tunic of its wearer's own colour is a naked body. Such a colour is made darker or lighter, whichever is less, and stays the colour it is called by.

```js
import { apartFromSkin } from 'roamwright/geometry/people/cloth-colour.js';

const colour = apartFromSkin(0xc79a7a, 0xc08d6e); // darker or lighter, the same hue
```

**Gives back:** The cloth's colour, clear of the skin's.

## An archer's bow of my own size, its string drawn by the hand

`bowGrip` of `geometry/people/figure-bow.js` ([Parts](part.md)). An archer's bow: a recurved stave with a bound grip, its string in two halves, each on a bone at a tip of the stave so that it can run to wherever the string is drawn, an arrow nocked on the string, and the same bow slung across the back while it is not in the hand. Built in the frame of the bow hand's grip (the left): z runs up the stave, y back toward the archer. Plain arithmetic, for the pool's workers; the skeleton and the pose read its measures. Lengths are figure units (a figure of full size stands 1.8 m).

```js
import { bowGrip } from 'roamwright/geometry/people/figure-bow.js';

const grip = bowGrip(0.2, 0.018); // where it lies in the left hand, metres
```

**Gives back:** The point.

## An arm or a leg that hangs broken, or bends where no joint is

`weightFolds` of `geometry/people/figure-folds.js` ([Parts](part.md)). The skin of a forearm or a shin that folds halfway down, bound to the joint there (motion/people/figure-folds.js hangs and moves it).

```js
import { LIMB_FOLDS, weightFolds } from 'roamwright/geometry/people/figure-folds.js';

const [bone, top, length] = LIMB_FOLDS[0]; // a left forearm, and one point halfway down it
const parts = { position: [0.3, top - length / 2, 0], skinIndex: [bone, 0, 0, 0], skinWeight: [255, 0, 0, 0] };
weightFolds(parts, 16, [0.04, 0, 0, 0]); // the point now follows the joint added there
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

## Aprons, baskets, sacks, caps and armour on the people of a crowd

`crowdGearParts` of `geometry/people/crowd-dress.js` ([Wholes](whole.md)). Procedural over-clothes and carried gear for instanced crowd figures (aprons, baskets, sacks, caps, fur mantles, armour straps, satchels, swords, shields, and firewood billets), output as worker-safe `GB.parts(true)` typed arrays ready for `crowdArrays`. A crowd's look names its pieces (`gear: ['swordBelt', 'roundShield']`), and a world may add pieces of its own beside `CROWD_GEAR`. A tool is named among them too: one in the hand by its name alone (`'axe'`), and one put away with where it is, `{ tool: 'bow', on: 'back' }`.

```js
import { crowdGearParts } from 'roamwright/geometry/people/crowd-dress.js';

const parts = crowdGearParts(['apron', 'basket'], 0.2);
```

**Gives back:** Typed-array part set from `GB.parts(true)`, or `null` if empty.

**Made of:**

- `geometry/people/crowd-arms.js`: The arms and packs a crowd's people wear about them, as pieces of gear (crowd-dress.js): what hangs at a belt, lies across a back or is strapped to an arm, each to be known by its outline.
- `geometry/people/crowd-pelts.js`: The pelts a crowd's people wear who have no clothes cut for them, as pieces of gear (crowd-dress.js): a hide shaped to the body and its hair in locks, in the wearer's own second colour.

## Cloth, leather or armour of my own shaped round somebody's body

`loft` of `geometry/people/figure-sculpt.js` ([Matter and motion](matter.md)). The sculptor figures and their gear are built with: rings lofted round a path and shapes sculpted over a sphere, tagged as garments (`garment-tags.js`) so that the figure's material weaves cloth, leather and plate. What is in the builder's `tagCol` (the skin) is tagged 1; a colour the builder's `tags` names keeps its tag; else the loft's crease, of its kind. One shared instance: `setCoarseness(level)` sets how coarse every loft and sculpt is cut until it is set again.

```js
import { loft } from 'roamwright/geometry/people/figure-sculpt.js';

loft(into, 0, 0, 0, [[1.1, 0.2, 0.14, 0, 0, [0.2, 0.1, 0.05], 0, 0, 1], [1.4, 0.24, 0.16, 0, 0, [0.2, 0.1, 0.05], 0, 0, 1]], 16); // rings from the waist up: height, half its breadth and depth
```

## Embers or stones for eyes

`eyeEmbers` of `geometry/people/eye-embers.js` ([Parts](part.md)). Lights in the sockets of a dried face or a bare skull, instead of eyes: embers, stones, candle flames. Built onto a figure that is being made, from `worn` of `createFigureBuilder` (figure-body.js).

```js
import { eyeEmbers } from 'roamwright/geometry/people/eye-embers.js';
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';

const { buildBody } = createFigureBuilder({ worn: figure => eyeEmbers(figure, { colour: 0x9fd6ff }) });
const wight = buildBody({ skull: 1, garb: 'robe' }, 9, 0);
```

## How thick an arm or a leg of a given build is, to fit a sleeve or a ring on it

`armGirth` of `geometry/people/figure-limbs.js` ([Parts](part.md)). What a person's arms and legs share: how thick a limb is for a build, and the rings a limb is lofted through.

```js
import { armGirth } from 'roamwright/geometry/people/figure-limbs.js';

const arm = armGirth(1, 0); // against a middling man's
```

## My own dressed figure as one of a crowd

`crowdGeometry` of `geometry/people/crowd-geometry.js` ([Parts](part.md)). A crowd figure's welded arrays as a geometry, and a geometry's arrays as the weld takes them.

```js
import { farCrowdArrays } from 'roamwright/geometry/people/crowd-far.js';
import { crowdGeometry } from 'roamwright/geometry/people/crowd-geometry.js';

const geometry = crowdGeometry(farCrowdArrays('distant')); // arrays that a worker has welded
```

## No two people of a crowd with the same face, build, hair and clothes

`choicesOf` of `geometry/people/crowd-own.js` ([Parts](part.md)). What each one of a crowd has of their own, by their own seed: the shape of the face, how stout and how broad they are, how full their hair is, a second colour of cloth, how worn their clothes are, and which of a look's choices they wear. It goes into one texel at the end of a person's row of the pose texture, from which the crowd's vertex shader bends the one body all of a look share (rendering/people/crowd-own-shader.js). Pure arithmetic; worker-safe.

```js
import { choicesOf } from 'roamwright/geometry/people/crowd-own.js';
import { createHash } from 'roamwright/math/numbers/random.js';

const [coat, hat, shoes] = choicesOf(createHash(3), 41, [['blue', 'brown'], ['cap', 'hood', 'none'], ['boots', 'clogs']]); // a number into each
```

**Gives back:** One number for each of `EITHER_GROUPS`.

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

## People of one crowd who differ in hair, hood or pelt without a body for each

`looksOf` of `geometry/people/crowd-either.js` ([Parts](part.md)). One body for all the people of a look that differ in what they wear: a look names groups of choices (`either`: braids or a shaven head, a pelt or none), a body is built with each, and what they have in common is kept once. Every point says in which choices it is not seen, and the crowd's vertex shader leaves those out by the person's own row (geometry/people/crowd-own.js): many figures in one draw.

```js
import { looksOf } from 'roamwright/geometry/people/crowd-either.js';

const look = { person: {}, either: [[{ hairStyle: 'bun' }, { hairStyle: 'cropped' }]] };
const bodies = looksOf(look).map(({ choice, look: one }) => [choice, one]); // the first choice whole, then the other alone
```

**Gives back:** The first has the group -1.

## People of very few triangles for a crowd far away

`farCrowdFigure` of `geometry/people/crowd-far.js` ([Wholes](whole.md)). Simplified distant and remote crowd figure impostors shared across all crowd kinds when baking faraway walk clips (`bakeCrowdWalks`).

```js
import { farCrowdFigure } from 'roamwright/geometry/people/crowd-far.js';

const figure = farCrowdFigure('distant');
```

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

## Somebody with a mask over the face, cut to it, with holes for the eyes

`addFaceMask` of `geometry/people/figure-mask.js` ([Parts](part.md)). A mask that covers a figure's face, cut to that very face.

```js
import { addFaceMask } from 'roamwright/geometry/people/figure-mask.js';

const masked = (figure, head) => addFaceMask(figure, head, { colour: 0xe3ded2, patina: 0.2 }); // where a builder dresses the head
```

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

## The people of a modern town: students, workers, shoppers, with phones and bags

`todaysCrowd` of `geometry/people/crowd-today.js` ([Wholes](whole.md)). The people of a town of today for the engine's crowd (`createCrowdSystem`): the bodies of their looks (looks-today.js), dressed and with what they carry, and which of them do what.

```js
import { todaysCrowd } from 'roamwright/geometry/people/crowd-today.js';

const { looks, byRole } = todaysCrowd();
```

**Gives back:** Options for `createCrowdSystem`; `fars` makes the figures for its `build`.

**Made of:**

- `geometry/people/carried-today.js`: What people of today have about them beside their clothes: what is in their hands, a phone, and what is on their heads (headwear-today.js), for the figures of a crowd (`crowd-today.js`) as parts that `crowdArrays` welds to a body.
- `geometry/people/duty-things.js`: What those on duty have about them, for the figures of a crowd (carried-today.js): a broad belt with its pouches, a torch and a holster, and a radio whose cord goes up to the shoulder.
- `geometry/people/headwear-today.js`: What people of today wear on their heads: a cap with a peak, a service cap, a flat cap, a knitted cap, a rider's helmet, glasses, headphones.
- `geometry/people/held-things-today.js`: What people of today hold as they go, made to be held (motion/crowds/held-things.js): a paper cup, an umbrella up or furled, a stick, a child's carriage, a dog's lead, a waiter's tray, a lute with a long neck, a fishing rod.

## The people of a town of today made on a worker, so that the page never stops for them

`todayJobs` of `geometry/people/crowd-today-jobs.js` ([Wholes](whole.md)). The bodies and the near heads of people of today, and the pixels of their skin and clothes, made on a worker: some tenths of a second each, which no frame has. The worker of a page without a bundler is told where the packages are that this imports (runtime/workers/worker-imports.js).

```js
// the worker
import { todayJobs } from 'roamwright/geometry/people/crowd-today-jobs.js';
import { attachWorker } from 'roamwright/runtime/workers/worker.js';

attachWorker({ port: self, jobs: todayJobs() });
```

**Gives back:** The jobs by name, for `attachWorker`. **Shown by:** [bilkent/worker.js](../../examples/bilkent/worker.js), [istanbul-1580/worker.js](../../examples/istanbul-1580/worker.js).

## War paint, a tattoo or a scar across a face

`faceMarks` of `geometry/people/face-marks.js` ([Matter and motion](matter.md)). What is drawn on a face and the old scars across it, as one small image that a near head's skin is coloured by (rendering/materials/person-skin.js): a line's edge is finer than the net of the skin, whose points alone would leave it a smear. The image lies on the face's own coordinates (person-head.js, `aFace`): round the head from the one ear to the other, and up it. Plain numbers, so that a worker can draw it.

```js
import { faceMarks } from 'roamwright/geometry/people/face-marks.js';

const marks = faceMarks({ scars: [[-30, 20, -12, -18, 2.4]] }); // from here to there, and how wide: millimetres
```

**Gives back:** Two bytes to a texel, how strongly it is painted and how strongly scarred, and the paint's colour; nothing for a face with neither.

## What tool or weapon somebody has with them, by their look

`toolCarried` of `geometry/people/figure-gear.js` ([Wholes](whole.md)). What a person carries: things worn on the body, and a tool or a weapon in the hand or put away at the hip, on the belt or across the back. Its row (props/tool-kinds.js) says what it is made of and how it is carried; a world's own rows are told once (runtime/kinds/kinds.js).

```js
import { toolCarried } from 'roamwright/geometry/people/figure-gear.js';

const tool = toolCarried({ item: 'axe' });
if (tool) console.log(tool.title);
```

**Gives back:** Its row, or null for one who carries nothing, or only something worn.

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
