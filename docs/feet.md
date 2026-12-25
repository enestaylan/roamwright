# Feet and legs

A bare foot is a part of its own, with its toes and their nails, up to where the shin begins. A statue, a giant or a people of your own takes it in any skin, size, age and build. The engine's people have the same foot at the end of each bare leg.

## At which level you use it

| You have                                     | You do                                                                                                     |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| people of the engine (`createFigureBuilder`) | `barefoot: true` in the look, with `legs: 'bare'` for bare legs too: the feet go with their skin and build |
| a thing, a statue or a doll with a foot      | `foot(into, options)` (`geometry/people/foot-part.js`)                                                     |
| a doll or a statue with a bare leg           | `leg` (`geometry/people/leg-part.js`), and the foot on its `ankle`                                         |
| a leg of your own                            | the same, told the leg's end: `foot(into, { at, fits: { wide, deep } })`                                   |

## The smallest call

With nothing passed it is a grown man's right foot, hung from its ankle at the origin. To stand it on the ground, lift it by the height of its `sole`:

```js
import { Matrix4 } from 'three';
import { GeometryBuilder } from 'roamwright';
import { foot } from 'roamwright/geometry/people/foot-part.js';

const into = new GeometryBuilder();
const { sole } = foot(into, { skin: 0x3f6fae, side: 'left', toes: 4 }); // blue, four toes
foot(into, { size: 6, at: new Matrix4().makeTranslation(1, -6 * sole.at.elements[13], 0) }); // a giant's, on the ground
```

## What it takes

| Word                          | Notes                                                                                              |
| ----------------------------- | -------------------------------------------------------------------------------------------------- |
| `skin`, `nail`                | `0xrrggbb`; the nails are worked out from the skin unless said                                     |
| `size`, `age`, `build`, `fem` | times a grown one's; years; without a `size` it is as large as it is at that age                   |
| `side`                        | `'right'` or `'left'`                                                                              |
| `toes`                        | two to six                                                                                         |
| `bend`                        | how far the toes are lifted, in radians: a foot pushing off the ground                             |
| `bone`, `shin`, `ball`        | on a skeleton: the bones of the foot, of the leg above it and of the toes                          |
| `fits`                        | the leg it ends: `{ wide, deep }` in metres, or its form as `round`; without it the shin is closed |

It gives back `ankle`, `sole`, `heel`, `instep` and `toes` (a list, the great one first).

## What it keeps to

- It takes on the form of the leg's end at the ankle, so that no step shows between the two, whatever their build (`test/foot-part.test.js`).
- It is one skin without holes between the toes, at every level of `detail`: about 5,600, 1,150 and 240 triangles. Only the finest has nails.
- It is a painted shape in your builder, and a colour costs nothing.

## A leg

`leg` is the leg of the same sculpted body, from the hip to the ankle. The foot stands on its `ankle` and takes on its form there, so the two are one skin:

```js
import { GeometryBuilder } from 'roamwright';
import { assemble } from 'roamwright/geometry/builder/assemble.js';
import { foot } from 'roamwright/geometry/people/foot-part.js';
import { leg } from 'roamwright/geometry/people/leg-part.js';

const into = new GeometryBuilder();
assemble(into, { leg: { part: leg, bend: 0.4 }, foot: { part: foot, on: 'leg.ankle' } }, { skin: 0x3f6fae });
```

It hangs from its hip along +z, its front up. `long` is how far it is from the hip to the knee and from there to the ankle; `bend` how far the knee is bent, in radians; `build`, `muscle`, `gaunt` and `fem` make it thicker or thinner. On a skeleton, `bone` moves the thigh, `shin` the shin and `hips` what the thigh grows out of. It gives back `hip`, `knee` and `ankle`.

What it is not: it wears nothing, and its end at the hip is only closed, not shaped, so it is meant to stand inside a body or a garment.
