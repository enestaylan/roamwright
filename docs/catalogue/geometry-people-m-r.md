---
title: geometry/people, m-r
---

# geometry/people, m-r

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/people/` whose name begins with m to r, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A book, a laptop, a sandwich or a tray for whoever sits there

`pastimeThing` of `geometry/people/pastime-things.js` ([Parts](part.md)). What people have in their hands and laps as they rest (motion/people/pastimes.js), as small light bodies of which a crowd has many: a book that lies open, a notebook and a pen, a laptop, a ring of bread, a paper cup, a meal on its tray, a bag set down on the ground, a tin, a basket, a trolley and the instruments of a string section. Each lies with its middle in the origin, its reader at -z.

```js
import * as THREE from 'three';
import { pastimeThing } from 'roamwright/geometry/people/pastime-things.js';

const [red, blue] = pastimeThing('book'); // one geometry for each cover
new THREE.InstancedMesh(red, new THREE.MeshStandardMaterial({ vertexColors: true }), 40);
```

**Gives back:** With `position`, `normal` and `color`; about 40 to 600 triangles for everyday objects, 1204 for a violin.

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

## Brows, lashes, hair and a beard that grow out of a face seen close to

`growPersonHair` of `geometry/people/person-hair.js` ([Parts](part.md)). The hair of one person's near head (person-head.js), grown from their own skin: brows, lashes, the head's hair in its cut (hair-cuts.js) and a beard. It grows in locks, each a narrow ribbon that leaves the skin at its root, falls as it is combed and as its weight takes it, and lies on whatever it meets; the material (rendering/materials/person-strands.js) draws the single hairs across each lock and lets its tips run out one by one. Plain numbers, so that a worker can grow it.

```js
import { headMesh } from 'roamwright/geometry/people/head-mesh.js';
import { headWarp } from 'roamwright/geometry/people/head-traits.js';
import { lidShare } from 'roamwright/geometry/people/person-eyes.js';
import { growPersonHair } from 'roamwright/geometry/people/person-hair.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const head = { mesh: headMesh(), warp: headWarp({}), lidShare };
const set = (at, out) => Object.assign(out, at); // from the head's own measure into the figure's
const hair = growPersonHair({ colour: [0.2, 0.1, 0.05], brow: 0.4 }, head, set, mulberry32(4)).parts();
```

**Made of:**

- `geometry/people/hair-hangs.js`: Hair that is gathered: a tail that hangs from its tie, a plait, a bun, and long hair worn in several thin plaits.

## Eyes that blink with the lid drawn over the ball

`lidShare` of `geometry/people/person-eyes.js` ([Parts](part.md)). The eyes of a person's near head (person-head.js): the ball with its clear dome, the lids' edges and the wet line along them, the red flesh at the inner corner, and how the upper lid turns to shut. Every sheet closes on its neighbour, so no lid leaves a gap at any turn.

```js
import { lidShare } from 'roamwright/geometry/people/person-eyes.js';

const turned = lidShare(0.5); // how far the lid has come when the eye is half shut
```

**Gives back:** The share of its turn, 0 to 1.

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

## People with four arms, or six

`growArms` of `geometry/people/more-arms.js` ([Parts](part.md)). Further pairs of arms, for a people whose row says at which heights its `shoulders` are: [1.43, 1.2] is somebody with four arms. Each pair is the person's own arms once more, with their skin, their sleeves and their hands, on bones of its own.

```js
import { BONES } from 'roamwright/geometry/bodies/figure-bones.js';
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { growArms } from 'roamwright/geometry/people/more-arms.js';

const built = createFigureBuilder().buildBody({ garb: 'tunic' }, 7, 1);
growArms(built, [1.43, 1.24], { bends: { left: -1, right: -1, bones: BONES }, fingers: 4 }); // the first height is that of the arms it has
```

## Skin that is redder at the cheeks, the nose and the ears

`complexion` of `geometry/people/person-skin-colour.js` ([Parts](part.md)). The colour of a person's skin at a place of the sculpted head (person-head.js up close, person-far.js from farther off): blood near the surface at the cheeks, the nose, the ears and the lids, a paler brow, a cooler jaw, the red of the lips, what is drawn on it and its old scars.

```js
import { complexion, skinColour } from 'roamwright/geometry/people/person-skin-colour.js';

const look = complexion({ skin: [0.52, 0.3, 0.2], lips: [0.45, 0.14, 0.12] }),
  colour = [0, 0, 0];
