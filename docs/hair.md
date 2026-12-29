# Hair

Hair is a part of its own: a cut, a beard, brows and lashes, grown as locks that lie along the head and are drawn as strands. The engine's people wear it already. You can also put it on any head you have.

## At which level you use it

| You have                                     | You do                                                                                                              |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| people of the engine (`createFigureBuilder`) | name it in the look: `hairStyle`, `hair` (the colour), `grey` (the share gone grey), `beard`                        |
| a crowd                                      | the same words in its looks; near by they are drawn as strands, farther off as a skin of the same colour            |
| a head of your own: a statue, a doll, a scan | `createHair({ head })` (`rendering/people/hair.js`): one mesh, grown for the shape it is given                      |
| a head made of the engine's parts            | `hair` and `beard` (`geometry/people/hair-part.js`), painted shapes in your builder; [Heads](heads.md)              |
| a cut no row has                             | give `cut` a row like those of `CUTS` (`geometry/people/hair-cuts.js`), or teach a world's people one by `hairCuts` |

## The smallest call

With nothing passed it is short brown hair on the engine's own head, in metres. Here it is grey-streaked and cropped, with a short beard:

```js
import { createHair } from 'roamwright/rendering/people/hair.js';

const hair = createHair({ cut: 'cropped', beardCut: 'short', hairColour: 0x7a4a34, grey: 0.25 });
scene.add(hair.mesh);
```

`createHair` and the parts of a head know the same words: `cut`, `beardCut`, `hairColour`, `beardColour`, `browColour`, `grey`, `length`, `beardLength`, `volume`, `brow`.

On a head of your own you say where its points are and where between the eyes lies. The head faces z, with y up; its measure is its own, so a giant's hair comes out as much the coarser:

```js
import * as THREE from 'three';
import { createHair } from 'roamwright/rendering/people/hair.js';

const ball = new THREE.SphereGeometry(0.2, 32, 24);
const hair = createHair({
  cut: 'short',
  brow: 0,
  lashes: false,
  head: { position: ball.attributes.position.array, index: ball.index.array, eyes: [0, 0.02, 0.19] },
});
hair.mesh.add(new THREE.Mesh(ball));
```

`hair.shadeScalp(colours, positions)` tints the skin of your head where hair stands on it, so that nothing bare shows between the locks; `hair.dispose()` lets it go.

## Long beards, moustaches and a barber's work

A short beard is hair of one length. A long one is known by its outline: `beardCut` `'broad'`, `'pointed'`, `'spade'` or `'chin'`, or a row with a `shape` of your own. `moustacheCut` is worn alone or over a beard.

```js
import { createHair } from 'roamwright/rendering/people/hair.js';

scene.add(createHair({ cut: 'short', beardCut: 'broad', moustacheCut: 'handlebar' }).mesh);
scene.add(createHair({ cut: 'none', beardCut: 'pointed', moustacheCut: 'thin' }).mesh);
scene.add(createHair({ cut: 'short', moustacheCut: 'walrus', fade: { from: 60, to: 5 } }).mesh);
```

| Word, in the `hair` of a person           | What it does                                                                                                                                                                                             |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `beard: { long, shape }`                  | how long it hangs (millimetres) and its outline: `cheek`, `jaw`, `narrow`, `round`, `forward`; `close` draws its end together, `trimmed` cuts its hairs to one length (`BeardShape`, `beard-outline.js`) |
| `moustache: { long, sweep, over, … }`     | how long, how far its ends turn up, how far it hangs over the lip, and with `covers` how far it is spread over the red of it (`Moustache`, `moustache.js`)                                               |
| `fade: { from, to, least, sides, over }`  | sides and nape clipped shorter from one height to another; `over` how much lower the top lies on the side it is combed to                                                                                |
| `combed`, `quiff`, `through`              | which side a parted cut goes to, how far it is brushed up off the brow, how long its locks run                                                                                                           |
| `hairline: { square, peak, edge }`        | how straight the front runs, where it lies, and over how many millimetres it reaches its full thickness                                                                                                  |
| `cut: { ...CUTS.short, feathered: true }` | its line runs out hair by hair into the skin, whose shade under it is told finer; every cut of `HAIR_TODAY` has it                                                                                       |
| `ribbon`                                  | how many locks are drawn as one: 3 or 4 for smooth thick hair or a long beard, at a fraction of the points; curls keep 1                                                                                 |

A groomed full beard with a tall moustache over it, in the look of a person:

```js
import { createPerson } from 'roamwright/rendering/people/person.js';

const beard = { parts: {}, long: 98, full: 14, shape: { jaw: 38, round: 2.7, narrow: 1, dense: 1.5, dry: 0.3, close: 1, trimmed: 0.85 } },
  moustache = { long: 66, wide: 1.4, sweep: -14, tips: 11, covers: 14, dense: 4, gathers: 0.86 };
createPerson({ person: { hair: { cut: 'combed', beard, moustache } } });
```

A long beard is dark from afar because it shades itself: a colour near black takes the light off its locks, and `0x2a2829` still reads as black.

## What it keeps to

- Cropped hair is one to three centimetres long, lies along the head as it grows, and covers the scalp: at least 96 of 100 places of it lie under a lock (`test/hair.test.js`).
- It keeps its own colour near by and farther off, by day and by lamp. Only the sky puts a sheen on it; a lamp in a room does not turn it white.
- Toward the brow, the temples, the ears and the nape it grows thinner hair by hair, never in a line.
- `grey` streaks locks through the head. A colour that is itself grey needs none.
- Without a `material` all hair shares one. Give your world's own, a `surfaceMaterial` of `person: 'strands'`, to have it lit as your people are.

The scenes example shows cropped and tied hair from close by: its view "Hair & necks".
