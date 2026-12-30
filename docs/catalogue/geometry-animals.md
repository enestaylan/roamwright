---
title: geometry/animals
---

# geometry/animals

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/animals/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A ball, a cone or a rod for an eye, a hoof or a horn of a beast I build

`SHAPES` of `geometry/animals/animal-shapes.js` ([Matter and motion](matter.md)). The unit shapes an animal's small parts are laid with, made once for every beast on the page.

```js
import { SHAPES } from 'roamwright/geometry/animals/animal-shapes.js';
import { TRS } from 'roamwright/geometry/builder/primitives.js';

into.add(SHAPES.sph, [0.02, 0.015, 0.01], TRS(0, 0.4, 0.2, 0.04)); // an eye
```

## A bat, or a dragon no longer than a hand

`skinFlier` of `geometry/animals/skin-flier.js` ([Parts](part.md)). Small animals that fly on wings of skin: a bat, and a lizard winged like one. One long from snout to vent, head to +z, wings spread level at y = 0. The skin is stretched between an arm, a hand of long curved fingers, the flank and the hind leg, hanging in curved scallops between the fingertips with folds fanning from the elbow and a closed seam tucked into the shoulder. A form gives the bones of its right wing as [out, ahead] of the shoulder and how the wings beat (`wingsMotion`). A bat's proportions are estimated from photographs; the lizard's are its world's.

```js
import { skinFlier } from 'roamwright/geometry/animals/skin-flier.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';

const bat = geometryOf(skinFlier('bat'));
```

**Gives back:** Its arrays, for `geometryOf`.

## A bear skin or a fur over a bed, a bench or a floor

`peltGeometry` of `geometry/animals/pelt.js` ([Parts](part.md)). A beast's skin spread flat, its legs slit and lying out to either side: thick fur, darker along the back, short locks lying towards the rump. It hangs over the edges of what it lies on, and humps over those who sleep under it.

```js
import * as THREE from 'three';
import { peltGeometry } from 'roamwright/geometry/animals/pelt.js';

const pelt = new THREE.Mesh(peltGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
```

**Gives back:** The geometry, with its colours; it is seen from both sides.

## A beast that wears straps and weapons, or holds an axe

`strapTrunk` of `geometry/animals/beast-gear.js` ([Parts](part.md)). What a beast wears and bears, drawn into its own skin so that it goes with every breath and step: straps crossed over its trunk, blades hung on them, an axe with two blades in its hand. Each is told to `limbedSkins` in `dress`.

```js
import { hangBlades, strapTrunk } from 'roamwright/geometry/animals/beast-gear.js';
import { limbedAtOnce } from 'roamwright/geometry/animals/limbed-body.js';
import { PROWLER } from 'roamwright/geometry/animals/limbed-builds.js';

const straps = [{ along: 0.2, lean: 0.17 }, { along: 0.2, lean: -0.2, off: 0.024 }];
const skin = limbedAtOnce(PROWLER, {
  level: 1,
  dress(builder, body) {
    strapTrunk(builder, body, straps);
    hangBlades(builder, body, [{ strap: straps[0], round: 0.95, long: 0.42 }]);
  },
});
```

## A beast with swords for hands

`meldBlade` of `geometry/animals/saurian-gear.js` ([Parts](part.md)). Iron that has grown to a great reptile: a sword whose tang goes up inside its forearm. Told to `saurianWork` in `dress`, and drawn into the beast's own skin.

```js
import { saurianAtOnce } from 'roamwright/geometry/animals/saurian-body.js';
import { THEROPOD } from 'roamwright/geometry/animals/saurian-builds.js';
import { meldBlade } from 'roamwright/geometry/animals/saurian-gear.js';

const skin = saurianAtOnce(THEROPOD, { level: 1, dress: (builder, body) => ['L', 'R'].forEach(side => meldBlade(builder, body, side)) });
```

## A beast's coat with white socks, a dark back and patches, at any spot of it

`paintCoat` of `geometry/animals/coat-paint.js` ([Matter and motion](matter.md)). A coat painted from its shares (coat-shares.js): the colours of its parts, its white and its marks at a point of a beast. `COAT_PAINT` are its numbers, which the shader of a herd's beasts paints by too (rendering/materials/coat-marks.js), pixel by pixel; `paintCoat` is the same sum for a beast drawn alone, whose corners it colours once.

```js
import { COATS, coatBySeed } from 'roamwright/geometry/animals/coat-breeds.js';
import { paintCoat } from 'roamwright/geometry/animals/coat-paint.js';

const hair = [0.8, 0.8, 0.8]; // a share of its colour, as the skin has it at this point
paintCoat(hair, coatBySeed(COATS.ox, 7), [0.1, 0.9, 0.3, 0], [0, 0, 0]); // now the coat's own colour there
```

**Gives back:** How far within the white it is (`keepPatch`), -1 on a beast with none.

## A beetle or an ant on the ground, seen close to

`beetleBody` of `geometry/animals/insect-body.js` ([Parts](part.md)). Insects that go on foot, one body long: a dung beetle under its grooved wing cases and an ant with its elbowed feelers. Three legs step while the other three stand. Proportions are estimated from photographs.

```js
import { antBody, beetleBody } from 'roamwright/geometry/animals/insect-body.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';

const beetle = geometryOf(beetleBody()); // one long, its head to +z
const ant = geometryOf(antBody({ far: true }));
```

**Gives back:** Its arrays, for `geometryOf`.

## A body in rings, as a beetle, a centipede or a shrimp has it

`platedBody` of `geometry/animals/plated-body.js` ([Parts](part.md)). A body in rings, as an insect's hind body, a centipede or a prawn has: a row of plates along a path, each a shell of its own whose hinder rim stands over the root of the next, so that light and shadow fall between them and the body can bend.

```js
import { HIDE } from 'roamwright/geometry/animals/beast-coat.js';
import { HideBuilder } from 'roamwright/geometry/animals/hide-builder.js';
import { plateShade, platedBody } from 'roamwright/geometry/animals/plated-body.js';

const skin = new HideBuilder(),
  path = [[0, 0.1, 0.5, 0.05, 0.04, 0.03], [0, 0.12, 0, 0.12, 0.09, 0.06], [0, 0.1, -0.5, 0.04, 0.03, 0.02]];
platedBody(skin, path, { plates: 9, color: (plate, a, t) => [0.1 * plateShade(t), 0.05, 0.03], hide: (plate, a, t) => [t, a, HIDE.chitin, 0.3] });
```

**Gives back:** Where each plate begins, a station of the path, and its share of the path.

## A breed of horse, dog or bird told as what differs from one that is there

`breedKind` of `geometry/animals/breeds.js` ([Wholes](whole.md)). What a creature told as a breed comes to: numbers over a body that was measured in life, so that a new one says only how it differs from one that is there. Which bodies there are, and what each may be told, is in the modules of the families (creature-families.js).

```js
import { HOOFED } from 'roamwright/geometry/animals/breed-families.js';
import { breedKind } from 'roamwright/geometry/animals/breeds.js';

const { family, high, coat } = breedKind('cow', { high: 1.2 }, undefined, HOOFED);
```

**Gives back:** `family`, its name in `families`; its `numbers`, whole; and what its family's `body` makes of them.

## A cobra, a viper or a slim quick snake that lies along any path

`serpentBody` of `geometry/animals/serpent-body.js` ([Wholes](whole.md)). A snake one length long, its snout at the origin and its body straight back along -z on its belly, for a shader to lay along its path (rendering/bodies/crowd-motion.js `serpentMotion`), or laid along a path of its own that never moves. Rows of overlapping scales on its back, one wide shield after another under it, a head of large plates with its jaw line, and a forked tongue.

```js
import { SNAKES, serpentBody } from 'roamwright/geometry/animals/serpent-body.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';

const cobra = geometryOf(serpentBody(SNAKES.cobra)); // one long; its size is how long it is drawn
```

**Gives back:** Arrays for `geometryOf`, with `aLimb` (its tongue is -1).

## A cobweb in the corner of an old room

`buildCornerCobweb` of `geometry/animals/corner-cobweb.js` ([Parts](part.md)). A fan of silk spokes and broken ring threads in a wall-to-ceiling corner.

```js
import { buildCornerCobweb } from 'roamwright/geometry/animals/corner-cobweb.js';

buildCornerCobweb(into, 0, 2.6, 1.8, { scale: 0.8 });
```

## A creature of my own in scales, plates or wet skin, built part by part

`HideBuilder` of `geometry/animals/hide-builder.js` ([Matter and motion](matter.md)). Builds the skin of an animal without hair: lofted bodies and limbs, fins and wings, plates, eyes and bristles, each point with the chart its scales or grains are drawn by (`aHide`, geometry/animals/hide-tags.js), its colour, the bones it follows and, for a crowd whose legs a shader moves, the limb it belongs to (`aLimb`). Arithmetic only, so a worker may run it; `parts()` hands over plain arrays.

```js
import { HIDE } from 'roamwright/geometry/animals/beast-coat.js';
import { HideBuilder } from 'roamwright/geometry/animals/hide-builder.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';

const builder = new HideBuilder();
builder.loft([[0, 0.1, -0.5, 0.02, 0.02], [0, 0.12, 0, 0.12, 0.1], [0, 0.1, 0.4, 0.05, 0.04]], { color: () => [0.1, 0.14, 0.05], hide: (t, a) => [t * 40, a * 9, HIDE.scales, 0.3] });
const shape = geometryOf(builder.parts({ skinned: false }));
```

## A creature of my own world made of parts: a trunk, a neck, legs, wings, horns

`creatureBuild` of `geometry/animals/creature-kinds.js` ([Wholes](whole.md)). Whole creatures by name: each a recipe of the parts in creature-parts.js and creature-wear.js and how it moves, or a breed (breeds.js). A world tells its own with `defineKind('creature', name, row)`; whatever takes a creature's name takes those too.

```js
import { creatureBuild, creatureManner } from 'roamwright/geometry/animals/creature-kinds.js';

const build = creatureBuild('grazer'); // the numbers its parts come to
const manner = creatureManner('grazer', build);
```

**Gives back:** The build (`buildOfShape`).

**Made of:**

- `geometry/animals/bare-dress.js`: What a creature without hair wears and is shod with: horns, blades and hooves drawn into a skin of bare hide (geometry/animals/hide-builder.js).
- `geometry/animals/coated-body.js`: The skin of a creature in a coat of hair: the body every limbed beast is sculpted as (geometry/animals/limbed-body.js), painted and grown over with hair, and what is set in it and on it: eyes, ears, teeth, claws, horns and locks.
- `geometry/animals/creature-coat.js`: The coat of a creature put together from parts: its colours and the pattern laid on them, how long its hair is at each place, and which way it lies.
- `geometry/animals/creature-shape.js`: What the parts of a creature write into, as the parts of a tool write into a `GeometryBuilder`: a creature is not put together from finished surfaces but sculpted as one skin, so each part leaves its bones, its flesh and what lies on its skin here, and the whole is melted together afterwards (geometry/animals/limbed-body.js for a hide, coated-body.js for a coat of hair).
- `geometry/animals/reptile-kinds.js`: Dragons, snakes and other reptiles as creatures of parts (creature-kinds.js): recipes of the same trunk, neck, head, legs and tail as a beast with a coat, in scales, with wings of skin where they have them.

