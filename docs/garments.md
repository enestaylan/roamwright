# Clothes

A garment is a part of its own, and so are a belt and what hangs on it. A tailor's stand, a scarecrow, a statue or a body of your own takes them as they are, for any build and size. The engine's people wear the same garments, cut and hung the same way.

## At which level you use it

| You have                                        | You do                                                                                                                  |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| people of the engine (`createFigureBuilder`)    | `garb: 'tunic'` in the look, or `wears`, a list of what they put on, the innermost first                                |
| a garment of your own, for them and for a stand | `defineKind('garment', name, row)`; `defineKind('garb', name, look => wears)` for what somebody wears together          |
| one garment with nobody in it                   | `garment(into, options)` (`geometry/people/garment-part.js`)                                                            |
| all that somebody would wear, without them      | `clothes(into, { wears })`, in the same file                                                                            |
| a belt, a pouch, a satchel                      | `belt` and `beltWith` (`geometry/people/belt-part.js`), `pouch` and `satchel` (`geometry/people/bag-parts.js`)          |
| a body of your own on your own bones            | the same parts, told the bones: `bone` moves the trunk, and `bones` names `arms`, `fores`, `hands`, `thighs`, `shins` … |

## The smallest call

With nothing passed it is a man's belted tunic. It stands as he would, its feet at the origin, facing +z:

```js
import { GeometryBuilder } from 'roamwright';
import { clothes, garment } from 'roamwright/geometry/people/garment-part.js';

const into = new GeometryBuilder();
garment(into);
garment(into, { cut: 'coat', colour: 0x3f6fae, hem: 0.3, buttons: 0xc9a13b });
garment(into, { cut: 'robe', fem: true, belly: 0.1, size: 3 }); // a stout giantess's
clothes(into, { wears: [{ cut: 'hose', colour: 0x2a2622 }, { cut: 'tunic', colour: 0x7a4a2a, sleeve: 0 }] });
const worn = into.build();
```

A whole is a recipe. A belt goes round all that is worn at the `waist`; hands, feet and a head stand where the clothes end; what is said once goes to each part that knows the word:

```js
import { GeometryBuilder } from 'roamwright';
import { assemble } from 'roamwright/geometry/builder/assemble.js';
import { pouch } from 'roamwright/geometry/people/bag-parts.js';
import { belt } from 'roamwright/geometry/people/belt-part.js';
import { face } from 'roamwright/geometry/people/face-part.js';
import { clothes } from 'roamwright/geometry/people/garment-part.js';
import { hand } from 'roamwright/geometry/people/hand-part.js';
import { HEAD_PARTS } from 'roamwright/geometry/people/head-part.js';
import { buildTool } from 'roamwright/geometry/props/build-tool.js';

const DOLL = {
  clothes: { part: clothes },
  belt: { part: belt, on: 'clothes.waist', hooks: [-0.7] },
  pouch: { part: pouch, on: 'belt.hooks' },
  ...HEAD_PARTS,
  face: { part: face, on: 'clothes.neck' },
  right: { part: hand, on: 'clothes.rightWrist', side: 'right' },
  left: { part: hand, on: 'clothes.leftWrist', side: 'left' },
};
const into = new GeometryBuilder();
const doll = assemble(into, DOLL, { skin: 0x3f6fae, size: 1.3, pouch: { colour: 0x7a4a2a } });
buildTool(into, 'hammer', { at: doll.belt.leftHung.at });
```

## Clothes of today

`todaysGarments()` (`geometry/people/wardrobe-today.js`) are kinds of garment cut as they are now; `sewnClothes()` draws their weave, seams and creases near by. A shirt is one kind with many forms:

```js
import { todaysGarments } from 'roamwright/geometry/people/wardrobe-today.js';
import { sewnClothes } from 'roamwright/rendering/materials/sewn-clothes.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const shirt = { cut: 'buttoned shirt', colour: 0xe9ebee, hem: 0.8, curved: 0.05, lined: 0.3, pocket: true, cuffs: true };
const guest = createPerson({ wears: [{ cut: 'jeans', colour: 0x2f3d55 }, shirt] }, { kinds: todaysGarments(), material: sewnClothes() });
```