skinColour(40, -20, 80, look, colour); // at a cheek, millimetres
```

## The first of my people made as quickly as those who come after

`peopleKit` of `geometry/people/people-kit.js` ([Parts](part.md)). What everybody's body is made from and is nobody's own: the sculpted head in its coarser nets, the hand, and the forms that bodies and clothes are cut out of. They take a worker two seconds before its first body; here they are made in shares, by several workers at once, and handed to all of them.

```js
import { KIT_SHARES, peopleKit } from 'roamwright/geometry/people/people-kit.js';
import { takeKept } from 'roamwright/runtime/workers/kept-once.js';

// each share is made by a worker, and the page puts them together
const kit = Object.assign({}, ...Array.from({ length: KIT_SHARES }, (_, share) => peopleKit(share)));
takeKept(kit); // in every worker that is to make people: its first body takes little longer than the next
```

**Gives back:** For `takeKept` (runtime/workers/kept-once.js).

## The look of one of my people, with what their row says of all of them

`ofPeople` of `geometry/people/people-look.js` ([Parts](part.md)). What the row of a people (motion/crowds/crowd-kinds.js) says of the bodies of its people: the words all of them share, and the heads they have. Whoever builds, stands up or moves somebody of theirs asks here, so that a people is told once and is the same in a crowd and in a film.

```js
import { ofPeople } from 'roamwright/geometry/people/people-look.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('people', 'fullers', { title: 'Fullers', look: { build: 1.1, hands: { skin: 0x3f6fae } }, face: { man: { nose: 1.3 } } });
const look = ofPeople({ people: 'fullers', garb: 'tunic' }); // `w: 1.1` and blue hands, and the tunic it was told
```

## What people wear in the streets of a city of today, by season and quarter

`wardrobeOf` of `geometry/people/peoples-today.js` ([Parts](part.md)). Who lives in a big city of today: the peoples of it, the colours of their skin and hair, and what somebody of an age wears (looks-today.js).

```js
import { wardrobeOf } from 'roamwright/geometry/people/peoples-today.js';

const looks = wardrobeOf({ city: 'american', season: 'wet', quarter: 'office' }); // umbrellas are up
```

**Gives back:** For `todaysCrowd` (crowd-today.js); of those who alone do something, the riders and those with a dog, there are always some among them. **Shown by:** [bilkent/life/people.js](../../examples/bilkent/life/people.js).

## Inner parts that several share

- `geometry/people/moustache.js`: A moustache, combed out from under the nose along a line of its own: what person-hair.js grows for a look with a `moustache`, alone or over a beard (facial-hair.js).
- `geometry/people/mouth-form.js`: What is behind the lips and in the nostrils of the sculpted head: the inside of the lips and the mouth's hollow, the teeth in their arches with the gums, the tongue.
- `geometry/people/neck-follow.js`: What the skin of a neck follows as the head turns, by where it is: the head, the neck's own bone (motion/bodies/neck-turn.js) or the chest.
- `geometry/people/neck-join.js`: The join of a head and the neck it stands on: below the jaw and the skull a head's skin is laid on the body's neck, and lit and lined as the body is, so that the two skins are one.
- `geometry/people/neck-shape.js`: Gives the sculpted body and what is worn on it a person's own neck (neck-form.js): how much further out than the middling one's the skin of theirs lies, asked for along lines that run out from the middle of the neck and rise to the sides, so that they cross the slopes to the shoulders and do not run along them.
- `geometry/people/neck-within.js`: A near head's neck fitted to the body it stands on: the near one is modelled as a neck is, broad where it goes over into the back, and the plainer body of a crowd has it narrower there, with a collar as close as that.
- `geometry/people/outfit.js`: What goes for everyone who wears the same clothes, whoever they are and in whatever colours: the pieces they are cut in, what each hides of those under it, and each finished (garment-finish.js).
- `geometry/people/person-head.js`: One person's near head, as a mesh of living flesh (flesh-mesh.js): the sculpted head (head-mesh.js) moved to their own form (head-traits.js), coloured by where blood, sun and beard lie, weighted to the bones that work the face, with everything that makes its openings whole: the lids' thickness and wet line, the inner corners of the eyes, the balls of the eyes, the ears, the nostrils, the lips' insides, teeth and tongue.
- `geometry/people/person-of.js`: Someone's face from the few words of their look: a woman's or a man's bones or a child's, their people's cast of them, a spread of chances that is their own, and what the look says of them; how old they are, what weather has done to them, how their hair is cut.