## A dinosaur or a reptile on two legs, sculpted from numbers

`saurianAtOnce` of `geometry/animals/saurian-body.js` ([Wholes](whole.md)). A saurian, whole: its body sculpted as one skin from its build (saurian-anatomy.js), and what is set in it and on it: eyes, fangs, claws and the blades along its back. Arithmetic only, so a pool's workers can build it; in steps (runtime/frames/in-steps.js), so a page that must do it itself is not held.

```js
import { FAR, saurianAtOnce } from 'roamwright/geometry/animals/saurian-body.js';
import { THEROPOD } from 'roamwright/geometry/animals/saurian-builds.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';

const shape = geometryOf(saurianAtOnce(THEROPOD, { level: FAR })); // NEAR for one that is looked at closely
```

**Made of:**

- `geometry/animals/saurian-anatomy.js`: A saurian's build as the parts of a field (creature-field.js): the trunk from the tip of the tail to the skull in one, and over it the muscles a reptile on two legs is moved by (saurian-flesh.js), then its feet, its hands and its skull.
- `geometry/animals/saurian-flesh.js`: The flesh of a saurian under its hide, as parts of its body's field (creature-field.js): the muscles, cords and bare bones every great beast has (limb-flesh.js, trunk-flesh.js), laid along a reptile's two pairs of limbs, and over them what a theropod's scars show it is moved by: the sheet from the hip blade down the front of the thigh, the hamstrings, and the thick band from the root of the tail to the thigh bone that draws the leg back at every step.

## A dragon of my own from a few numbers

`drakeBuild` of `geometry/animals/drake-breeds.js` ([Wholes](whole.md)). Breeds of the drake (drake-build.js): a winged beast told by what makes it another one, as a dog or a horse is. A dragon of a world's own is a row of these numbers; one that needs other parts altogether is a recipe (reptile-kinds.js). A kind may be told so by its name (`breed: { like: 'drake', … }` of `defineKind`); `drakeBuild` gives the same beast as numbers, for a figure that is put together by hand.

```js
import { drakeBuild } from 'roamwright/geometry/animals/drake-breeds.js';
import { DRAKE_MANNER } from 'roamwright/geometry/animals/drake-build.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { createLimbedFigure } from 'roamwright/rendering/animals/limbed-figure.js';

const build = drakeBuild({ hip: 1.4, neck: 1.3, span: 0.8, legs: 'hind', hide: { back: 0x33402a } });
const drake = createLimbedFigure({ build, manner: DRAKE_MANNER, material: creatureMaterial(true) });
scene.add(drake.group);
```

**Gives back:** The beast as numbers, and in `dress` its horns, for `limbedWork`.

## A dragon on four legs with wings, in numbers I can change

`DRAKE` of `geometry/animals/drake-build.js` ([Parts](part.md)). A great winged reptile to begin from: four legs under a deep keeled chest, a long neck and a longer tail, and beside its forelegs a pair of wings of skin as a bat's are. A world's own are rows of the same numbers, or this one with some of them changed.

```js
import { DRAKE, DRAKE_MANNER } from 'roamwright/geometry/animals/drake-build.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';
import { limbedFlier } from 'roamwright/rendering/animals/limbed-flier.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const drake = { ...DRAKE, hip: 2.4 }; // 2.4 m at the hip
const shape = geometryOf(atOnce(limbedFlier(drake, { manner: DRAKE_MANNER, level: 3 })));
```

## A dragon's head, wing, neck, tail or leg by itself

`creaturePart` of `geometry/animals/creature-cut.js` ([Wholes](whole.md)). One part of a creature of parts by itself, cut from its skin: a dragon's head for a wall, a wing for a sail, a claw. It keeps its hide, its horns and its teeth, and the cut is closed. `createCreature(kind, { only: 'wing' })` gives the same part alive, moved by all the creature does.

```js
import * as THREE from 'three';
import { creaturePart } from 'roamwright/geometry/animals/creature-cut.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';

const trophy = new THREE.Mesh(geometryOf(creaturePart('dragon', 'head', { hide: { back: 0x30382c } })), creatureMaterial(true));
```

**Gives back:** The arrays for `geometryOf` (geometry/builder/builder.js), in metres.

## A fang, a claw or a horn that is bent, stained at its root and pale at its point

`tooth` of `geometry/animals/saurian-head.js` ([Parts](part.md)). The head of a saurian from a table of its own measurements: its skull as parts of the body's field (beast-skull.js, on the saurian's bones), and what is set in it: the eyes under their lids. Its mouth is beast-mouth.js's.

```js
import { HideBuilder } from 'roamwright/geometry/animals/hide-builder.js';
import { tooth } from 'roamwright/geometry/animals/saurian-head.js';
import { SAURIAN } from 'roamwright/geometry/animals/saurian-landmarks.js';

const skin = new HideBuilder();
tooth(skin, { root: [0, 1, 0], way: [0, -1, 0], bend: [0, 0, -0.25], long: 0.12, thick: 0.02, colour: [0.6, 0.55, 0.42], bone: SAURIAN.jaw });
```

## A fish of my own

`fishKind` of `geometry/animals/fish-kinds.js` ([Parts](part.md)). Fishes as kinds of creature: the forms of fish-breeds.js by name with their length, and new ones told by how they differ from one that is there.

```js
import { fishKind } from 'roamwright/geometry/animals/fish-kinds.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { createFishFigure } from 'roamwright/rendering/animals/fish-figure.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('creature', 'silt whiskerer', {
  title: 'Silt whiskerer',
  breed: { like: 'catfish', long: 2.2, deep: 1.2, barbels: 1.6, tail: 0.8 },
  coat: { color: 0x6a5a3a, back: 0x2c2820, belly: 0xb8a888 },
});
const { rig, group } = createFishFigure(fishKind('silt whiskerer'), creatureMaterial(true)); // or createCreature('silt whiskerer')
```

**Gives back:** Its form, as fish-body.js draws it; metres from the snout to the tail's tips; its colours over the form's; and whether it is one of a shoal, which has no jaw to open and is bent as it is drawn.

## A fly, a wasp or a dragonfly with clear veined wings

`dragonflyBody` of `geometry/animals/winged-insects.js` ([Parts](part.md)). Insects with clear, veined wings, their wings spread: a fly, a wasp and a dragonfly; and every flier's body by its kind.

```js
import { FLIER_BODIES, dragonflyBody } from 'roamwright/geometry/animals/winged-insects.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';

const dragonfly = geometryOf(dragonflyBody());
const fly = geometryOf(FLIER_BODIES.fly({ far: true }));
```

**Gives back:** Its arrays, for `geometryOf`.

## A four-legged hunter or a six-handed climber to make a monster from

`SIX_HANDED` of `geometry/animals/limbed-builds.js` ([Wholes](whole.md)). Limbed beasts to begin from: a heavy hunter on four legs that has hands before and a scaled hide, and a climber with three pairs of hands under a hump. A world's own are rows of the same numbers, or these with some of them changed.

```js
import { limbedSkins } from 'roamwright/geometry/animals/limbed-body.js';
import { SIX_HANDED } from 'roamwright/geometry/animals/limbed-builds.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const pale = { ...SIX_HANDED, hip: 1.4 }; // the climber, half as large again
const shape = geometryOf(atOnce(limbedSkins(pale, {}))[0]);
```

## A great flat head that is all mouth, for a monster of my own

`shieldHead` of `geometry/animals/shield-head.js` ([Parts](part.md)). The head of a great beast of the sea or the mud: a flat blunt shield of shell whose whole front edge is a mouth, with rows of thin saw-edged plates for teeth, eyes in clusters on two knobs, feelers from its corners, short arms that push the prey in, and barnacles. The jaw is a skin of its own on a bone of its own.

```js
import { HideBuilder } from 'roamwright/geometry/animals/hide-builder.js';
import { shieldHead } from 'roamwright/geometry/animals/shield-head.js';

const builder = new HideBuilder();
shieldHead(builder, { half: 1.5, long: 2, tall: 0.6, hinge: 0.35, scale: 0.2, barnacles: 20 });
const arrays = builder.parts();
```

## A great insect, or a part of one for a creature of my own

`ringedTail` of `geometry/animals/insect-parts.js` ([Parts](part.md)). What an insect is put together from when it is large or seen from close by: a chest of plates, a head with its eyes, feelers, jaws and palps, a jointed limb with spines, a tail of rings with claspers at its tip, and a clear wing with its root. Each is drawn into one skin (`HideBuilder`) in the place its numbers say, so the parts of two animals can be mixed.

```js
import { HideBuilder } from 'roamwright/geometry/animals/hide-builder.js';
import { insectLimb, ringedTail } from 'roamwright/geometry/animals/insect-parts.js';

const builder = new HideBuilder();
ringedTail(builder, { from: [0, 0.3, 0], to: [0, 0.5, -2], thick: [0.2, 0.05], rings: 9, hues: [0x2a524c, 0x5e5030], rim: 0x10161a });
for (const side of [-1, 1])
  insectLimb(builder, { joints: [[side * 0.2, 0.3, 0], [side * 0.5, 0.7, 0.2], [side * 0.6, 0, 0.3]], thick: [0.05, 0.03, 0.01], colour: 0x22342c });
const geometry = geometryOf(builder.parts({ skinned: false }));
```

## A horn, a spine or a tusk that tapers along a bent line

`taper` of `geometry/animals/horny-taper.js` ([Parts](part.md)). A tapering piece of horn along a line, closed to a point: a horn, a blade of a crest, a spine.

```js
import { HORN, taper } from 'roamwright/geometry/animals/horny-taper.js';
import { GB } from 'roamwright/geometry/builder/builder.js';

const skin = new GB();
taper(skin, { line: [[0, 0, 0], [0, 0.2, 0.05], [0, 0.3, 0.2]], rows: 6, sides: 6, thick: t => 0.03 * (1 - t), color: () => [0.4, 0.35, 0.3], tag: HORN, bone: 5 });
```

## A horn, an ear or a hoof by itself

`beastPart` of `geometry/animals/breed-parts.js` ([Wholes](whole.md)). Parts of a four-legged beast to be had alone, cut from the beast itself: an ear, a horn, a hoof. Any breed's, or one's told by a world: a ram's horn to blow, a bull's horns over a door, a horse's hoof for a farrier. Each comes about the place where it was cut, in metres, the beast's nose to +z.

```js
import * as THREE from 'three';
import { beastPart } from 'roamwright/geometry/animals/breed-parts.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';

const horn = new THREE.Mesh(geometryOf(beastPart('goat', 'horn')), creatureMaterial());
```

