---
title: Make a new people
---

# Make a new people

A people is told once, by its name, and then walks in a crowd, shops in a street of today, acts in a film and is found by the search. All you write is a row of words. What the row does not say is as it is with any person.

## One of them, first

`createPerson` makes one person and gives back the parts they are made of. Begin here, since one person is quick to look at:

```js
import { createPerson } from 'roamwright/rendering/people/person.js';

const one = createPerson({ skin: 0x8f969b, age: 30, build: 0.9, wears: [{ cut: 'tunic', colour: 0x6a4a3a }, { cut: 'hose', colour: 0x2c2a28 }] });
scene.add(one.group);
one.move('walk');

function frame(dt) {
  one.update(dt);
}
frame(1 / 60);
```

What you say of the whole goes to every part that takes it: `skin`, `age` in years, and `build`, times a common person's.

## Tell the people

```js
import { definePart, jointAt } from 'roamwright/geometry/builder/assemble.js';
import { rod } from 'roamwright/geometry/shapes/rod.js';
import { paint } from 'roamwright/geometry/builder/stuff.js';
import { createPerson } from 'roamwright/rendering/people/person.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

// a part of your own: two short horns, one on each of the head's `horns` joints
const horn = definePart('horn', { long: [0.1, 0.02, 0.5, 'm'], color: [0xd8c9a8] }, (into, own) => {
  const color = paint(into, own.color);
  rod(into, own, [[0, 0.018, 0.018, color], [own.long * 0.6, 0.011, 0.011, color], [own.long, 0.001, 0.001, color]], 8);
  return { tip: jointAt(own, own.long) };
});

defineKind('people', 'weavers', {
  title: 'Weavers', // what a reader is told, and `also`, other words the search finds them by
  also: ['four arms'],
  look: { size: 1.06, skin: 0x8f969b, hair: 0x1d2430 },
  shoulders: [1.43, 1.24], // the heights of their shoulders: a pair of arms at each
  parts: { horns: { part: horn, on: 'head.horns' } },
  face: { man: { eyes: [0xc9a227], jaw: 0.7 }, woman: { eyes: [0xc9a227] } },
  gait: 'loping',
  wind: 1.4, // their hair is light, and blows more
});

const weaver = createPerson({ people: 'weavers', garb: 'tunic', hairStyle: 'long' });
scene.add(weaver.group);
weaver.move('walk');
```

That is all there is to do. The rest of this page is what the words are, and where the people are then met.

## What a row says

