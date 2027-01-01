---
title: geometry/people, s-z
---

# geometry/people, s-z

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/people/` whose name begins with s to z, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A bracelet, a bound sleeve or a ring on somebody

`bandRound` of `geometry/people/worn-bands.js` ([Parts](part.md)). Bands round a limb as it is, clothed or bare: bracelets, bindings on a sleeve, rings on fingers. Each is measured on the points of what it goes round, so it lies on any body, sleeve or hand, and it bends with them.

```js
import { bandRound } from 'roamwright/geometry/people/worn-bands.js';

// points of a limb a metre long and eight centimetres thick, each with how far down it lies and the bones it follows
const points = Array.from({ length: 900 }, (_, i) => ({ at: [0.04 * Math.cos(i), 1 - i / 900, 0.04 * Math.sin(i)], bones: [0, 1], down: i / 900 }));
bandRound(into, points, { down: 0.6, wide: 0.012, thick: 0.002, colour: { color: 0xcecabd, of: 'plate' } });
```

**Gives back:** False where there was nothing to put it round.

## A crowd of the undead, mourners or pilgrims in shrouds that reach out for one

`shroudedFigure` of `geometry/people/shrouded-figure.js` ([Parts](part.md)). One of the risen dead, a mourner, a leper or a ghost in a torn shroud: stooped under its hood, its bare skull lifted, its arms held out for what goes by. It stands still, so that a crowd of hundreds is a few of them drawn as copies.

```js
import { GeometryBuilder } from 'roamwright';
import { shroudedFigure } from 'roamwright/geometry/people/shrouded-figure.js';

shroudedFigure(new GeometryBuilder(), { high: 1.7, reach: 0.9, stoop: 0.5, cloth: 0x5b544c });
```

## A hand cut off, lying about or thrown

`severedHand` of `geometry/people/severed-hand.js` ([Parts](part.md)). A hand cut off, for a scene that shows one lying about or thrown: a part, its grip at the origin.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { severedHand } from 'roamwright/geometry/people/severed-hand.js';

const into = new GeometryBuilder();
severedHand(into, { skin: 0x8a5a3c });
```

## A person who sits in a vehicle, seen through its windows

`seatPerson` of `geometry/people/seated-person.js` ([Wholes](whole.md)). People of today as they sit: a figure of the crowd (`crowd-today.js`) bent into a seat once and for all, its hands on a steering wheel or in its lap, with its clothes, skin and hair dyed. A still thing of a few thousand triangles, for who sits in a vehicle and is seen through its windows. Worker-safe.

```js
import { seatPerson } from 'roamwright/geometry/people/seated-person.js';

const driver = seatPerson(0, { hands: [0.46, 0.34] });
driver.position; // metres from the hip joints, facing +z
```

**Gives back:** A figure facing +z with its hip joints at the origin, metres; its colours are linear.

## A prisoner's irons, or some of them

`shackles` of `geometry/people/shackles.js` ([Parts](part.md)). The irons a prisoner wears: a strap round the waist, cuffs on wrists and ankles, and a press that holds the jaw shut.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { shackles } from 'roamwright/geometry/people/shackles.js';

const into = new GeometryBuilder();
shackles(into, { ankles: false, iron: 0x7a4a2c }); // on a person at rest
```

## A student or another young person of today who is seen from near by

`todaysPeople` of `geometry/people/young-today.js` ([Parts](part.md)). Somebody of today between eighteen and twenty-five who is seen from near by, told by what is their own: how tall they are, their face, hair and clothes. What the young share is laid under it: soft cheeks, clear skin, hair that grows low at the brow, fingers that bend.

```js
import { shoes, wear } from 'roamwright/geometry/people/looks-today.js';
import { todaysPeople, youngToday } from 'roamwright/geometry/people/young-today.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const words = youngToday({ seed: 31, fem: true, tall: 1.68, age: 21, hairStyle: 'wavy', wears: [shoes('sneaker', 0xd9d8d2), wear('jeans', 0x5f7896), wear('jersey', 0x7d2f34)] });
scene.add(createPerson(words, todaysPeople()).group);
```

**Gives back:** `kinds`, `kit`. **Shown by:** [bilkent/graduate-company.js](../../examples/bilkent/graduate-company.js).

## A torn banner on the spear somebody carries

`tornBanner` of `geometry/people/torn-banner.js` ([Parts](part.md)). A banner in the hand of whoever carries its pole, torn from the outer edge back: bands of cloth sewn one under the other, each ending where it gave way. Built onto a figure that is being made and holds a spear or a staff, from `worn` of `createFigureBuilder` (figure-body.js). A whole flag on a pole of its own is `flag` (geometry/props/hanging-parts.js).

```js
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { tornBanner } from 'roamwright/geometry/people/torn-banner.js';