**Gives back:** Its arrays, for `geometryOf`, without an index.

## A horse or a mule that stands still, saddled or in harness, as one shape

`horseGeometry` of `geometry/animals/animal-horse-body.js` ([Wholes](whole.md)). The body of a horse, a mule or an ass: its builds, its skin near and far, and the joints it moves by.

```js
import { horseGeometry } from 'roamwright/geometry/animals/animal-horse-body.js';

const horse = horseGeometry(0x6a4630, { build: 'draughtHorse', tack: false });
```

**Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js).

**Made of:**

- `geometry/animals/animal-horse-ear.js`: A horse's ear: a sheet of gristle rolled near to a tube where it stands on the head, opening as it rises into a long leaf that is broadest two fifths of the way up and draws in to a point bent towards the other ear's.
- `geometry/animals/animal-horse-face.js`: What a horse's head has beside its skin (animal-horse-body.js): the eyes in the sockets the skull leaves for them (a withered horse's are empty), and the ears.
- `geometry/animals/animal-horse-muzzle.js`: What is too fine on a horse's muzzle for its skin's own net (horse-skull.js): the two nostrils, each a soft comma with a rolled rim round a dark inside, and the line of the mouth from one corner round the lips to the other.
- `geometry/animals/animal-horse-skin-lines.js`: The finest lines of a horse's head: the veins that stand under the thin skin of its cheek, and the whiskers of its lips and chin.
- `geometry/animals/horse-anatomy.js`: A horse's build as the parts of a field (creature-field.js): its bones where they show, the muscle groups that lie over them, and the hollows between, in withers heights (a horse a metre and a half at the withers is 1 high), hooves at y = 0 and nose to +z.
- `geometry/animals/horse-limbs.js`: A horse's fore and hind limb as parts of a field (creature-field.js), from the shoulder blade and the croup to the hoof: for the left side, which the field mirrors.
- `geometry/animals/horse-skull.js`: A horse's head as parts of a field (creature-field.js), as a living one is measured, in shares of its length from the poll to the lips: a third of the way down to the eyes and two fifths of it broad there, near half of it deep through the round of the cheek and a quarter behind the lips.

## A hunting spider that walks on its eight legs

`spiderBody` of `geometry/animals/spider-body.js` ([Parts](part.md)). Spiders that hunt on foot, one body long: the shield over head and chest with its pale stripe and its rays, the abdomen on its narrow waist with a hunter's marks, stout jaws, short feelers, eight eyes as a wolf spider's stand (four small, two great above them, two behind), and hairy ringed legs, the last pair the longest. Leg lengths, 1.5 to 1.9 bodies, are estimated from photographs.

```js
import { spiderBody } from 'roamwright/geometry/animals/spider-body.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';

const near = geometryOf(spiderBody()),
  far = geometryOf(spiderBody({ far: true }));
```

**Gives back:** Arrays for `geometryOf`, with `aLimb`.

## A kind of bird of my own

`birdKind` of `geometry/animals/bird-breeds.js` ([Parts](part.md)). Birds as breeds: a kind of bird is told by how it differs from one that is there, in a few words, and whoever takes a bird's name takes it: a figure, a flock, a herd, a single wing.

```js
import { birdKind } from 'roamwright/geometry/animals/bird-breeds.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('creature', 'ledge crow', {
  title: 'Ledge crow',
  breed: { like: 'crow', size: 1.1, tail: 0.24, bill: { length: 0.07 } }, // metres; of a bill or a plumage only what differs
  coat: { color: 0x20242c, belly: 0x8d8a84, leg: 0xa8423c },
});
const wingspan = birdKind('ledge crow').span; // metres
```

**Gives back:** The row; the same one for the same name. It is shared: do not change it.

## A kind of bird the engine does not have, from what a bird book says of its size

`wingbeat` of `geometry/animals/bird-kinds.js` ([Parts](part.md)). Kinds of bird as rows of measurements of the living animal, in metres and kilograms. Everything a bird is drawn and flown by comes of its row: the frame (bird-frame.js), the skin and feathers (bird-body.js), the poses (motion/animals/bird-pose.js) and the beat of its wings.

```js
import { wingbeat } from 'roamwright/geometry/animals/bird-kinds.js';

const beats = wingbeat({ mass: 1.1, span: 1.2, area: 0.23 }); // to the second, of kilograms and metres
```

**Gives back:** Beats a second.

## A leg, a neck or a trunk of a beast as a tube with muscles in it

`facet` of `geometry/animals/animal-skin.js` ([Matter and motion](matter.md)). The skin of a beast (a dog, a horse): tubes lofted along a path in the body's upright plane, each ring with its own width, rise and fall, so a ribcage, a tucked belly, a thigh or a muzzle is a list of stations; and the locks of a coat. Everything goes into a GB as weighted vertices (GB.raw): x is the beast's side, y up, z its nose.

```js
import { facet } from 'roamwright/geometry/animals/animal-skin.js';
import { GB } from 'roamwright/geometry/builder/builder.js';

const builder = new GB();
facet(builder, [0, 0, 0, 0, 1, 0, 1, 1, 1], [0, 0, 1, 0, 1, 0, 1, 1, 1], [1, 0, 1, 0, 1, 0, 1, 1, 1], [1, 0, 0, 0, 1, 0, 1, 1, 1], 0);
```

## A monster like one there is, but heavier, leaner or with more arms

`reshapeTrunk` of `geometry/animals/limbed-reshape.js` ([Parts](part.md)). One limbed beast made from the numbers of another (limbed-body.js): its trunk and flesh broader or deeper, a limb heavier, moved, or built a second time elsewhere.

```js
import { SIX_HANDED } from 'roamwright/geometry/animals/limbed-builds.js';
import { reshapeFlesh, reshapeLimb, reshapeTrunk } from 'roamwright/geometry/animals/limbed-reshape.js';

const heavier = {
  ...SIX_HANDED,
  trunk: reshapeTrunk(SIX_HANDED.trunk, { wide: 1.2, deep: 1.1 }),
  limbs: SIX_HANDED.limbs.map(limb => reshapeLimb(limb, { girth: 1.3, out: 0.05 })),
};
```

## A monster on any number of legs and arms, sculpted from numbers

`limbedSkins` of `geometry/animals/limbed-body.js` ([Wholes](whole.md)). A limbed beast, whole: its body sculpted as one skin from its build (limbed-anatomy.js), and what is set in it and on it: eyes, fangs, claws, the blades of its back, a mane of strands, bristles. Arithmetic only, so a pool's workers can build it; in steps (runtime/frames/in-steps.js), so a page is not held.

```js
import { limbedSkins } from 'roamwright/geometry/animals/limbed-body.js';
import { PROWLER } from 'roamwright/geometry/animals/limbed-builds.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const [far, near] = atOnce(limbedSkins(PROWLER, {}));
const shape = geometryOf(far);
```

**Gives back:** Gives [far, near] at its end, each the arrays of a skin for `geometryOf`, in metres.

**Made of:**

- `geometry/animals/limbed-anatomy.js`: A limbed beast's build as the parts of a field (creature-field.js): the trunk in one from the tail to the skull, over it each limb with the muscles that carry it (the mass that roots it in the body, the two sides of the upper length, a belly below the elbow that runs out into cords), and at its end a palm with its digits, knuckle by knuckle.
- `geometry/animals/limbed-hair.js`: The hair of a great beast (limbed-body.js): a mane that falls round its neck in tufts, and stiff bristles over its back.

## A moth or a butterfly with its wings spread

`mothBody` of `geometry/animals/scale-winged.js` ([Parts](part.md)). Insects whose wings are covered in scales, their wings spread: a thick furred moth and a slim butterfly.

```js
import { butterflyBody, mothBody } from 'roamwright/geometry/animals/scale-winged.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';

const wings = geometryOf(butterflyBody());
const small = geometryOf(mothBody({ far: true }));
```

**Gives back:** Its arrays, for `geometryOf`.

## A pony, a draught horse, a mule or an ass, or a breed of my own between them

`horseBuild` of `geometry/animals/horse-breeds.js` ([Parts](part.md)). The breeds of horses, mules and asses, as numbers on one skeleton (animal-horse-body.js).

```js
import { horseBuild } from 'roamwright/geometry/animals/horse-breeds.js';

const cob = horseBuild({ like: 'draughtHorse', size: 0.9 });
```

**Gives back:** The numbers, not to be written to.

## A saddle of shell or horn for a mount of my own

`shellPad` of `geometry/animals/shell-saddle.js` ([Parts](part.md)). Seats of shell for riders on a beast's back: a pad with rolls before and behind the seat, and a cowl of ribs drawn round behind a rider's hips.

```js
import { HideBuilder } from 'roamwright/geometry/animals/hide-builder.js';
import { shellCowl, shellPad } from 'roamwright/geometry/animals/shell-saddle.js';

const builder = new HideBuilder(),
  hues = { colour: 0x34271c, rim: 0x5a4430 };
shellPad(builder, { at: [0, 0.54, 0.4], long: 0.36, wide: 0.33, ...hues });
shellCowl(builder, { at: [0, 0.42, -0.1], ...hues });
```

## A saddle, a bridle, stirrups or a warhorse's armour on a horse of my own build

`ironsOf` of `geometry/animals/animal-horse-tack.js` ([Parts](part.md)). A horse's tack, laid on its own skin (animal-horse-body.js, creature-drape.js): the saddle cloth and the saddle over the back, the girth round the barrel behind the elbows, the stirrups hanging from their leathers, the bridle on the head, the reins from the bit back to the rider's hands; and a warhorse's plates.

```js
import { ironsOf } from 'roamwright/geometry/animals/animal-horse-tack.js';
import { horseBuild } from 'roamwright/geometry/animals/horse-breeds.js';

const { x, y, z } = ironsOf(horseBuild('horse')); // where its stirrups hang, in withers heights
```

**Made of:**

- `geometry/animals/animal-horse-bridle.js`: A horse's bridle, laid on the skin of its head: one strap from the bit's ring up the cheek, over the poll behind the ears and down the other cheek to the other ring; a browband across the forehead in front of the ears; a noseband round the face below the cheekbones; and the bit's two rings at the corners of the mouth, where the reins are buckled.

## A scorpion, of a hand's length or as large as a dog

`scorpionBody` of `geometry/animals/scorpion.js` ([Wholes](whole.md)). A scorpion, about one long from its claws' wrists to its curled tail: a shield before seven plates that lie one over the next, five keeled links of tail and the sting's bulb, claws on two-jointed arms, eight legs that step in fours, the last pair the longest. Proportions are estimated from photographs of the thick-tailed scorpions of deserts.

```js
import { scorpionBody } from 'roamwright/geometry/animals/scorpion.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';

const near = geometryOf(scorpionBody({ shell: 0x6a5134, plate: 0x7d6335, legs: 0x675237, seam: 0x453a2d }));
```

