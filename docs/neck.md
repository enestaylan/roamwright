# The neck

A person's head stands on a neck that turns, nods and tilts as a real one does. It is one skin from the skull to the back, on near bodies, plainer ones farther off and the people of a crowd, and it needs nothing from you: whoever poses a figure turns its head, and the neck goes half as far.

![Twelve necks from behind, from the side and from the front: a man, a slight woman, an old man, a stout man, a child and a strong man; then one thing changed at a time: slight, corded, fat, with strong slopes, long, and leaning forward](https://raw.githubusercontent.com/enestaylan/roamwright/main/docs/necks.jpg)

## At which level you use it

| You have                                                       | You do                                                                                                                                                   |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a person of the engine (`createPerson`, `createFigureBuilder`) | nothing: it goes by their sex, age, build and face. Turn `figure.head`; `bones[NECK]` follows by itself                                                  |
| a crowd                                                        | nothing: the plainer bodies have the same neck in fewer triangles                                                                                        |
| a person whose neck should be long, short, thick or bent       | name it in the look's `proportions`: `neckLong`, `neck` (its girth) and `neckLean`, each 1 for a middling person                                         |
| a neck of which you want to say more                           | name its numbers in the look's `neck`, below; each you leave out stays the person's own                                                                  |
| a people with necks of their own                               | the same words in the people's row ([Make a new people](make-a-new-people.md))                                                                           |
| a neck no numbers tell of                                      | `neck: { own: (parts, numbers) => parts }`: change, leave out or add parts of the sculpture                                                              |
| a creature sculpted by you (`createCreatureField`)             | `neckParts(numbers)` (`geometry/people/neck-form.js`) gives the parts                                                                                    |
| a body of your own on your own bones                           | hang a `NeckBone` (`motion/bodies/neck-turn.js`) beside the head's bone, and share the skin's weights by `neckFollow` (`geometry/people/neck-follow.js`) |
| a body whose bones are matrices in an array or a texture       | `neckBetween(chest, head, out)` writes the neck's                                                                                                        |

## The smallest call

A grown man's, a woman's, a child's and an old man's, with nothing said of their necks:

```js
import { createPerson } from 'roamwright/rendering/people/person.js';

const family = [{}, { fem: true }, { age: 6 }, { age: 74 }].map(words => createPerson(words));
```

And one of which much is said, a wrestler with a corded neck, his head sunk between his shoulders:

```js
import { createPerson } from 'roamwright/rendering/people/person.js';

const wrestler = createPerson({
  w: 1.15,
  proportions: { neckLong: 0.85, neckLean: 1.3, slope: 1.3 },
  neck: { breadth: 1.12, depth: 1.08, muscle: 1.9, bands: 1.7, apple: 1.3, nape: 1.4, hollow: 0.6, vertebra: 1.2, creases: 0.5 },
});
```

## What it takes

The numbers of a look's `neck`. A middling man's is 1 where nothing else is said, and what a person's own is without them follows from the words in the last column.

| Number     | Range      | A man's | A woman's | What it is                                                                                        | Goes by itself with                                                   |
| ---------- | ---------- | ------- | --------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `breadth`  | 0.6 to 1.5 | 1       | 0.87      | how broad the column is                                                                           | `w`, `proportions.neck`, the size of the head, `neckW` of a face      |
| `depth`    | 0.7 to 1.4 | 1       | 0.9       | how deep it is from throat to nape                                                                | the breadth, by half                                                  |
| `muscle`   | 0 to 2.4   | 1       | 0.5       | the bulk of the bands, the cords of the nape and the slopes                                       | `w`, `proportions.muscle` and `neck`; less in the old and the starved |
| `slope`    | 0.7 to 1.7 | 1       | 1         | how far out the slopes to the shoulders are filled                                                | `proportions.slope`                                                   |
| `fat`      | 0 to 1.4   | 0       | 0.05      | a second chin, and the roll of a full nape                                                        | `belly`, `fat` of a face                                              |
| `bands`    | 0 to 2.2   | 1       | 0.8       | how sharply the two bands from behind the ears to the pit of the throat stand out                 | `age`, `gaunt`                                                        |
| `apple`    | 0 to 2     | 1       | 0         | how far the voice box stands out                                                                  | `larynx` of a face, `gaunt`; none in a child                          |
| `nape`     | 0 to 1.6   | 1       | 0.7       | how deep the furrow down the nape is                                                              | less in a child                                                       |
| `hollow`   | 0 to 2     | 1       | 1         | the hollows over the collarbones and the pit of the throat                                        | `gaunt`; filled by a `belly`                                          |
| `vertebra` | 0 to 2.2   | 1       | 0.8       | how far the seventh vertebra stands out at the nape's foot                                        | `age`, `gaunt`                                                        |
| `creases`  | 0 to 1     | 0.3     | 0.25      | the folds round it                                                                                | `age`; none in a child                                                |
| `own`      | a function | none    | none      | `(parts, numbers) => parts`: a form of your own; it stays on the page, a worker cannot be sent it |                                                                       |

Its length and its lean are where the head stands, so they are said with the rest of the body in `proportions`:

| Word       | Range       | Middling | What it is                                                                        |
| ---------- | ----------- | -------- | --------------------------------------------------------------------------------- |
| `neckLong` | 0.6 to 1.5  | 1        | how long it is from the skull to the seventh vertebra                             |
| `neckLean` | 0 to 1.9    | 1        | how far it leans forward: 1 is twenty degrees, 0 upright, more an old one's stoop |
| `neck`     | 0.75 to 1.5 | 1        | its girth in one word: the breadth, with half of it in the depth and the muscles  |

A neck told to be ever stouter grows ever less by it, so that none is as broad as its head.

## A scholar and a dancer

An old scholar who stoops, and a dancer who holds herself upright:

```js
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';

const people = createFigureBuilder();
const scholar = { person: {}, garb: 'robe', age: 0.9, proportions: { neckLean: 1.7 } },
  dancer = { person: {}, fem: 1, garb: 'gown', proportions: { neckLong: 1.25, neckLean: 0.5, neck: 0.92 } };
const bodies = [scholar, dancer].map(look => people.buildBody(look, 5, 0));
```

`createFigureAssembler` (`rendering/people/figure-skeleton.js`) sets the head where the neck carries it. Longer, shorter and leaning necks are the same mesh: its skin is drawn out between the head and the chest as it is when the neck bends, so they cost nothing.

On bones of your own, in a rig bound in the engine's units (a figure 1.8 m tall):

```js
import * as THREE from 'three';
import { CHEST_AT, HEAD_JOINT } from 'roamwright/geometry/bodies/figure-bones.js';
import { NeckBone } from 'roamwright/motion/bodies/neck-turn.js';

const chest = new THREE.Bone(),
  head = new THREE.Bone(),
  neck = new NeckBone(head);
chest.position.y = CHEST_AT;
head.position.set(0, HEAD_JOINT[1] - CHEST_AT, HEAD_JOINT[2]);
chest.add(head, neck);
head.rotation.y = 1.2; // the head looks over the shoulder, and the neck goes half the way
chest.updateMatrixWorld(true);
```

## What it keeps to

- The neck turns about its own middle, which lies behind the middle of the skull. A head turned on a line through its own middle swings the nape out to the side as a lump.
- Beside the breadth of the head over the ears it is about 0.63 of it in a woman, 0.65 in a man and 0.7 to 0.8 in a very strong one, and nowhere below the ears does it swell: from its narrowest place it opens in a long hollow curve into the shoulders.
- A bowed head draws the skin of the nape straight from the skull to the shoulders. The middle of the neck goes forward for it, where bones alone would leave a hump behind the collar.
- The turn begins under the skull and the jaw and ends at the seventh vertebra and the collarbones, so the muscle from behind the ear to the pit of the throat runs slantwise in a turned neck.
- A thick neck is thick at its sides. Its depth hardly grows, and a starved body keeps the depth of its nape: both carry the same head on the same bones.
- What is worn round it (a collar, a chain, a bandage) is laid on its own skin, and turns with it.
- The head keeps light off it. The slopes at its foot look up, so without that they take the sky, the lamps and the sun as if nothing stood over them, and a face beside them looks darker than its own neck. `rendering/materials/under-head.js` takes the head for two balls, the skull and the jaw, and asks how far they stand in the way; it goes by the head's bone, so nobody has to say anything. The plain head of a crowd has that shade in the colour of its neck (`geometry/people/far-face.js`), so nothing changes as the near head takes its place.
- `test/neck.test.js` holds every build, age and sex to it, with strong, small-headed and large-headed ones among them: the outline from behind and from the side at every height against the head's own breadth and depth, no lump down the nape, and no swelling or wringing in a turn of 70 degrees, a nod, a look upward or a tilt.

The scenes example shows two people whose heads are turned, from close by: its view "Hair & necks".