const { buildBody } = createFigureBuilder({ worn: figure => figure.L.item && tornBanner(figure, { bands: [0x6b2a24, 0xb8a98a] }) });
const bearer = buildBody({ garb: 'leather', item: 'spear' }, 6, 0);
```

## A waiter with a tray, a street seller, a street musician, a police officer, a ticket seller or an angler among a town's people

`tradesOf` of `geometry/people/street-trades.js` ([Parts](part.md)). Those whose work is in the streets of today, as looks beside the everyday ones (looks-today.js): a waiter with a tray, sellers in their aprons' colours, a player with a long-necked lute, one in a cap and one in a scarf, anglers with their rods, police with belt and cap, and who sells tickets in red to those who pass. They are met only where a world puts them, by the part they have there: a seat whose `role` is `serve`, `sell`, `play`, `fish`, `guard` or `hawk`, or whose `look` names them (`createOpenWalkers`' `seats`).

```js
import { tradesOf } from 'roamwright/geometry/people/street-trades.js';

const trades = tradesOf('waiter', 'lute player'); // for `createStreetLife({ characters: trades, ... })`
const seats = [{ x: 4, z: 2, yaw: 0, role: 'serve' }, { x: 9, z: -3, yaw: 1.2, role: 'play' }];
const mine = { ...trades[1], name: 'my player', has: [['lute', 0x3a2a1c], ['cap', 0x7a2f2a]] }; // another player, by a row of one's own
```

**Gives back:** For `characters` of `createStreetLife` or `todaysCrowd`. **Shown by:** [istanbul-today/life.js](../../examples/istanbul-today/life.js), [times-square/crowd.js](../../examples/times-square/crowd.js).

## A wound where a blade or an arrow went in, on a body or a carcass

`wound` of `geometry/people/wound-part.js` ([Parts](part.md)). An open wound on somebody, or on a beast: torn flesh with a ragged rim, dark and wet at its middle, that stands a little proud of the skin round whatever made it. It lies on what it is worn on; blood soaked into cloth is `soakedStain` (geometry/props/worn-parts.js).

```js
import { GeometryBuilder } from 'roamwright';
import { wound } from 'roamwright/geometry/people/wound-part.js';

const into = new GeometryBuilder();
wound(into, { wide: 0.03 }); // where an arrow went in
wound(into, { wide: 0.02, high: 0.09, ragged: 0.4 }); // a cut
```

## An iron cap to put on and take off

`skullcap` of `geometry/people/skullcap.js` ([Parts](part.md)). An iron cap that is put on and taken off. It stands on its brim, where it meets the head.

```js
import { GeometryBuilder } from 'roamwright';
import { skullcap } from 'roamwright/geometry/people/skullcap.js';

skullcap(new GeometryBuilder(), { iron: 0x645f54 });
```

## One person of my own in clothes of today: shirts, trousers, jackets and coats, cut as I say

`todaysGarments` of `geometry/people/wardrobe-today.js` ([Parts](part.md)). The patterns clothes of today are cut by, as kinds of garment beside the engine's older ones (garment-kinds.js): cut straight from the breast to the hem where those are drawn in at the waist, close at the shoulder and the sleeve, closed by a collar at the neck, with their seams told to the material (sewn-lines.js). A look says what someone wears by their names and numbers.

```js
import { todaysGarments } from 'roamwright/geometry/people/wardrobe-today.js';
import { sewnClothes } from 'roamwright/rendering/materials/sewn-clothes.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const kinds = todaysGarments(),
  dressed = shirt => createPerson({ wears: [{ cut: 'trousers', colour: 0x18181b }, { cut: 'buttoned shirt', ...shirt }] }, { kinds, material: sewnClothes() });