**Gives back:** Arrays for `geometryOf`.

## A shark, a catfish or a shoal's fish, with its fins and its colours

`fishWork` of `geometry/animals/fish-body.js` ([Wholes](whole.md)). The whole of a fish: its skin with its colours, its fins on their rays, eyes, barbels and teeth, and the skeleton they follow. A great one (geometry/animals/fish-breeds.js: a row with a `jaw`) is sculpted and moves by bones; a small one is one light loft with scales drawn on it, for a shoal that a shader bends (rendering/animals/fish-shoal.js). Both come one length long, snout to +z, about the middle of their length.

```js
import { fishWork } from 'roamwright/geometry/animals/fish-body.js';
import { SHARK } from 'roamwright/geometry/animals/fish-breeds.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const [far, near] = atOnce(fishWork(SHARK));
const shape = geometryOf(near);
```

**Made of:**

- `geometry/animals/fish-sculpt.js`: A great fish's trunk, head and jaw as one skin (creature-field.js): the trunk in sections from tail to snout, the lower jaw hung open on its hinge so that lips and mouth are a true opening its bone can shut, the hollow of the throat behind, sockets and gill slits.

## A shark, a catfish or a shoal's small fish, or numbers for a fish of my own

`SHOALER` of `geometry/animals/fish-breeds.js` ([Parts](part.md)). Fishes of this earth as rows of numbers. Lengths are in halves of the whole length (the snout at z = 1, the tail's tips at -1); a world gives them their size and may give them other colours.

```js
import { SHOALER } from 'roamwright/geometry/animals/fish-breeds.js';

const pike = { ...SHOALER, id: 'pike' }; // the snout at z = 1, the tips of the tail at -1
```

## A small lizard on a wall or a stone

`lizardBody` of `geometry/animals/lizard-body.js` ([Parts](part.md)). A wall lizard, one long from the end of its tail (z = -0.66) to its snout (z = 0.34): a flattened body in small round scales, a wedge of a head under large plates, a whip of a tail in rings, nearly twice the body's length, and sprawling legs with long thin toes. Proportions (a body of 6 to 7 cm, a tail 1.7 times it) are estimated from photographs.

```js
import { lizardBody } from 'roamwright/geometry/animals/lizard-body.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';

const near = geometryOf(lizardBody()),
  far = geometryOf(lizardBody({ far: true, colours: { back: 0x4f5a34 } }));
```

## A spider's web across a street, a gorge or a ruined tower, seen from below or from far off

`buildHungWeb` of `geometry/animals/hung-web.js` ([Parts](part.md)). A great web hung between two high places: its rim slung from one to the other in two sagging lines, spokes to a hub that is off its middle, rings of thread that hang a little between the spokes, drops of rain on its lower rim, and by chance something wrapped up in it.

```js
import { GeometryBuilder } from 'roamwright';
import { buildHungWeb } from 'roamwright/geometry/animals/hung-web.js';

const silk = new GeometryBuilder();
buildHungWeb(silk, [-20, 30, 0], [20, 34, 6], { deep: 5, sag: 8, seed: 3 });
const web = silk.build();
```

**Gives back:** The points of its rim, along the upper line and back along the lower, and its hub.

## A tail, for a beast of my own

`tail` of `geometry/animals/creature-tail.js` ([Parts](part.md)). A creature's tail, for a body put together from parts (creature-parts.js).

```js
import { trunk } from 'roamwright/geometry/animals/creature-parts.js';
import { buildOfShape, createCreatureShape } from 'roamwright/geometry/animals/creature-shape.js';
import { tail } from 'roamwright/geometry/animals/creature-tail.js';

const shape = createCreatureShape();
const { dock } = trunk(shape, { high: 1.4 }); // metres; the dock is where a tail stands
tail(shape, { at: dock.at, fits: dock, long: 0.9, brush: 0.2 });
const build = buildOfShape(shape);
```

**Shown by:** [small-world-creatures.js](../../examples/small-world-creatures.js).

## A theropod or a winged reptile to make a beast of my own from

`THEROPOD` of `geometry/animals/saurian-builds.js` ([Parts](part.md)). Saurians to begin from: a head, a big theropod as one is reconstructed (a long tail level behind it, short arms, a heavy skull), and one with wings of skin for its forelimbs. A world's own are rows of the same numbers, or these with some of them changed.

```js
import { REMOTE, saurianAtOnce } from 'roamwright/geometry/animals/saurian-body.js';
import { THEROPOD } from 'roamwright/geometry/animals/saurian-builds.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';

const small = { ...THEROPOD, hip: 0.8 }; // as high at the hip as a child
const shape = geometryOf(saurianAtOnce(small, { level: REMOTE }));
```

## A thin sheet with two faces: a bat's wing, a fin, a sail

`membrane` of `geometry/animals/membrane.js` ([Matter and motion](matter.md)). Thin sheets with two faces: a sail, a wing, a tent's cloth.

```js
import { membrane } from 'roamwright/geometry/animals/membrane.js';
import { GB } from 'roamwright/geometry/builder/builder.js';

const blocks = new GB();
membrane(blocks, [[[0, 0, 0], [1, 0.1, 0]], [[0, 0, 1], [1, 0, 1]]], [0.4, 0.2, 0.15], [0.3, 0.15, 0.12]);
```

## A thing set on a beast's head, by the head's own lengths

`beastHeadFrame` of `geometry/animals/beast-skull.js` ([Parts](part.md)). The head of a clawed beast (a cat, a bear, a rat) or of a reptile as parts of a field (creature-field.js), from a table of its own measurements: the crown, the cheeks, the brow and the socket, the muzzle with its lips and its nose, and the lower jaw hanging open on its hinge with the mouth between. A table's lengths are the head's own: 1 is from the back of the skull to the tip of the nose.

```js
import { beastHeadFrame, hung } from 'roamwright/geometry/animals/beast-skull.js';

const head = { long: 0.42, slope: 0.5, gape: 0.4, hinge: [0, -0.1, 0.2] }; // of the beast's build, as `poll`, where its neck meets the skull
const place = beastHeadFrame({ poll: [1.05, 0.8] }, head);
place(0, 0.1, 0.6); // on the bridge of the nose, however the head hangs
place(...hung(head, 0, -0.1, 0.8)); // on the lower jaw, which is sculpted open
```

**Gives back:** The frame.

## A toad that sits, in colours of my own

`toadAtOnce` of `geometry/animals/toad-body.js` ([Wholes](whole.md)). A toad, one long from its snout to its vent, sitting: a broad flabby body, a blunt wide head with the eyes high on it and the long glands behind them, short arms turned in and long legs folded at its sides, warted all over. Legs and toes are laid on after, for they move far from where they are folded. Proportions are estimated from photographs of the common toad.

```js
import { toadAtOnce, toadColours } from 'roamwright/geometry/animals/toad-body.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';

const [far, near] = toadAtOnce(toadColours({ c1: 0x5a5030, c2: 0xb0a070 }));
const shape = geometryOf(near);
```

## A trunk, a neck, a head or legs, for a beast of my own

`trunk` of `geometry/animals/creature-parts.js` ([Parts](part.md)). What a creature's body is put together from: a trunk, a neck, a head, legs, and a tail (creature-tail.js). Each is told in plain words and metres, writes its bones and its flesh into a creature's shape (creature-shape.js), and gives back the places where others stand on it. What lies on the skin (horns, hooves, a mane, a coat) is in creature-wear.js.

```js
import { leg, trunk } from 'roamwright/geometry/animals/creature-parts.js';
import { buildOfShape, createCreatureShape } from 'roamwright/geometry/animals/creature-shape.js';

const shape = createCreatureShape();
const { hips, shoulders } = trunk(shape, { high: 1.4 }); // metres; what it gives back are the places where others stand on it
leg(shape, { at: hips.at, fits: hips, foot: 'cloven' }); // a pair
leg(shape, { at: shoulders.at, fits: shoulders, foot: 'cloven' });
const build = buildOfShape(shape); // what its skins, its skeleton and its steps are made from
```

**Shown by:** [small-world-creatures.js](../../examples/small-world-creatures.js).

**Made of:**

- `geometry/animals/creature-heads.js`: The heads a creature of parts may be given by name (`head` of creature-parts.js): each a table whose lines are shares of its length, so that any size and any proportions come from one of them.
- `geometry/animals/grazer-head.js`: The head of a beast that grazes (an ox's, an elk's, a camel's in little), as a table for `beastSkull` (geometry/animals/beast-skull.js): a long straight face, broad between the eyes, which stand at its sides, a deep cheek for the teeth that grind, and a wide soft muzzle.
- `geometry/animals/hoof.js`: Hooves: the horn that shoes each toe of a leg that stands on their tips, a cone cut flat by the ground.

## A wing, a feather or a bird's head by itself

`birdPart` of `geometry/animals/bird-parts.js` ([Parts](part.md)). Parts of a bird to be had alone: its head, an open or a shut wing, a leg, its tail, one feather. Any kind's, or one's told in place: an eagle's wings for a statue, a goose's feather for a pen or a hat, a cock's tail on a mask. Each comes about the place where it joins: the neck, the shoulder, the knee, the root of the tail, the end of the quill. Metres, the bird's nose to +z.

```js
import * as THREE from 'three';
import { birdPart } from 'roamwright/geometry/animals/bird-parts.js';
import { birdGeometry } from 'roamwright/rendering/animals/bird-geometry.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';

const wing = new THREE.Mesh(birdGeometry(birdPart({ like: 'hawk', size: 3 }, 'wing')), creatureMaterial());
```

**Gives back:** Its arrays, for `birdGeometry`.

## An insect, a spider or a swarm of my own

`insectCrowd` of `geometry/animals/insect-kinds.js` ([Parts](part.md)). Small many-legged things as kinds of creature: flies, wasps, bees, moths, butterflies and dragonflies, and on foot ants, beetles, spiders and crabs, by name with their length; and new ones told by how they differ from one that is there. For one alone `createCreature` (rendering/animals/creature-figure.js); for many `insectCrowd`, whose answer is spread into what a swarm or a crowd of walkers takes.

```js
import { insectCrowd } from 'roamwright/geometry/animals/insect-kinds.js';
import { movingHide } from 'roamwright/rendering/animals/creature-material.js';
import { createInsectSwarm } from 'roamwright/rendering/animals/insect-swarm.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('creature', 'fen hornet', {
  title: 'Fen hornet',
  breed: { like: 'wasp', long: 0.04, stout: 1.2, wing: 1.3 },
  coat: { color: 0x2a3a2a, mark: 0x9ac23a },
});
const swarm = createInsectSwarm({ ...insectCrowd('fen hornet'), count: 30, manner: 'hover', anchors: [0, 1, 0], eye: camera.position, material: movingHide });
```

**Gives back:** Its skins; its length and how near one has its full skin, metres; and how it moves.

## Any beast by its name, only its own family's code loaded

`creatureOf` of `geometry/animals/creature-families.js` ([Wholes](whole.md)). The bodies creatures are made on, by family, each loaded when one of it is first asked for: a page that shows a horse loads no fish.

```js
import { creatureOf } from 'roamwright/geometry/animals/creature-families.js';

const { family, breed } = await creatureOf('horse');
```

**Gives back:** `family`, as `familyOf` names it; `breed`, what it comes to (`breedKind` of breeds.js, or for one of parts `partsOf` of creature-kinds.js); `skins`, the work of making its far and its near skin.

**Made of:**

- `geometry/animals/family-bird.js`: Birds as kinds of creature: numbers over the birds of bird-kinds.js and bird-breeds.js.
- `geometry/animals/family-fish.js`: Fishes as kinds of creature: numbers over the forms of fish-kinds.js.
- `geometry/animals/family-insect.js`: Insects, spiders and crabs as kinds of creature: numbers over the bodies of insect-kinds.js.
- `geometry/animals/family-saurian.js`: Reptiles on two legs whose body is told whole, as numbers (saurian-builds.js), as kinds of creature.

## Barnacles on a beast, a hull or a rock

`barnacle` of `geometry/animals/barnacles.js` ([Parts](part.md)). Barnacles: small craters of pale plates grown on whatever lives or lies in the sea, singly or in clusters.

```js
import { barnacle } from 'roamwright/geometry/animals/barnacles.js';
import { HideBuilder } from 'roamwright/geometry/animals/hide-builder.js';

const builder = new HideBuilder();
barnacle(builder, { at: [0, 1, 0], out: [0, 1, 0], size: 0.05, colour: 0x9c9886 });
```

## Cattle, sheep or goats of one herd with a coat each, pied, dun or white-faced

`wearCoat` of `geometry/animals/coat-breeds.js` ([Matter and motion](matter.md)). The coats a kind of beast goes in, as rows of numbers, and the one a beast of a herd wears by its own seed: its body's colour, how dark its points are, how pale its belly and muzzle, how much of it is white, and what is drawn over it. A herd's beasts share one skin whose corners say what part of a coat they are (geometry/animals/coat-shares.js); a coat is packed into the instance's own colour, and painted on it (rendering/materials/coat-marks.js) or, for a beast that is drawn alone, on its corners (geometry/animals/coat-paint.js).

```js
import * as THREE from 'three';
import { COATS, wearCoat } from 'roamwright/geometry/animals/coat-breeds.js';

const colour = new THREE.Color(1, 1, 1), // white: it goes in a coat of its kind
  coats = { rows: COATS.cattle, body: null };
wearCoat(colour, coats, 7); // the coat of the seventh, packed in the colour of its copy
```

## Crabs that run sideways on a beach

`crabBody` of `geometry/animals/crab-body.js` ([Parts](part.md)). A shore crab: a shell one wide with teeth along its fore edge, eyes on stalks, two claws folded before it and four pairs of legs. It runs to its side, so its side is what heads to +z and its face looks to +x. Proportions are estimated from photographs of Carcinus.

```js
import { crabBody } from 'roamwright/geometry/animals/crab-body.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';

const near = geometryOf(crabBody());
const far = geometryOf(crabBody({ far: true, colours: { shell: 0x8a4a2a } }));
```

**Gives back:** Its arrays, for `geometryOf`.

## Eyes, ears, teeth and claws of a wolf or a dog; one with a scarred eye

`canineEyeLost` of `geometry/animals/canine-face.js` ([Parts](part.md)). What a canine has beside its skin (canine-body.js): the eyes in the sockets its skull leaves for them, the ears, the teeth within the lips and the claws.

```js
import { canineEyeLost } from 'roamwright/geometry/animals/canine-face.js';

const isBlind = canineEyeLost({ eyeLost: 1 }, 1);
```

## Hair that lies along the body, wool that stands, or a tuft at the tail's end

`COAT_CODE` of `geometry/animals/coat-tags.js` ([Matter and motion](matter.md)). The tag of a coat of hair (rendering/materials/coat-hairs.js draws it), one number at each corner of a skin. It says which way the hair lies there, as an angle in the body's upright plane (0 lies back along the body, a half straight down, 1 forward), and how long it is: short hair is drawn fine and sleek, long hair in broad locks, and a coat that grows longer from one part to the next passes over with no edge. A tuft of hair that stands off the skin (geometry/animals/creature-locks.js) says besides which corner of the tuft it is, so that its sheet can be cut into hairs. A sheep's fleece has a tag of its own. A figure's own material alone reads all this; a crowd's bodies, whose tags are whole steps, are too far to show a coat's hairs and carry its smoothness, `COAT_FAR`, instead.

```js
import { COAT_CODE } from 'roamwright/geometry/animals/coat-tags.js';

const code = COAT_CODE.longest; // metres: no hair of a tag is longer
```

**In `COAT_CODE`:** `lies`, `shortest`, `longest`, `full`, `lengths`, `rows`, `kinds`.

## Horns, ears, a mane, a coat of hair or a hide of scales for a beast

`horns` of `geometry/animals/creature-wear.js` ([Parts](part.md)). What a creature wears on its body (creature-parts.js): ears, horns, a crest of blades, a mane, and the coat of hair or the hide of scales it is covered in.

```js
import { head } from 'roamwright/geometry/animals/creature-parts.js';
import { coat, horns } from 'roamwright/geometry/animals/creature-wear.js';
import { createCreatureShape } from 'roamwright/geometry/animals/creature-shape.js';

const shape = createCreatureShape();
const { brow } = head(shape, { long: 0.5 });
horns(shape, { at: brow.at, fits: brow, long: 0.9, curl: -1.4 }); // a pair, for they stand on the brow
coat(shape, { color: 0x6b4a32, back: 0x35261c, long: 0.07 });
```

**Shown by:** [small-world-creatures.js](../../examples/small-world-creatures.js).

## Horses of a herd or a troop in the bays, greys and blacks horses go in

`horseCoats` of `geometry/animals/animal-horse-coat.js` ([Parts](part.md)). A horse's coat (animal-horse-body.js builds the horse): its colours from the body's colour, and the skin's colour at each point.

```js
import * as THREE from 'three';
import { horseCoats } from 'roamwright/geometry/animals/animal-horse-coat.js';
import { coatPalette } from 'roamwright/geometry/animals/coat-breeds.js';

const [bay] = [horseCoats(0x6a4630)],
  colours = coatPalette([bay, horseCoats(0x2a2523)], 4, () => new THREE.Color()); // eight, no two of them marked alike
```

**Gives back:** The coats.

## How finely horses and cattle are built, and the cloth under a saddle nobody chose

`breedSkins` of `geometry/animals/family-hoofed.js` ([Wholes](whole.md)). Horses, and cattle in the old sense of the word, as kinds of creature: their skins from the numbers of breed-families.js.

```js
import { HOOFED } from 'roamwright/geometry/animals/breed-families.js';
import { breedKind } from 'roamwright/geometry/animals/breeds.js';
import { breedSkins } from 'roamwright/geometry/animals/family-hoofed.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const [far, near] = atOnce(breedSkins(breedKind('cow', { high: 1.2 }, undefined, HOOFED)));
```

**Gives back:** [far, near], as arrays for `geometryOf`.

## Lizards that bask on the walls of a fort

`wallLizardPerches` of `geometry/animals/wall-lizard-perches.js` ([Groups and places](place.md)). Finds warm places for lizards on the walls of a fort while it is built.

```js
import { wallLizardPerches } from 'roamwright/geometry/animals/wall-lizard-perches.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';

const perches = wallLizardPerches({ patches: [{ u: 4, v: 0, side: 1, count: 2, spread: 1 }], world: (u, v) => [u, v], ground: groundAt, seed: 51 });
perches.curtain(0, 0, 10, 0, 3); // each stretch of wall as it is built: from, to and how thick
const places = perches.finish();
```

## One skin for a whole herd whose beasts are all of other colours

`isHair` of `geometry/animals/coat-shares.js` ([Matter and motion](matter.md)). What part of a coat each corner of a beast's skin is, for a skin that many beasts of many colours wear. In place of a colour a hair corner has three shares: how light it is, whether it belongs to the dark points or to the pale parts, and how soon it turns white on a beast with white on it; beside them, for the pattern to lie still on a body that moves, where the corner was before the beast was posed. Bare skin, horn and eyes keep their colours.

```js
import { isHair } from 'roamwright/geometry/animals/coat-shares.js';

const hair = isHair(0.4); // whether a corner's tag is of its coat, and so takes each beast's own colour
```

## Pricked, hanging or folded ears for a breed of dog of my own

`CANINE_EARS` of `geometry/animals/canine-ears.js` ([Parts](part.md)). The shapes of the ears of dogs, wolves, foxes and their kin, breed by breed.

```js
import { CANINE_EARS } from 'roamwright/geometry/animals/canine-ears.js';

const breed = { like: 'hound', ear: { ...CANINE_EARS.jackal } }; // a hound that hears like a jackal
```

**Shown by:** [small-world-creatures.js](../../examples/small-world-creatures.js).

## Seals or walruses lying on a beach

`sealAtOnce` of `geometry/animals/seal-body.js` ([Wholes](whole.md)). Seals and walruses at rest on a shore, one long from nose to the end of the body, belly on y = 0, head to +z: a heavy trunk that spreads where it lies, a neck in folds, fore flippers laid out at its sides and the hind ones together behind. The whole is one skin with wet and dry patches; tusks, lidded eyes (`socketEye`) and full-length curved whiskers are set in after. A walrus is 3.15 m (bulls) or 2.77 m (cows) long at Foxe Basin (COSEWIC's report); the rest of the proportions are estimated from photographs.

```js
import { sealAtOnce } from 'roamwright/geometry/animals/seal-body.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';

const [far, near] = sealAtOnce({ kind: 'walrus', lift: 0.1, tusks: 0.12 });
const shape = geometryOf(near);
```

## The beasts of my world shaded by its own noise, or its own breeds given to a builder

`animalNoise` of `geometry/animals/animal-options.js` ([Parts](part.md)). What a world may change in the kit's animals: their noise, their coats and what stands for a breed that is not known. Its own breeds are kinds of creature (`defineKind('creature', …)`).

```js
import { animalNoise } from 'roamwright/geometry/animals/animal-options.js';

const { vnoise } = animalNoise({ seed: 7 });
const share = vnoise(1.5, 2.5, 3); // 0 to 1
```

**Gives back:** `fbm`, `vnoise`.

## The body of a cow, a sheep, a goat or a camel made on a worker, near and far

`cattleSkinsWork` of `geometry/animals/cattle-body.js` ([Parts](part.md)). A beast of cattle (a cow, an ox, a sheep, a goat, a bison, a camel: geometry/animals/cattle-breeds.js), its body sculpted as one skin from its build (cattle-anatomy.js) and what is laid on it: its eyes, ears and horns, its long hair, a caravan's load. Arithmetic only, so a pool's workers can build it ahead of need. rendering/animals/animal-cattle-figure.js puts it on its skeleton.

```js
import { cattleSkinsWork } from 'roamwright/geometry/animals/cattle-body.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const [near, far] = atOnce(cattleSkinsWork('cow', [1, 0]));
const shape = geometryOf(near);
```

**Made of:**

- `geometry/animals/bovine-skull.js`: The heads of cattle and bison as parts of a field (geometry/bodies/creature-field.js), in the head's own lengths from the poll: across, out from the line of the face, down along it.
- `geometry/animals/camel-skull.js`: A camel's head as parts of a field (geometry/bodies/creature-field.js), in the head's own lengths from the poll: across, out from the line of the face, down along it.
- `geometry/animals/caprine-skull.js`: The heads of sheep, goats and deer as parts of a field (geometry/bodies/creature-field.js), in the head's own lengths from the poll: across, out from the line of the face, down along it.
- `geometry/animals/cattle-anatomy.js`: A build of cattle (cattle, sheep, goats, bison, camels: geometry/animals/cattle-breeds.js) as the parts of a field (geometry/bodies/creature-field.js): the barrel hung between its limbs, the bones that show at the hips and the tail, the flank's hollow, the neck with its dewlap, the udder, a camel's hump, a sheep's fleece.
- `geometry/animals/cattle-coat.js`: The coats of cattle (geometry/animals/cattle-breeds.js): the colour of the hide at each point of the body and the way its hair lies there, and where the long hair grows: a tail's switch, a fleece, a goat's coarse coat and beard, a bison's cape, mop and chaps, a camel's throat and crown.
- `geometry/animals/cattle-face.js`: What the head of a beast of cattle has beside its skin: the eyes in the sockets its skull leaves for them, their pupils the level bar of a grazing beast, the ears held out below the horns, and the horns themselves.
- `geometry/animals/cattle-head-marks.js`: Where the eyes, the nostrils and the mouth are on the head of each cloven-footed kind, in the head's own lengths from the poll to the end of the nose: across, out from the line of the face, down along it.
- `geometry/animals/cattle-landmarks.js`: Where the joints, the poll and the tail of a build of cattle are, and the frame its head hangs in (geometry/animals/cattle-breeds.js, cattle-kinds.js).
- `geometry/animals/cattle-limbs.js`: The fore and hind limb of cattle, sheep, goats, bison and camels as parts of a field (geometry/bodies/creature-field.js), from the shoulder blade and the croup down to the two toes: for the left side, which the field mirrors.
- `geometry/animals/cattle-skull.js`: The head of a cloven-footed beast as parts of a body's field (geometry/bodies/creature-field.js): its own kind's skull (bovine-skull.js, caprine-skull.js, camel-skull.js), hung at the poll in the size and at the slope the build carries it.

## The body of a dog, a wolf or a fox made on a worker, near and far

`canineWork` of `geometry/animals/canine-body.js` ([Parts](part.md)). A canine (rendering/animals/animal-canine-figure.js puts it on its skeleton): its body sculpted as one skin from its build (canine-anatomy.js), and what is laid on it: its eyes, ears, teeth and claws, and the locks of a long coat. Arithmetic only, so a pool's workers can build it ahead of need.

```js
import { canineWork } from 'roamwright/geometry/animals/canine-body.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const [far, near] = atOnce(canineWork({ breed: 'hound', c1: 0x8a6a48 }));
const shape = geometryOf(near);
```

**Made of:**

- `geometry/animals/beast-kin.js`: The clawed beasts that go on the canine's skeleton with bodies of their own (canine-body.js puts them together): what each kin's shape, face, coat and gait are.
- `geometry/animals/beast-plan.js`: What the plans of the clawed beasts share (feline-anatomy.js, ursine-anatomy.js, murine-anatomy.js): their paws, the line of a tail, the places a crowd of joints hangs from, and how fine the net over a body must be where its eyes, its nose and its toes are.
- `geometry/animals/canine-anatomy.js`: A canine's build as the parts of a field (creature-field.js): a deep narrow chest, the belly drawn up behind it, the loin and the croup, the neck and its ruff, the brush of the tail, all under the depth of the coat, in withers heights, paws at y = 0 and nose to +z.
- `geometry/animals/canine-coat.js`: A canine's coat (canine-body.js builds the animal): its colours from its look and its breed, the colour of its skin at each point, which way the hair lies there and how long it grows.
- `geometry/animals/canine-colours.js`: The colours of a canine's coat, skin and mouth, from its look and its breed.
- `geometry/animals/canine-skull.js`: A canine's head as parts of a field (creature-field.js): the domed skull with the jaw's muscles over it, the cheek bones, the brow and the socket, the muzzle with its hanging lip and its bare nose, and the lower jaw hanging open on its hinge, the hollow of the mouth between.
- `geometry/animals/feline-anatomy.js`: A cat's build, from a house cat's to a tiger's, as the parts of a field (creature-field.js), in withers heights, paws at y = 0 and nose to +z.
- `geometry/animals/feline-coat.js`: The marks of a cat's coat: the bars of a tabby and the stripes of a tiger, laid across the barrel, round the legs and the tail, and over the brow and the cheeks, with the white round the eyes and the mouth.
- `geometry/animals/feline-head.js`: A cat's head as a table for `beastSkull` (beast-skull.js), from a house cat's to a tiger's: both ends are measured (feline-anatomy.js), and a build between them is the mean of the two.
- `geometry/animals/folded-wings.js`: A bat's wings folded on the back of a four-legged body: the upper arm down its flank, the forearm up again to a clawed knuckle over the shoulder, the long fingers down behind it to the rump, and the leather hanging in pleats between them.
- `geometry/animals/murine-anatomy.js`: A rat's build as the parts of a field (creature-field.js), against the height of its arched back, paws at y = 0 and nose to +z: a brown rat of 23 cm from its nose to its rump, 8 cm high at the loin and 6.5 cm broad, with a head of 5 cm, ears of 2 cm, a hind foot of 4 cm set down whole and a bare tail of 19 cm.
- `geometry/animals/murine-coat.js`: The marks of a rat's coat: brown grizzled with black above, grey below, and the coarse hair that stands along its back.
- `geometry/animals/primate-anatomy.js`: An ape's build as the parts of a field (creature-field.js), in withers heights, its knuckles and its soles at y = 0 and its face to +z: a chimpanzee of 72 cm at the shoulders as it stands on its knuckles, its upper arm 30 cm, its forearm 28, its thigh 29, its shank 25 and its foot 25, its trunk falling some 25 degrees from the shoulders to the hips, its skull 21 cm from the nape to the lips.
- `geometry/animals/primate-coat.js`: The coat of an ape: long loose hair on the back, the flanks and the limbs, thin on the belly, and none on the face, the ears, the hands and the feet, which are creased leather.
- `geometry/animals/primate-head.js`: An ape's head as a table for `beastSkull` (beast-skull.js), and what a build makes of it: how far the muzzle juts, how round the skull is, how the ears are drawn out.
- `geometry/animals/swine-anatomy.js`: A wild boar's build as the parts of a field (creature-field.js), in withers heights, hooves at y = 0 and snout to +z: a male of 0.9 m at the withers and 1.5 m from its snout to its rump, a third of that its head, the withers a tenth higher than the croup, the belly at two fifths of its height, the legs short and thin, the snout a disc 8 cm across, the lower tusks showing 8 cm.
- `geometry/animals/swine-coat.js`: The marks of a wild boar's coat: grizzled brown-black, darker down the legs, the brow and the cheeks frosted with the pale ends of its bristles, the hollow of the eye, the ears and the bare snout dark; and the bristles themselves, longest in the mane that stands along the ridge of its back.
- `geometry/animals/swine-head.js`: A wild boar's head as a table for `beastSkull` (beast-skull.js): a long wedge a third of the beast, straight from the poll to the snout, narrow at the eyes and broad over the jowls, the eyes small and set close under the brow, the snout a rolled disc a sixth as broad as the head is long, the tusks out between the lips.
- `geometry/animals/ursine-anatomy.js`: A bear's build as the parts of a field (creature-field.js), in withers heights, paws at y = 0 and nose to +z: a brown bear of 1.05 m at the hump, 1.9 m from its nose to its rump, with a head of 40 cm, a forepaw 14 cm broad with claws of 7 cm and a hind foot 26 cm long that it sets down whole, heel and all, as a man does.
- `geometry/animals/ursine-coat.js`: The marks of a bear's coat: one colour, darker down the legs, the short hair of the muzzle paler (`mask` below 0), and the long hair of the neck, the hump and the flanks.
- `geometry/animals/ursine-head.js`: A brown bear's head as a table for `beastSkull` (beast-skull.js): a round skull near as broad as the head is long under its hair, a dished step at the eyes, and a short deep muzzle a third as broad before it, near level; the eyes small, close together and looking ahead, the ears round, thick and wide apart.

## The body of a horse on a screen is built on a worker

`screenHorseJobs` of `geometry/animals/screen-horse-jobs.js` ([Wholes](whole.md)). The skins of a horse that is filmed for screens (`rendering/animals/screen-horse.js`), built on workers: near by it takes some tenths of a second, which no page that is drawn has to spare.

```js
import { screenHorseJobs } from 'roamwright/geometry/animals/screen-horse-jobs.js';

// a world's worker: attachWorker({ port: self, jobs: { ...worldJobs(), ...screenHorseJobs() } })
const [near, far] = screenHorseJobs()['screen horse']({ hex: 0x5a3420 });
```

**Gives back:** The job by name, for `attachWorker`: `'screen horse'` gives the two skins of `{ hex }`.

## The bones of a beast with as many legs or arms as I like

`limbedBones` of `geometry/animals/limbed-landmarks.js` ([Parts](part.md)). The skeleton of a limbed beast: one trunk with as many jointed limbs as its build says, in pairs or single in the middle, on the ground or hanging. A cat of four legs is one, and so is an animal of six hands, one that goes on three legs, or a heavy one that walks upright with its arms free. Lengths are in hip heights, feet at y = 0 and nose to +z, as every other creature is sculpted. The bones of the middle are the saurian's, in the same order, so that its skull, eyes, fangs and ridge serve both.

```js
import { PROWLER } from 'roamwright/geometry/animals/limbed-builds.js';
import { limbedBones, limbedLandmarks } from 'roamwright/geometry/animals/limbed-landmarks.js';

const names = limbedBones(PROWLER); // of its trunk, its head and every limb
const places = limbedLandmarks(PROWLER); // where each begins
```

**Gives back:** Their names.

## The legs, feelers, eyes and hairs of an animal in a shell

`chain` of `geometry/animals/arthropod-parts.js` ([Parts](part.md)). What animals in a shell are made of: legs in three links that a foot can hold to the ground, plates, eyes, feelers and hairs, laid down by a HideBuilder with both ways of moving them (`limb` for a crowd's shader, `bone` for a skeleton of its own).

```js
import { beadEyes, chain } from 'roamwright/geometry/animals/arthropod-parts.js';
import { HideBuilder } from 'roamwright/geometry/animals/hide-builder.js';

const body = new HideBuilder();
chain(body, [[0.04, 0.2, 0.3], [0.1, 0.3, 0.45], [0.12, 0.26, 0.6]], [0.008, 0.005, 0.002], { color: [0.05, 0.03, 0.02] }); // a feeler
beadEyes(body, [[0.05, 0.2, 0.32, 0.015]]); // on both sides
```

## The mottled colour of a bare hide

`blend` of `geometry/animals/hide-colours.js` ([Matter and motion](matter.md)). What colours a bare hide: noise in three dimensions, a blend of two linear colours, and marks laid over it.

```js
import { blend, mottle } from 'roamwright/geometry/animals/hide-colours.js';

const [dark, pale] = [[0.05, 0.04, 0.03], [0.2, 0.16, 0.12]];
blend(dark, pale, mottle(0.1 * 9, 0.4 * 9, 0.2 * 9)); // the colour at a place of the hide: marks a ninth of a metre across
```

**Gives back:** A new colour.

## The shape of an eagle, an owl or a sparrow with every feather, to draw it myself

`birdBody` of `geometry/animals/bird-body.js` ([Wholes](whole.md)). A bird whole, at a level of detail, as arrays for a geometry with an index: one skin from the bill to the tail under its feathers, the wings both folded and open (the pose shows one or the other: motion/animals/bird-pose.js), tail and legs, each point following its bones.

```js
import { birdBody } from 'roamwright/geometry/animals/bird-body.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';

const raven = birdBody('raven', 1); // 2 near, 1 middle, 0 far
const geometry = geometryOf(raven);
```

## The skin drawn over a creature's muscles and bones, ready to bend

`skinFrom` of `geometry/animals/creature-skin.js` ([Matter and motion](matter.md)). A creature's skin made ready to move: its net (creature-net.js) thinned to each level of detail, every point following up to four bones (skin-weights.js).

```js
import { skinFrom, skinNet } from 'roamwright/geometry/animals/creature-skin.js';
import { createCreatureField } from 'roamwright/geometry/bodies/creature-field.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const field = createCreatureField([{ ball: [0, 0.6, 0], r: [0.2, 0.25, 0.4], bone: 0 }, { ball: [0, 0.8, 0.45], r: [0.12, 0.12, 0.15], bone: 1, k: 0.05 }]);
const even = { x: () => 0.04, y: () => 0.04, z: () => 0.04 };
const plan = { field, spacing: even, bones: 2, mirror: bone => bone, fine: () => 0.02, supple: () => 0.05 };
const { position, index, skinWeight } = atOnce(skinFrom(plan, 1200, atOnce(skinNet(plan)))); // 1200 triangles
```

**Gives back:** In the creature's own lengths; `open` is how open to the light each point is, and `half` the side it was mirrored from.

## Thousands of small animals far off, a few triangles each

`speckBody` of `geometry/animals/speck-body.js` ([Parts](part.md)). The least of a small animal, for one of thousands or one far off: from its light skin, a body of four sides through the same outline and colours, its wings as they are, and each leg two slivers that still step (some sixty triangles in all).

```js
import { speckBody } from 'roamwright/geometry/animals/speck-body.js';
import { SPIDER_LEGS, spiderBody } from 'roamwright/geometry/animals/spider-body.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';

const speck = geometryOf(speckBody(spiderBody({ far: true }), SPIDER_LEGS));
```

**Gives back:** Its arrays, for `geometryOf`.

## To fasten something of my own to a great reptile's head, tail or foot

`saurianJoints` of `geometry/animals/saurian-landmarks.js` ([Parts](part.md)). The skeleton of a saurian, a great reptile that goes on two legs: a big theropod as it is reconstructed, or a beast of a world's own that stands as one does. A build is a row of plain numbers (saurian-builds.js has one of each stance); its lengths are in hip heights, so that a beast one long to the hip is sculpted, shaded and weighted as every other creature is, feet at y = 0 and nose to +z.

```js
import { THEROPOD } from 'roamwright/geometry/animals/saurian-builds.js';
import { SAURIAN, saurianJoints } from 'roamwright/geometry/animals/saurian-landmarks.js';

const bone = SAURIAN.head; // the number that a point's skin index names
const { head } = saurianJoints(THEROPOD); // and where that joint is, at rest
```

**Gives back:** Every name of `SAURIAN_BONES` in its order: where the bone begins, [x, y, z] in metres in the body's own frame, and the name of the bone it hangs from (null for the hips). A bone the build has no use for lies on the one it hangs from.

## To fold a bird's wing, open its bill or hang something from its feet

`birdFrame` of `geometry/animals/bird-frame.js` ([Parts](part.md)). The frame of a bird: its bones, where each stands as the bird is modelled and every length its skin and its poses share, worked out from its row of measurements (bird-kinds.js). It is modelled in flight, level, its neck and wings held straight out and its legs straight down: nose to +z, the middle of its shoulders at the origin, in metres. Every flight feather and every feather of the tail has a bone of its own, so that a wing opens and shuts as a fan does.

```js
import { birdKind } from 'roamwright/geometry/animals/bird-breeds.js';
import { BIRD_BONE, birdFrame } from 'roamwright/geometry/animals/bird-frame.js';

const frame = birdFrame(birdKind('raven'));
const head = BIRD_BONE.head; // the number of a bone of it
```

**Gives back:** The frame: every measure of the bird, metres. It is shared: do not change it.

**In `BIRD_BONE`:** `trunk`, `neck`, `head`, `jaw`, `rump`, `tail`, `shank`, `tarsus`, `toes`, `folded`, `humerus`, `forearm`, `hand`, `arm`, `primary`.

## To know whether a name is a horse, a cow or a dog, and how tall it is

`breedIn` of `geometry/animals/breed-families.js` ([Parts](part.md)). The families of beasts that are bred from numbers on one body, and what a breed of one comes to: horses (horse-breeds.js) and cattle in the old sense of the word, sheep, goats and camels with them (cattle-breeds.js). Dogs and their kin are a third (breeds.js), apart so that a page with a herd of cows need not load them.

```js
import { HOOFED, breedIn } from 'roamwright/geometry/animals/breed-families.js';

const { family, high } = breedIn(HOOFED, 'horse');
```

**Gives back:** `family`, its name; `build`, what the kit's builders take: the name itself where nothing is told over it; `numbers`, whole; null if it is of none of these families. Throws at a word its family does not know.

## To say which part of a creature is scales, horn, wet skin or an eye

`folded` of `geometry/animals/hide-tags.js` ([Matter and motion](matter.md)). What a point of a bare hide is made of, for the surface that draws it (rendering/materials/creature-hide.js). Every point of an animal without hair carries `aHide`: two numbers of its chart, its kind, and how it takes the light.

```js
import { HIDE, folded } from 'roamwright/geometry/animals/hide-tags.js';

const scaled = (round, along) => [round * 24, along * 40, HIDE.scales, 0.3], // 24 scales round the body, a little wet
  leather = [60, 0.4, folded(0.6), 0.2]; // skin in folds round a leg
```

**Gives back:** The third number of `aHide`.

## What a fly, a wasp, a dragonfly, a moth or a butterfly looks like, to alter one

`coloured` of `geometry/animals/flier-rows.js` ([Parts](part.md)). What insects on the wing are made of: a row to each kind, and the wings and legs they share. The bodies are one long, head to +z, feet on y = 0. Proportions are estimated from photographs.

```js
import { FLIERS, coloured, legLook } from 'roamwright/geometry/animals/flier-rows.js';

const colours = coloured(FLIERS.dragonfly, { belly: 0xa02818 }); // a red one
const legs = legLook(false, [0.02, 0.02, 0.02], 1, 8);
```

## Where a horse's knee, eye, back or tail is, to put a rider or a rope there

`horseLandmarks` of `geometry/animals/horse-landmarks.js` ([Parts](part.md)). Where the joints, the eye, the poll and the dock of a horse's build are, as a riding horse's are measured: as long from the point of the shoulder to the buttock as it is high, the chest nearly half its height deep, the elbow at the breastbone's level, the hock's point under the buttock and above the knee, the head two fifths of its height long. In withers heights, hooves at y = 0, nose to +z.

```js
import { horseBuild } from 'roamwright/geometry/animals/horse-breeds.js';
import { horseLandmarks } from 'roamwright/geometry/animals/horse-landmarks.js';

const { knee, hoof, shoulder } = horseLandmarks(horseBuild('horse')); // metres forward and up, of one a metre high
```

## Which cattle there are: cows, buffaloes, goats, camels, reindeer and their like

`cattleBuild` of `geometry/animals/cattle-breeds.js` ([Parts](part.md)). The builds of cattle, in the old sense of the word: the cloven-footed beasts that are herded, milked, shorn and loaded. Each row stands on one of the kinds of geometry/animals/cattle-kinds.js and says how it differs from it.

```js
import { CATTLE_BUILDS, cattleBuild } from 'roamwright/geometry/animals/cattle-breeds.js';

const names = Object.keys(CATTLE_BUILDS);
const { kind, size } = cattleBuild('buffalo', {});
```

**Gives back:** The numbers, a new object.

## Which dogs, cats and bears the engine can make

`breedSkins` of `geometry/animals/family-canine.js` ([Wholes](whole.md)). Dogs and their kin, cats and bears with them, as kinds of creature: numbers over the bodies of animal-canine-breeds.js.

```js
import { breedKind } from 'roamwright/geometry/animals/breeds.js';
import { BREEDS, breedSkins } from 'roamwright/geometry/animals/family-canine.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const families = Object.keys(BREEDS);
const [far, near] = atOnce(breedSkins(breedKind('wolf', undefined, undefined, BREEDS)));
```

**Gives back:** [far, near], as arrays for `geometryOf`.

## Which kind of body a creature's name stands for

`familyOf` of `geometry/animals/creature-names.js` ([Parts](part.md)). The names of the engine's own creatures by their family, and which family a kind is of that a world told: all that has to be known of a creature before the body of its family is loaded (creature-families.js), so that a page with a horse has no fish in it.

```js
import { familyOf } from 'roamwright/geometry/animals/creature-names.js';

familyOf('hawk'); // 'bird'; null for a name that is nobody's
```

**Gives back:** `'canine'`, `'hoofed'`, `'bird'`, `'fish'`, `'insect'`, `'saurian'`, or `'limbed'` for one of parts; null if it comes from no body that is known.

## Wings of skin for a dragon, a bat or a beast of my own, one pair or many

`wings` of `geometry/animals/creature-wings.js` ([Parts](part.md)). Wings of skin for a creature of parts (creature-parts.js): an arm with flesh on it, fingers grown out into struts, and sheets of leather between them and the flank. A beast has as many pairs as its recipe says; each beats after the one before it.

```js
import { trunk } from 'roamwright/geometry/animals/creature-parts.js';
import { createCreatureShape } from 'roamwright/geometry/animals/creature-shape.js';
import { wings } from 'roamwright/geometry/animals/creature-wings.js';

const shape = createCreatureShape();
const { shoulders } = trunk(shape, { high: 2 });
wings(shape, { at: shoulders.at, fits: shoulders, span: 14, fingers: 5 }); // a pair
```

## Wings on a beast that also has its four legs

`wingBones` of `geometry/animals/limbed-wing.js` ([Parts](part.md)). A wing as a limbed beast carries it, beside its limbs and not in place of one: an arm rooted behind the shoulder, with flesh on it as on any other limb, whose fingers have grown out into struts with sheets of skin between them (saurian-wing.js draws those).

```js
import { DRAKE } from 'roamwright/geometry/animals/drake-build.js';
import { wingBones } from 'roamwright/geometry/animals/limbed-wing.js';

const [wing] = DRAKE.wings;
const bones = wingBones(wing, 0); // the names of the first pair's bones
```

**Gives back:** By `arm`, `fore`, `hand`, `grip`, and `wing1` and on for its fingers; without their side.

## Inner parts that several share

- `geometry/animals/animal-canine-breeds.js`: The kinds of canine, as numbers on one skeleton (canine-body.js), and the colours of a coat.
- `geometry/animals/animal-ear.js`: An ear as a thin shell of skin standing on its base: a rounded triangle open towards a direction (a cat's, a fox's, a wolf's, a jackal's), a folded ear whose upper blade bends forward over a smooth crease (a terrier's, a pariah dog's), or a rounded leaf (a bear's, a hanging drop ear).
- `geometry/animals/animal-horse-hair.js`: A horse's long hair (animal-horse-body.js builds the horse): the mane, a mule's standing brush, the forelock, the tail and the feather of a heavy horse's heels, each strand let fall on the body it grows on (creature-hair.js).
- `geometry/animals/beast-coat.js`: The coat of a clawed beast (geometry/animals/beast-kin.js): the colour of its skin at each point, which way the hair lies there and how long it grows.
- `geometry/animals/beast-ears.js`: Where a beast's two ears stand on its skull, from the table of its head (beast-skull.js), in the shape `earShell` (animal-ear.js) draws them.
- `geometry/animals/beast-face.js`: What a clawed beast (geometry/animals/beast-kin.js) has beside its skin: the eyes in the sockets its skull leaves for them, the ears, the teeth within the lips, the claws and the whiskers, from the table of its head (geometry/animals/beast-skull.js).
- `geometry/animals/beast-mouth.js`: What is in the mouth of a great beast (limbed-body.js, saurian-body.js): two rows of teeth of unlike size, each rooted in a gum that swells round it and sinks between it and the next, and a tongue on the floor of the jaw.
- `geometry/animals/beast-nostrils.js`: The nostrils of a great beast (limbed-body.js, saurian-body.js): each a rim of thick bare skin that stands off the muzzle, highest over the wing of the nose, and rolls in to a wet passage no light comes out of.
- `geometry/animals/beast-scars.js`: The old wounds of a great beast (limbed-body.js): welts of bare pale skin that stand a little out of the hide, some alone, some three side by side as claws leave them.
- `geometry/animals/beast-whiskers.js`: A beast's whiskers: long stiff hairs in rows from the pads beside its nose, short and forward at the front of a row, long and swept out and back at its end, and a few over each eye.
- `geometry/animals/bird-folded-wing.js`: A bird's wing as it lies shut on the flank: a shield that follows the round of the body, the coverts over the quills, the arm's feathers over the hand's, and the long primaries drawn together to the tip over the tail.
- `geometry/animals/bird-head.js`: What a bird's head bears: the bill in its two jaws, the nostril, the eye in its ring of skin, and a hen's comb and wattles.
- `geometry/animals/bird-legs.js`: A bird's legs: the thigh and shank in their feathers, the bare tarsus in its scales, three toes before and one behind with their joints and claws, and the webs of a bird that swims.
- `geometry/animals/bird-mesh.js`: The mesh a bird is drawn into: shared points that follow one or two bones, coloured and tagged for a figure's material, as plain arrays that a worker can hand over; and the one feather every row of plumage is made of.
- `geometry/animals/bird-plumage.js`: The colours of a bird, place by place, from the short list its kind gives (bird-kinds.js), each a colour as it looks in daylight (hex, sRGB): - `base`, and where they differ `back`, `belly`, `throat`, `neck`, `head`, `rump`, `tail`, `wing` (the coverts), `flight` (the flight feathers), `under` (the wing's lining); `nape` the back of the head and neck; `collar` a band about the root of the neck, `ruff` the loose feathers there; - `edge`: how much paler each feather's rim is, 0 to 1, in the colour `fringe` if given; `speckle`: a spot at each tip; - `tips` { colour, from, feathers, mirror }: the ends of so many outer primaries, with a pale spot near the end of the outer two; `trailing` the ends of the arm's feathers; `bars` two bands over the wing's coverts; `worn` their middle rows where the sun has bleached them, some more than others; `bases` the flight feathers nearer the wing than their ends, which shows from below; `tailBand` the end of the tail, `barred` narrow bands over the rest of it; - `gloss`, `shine`: what the sheen of the upper side adds, and how strongly; - `horn`, `leg`, `iris`, `ring` (round the eye), `spot` (on the lower jaw), `cere`, `comb`.
- `geometry/animals/bird-skin.js`: The skin of a bird from the root of its bill to the coverts of its tail, one piece, and the contour feathers that lie over it like tiles, each following the bones of the place it grows from.
- `geometry/animals/bird-wing.js`: A bird's open wing: the arm and hand under their small feathers, thick at the leading edge, the rows of coverts over the quills, and the flight feathers one by one, each on its own bone; and its tail.
- `geometry/animals/canine-landmarks.js`: Where the joints, the eyes, the mouth and the dock of a canine's build are, as a wolf's are measured: the elbow a little over half its height up and level with the breastbone, the wrist and the hock low, the head a third of its height long, half of that the muzzle.
- `geometry/animals/canine-limbs.js`: A canine's fore and hind limb as parts of a field (creature-field.js), from the shoulder blade and the croup to the claws' roots: for the left side, which the field mirrors.
- `geometry/animals/canine-tongue.js`: A canine's tongue as it can come out of its mouth: a thin broad blade that lies on the floor of the jaw behind the lower teeth, its back part moving with the jaw and its front part with a bone of its own (motion/animals/creature-tongue.js), which slides it out over the lip and lets it hang while the animal pants.
- `geometry/animals/cattle-kinds.js`: The cloven-footed kinds as they are measured: cattle, sheep, goats, bison and camels, each a table of where its back and its belly run, where its joints stand, how its neck is carried and how long its head is.
- `geometry/animals/cattle-pack.js`: A caravan's load on a camel, a mule or whatever else goes loaded, laid on its own skin (geometry/animals/creature-drape.js): a striped blanket over the back, a wooden saddle of two crossed pairs of poles before and behind it, a stuffed sack down each side, a rolled rug lashed over each, and the girths that hold it all.
- `geometry/animals/coat-lengths.js`: How long the short hair of a beast is from its nose to its rump, for the tag of its skin (geometry/animals/coat-tags.js): a coat covers the whole of it, finest at the lips, short on the face and the legs, and grows longer over the neck, the back and the hump by soft passages.
- `geometry/animals/corner-bone.js`: Which bone a corner of a skin goes with.
- `geometry/animals/creature-body.js`: What every sculpted creature is put together with (a horse, a dog, an ox): a store of the bodies already sculpted, one to a build whatever its colours, and the skin coloured and laid before the parts a builder has drawn on it.
- `geometry/animals/creature-drape.js`: What a creature wears, laid on its skin: straps, cloths and plates whose points stand on the body's own field (creature-field.js) and so fit whatever build it has, and never sink into it.
- `geometry/animals/creature-eye.js`: An eye in its socket: a dark wet ball sunk in the hollow the skull's field leaves for it, and over it two lids that cover it above and below.
- `geometry/animals/creature-hair.js`: Long hair on a creature's body (creature-field.js): each strand is rooted in the skin and falls as hair falls, bending over under its own weight and lying on whatever of the body it meets, never through it.
- `geometry/animals/creature-iris.js`: The face of an eyeball, from the middle of its pupil to where the lids hide it (creature-eye.js sets it in its socket).
- `geometry/animals/creature-locks.js`: The outer hair of a long coat: tufts of guard hairs rooted all over a sculpted skin (creature-skin.js), each lying the way the coat grows there and standing a little off it, so that a shaggy animal's outline is broken by its hair and its ruff has depth.
- `geometry/animals/creature-patch.js`: Small sheets of a creature's body too fine for its skin's own net, a nostril, the seam of the lips, an ear: rows of corners, each corner [place, normal, colour, tag], given their normals from one another and joined into triangles.
- `geometry/animals/ear-hair.js`: What stands on a cat's ear beside its shell (geometry/animals/animal-ear.js): the long pale hair that grows across the cup from its inner edge and shuts its foot, and the little pocket of skin low on its outer edge.
- `geometry/animals/head-frame.js`: Ways in the frame of a beast's head, which is tilted by its slope and set on its neck.
- `geometry/animals/limb-flesh.js`: The limb of a limbed beast (limbed-landmarks.js) as parts of its body's field (creature-field.js): the heads of its muscles with the cords they run out into, its bones where they lie under the skin, its palm, and its digits knuckle by knuckle.
- `geometry/animals/on-skin.js`: Where the skin of a sculpted beast is, and which bone of its trunk it follows there: what is set on a body (blades, scars, plates) asks this.
- `geometry/animals/quadruped-bones.js`: The two sides of a quadruped's skeleton (its bones are numbered in motion/animals/quadruped-rig.js).
- `geometry/animals/saurian-arm.js`: A saurian's hand as the parts of a field (saurian-anatomy.js): a palm, and fingers that curl.
- `geometry/animals/saurian-hide.js`: A saurian's hide: the colour of its skin at each point and the scales it is covered in.
- `geometry/animals/saurian-ridge.js`: The blades along the back of a great beast (saurian-body.js, limbed-body.js): plates of horn that have grown out of its hide, each from a broad root of the hide's own colour to a worn edge.
- `geometry/animals/saurian-wing.js`: A saurian's wings: forelimbs whose fingers have grown out into struts, with a sheet of leather between each two, and from the last of them and the arm to the flank.
- `geometry/animals/trunk-flesh.js`: What shows of a limbed beast's trunk through its hide, as parts of the body's field (creature-field.js) laid on the loft of its build: the two long muscles of the back with the row of the spine between them, the ribs, the broad sheets that tie each limb to the body, the cords of the neck, the haunch bone and the hollow before it, and the folds of a loose skin.