`curved` gives it round tails, `lined` draws its inner side so far above the hem, `ironed` leaves it only the long soft folds a body makes and those of wearing it (from the armpit over the breast, at the elbow, above the cuff, the slack over the belt), `cuffs` buttons its cuffs, `pocket` sews one on its breast, `open` says how far it is undone, and `collar` how its collar lies (`addFoldedCollar`; `sharp` gives it two straight pointed ends, `clear` keeps it so far over cloth that rises under it, as a `crisp` open shirt's does by itself). `lap` lays the strip of its buttonholes over the other side, as wide as it says, and `crisp` keeps the edges of an open one straight, as a pressed strip does; without them it opens in the middle and gapes softly. `armhole` says where a sleeve is sewn on: 0.5 at the arm's joint, 0.8 at the shoulder's end. Trousers with `taut` near 1 hang straight to the hem, `heel` leads them out over the heel of a shoe, and `breaks` near 1 gives them the fold that cloth a little longer than the leg lies in over the shoe.

Somebody between eighteen and twenty-five who is seen from near by is told by what is their own alone; `youngToday` (`geometry/people/young-today.js`) lays what the young share under it: soft cheeks, clear skin, hair that grows low at the brow, fingers that bend.

```js
import { shoes, wear } from 'roamwright/geometry/people/looks-today.js';
import { todaysPeople, youngToday } from 'roamwright/geometry/people/young-today.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const wears = [shoes('sneaker', 0xd9d8d2), wear('jeans', 0x5f7896), wear('jersey', 0x7d2f34)],
  student = createPerson(youngToday({ seed: 31, fem: true, tall: 1.68, age: 21, hairStyle: 'wavy', wears }), todaysPeople());
```

Shoes are one kind too, by their `kind` (`geometry/people/shoes-today.js`): `runner` is a low cloth shoe on a pale sole, with crossed laces of their own.

A folded collar goes round the one under it: a jacket's lies over a shirt's points and lets none of them through, whatever the body (`roundLaid`, `geometry/people/lies-over.js`).

A tie closes the collar it is worn with: its knot sits in the gap between the two points, and its blade lies on the shirt, behind the lapels of a jacket (`geometry/people/scarves-today.js`). For a stiff collar the tie can specify its rise above the bare neck (`up`) and inset from the fold (`within`), in metres. The webbing of a pack is drawn taut over the clothes from the shoulder to under the arm, close to the body, so that the forearm of a hand that holds it is free of it (`geometry/people/bags-today.js`).

A watch, a bracelet and rings are `armBands` and `fingerRings` in the look (`geometry/people/worn-bands.js`).

## A pendant on a chain

`pendant` in a look hangs one round the neck, on the skin under whatever collar there is (`geometry/people/neck-chain.js`):

```js
import { createPerson } from 'roamwright/rendering/people/person.js';
import { todaysGarments } from 'roamwright/geometry/people/wardrobe-today.js';
import { sewnClothes } from 'roamwright/rendering/materials/sewn-clothes.js';

const open = [[1.47, 0.036], [1.39, 0.002], [1.38, -0.01]]; // how far a shirt is undone: heights, and half the gap there
createPerson(
  { wears: [{ cut: 'buttoned shirt', open }], pendant: { form: 'eagle', falls: 0.01, dark: 0.9, chain: { thick: 0.0015 } } },
  { kinds: todaysGarments(), material: sewnClothes() },
);
```

`form` is one of `PENDANT_FORMS` (`'eagle'`, `'leaf'`, `'sun'`, `'drop'`, `'disc'`), `high` and `deep` its size in metres, `falls` how far under the pit of the throat it hangs, `metal` its colour and `dark` how far its grooves have tarnished. With `sewnClothes` the metal mirrors the sky on its ridges. For a form of your own give `strokes`: lines that swell and thin and stand up round, or are `cut` in (`geometry/shapes/drawn-relief.js`). The same `pendant` lies on a table or hangs on a hook by itself (`geometry/people/pendant-part.js`).

## A garment of your own

A garment is most often one of the engine's with other numbers. This herald's tabard is a tunic with no sleeves that hangs to the knee. It is told once, and then worn by anybody:

```js
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { GARMENTS } from 'roamwright/geometry/people/garment-kinds.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('garment', 'tabard', { ...GARMENTS.tunic, title: 'Tabard', usual: { hem: 0.36, sleeve: 0, cuffs: false } });
defineKind('garb', 'herald', look => [{ cut: 'hose', colour: 0x2a2622 }, { cut: 'tabard', colour: look.c1 }]);

const herald = createFigureBuilder().buildBody({ person: {}, garb: 'herald', c1: 0x884422 }, 5, 0);
```

What no number says is a `cut` of your own: a function from its numbers to a pattern, as `geometry/people/wardrobe.js` has them. A worker that builds people is told of the same kinds as the page.

**The dress of a people**, used by many looks, is `tailor` (`geometry/people/tailor.js`): a table of cuts under the names they have there, each then called with its colour. A sash (`cut: 'sash'`, cloth in several turns, its `end` hanging) lies close only where the cloth under it is drawn in as broadly: give the robe or tunic `belted` the breadth of the sash. An outer coat follows the winding across the folds. Set the sash’s `end` to 0 to tuck it in.

## What they take

| Word                                                            | Of               | Notes                                                                                                                   |
| --------------------------------------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `cut`                                                           | garment          | `shirt`, `tunic`, `robe`, `coat`, `waistcoat`, `hose`, `boots`, `kilt`, `cloak`, `cape`, `jack`, `hauberk`, `cuirass` … |
| `colour`, `cloth`, `aged`                                       | garment          | `0xrrggbb`; what it is made of, a name of `KIND` (`geometry/bodies/garment-tags.js`); 0 new to 1 worn                   |
| `hem`, `sleeve`, `drop`, `collar`                               | garment          | metres on a body 1.8 m tall: the height it ends at, how far down the arm, how deep at the neck, how high it stands      |
| `wide`, `flare`, `arms`, `ragged`, `belted`, `cuffs`            | garment          | times the body's girth; 0 to 1; yes, no or how broadly, metres; yes or no                                               |
| `buttons`, `studs`, `clasp`                                     | garment          | their colour                                                                                                            |
| `numbers`                                                       | garment          | any other number its cut knows                                                                                          |
| `wears`                                                         | clothes          | a list of the same words, `belt`, `sash` and `baldric` among the cuts                                                   |
| `size`                                                          | all of them      | times a grown one's                                                                                                     |
| `fem`, `build`, `belly`, `gaunt`, `proportions`                 | garment, clothes | for whom it is cut                                                                                                      |
| `lined`                                                         | garment, clothes | `false` where a body is in it, and nobody sees its inner side                                                           |
| `kinds`                                                         | garment, clothes | a list of kinds that is not the page's: `todaysGarments()` (`wardrobe-today.js`) has jeans, a suit, a dress …           |
| `wide`, `thick`, `buckle`, `tongue`, `charms`, `hooks`, `clear` | belt             | metres and colours; `hooks` are places round it for things of yours, radians from the front                             |
| `broad`, `deep`                                                 | belt             | what it goes round, where that is no clothes of the engine's                                                            |
| `form`, `drop`, `flap`, `button`, `stuff`                       | pouch            | metres across, up and deep; how far under the belt it hangs; colours; what it is made of                                |
| `clear`                                                         | satchel          | how far out from the belt it hangs, past skirts                                                                         |

Clothes give back `neck`, `waist`, `rightShoulder`, `leftShoulder`, `rightWrist`, `leftWrist`, `rightAnkle` and `leftAnkle`: the wearer's own right is at x < 0. An `arm` in a sleeve stands at a shoulder and is bent 0.24. A belt gives back `front`, `back`, `left`, `right`, `hooks`, and `leftHung` and `rightHung`, which go down.

## What they keep to

- On a skeleton it is the very cloth the engine's people wear, point for point (`test/garment-part.test.js`).
- The first of a cut takes up to a second or two, for its cloth is let fall and settles; the same cut again takes some milliseconds, whatever its colour, and whoever it is for. Build them in a worker where a page is running, or make them ahead (`geometry/people/clothes-ahead.js`).
- They are painted shapes in your builder. A tunic with its lining has about 20,000 triangles, and all that somebody wears about 32,000; `detail` 1 has a third of that and 2 a tenth.
- Gloves are a colour of the hands that wear them, and nothing by themselves.
- A leg between a short trouser and a boot is not a part yet: let trousers come down to the foot.