| Word                                        | What it is                                                                                                                                                       |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `look`                                      | what holds for all of them, whatever they wear: `size` and `build` (times a person's), `skin`, `hair`, `proportions`, `filedTeeth`, `hands`                      |
| `look.hands`                                | `skin` where their hands are of another colour, how many `fingers` beside the thumb (two to six), and `joints`, the lengths of a finger's bones                  |
| `face`                                      | the heads of its `man` and `woman`: strengths of `geometry/people/head-traits.js`, `from` another head, `eyes`, `hair`, `years` and `spread` ([Heads](heads.md)) |
| `parts`                                     | what they are made of in place of a common person's parts, or beside them                                                                                        |
| `shoulders`                                 | a height for each pair of arms, metres on somebody 1.8 m high; the first is every person's, 1.43, and there may be two more                                      |
| `gait`, `pace`, `apart`, `bearing`, `armed` | how they walk, how fast, how far they keep from others, and how they mind what happens ([Movement](movement.md))                                                 |
| `wind`                                      | how much the wind does to their hanging hair and cloaks, times a common person's; 0 for nothing                                                                  |
| `looks`, `roles`, `bearer`, `palette`       | what they wear, if it is their own; without these they wear what the others of the crowd wear                                                                    |

Every word is told in `motion/crowds/crowd-kinds.js`.

## Another head, a hand, a tail

`parts` changes one part by its name, and the rest stays. The names are `head`, `arms`, `hands`, `legs` and `feet`, or one side: `leftHand`. Words alone go to the engine's own part. `part` puts another in its place, `null` leaves it out, and a new name with `on` puts something beside the others:

```js
import { hand } from 'roamwright/geometry/people/hand-part.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const dyer = createPerson({
  garb: 'tunic',
  parts: {
    hands: { skin: 0x3f6fae }, // the engine's hands, blue
    leftHand: { grip: 'spread' }, // and this one open
    third: { part: hand, on: 'trunk.back', skin: 0x3f6fae, size: 1.4 }, // one more, where no hand is
  },
});
console.log(Object.keys(dyer.parts.leftHand)); // the joints of a part, to stand more on
dyer.hang(barrier, 'rightHand.palm'); // or any object of yours, which then goes with the hand
```

The joints of a common person:

| Part                | Its joints                                                                           |
| ------------------- | ------------------------------------------------------------------------------------ |
| trunk               | neck, chest, back, wings (two), tail, leftShoulder, rightShoulder, leftHip, rightHip |
| head                | neck, crown, horns (two), brow, mouth, eyes (two), ears (two)                        |
| leftArm, rightArm   | shoulder, elbow, wrist                                                               |
| leftHand, rightHand | palm                                                                                 |
| leftLeg, rightLeg   | hip, knee, ankle                                                                     |
| leftFoot, rightFoot | instep                                                                               |

Each part has a page of its own: [Heads](heads.md), [Hair](hair.md), [Hands and arms](hands.md), [Feet](feet.md), [Clothes](garments.md). How to write one is told in [Make a new kind](make-a-new-kind.md#what-a-part-keeps-to). A part that takes `skin` gets its wearer's, in a crowd too.

## What one of them wears

Bands and rings are words of a look: `armBands` and `fingerRings` lie round whatever is there, a sleeve or bare skin. What no word says is built onto the body as it is made, by the `worn` and `finish` of your own builder. There are parts for the breast (`chest-gear.js`), for a helmet (`helm-crests.js`, `lamed-helm.js`) and for the hand (`torn-banner.js`), and paint for the skin (`skin-paint.js`):

```js
import { chestStrap, pendant, slungAtChest } from 'roamwright/geometry/people/chest-gear.js';
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { helmWings, raisedVisor } from 'roamwright/geometry/people/helm-crests.js';
import { coilShare, mixSkin } from 'roamwright/geometry/people/skin-paint.js';

const silver = { color: 0xcecabd, of: 'plate' };
const { buildBody } = createFigureBuilder({
  worn(figure) {
    if (figure.L.harness) {
      chestStrap(figure, { side: 1 });
      slungAtChest(figure, 'knife', { side: 1 });
    }
    if (figure.L.charm) pendant(figure);
    if (figure.L.winged) {
      raisedVisor(figure);
      helmWings(figure);
    }
  },
  finish: (parts, look) => look.coils && mixSkin(parts, look.coils, coilShare()),
});
const captain = buildBody(
  {
    ...{ garb: 'leather', skin: 0xa97c58, helm: 1, harness: true, charm: true, winged: true, coils: 0x263e69 },
    armBands: { left: { heights: [-0.5, -0.53], width: 0.012, colour: silver } }, // metres below the shoulder
    fingerRings: { left: { 1: silver } },
  },
  4,
  0,
);
```

If few of your people wear such things, `createRareGear` (`rare-gear.js`) fetches them with the first who does. A giant's proportions come from a few measures (`giantBuild`), and `giveKnownPeople` gives a whole cast their faces, the same for one person in all their guises.

## In a crowd

Name the people where you add the crowd:

```js
import { Vector3 } from 'three';
import { createCrowdSystem, walkRound } from 'roamwright';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('people', 'reed cutters', { title: 'Reed cutters', look: { size: 0.9 }, shoulders: [1.43, 1.24] });

const crowds = createCrowdSystem({ scene, camera, renderer, getTime: () => seconds, getLightDir: () => new Vector3(0, 1, 0) });
const cutter = { ...walkRound([{ x: 0, z: 0, w: 2 }, { x: 30, z: 0 }], 1.2), role: 'carry' };
crowds.addCrowd([cutter], { tones: [0x8c4b3a], x: 0, z: 0, range: 200, kind: 'reed cutters' });
crowds.build();
crowds.updateCrowds(); // each frame
```

In a world made with `createWorld` it is one word, and the search finds them:

```js
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('people', 'fenlanders', { title: 'Fenlanders', also: ['marsh people'], look: { build: 1.2 }, shoulders: [1.43, 1.24] });

await createWorld({ ...place, people: { count: 12, kind: 'fenlanders' } });
```

The wind of a world's sky blows their hair. A crowd by itself is told of it by the updater's `getWind` (`rendering/people/crowd-update.js`).

## In clothes of another time

`dressedPeople` makes the crowds of a small world from rows that say what each wears, piece by piece, and what is on their heads and in their hands. The rows are those of a street of today (`TodayLook`), so a town of any age is written the same way. Hats of old are a turban, a small turban, a felt cap, a sleeve cap, a skullcap, a bonnet, a round hat and a fur cap (`HEADWEAR_NAMES`), and each takes other numbers: a judge's turban has more turns, and a reaper's hat of straw is the round hat with a broad brim. In their hands or on their backs they have a `hand basket`, a `jug` or a `back load` (`carried-of-old.js`), whose numbers make a creel, a pedlar's pack or a bale of hay. With `lamps`, the uniforms of the ground they walk on, its lamps and lit doors shine on them by night too; `putPlantsUnderLamps` (`rendering/light/lamp-light.js`) does the same for trees.

```js
import { createWorld } from 'roamwright';
import { CROWD_DYE } from 'roamwright/geometry/people/crowd-weld.js';
import { dressedPeople } from 'roamwright/rendering/world/dressed-people.js';

const looks = [
  {
    name: 'judge',
    does: ['walk', 'talk'],
    wears: [{ cut: 'robe', colour: 0xd8d2c2 }, { cut: 'coat', colour: CROWD_DYE, hem: 0.13 }], // the marker takes each one's own dye
    has: [['turban', 0xe4ddcc, { wound: { out: 0.09, turns: 10 } }]],
  },
  { name: 'reaper', does: ['walk'], wears: [{ cut: 'tunic', colour: CROWD_DYE }], has: [['round hat', 0xc8a860, { cloth: 'knit', brim: { out: 0.17 } }]] },
];
await createWorld({
  name: 'The court',
  roads: [{ line: [[-40, 0], [40, 0]] }],
  people: { list: [{ x: 4, z: 7, look: 'judge' }], count: 12, createCrowds: dressedPeople({ looks }) },
});
```

With workers that also do `todayJobs()` ([a world's own worker](make-a-world.md)) their bodies are made off the page, and the nearest have faces of their own. The first body on a worker takes many times as long as the next, so bodies and heads go to workers that have made some, and two of those stay when the pool lets the others go (`readyForPeople`, `geometry/people/crowd-today-jobs.js`; `keepWarm` of a pool does it for jobs of your own).

## In a street of today

`createStreetLife` (`rendering/towns/street-life.js`) takes them as `people`: a name for all, or how many of each there are beside the others, as `{ city: 4, weavers: 1 }`. They wear the clothes of the town. The example town shows it: `examples/modern-town/?meet=weavers`, whose people are told in `examples/modern-town/peoples.js`.

## A seated keyboard player

The `piano` action moves both hands independently, pauses and glances up. It is silent. Place the stool at the instrument's `sits` joint and the person a little behind its centre. Both face the keys. For a rotated instrument, transform the post with the same frame and add the turn to its yaw. The same placement works for `form: 'upright'` and `form: 'crossed'`.

```js
import { GeometryBuilder } from 'roamwright';
import { keyed, keyboardPlaces } from 'roamwright/geometry/props/music-parts.js';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
import { createPosts } from 'roamwright/motion/towns/at-posts.js';

const into = new GeometryBuilder();
const piano = { long: 2.4, sheet: false };
const { sits } = keyed(into, piano);
buildThing(into, 'pianoStool', { at: sits.at });
const { player, edge } = keyboardPlaces(piano);
const players = createPosts({
  posts: [{ look: 'tee', spots: [[0, player, Math.PI]], rest: 'sit', table: player - edge, at: { piano: 1 } }],
  heightAt: () => 0,
});
players.update(1 / 60);
```

## Strings and conductor

Use `violin` at a seat facing a standing `conduct` post. The seat's first posture keeps both feet down (`table` gives the distance to the stand). The crowd supplies the fiddle, bow and baton. Place the chair and score separately. Give the players the same clock. The arms follow the baton with a little individual timing, then pause together. These actions make no sound. `ensembleStrength(seconds)` gives the extent of a stroke, including the pause, for a listener to follow.

```js
import { createPosts } from 'roamwright/motion/towns/at-posts.js';
import { ensembleStrength } from 'roamwright/motion/people/ensemble-playing.js';

const players = createPosts({
  posts: [
    { look: 'tee', spots: [[0, 0, 0]], rest: 'sit', table: 0.75, at: { violin: 1 } },
    { look: 'tee', spots: [[0, 3, Math.PI]], at: { conduct: 1 } },
  ],
  heightAt: () => 0,
});
players.update(1 / 60);
const atRest = ensembleStrength(84) === 0;
```

Pass `light` to `dressedPeople` to illuminate the players and their instruments together. The same function lights near heads, bodies at both distances and the shared material for things in hand. A custom `createThingMaterial` supplied to the crowd chooses its own lighting.

```js
import { floodWash } from 'roamwright/rendering/light/flood-light.js';
import { createThingMaterial } from 'roamwright/rendering/people/things-at-hand.js';

const light = floodWash([{ at: [0, 6, 2], to: [0, 1, 0] }]);
const createLitMaterial = () => light(createThingMaterial());
```

## Faces, hair and hands of their own

One look is worn by up to four people. Each has a face, an age, a cut of hair and a beard of their own, and some of them wear glasses, so nobody stands beside their double. `personsOf` (`geometry/people/persons-today.js`) tells who they are, `persons: 1` keeps to one, and `cuts` gives the barber of a place his own list. A look's `age` gives the first wearer's age, from 0 at 18 to 1 at 80. Use `ageRange` on that scale for the others when the clothes belong to a particular age group. For example, `personsOf({ ...STUDENT_LOOKS[0], age: 0.05, ageRange: [0, 6 / 62] }, 7)` keeps all four between 18 and 24. Rows that belong to no wardrobe of today keep their own hair and beard: there only faces and ages differ.

```js
import { TODAY_CUTS, personsOf } from 'roamwright/geometry/people/persons-today.js';
import { dressedPeople } from 'roamwright/rendering/world/dressed-people.js';
import { STUDENT_LOOKS } from 'roamwright/geometry/people/looks-students.js';

const cuts = { ...TODAY_CUTS, man: { young: ['crew', 'fade', 'curls'] } };
personsOf(STUDENT_LOOKS[0], 7, { cuts }).map(({ hairStyle, beard, person }) => [hairStyle, beard, person.age]);
const people = { count: 40, createCrowds: dressedPeople({ looks: STUDENT_LOOKS, city: 'turkish', cuts }) };
```

A figure builder with `profile: true` gives every face a natural line from the side: forehead, brow, root and tip of the nose, lips and chin, in millimetres before the foot of the nose, spread as they are among men, women and children (`PROFILE`, `geometry/people/face-profile.js`). A look may say its own, as `profile: { chin: -9, tipUp: 12 }`. Without the option a face is as it was.

With `profile` a face is of a kind as well: `everydayFace` (`geometry/people/face-kinds.js`) gives it one of six pairs of eyes (`EYE_KINDS`) and one of six pairs of brows (`BROW_KINDS`), a mouth at ease, and no more bone about the eyes than lets light into them; one in three smiles a little. `bloodOf` lets more blood show in a pale face than in a dark one. The skin of a crowd has freckles where the material is told how many people do:

```js
import { createSurfaceMaterialFactory } from 'roamwright/rendering/materials/surface-material.js';

const { surfaceMaterial } = createSurfaceMaterialFactory();
surfaceMaterial({ kind: 'tri', vc: true, skin: true, person: 'flesh', freckled: 0.2, tex: null, folds: [null, null] }); // every fifth, over the nose and the cheeks
```

Whoever comes near gets a head of their own, hair by hair (`createCrowdHeads`). It takes the plain one's place at once, while their eyes are shut: a figure is told to blink for it (`blinkNow`, `motion/crowds/crowd-face.js`), so that nobody is seen with two faces.

Cuts of hair of today are in `geometry/people/hair-today.js`. `blunt` cuts hair to one line at its `level`, `stout` makes a tail, a plait or a bun thicker, and `curtain` says how far round from behind long hair hangs when it is seen from farther off, in degrees: over 100 it lies round the cheeks, under 80 it stays behind the ears. Hands close on what somebody `has`: a `phone`, a `cup`, an `umbrella`, a `book` by its edge, the `strap` of the pack on their back.

## In a film

An actor is of a people by the same word in their look, and all a film can have somebody do, they do. The further arms follow the first two.

```js
import { createFigurePose, figureActor } from 'roamwright';
import { createPerson } from 'roamwright/rendering/people/person.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('people', 'ferrymen', { title: 'Ferrymen', shoulders: [1.43, 1.24], look: { size: 1.1 } });

const { group, figure, look } = createPerson({ people: 'ferrymen', garb: 'robe', hairStyle: 'long' });
scene.add(group);
const ferryman = figureActor(figure, { id: 'ferryman', look, seed: 0.4, phase: 0 });
Object.assign(ferryman, { active: true, inScene: true, built: true, def: { look } });
const motion = createFigurePose({ clock: () => seconds });
motion.startAct(ferryman, 'beckon');
```

Where a cast is made from data (`motion/films/cast-manager.js`), `look: { people: 'ferrymen' }` in somebody's row is enough.

## Workers

A world with a figure builder of its own (`createFigureBuilder`) whose peoples have `parts` or `shoulders` hands it `putParts` of `geometry/people/person-parts.js`; `createPerson`, the crowds and the streets have it already. A world without such peoples so never loads what makes them.

Tell your peoples in one module that the page and its worker both import. A people whose parts are words alone needs no more than the page: its bodies are sent whole. A part that is a function cannot be sent, so a worker that does not import it leaves those bodies to the page, which makes them while the place loads.

## What is not there yet

- **Far off they have two arms.** From some 40 metres on, all people of a crowd are drawn from a few shared shapes, which have no further arms and no horns.
- **A further arm does what the first of the other side does,** a little less of it. It holds nothing, and has no movement of its own.
- **The few nearest of a crowd** have a finer head and hands. A people with `parts` keeps the plain ones, for the finer ones are a common person's; more `shoulders` alone take nothing from them.
- **The trunk is a person's.** `build`, `size` and `proportions` change it; another trunk does not take its place. What does not stand on two legs is a creature: [Make a new creature](make-a-new-creature.md).
- **A skirt, a coat and a robe** do not answer the wind.