dressed({ colour: 0xe9ebee, hem: 0.8, curved: 0.05, lined: 0.3, pocket: true, cuffs: true }); // loose, with round tails and buttoned cuffs
dressed({ colour: 0x35506e, hem: 0.99, wide: 0.98, open: false }); // tucked in and closed to the neck
dressed({ colour: 0xb4502c, sleeve: 0.24, arms: 1.4, open: [[1.47, 0.05], [1.3, 0.002], [1.29, -0.01]] }); // of short wide sleeves, open far down
```

**Shown by:** [bilkent/graduate.js](../../examples/bilkent/graduate.js), [bilkent/own-jobs.js](../../examples/bilkent/own-jobs.js).

**Made of:**

- `geometry/people/bags-today.js`: Bags worn on the body, laid on it once it is dressed: a small bag at the hip by a strap across the breast, a larger one at the side by another, a pack on the back by two.
- `geometry/people/cloth-under.js`: How high a garment stands along a line through it, for what is laid on it: a collar whose place is known from the points about it alone sinks into the cloth wherever that rises between them, and its edge looks torn.
- `geometry/people/collars.js`: What closes a garment of today at the neck, laid on it once it hangs: a rib or a rolled neck (folded-collar.js has those that fold, hood-down.js a hood).
- `geometry/people/folded-collar.js`: Collars that stand up round the neck, fold and fall: a shirt's with its two points, a zipped jacket's, and a coat's, which runs on past its notch into the lapels.
- `geometry/people/front-opening.js`: How a garment opens before: a gap that closes downward, in the middle or, as a shirt's does, under the strip its buttonholes are in.
- `geometry/people/hood-down.js`: A hood thrown back: a bag of cloth, open above, that hangs from the garment's neck down the upper back and lies about the neck in a soft roll.
- `geometry/people/laid-patch.js`: What is sewn on a jacket or comes out of it: a pocket's flap, its welt, a handkerchief folded into a breast pocket.
- `geometry/people/lies-over.js`: What is laid on a garment once that is made, a collar or a hood, holds off whatever is worn over it: a strap runs over it and not through.
- `geometry/people/neck-line.js`: Where a garment ends round the neck of whoever wears it, which every collar is sewn to.
- `geometry/people/shoes-today.js`: Shoes of today: an upper drawn over the foot from toe to heel, a sole with a wall and a tread that stand on the ground, and for a boot the shaft up the ankle.
- `geometry/people/trunk-girth.js`: How far it is round the trunk of each sex at every height, and round an arm all the way down it: what a cut that falls straight is measured by, for a body goes in at the waist and an arm at the elbow, and such cloth does not.

## One skinned body from two, or what of it goes with a bone

`shareOn` of `geometry/people/skinned-arrays.js` ([Matter and motion](matter.md)). Work on a skinned body's arrays (geometry/builder/builder.js, `parts`) once it is built: how much of a point follows some bones, and one body's points put after another's. Plain arithmetic, for the workers.

```js
import { HEAD } from 'roamwright/geometry/bodies/figure-bones.js';
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { appended, shareOn } from 'roamwright/geometry/people/skinned-arrays.js';

const { buildBody } = createFigureBuilder(),
  [rider, child] = [buildBody({ garb: 'tunic' }, 7, 2).parts, buildBody({ garb: 'tunic', child: true }, 8, 2).parts];
const both = appended(rider, child); // one mesh, whose last points are the child's
const onHead = shareOn(both, 0, new Set([HEAD])); // 0 to 1: how much of its first point goes with the head
```

## Paint, tattoos or a pattern on the skin of a body

`mixSkin` of `geometry/people/skin-paint.js` ([Parts](part.md)). Colour laid on the bare skin of a body that is built already: a paler front, the grain of bark, coils drawn round the arms, hands of another stuff. It goes into the colours of the points, so it costs a frame nothing, and it is as fine as the points are; what must be fine near by is a pattern of the skin's own material (skin-pattern-tags.js).

```js
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { frontShare, mixSkin } from 'roamwright/geometry/people/skin-paint.js';

const { buildBody } = createFigureBuilder({ finish: parts => mixSkin(parts, 0xd8c38e, frontShare({ breadth: 1 })) });
const swimmer = buildBody({ bare: 1, skin: 0x2f4a78 }, 3, 0);
```

## Scales, stripes or spots on somebody's skin, on the parts I choose

`applySkinPattern` of `geometry/people/skin-pattern-tags.js` ([Matter and motion](matter.md)). Vertex tag constants and helpers for procedural per-pixel skin patterns on figures.

```js
import { applySkinPattern } from 'roamwright/geometry/people/skin-pattern-tags.js';

