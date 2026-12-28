# Heads

A head is a recipe of parts: a face, two eyes, hair and a beard. Take it whole for a statue, a doll, a puppet or a people whose bodies are your own, change one part of it, or use a part alone. The engine's people have the same face, eyes and hair.

## At which level you use it

| You have                                      | You do                                                                                                         |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| people of the engine (`createFigureBuilder`)  | nothing: `person: {}` in the look gives each a face of their own; the words of a look make them a people       |
| a thing or a body of your own with a head     | `head(into, options)` (`geometry/people/head-part.js`)                                                         |
| a head with something of yours on it          | `head(into, options, { ...HEAD_PARTS, horn: { part: horn, on: 'face.brow' } })`                                |
| only a face, an eye, a wig or a beard         | `face` (`face-part.js`), `eye` (`eye-part.js`), `hair` and `beard` (`hair-part.js`), all in `geometry/people/` |
| hair seen from so near that its strands count | `createHair` (`rendering/people/hair.js`), which knows the same words: [Hair](hair.md)                         |

## The smallest call

With nothing passed it is a grown man's head with short hair. The seed makes it somebody else's, and a word or two another people's:

```js
import { GeometryBuilder } from 'roamwright';
import { head } from 'roamwright/geometry/people/head-part.js';

const into = new GeometryBuilder();
head(into);
head(into, { seed: 2, fem: true, cut: 'plait', hairColour: 0xb08a4a });
head(into, { seed: 3, age: 68, beardCut: 'full', grey: 0.7 });
head(into, { skin: 0x3f6fae, hairColour: 0xe8e4da, earPoint: 1, eyes: { pupil: 'slit', iris: 0xc9a13b } }); // blue
const heads = into.build();
```

What is said once goes to every part that knows the word; under a part's name it goes to that part alone, `null` leaves the part out, and `part` puts another in its place. A horn of your own stands on a joint of the face:

```js
import { GeometryBuilder } from 'roamwright';
import { definePart, jointAt } from 'roamwright/geometry/builder/assemble.js';
import { HEAD_PARTS, head } from 'roamwright/geometry/people/head-part.js';

const horn = definePart('horn', { long: [0.12, 0.01, 1, 'm'] }, (into, { at, long }) => {
  into.M = at;
  into.box(0, 0, long / 2, 0.02, 0.02, long, [0.7, 0.66, 0.56]);
  into.M = null;
  return { tip: jointAt({ at }, long) };
});
const into = new GeometryBuilder();
const { horn: grown } = head(into, { hair: null, size: 3, horn: { long: 0.4 } }, { ...HEAD_PARTS, horn: { part: horn, on: 'face.brow' } });
grown.tip.at; // where something of yours may hang
```

## What they take

| Word                                              | Who takes it         | Notes                                                                                                                    |
| ------------------------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `skin`, `lips`, `teeth`                           | face                 | `0xrrggbb`; the lips are worked out from the skin unless said                                                            |
| `size`, `age`, `build`, `gaunt`, `fem`            | face                 | times a grown one's; years; without a `size` it is as large as it is at that age                                         |
| `seed`, `varied`, `traits`                        | face                 | whose it is; how much one differs from the next; what a people have in common (`jaw`, `nose`, `brow`, `cheek`, `wide` …) |
| `weather`, `tired`, `scars`, `paint`              | face                 | what life has done, 0 to 1; how many old cuts; what is drawn on it                                                       |
| `ears`, `earSize`, `earPoint`, `filed`            | face                 | whether it has ears, how large and how pointed; filed teeth                                                              |
| `shut`, `gape`                                    | face                 | how far the lids are down, 0 to 1; how far the jaw is, in radians                                                        |
| `iris`, `white`, `pupil`, `gaze`, `radius`        | eye                  | `'round'`, `'slit'` or `'bar'`; radians aside and up; metres, in a face as large as it has them                          |
| `cut`, `beardCut`, `moustacheCut`, `fade`         | face, hair and beard | a name (`CUTS`, `BEARDS` in `hair-cuts.js`), a row of your own, or `'none'`; not said, one that goes with the years      |
| `hairColour`, `beardColour`, `browColour`, `grey` | face, hair and beard | the face takes them for its brows and the skin under its hair                                                            |
| `length`, `beardLength`, `volume`, `brow`         | face, hair and beard | times the cut's own                                                                                                      |

A face gives back `eyes` and `ears` (two each, its own right first), `mouth`, `brow`, `crown`, `scalp`, `jaw` and `neck`; an eye gives back `gaze`. A hat stands on `face.crown`. A head stands on the foot of its neck, faces +z and has y up.

## Glasses

`glasses` (`geometry/people/glasses-part.js`) stands on `head.bridge`, which tells it where the ears are and where the skull behind them runs (`hook`). `wearGlasses` (`rendering/people/glasses.js`) puts a pair with tinted lenses on a person and fits it to their nose and ears:

```js
import { createPerson } from 'roamwright/rendering/people/person.js';
import { wearGlasses } from 'roamwright/rendering/people/glasses.js';

const reader = createPerson({ age: 60 });
wearGlasses(reader, { lens: [0.046, 0.046], square: 0, rim: 0.0012, frame: 0xb8a878 }); // round, of wire
```

## A person near by and from afar

A person of `createPerson` is one of a kind: hair by hair near by, with fewer and broader locks the farther off they are. Tell `update` where the eye is, and from 27 metres they go over to a plain body in the same clothes, whose hair, beard and brows keep their outlines; within 24 metres they come back. What hangs on them stays.

```js
import * as THREE from 'three';
import { createPerson } from 'roamwright/rendering/people/person.js';

const guest = createPerson({ person: { hair: { cut: 'short', beard: 'broad' } } });
onFrame(seconds => guest.update(seconds, new THREE.Vector3(0, 1.7, 30)));
```

## What they keep to

- Any hair, or none, fits any face: the skin of the skull goes on under it.
- The same words give the same head at every level of detail. `detail` 0 has 38,000 to 70,000 triangles by its hair, 1 about 3,500 and 2 about 1,000: take 0 only for a head seen from arm's length.
- They are painted shapes in your builder. A hundred in one builder are one draw, and a colour costs nothing.
- On a skeleton `bone` moves the skull, and `face: { bones: { jaw, neck, chest, lid, brow, corner, eye } }` names those it has besides (`test/head-part.test.js`).

The scenes example shows four of them on a bench: its view "Heads & feet".
