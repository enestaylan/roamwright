# The neck

A person's head stands on a neck that turns, nods and tilts as a real one does. It is one skin from the skull to the back, on near bodies, plainer ones farther off and the people of a crowd, and it needs nothing from you: whoever poses a figure turns its head, and the neck goes half as far.

## At which level you use it

| You have                                                 | You do                                                                                                                                                   |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a person of the engine (`createFigureBuilder`, a crowd)  | nothing. Turn `figure.head`; `bones[NECK]` follows by itself                                                                                             |
| a person whose neck should be long, short, thick or bent | name it in the look's `proportions`: `neckLong`, `neck` (its girth) and `neckLean`, each 1 for a middling person                                         |
| a body of your own on your own bones                     | hang a `NeckBone` (`motion/bodies/neck-turn.js`) beside the head's bone, and share the skin's weights by `neckFollow` (`geometry/people/neck-follow.js`) |
| a body whose bones are matrices in an array or a texture | `neckBetween(chest, head, out)` writes the neck's                                                                                                        |

## The smallest call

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
- The turn begins under the skull and the jaw and ends at the seventh vertebra and the collarbones, so the muscle from behind the ear to the pit of the throat runs slantwise in a turned neck.
- A thick neck is thick at its sides. Its depth hardly grows, and a starved body keeps the depth of its nape: both carry the same head on the same bones.
- `test/neck.test.js` holds every build to it: no lump over 2.5 mm down the nape at rest, a breadth within what is measured on real people, and no neck wrung thin by a turn of 70 degrees.

The scenes example shows two people whose heads are turned, from close by: its view "Hair & necks".