const { parts } = buildBody({ garb: 'tunic', skin: 0x6f8f5a }, 3, 1);
applySkinPattern(parts, (x, y) => (y > 1.5 ? 1 : 0.4)); // strongest on the face
```

**Gives back:** Number of skin vertices tagged.

## Seams, hems, zips and buttons on clothes

`SEWN` of `geometry/people/sewn-lines.js` ([Parts](part.md)). Where a garment's seams and edges run, told to its material as numbers at each of its points: a stitch is a millimetre broad and the points of a cloth stand centimetres apart, so what is sewn is drawn between them by the light (rendering/materials/clothes-surface.js).

```js
import { SEWN } from 'roamwright/geometry/people/sewn-lines.js';

const { buttoned, zipped } = SEWN;
```

**In `SEWN`:** `buttoned`, `ribbed`, `zipped`, `jeans`, `lapped`, `pockets`, `striped`, `quilted`.

## The bodies of who is on a screen are built on a worker

`screenActorJobs` of `geometry/people/screen-actor-jobs.js` ([Wholes](whole.md)). The bodies of people who are filmed for screens (`rendering/people/screen-actors.js`), built on workers: one in the clothes of today takes some tenths of a second near by, which no page that is drawn has to spare.

```js
import { screenActorJobs } from 'roamwright/geometry/people/screen-actor-jobs.js';

// a world's worker: attachWorker({ port: self, jobs: { ...worldJobs(), ...screenActorJobs() } })
const [far, near] = screenActorJobs()['screen person']({ look: { person: {}, wears: [] }, seed: 3 });
```

**Gives back:** The job by name, for `attachWorker`: `'screen person'` gives the far body and the near one of `{ look, seed }`.

## The dress of a place or a time, used by many looks

`tailor` of `geometry/people/tailor.js` ([Parts](part.md)). The clothes of a people under their own names: each a garment of the engine or of the world's with the numbers it is always cut to there, so that a look names it with its colour alone.

```js
import { tailor } from 'roamwright/geometry/people/tailor.js';

const { gown, sash } = tailor({ gown: { cut: 'robe', hem: 0.16, belted: 0.1 }, sash: { cut: 'sash', wide: 0.1 } });
const looks = [{ name: 'townsman', does: ['walk'], wears: [gown(0x713229), sash(0xa9843c, { end: 0 })] }];
```

**Gives back:** For each a function that gives a row of a look's `wears`, in that colour, with numbers of its own in place of the usual ones. **Shown by:** [istanbul-1580/people.js](../../examples/istanbul-1580/people.js).

## The severed head of a person of my own

`severHead` of `geometry/people/severed-head.js` ([Wholes](whole.md)). The head of somebody of the cast, cut off: his own face, sculpted from his own look, its sockets empty or its eyes dull, and its hair as he wore it. A nameless one, for a heap or a spike, is `severedHead` of geometry/props/remains.js.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { severHead } from 'roamwright/geometry/people/severed-head.js';

const head = new GeometryBuilder();
severHead(head, { head: { preset: 'skull' }, skin: 0x6b4e35, hair: 0x7a5a3c }, { name: 'the hunter' });
// cut off a while ago, its eyes half open
severHead(new GeometryBuilder(), { skin: 0x8a7a70, hair: 0x2a2220 }, { name: 'the sailor', preset: 'long', eyes: 0x9a9a92, lips: 0x6a5550 });
```

## Inner parts that several share

- `geometry/people/scarf-wound.js`: A scarf wound twice round the neck of someone who is dressed: one long roll of gathered wool, its pleats running along it, the lower turn slack over the breast, and its ends falling from under the roll in pleats of their own to a fringe.
- `geometry/people/scarves-today.js`: Cloth tied about the neck and the head of someone who is dressed: a scarf wound round, a headscarf pinned under the chin, a tie.
- `geometry/people/size-at-age.js`: How large a part of a body is at an age beside a grown one's, from a few ages and what it measures at each.
- `geometry/people/soft-bag.js`: A bag of hide or canvas as a soft box, which the bags of today and a pouch at a belt are made of.
- `geometry/people/trinkets.js`: The small things somebody wears about them: charms, teeth, bones and beads strung at the neck and hung from a belt, and a kerchief pushed into a cuff.
- `geometry/people/wardrobe.js`: The patterns clothes are cut by (garment-sew.js): for each kind, what of the body's forms it covers, how much more cloth there is than body and where it is bound, from a few numbers a look gives.
- `geometry/people/worn-bones.js`: Builds what is made for the engine's figure on whatever bones the caller has, in any frame.
