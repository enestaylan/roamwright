# Hands and arms

A hand and an arm are parts of their own. A statue, a puppet, a glove stand or a people of your own takes them as they are, in any skin, size, age and build. The engine's people have the same hand at the end of each arm.

## At which level you use it

| You have                                      | You do                                                                                                                                  |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| people of the engine (`createFigureBuilder`)  | nothing: their hands go with their skin, age and build. `fingers` in the look gives them two to six, and `proportions.hands` their size |
| a thing, a statue or a doll with a hand on it | `hand(into, options)` (`geometry/people/hand-part.js`)                                                                                  |
| an arm to go with it                          | `arm(into, options)` (`geometry/people/arm-part.js`); the hand stands on its `wrist`                                                    |
| a body of your own on your own bones          | the same two parts, told the bones: `bone`, `fore`, `palm`, `chest` and, for bending fingers, `first`                                   |

## The smallest call

For another hand on everybody of a people see [Make a new people](make-a-new-people.md). With nothing passed this is a grown man's right hand at rest. One word makes it another people's:

```js
import { GeometryBuilder } from 'roamwright';
import { hand } from 'roamwright/geometry/people/hand-part.js';

const into = new GeometryBuilder();
hand(into);
hand(into, { skin: 0x3f6fae, side: 'left', grip: 'spread' }); // blue
hand(into, { skin: 0x6f9a62, fingers: 5, age: 70, scars: 3 }); // green, old, scarred, with a finger more
const hands = into.build();
```

An arm and its hand are one recipe, so what is said once goes to both. A tool stands in the hand at `held`:

```js
import { GeometryBuilder } from 'roamwright';
import { assemble } from 'roamwright/geometry/builder/assemble.js';
import { arm } from 'roamwright/geometry/people/arm-part.js';
import { hand } from 'roamwright/geometry/people/hand-part.js';
import { buildTool } from 'roamwright/geometry/props/build-tool.js';

const ARM = { arm: { part: arm, bend: 1.2 }, hand: { part: hand, on: 'arm.wrist', grip: 0.0145 } };
const into = new GeometryBuilder();
const smith = assemble(into, ARM, { skin: 0x9c5b48, build: 1.2 });
buildTool(into, 'hammer', { at: smith.hand.held.at });
assemble(into, ARM, { size: 3, arm: { long: [0.5, 0.45] } }); // a giant's, with long bones
```

## What they take

| Word                          | Of the hand | Of the arm | Notes                                                                                                         |
| ----------------------------- | ----------- | ---------- | ------------------------------------------------------------------------------------------------------------- |
| `skin`                        | yes         | yes        | `0xrrggbb`; the palm, the nails and the scars are worked out from it, and `nail` names the nails' own         |
| `size`, `age`, `build`, `fem` | yes         | yes        | without a `size` it is as large as it is at that age                                                          |
| `side`                        | yes         | yes        | `'right'` or `'left'`                                                                                         |
| `grip`                        | yes         |            | `slack`, `open`, `flat`, `spread`, `point`, `tap`, `cradle`, `listen`, or half the thickness of what it holds |
| `fingers`, `joints`           | yes         |            | two to six beside the thumb, and how long their bones are                                                     |
| `scars`, `rings`              | yes         |            | how many, by `seed`; a colour for each finger from the first                                                  |
| `long`, `bend`                |             | yes        | metres from shoulder to elbow and from elbow to wrist; radians at the elbow                                   |
| `muscle`, `gaunt`             |             | yes        | 0 to 1                                                                                                        |

A hand gives back `wrist`, `palm`, `held`, `fingers` (a list) and `thumb`; an arm `shoulder`, `elbow` and `wrist`. Each is a place where a part of yours can stand.

## A thing in a hand

`holdInHand` (`rendering/people/held-in-hand.js`) puts a thing into either hand of a person, closes the fingers on it and keeps it as large as it is, whoever holds it: a `'cup'` to go, a `'telephone'`, or an object of your own.

```js
import { holdInHand } from 'roamwright/rendering/people/held-in-hand.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const drinker = createPerson({ seed: 2, grip: true }), // fingers that bend; `leftGrip` for the left hand
  coffee = holdInHand(drinker, 'cup', { lid: { color: 0xf2f0ea }, sleeve: { color: 0x2f5a46 } });
// coffee.dispose() takes it out again
```

Where the arms then go, to the lips and back, is said in [Movement](movement.md#people-who-stand-together-and-talk).

## What they keep to

- A hand on an arm's wrist takes on the arm's own form there, so that no step shows between the two, whatever their size and build (`test/arm-part.test.js`).
- Skin closes on what is held: at most 4 mm of a stick lies in the fingers, and it touches on six of its eight sides (`test/hand-part.test.js`).
- They are painted shapes in your builder. A hundred in one builder are one draw, and a colour costs nothing.
- `detail` 1 and 2 have fewer triangles for a hand or an arm farther off.
- A person's sleeves and bare arms are not made of this arm yet, but of the same sculpted form.
