---
title: rendering/people
---

# rendering/people

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/people/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A boatman who rows his boat himself

`createRower` of `rendering/people/rower.js` ([Groups and places](place.md)). A man at the oars of a small boat: one posed figure that holds the grips of both looms and goes with them, stroke by stroke, with no bones to move.

```js
import { createRower } from 'roamwright/rendering/people/rower.js';

// `boat.ports` are her two oars' (geometry/ships/ship-oars.js), `body` a figure posed as FIGURE_ATTITUDES.rowing
const row = createRower({ parent: boat.group, geometry: body, material, ports: boat.ports });
row(3.2 * seconds); // each frame: how far on the stroke is, radians
```

**Gives back:** Moves him to where the stroke has come to, by the same phase and orders as the oars. It allocates three short lists a call.

## A body on a skeleton that can walk, ride and fight

`createFigureAssembler` of `rendering/people/figure-skeleton.js` ([Wholes](whole.md)). A person's skeleton and the figure put together on it (createFigureAssembler): the bones every figure is skinned to (geometry/bodies/figure-bones.js), the near and far meshes of its body (geometry/people/figure-body.js) bound to them, the grips of its hands, and the mount it rides.

```js
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';
import { createFigureAssembler } from 'roamwright/rendering/people/figure-skeleton.js';

const { assembleFigure } = createFigureAssembler({ material });
const look = { h: 1, c1: 0x4a3626, c2: 0x8a6a4a };
const [far, near] = [1, 0].map(detail => buildBody(look, 7, detail)).map(body => ({ ...body, geo: geometryOf(body.parts) }));
const figure = assembleFigure(look, 'human', far, near);
scene.add(figure.group);
```

**Gives back:** assembleFigure(look, kind, far, near, seed): the figure, its group, meshes, bones, grips and mount; `near` may be null until the near body has come; the seed draws which hand is its own (motion/bodies/body-side.js), and without one it is the right. **Shown by:** [scenes.js](../../examples/scenes.js).

**Made of:**

- `rendering/people/forearm-turn.js`: How the skin of a forearm follows a hand that is turned over.

## A cheap material for the people of a crowd who are far off

`createFarCrowdMaterial` of `rendering/people/crowd-far-material.js` ([Matter and motion](matter.md)). What a crowd's people are drawn with from so far off that neither the weave of their clothes nor a gloss on them can be told: the plain light of day on the colours of their clothes, which costs a part of what cloth and skin do. They cast and take shadows and stand in the fog as the near ones do, and darken in the rain with them.

```js
import { createFarCrowdMaterial } from 'roamwright/rendering/people/crowd-far-material.js';

const damp = { value: 0 }; // 0 dry to 1 soaked, the world's own weather
const createFarMaterial = () => createFarCrowdMaterial({ damp }); // for `createCrowdSystem`
createFarMaterial().isMeshLambertMaterial; // true
```

## A crowd that thins out and grows simpler as the visitor chooses a lower quality

`crowdQuality` of `rendering/people/crowd-quality.js` ([Groups and places](place.md)). What a world's quality settings say of its crowds, for `createCrowdUpdater`, which asks anew in every frame.

```js
import { crowdQuality } from 'roamwright/rendering/people/crowd-quality.js';

const settings = { crowd: 0.8, crowdMaxLod: 3 },
  asks = crowdQuality(settings); // spread into the options of `createCrowdUpdater`
settings.crowd = 0.4; // the next frame shows fewer people
```

**Gives back:** Options of `createCrowdUpdater`.

## A crowd that walks about, startles and is drawn by how near it is, each frame

`createCrowdUpdater` of `rendering/people/crowd-update.js` ([Groups and places](place.md)). Schedules, moves, culls and batches crowds and herds across detail levels.

```js
import * as THREE from 'three';
import { buildCrowdLook } from 'roamwright/geometry/people/crowd-look.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createCrowdAlarms } from 'roamwright/motion/crowds/crowd-alarms.js';
import { crowdPose } from 'roamwright/motion/crowds/crowd-pose.js';
import { createCrowdBatches } from 'roamwright/rendering/people/crowd-batches.js';
import { createCrowdUpdater } from 'roamwright/rendering/people/crowd-update.js';
import { createCrowdVisibility } from 'roamwright/rendering/people/crowd-visibility.js';

const batches = createCrowdBatches({ scene, buildFigure() {}, buildCrowdLook() {}, crowdPose });
const { updateCrowds } = createCrowdUpdater({
  ...{ camera, crowds: [], batches, crowdPose, visibility: createCrowdVisibility(), alarms: createCrowdAlarms() },
  ...{ getTime: () => seconds, getLightDir: () => new THREE.Vector3(0.4, 0.8, 0.4), getSpace: () => ({ id: 'world', ground: groundAt }) },
});
```

**Made of:**

- `rendering/people/crowd-batch-bounds.js`: A crowd batch's step: emptied, then its bounds grown round each member put into it.
- `rendering/people/crowd-coming.js`: Whoever of a crowd rests at something that is still to be laid is not drawn, and then comes into view along with it: scattered pixels, more and more, by the share by which their chairs do (motion/visitor/places-laid.js).
- `rendering/people/crowd-looks-ahead.js`: Asks ahead for the near bodies of the people about a place the eye is coming to, so that nobody there is drawn plain at first.
- `rendering/people/crowd-tiers.js`: Which of a crowd's draws a person is in this frame (crowd-update.js): one of the near ones, bent bone by bone, by how close they are; a light one far off; or, in a press or a great mass, that of the whole press.

## A crowd: many people, drawn for what a few would cost

`createCrowdSystem` of `rendering/people/crowd-system.js` ([Groups and places](place.md)). High-level crowd system facade wiring figure assembly, instanced crowd batches, pose texture, herd skins and rendering, street beasts, frustum visibility, alarms, and per-frame updating from one call.

```js
import * as THREE from 'three';
import { walkRound } from 'roamwright/motion/crowds/crowd-routine.js';
import { createCrowdSystem } from 'roamwright/rendering/people/crowd-system.js';

const crowds = createCrowdSystem({ scene, camera, renderer, clothRadius: 12, getTime: () => seconds, getLightDir: () => new THREE.Vector3(0, 1, 0) });
const porter = { ...walkRound([{ x: 0, z: 0, w: 2 }, { x: 30, z: 0 }], 1.2), role: 'carry' };
crowds.addCrowd([porter], { tones: [0x8c4b3a, 0x385f91], x: 0, z: 0, range: 200, kind: 'city' });
crowds.build();
crowds.updateCrowds(); // once a frame
```

**Gives back:** Crowd system handle with `crowds`, `near` (who walks near the lens, `createNearWalkers`), `addCrowd`, `batches`, `poseTexture`, `herdSkins`, `herdRenderer`, `streetBeasts`, `beastsAbout`, `beastsLed`, `beastsAtRest`, `alarms`, `visibility`, `crowdPose`, `build`, `heads`, `createUpdater`, `updater`, `updateCrowds`, `inSight` (the share of those near before the camera in the last frame who stood there as themselves, 0 to 1), `orderLooksAround`, and `dispose`. **Ends:** `dispose()`. **Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js), [small-world-life.js](../../examples/small-world-life.js).

## A guide, a teacher or a keeper with a few people about them who talk with them

`gather` of `rendering/people/company.js` ([Wholes](whole.md)). The people somebody stands with: they are set down about them, each facing the middle of all, are given what they hold, and talk (motion/people/people-talking.js).

```js
import { gather } from 'roamwright/rendering/people/company.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const hands = { grip: true, leftGrip: true },
  [guide, one, other] = [4, 5, 6].map(seed => createPerson({ seed, ...hands }));
guide.group.position.set(3, 0, 2); // where the first of them stands and faces is kept
const talk = gather(guide, [
  { person: one, at: [-0.7, 0.9], holds: { right: 'cup' } }, // metres to their left (or under 0 their right) and ahead of them
  { person: other, at: [0.6, 1], holds: { left: ['telephone', { colour: 0x2b3a55 }] }, rests: ['pocket', 'hang'] },
]);
// each frame: talk.update(seconds, { visitor: camera.position });
```

**Gives back:** The talk.

## A hand drawn out of blood, mud, paint or dough

`coverHand` of `rendering/people/covered-hand.js` ([Parts](part.md)). What covers somebody's hand to the wrist, blood, mud, flour, gilt, cut to the hand as its fingers lie at that moment and hung on it, a little larger than the skin under it. Its fingertips are told, for what drips from them (`createFallingDrops`, effects/falling-drops.js).

```js
import { Object3D, Scene } from 'three';
import { coverHand } from 'roamwright/rendering/people/covered-hand.js';

const scene = new Scene(), wrist = new Object3D(); // a figure's own: `figure.handR`, with the grip of its fingers, `figure.gripR`
scene.add(wrist);
const { group, tips } = coverHand({ wrist, color: 0x6e1210 });
console.log(tips.length); // 5
group.removeFromParent(); // washed off
```

**Gives back:** What hangs on the wrist, and in its frame where each fingertip is, the thumb's last.

## A hat, a pack or a sword that goes with the body that wears it

`placeWornProp` of `rendering/people/worn-props.js` ([Parts](part.md)). Hats, packs and swords that are not part of a figure's skin and follow one of its bones.

```js
import * as THREE from 'three';
import { placeWornProp } from 'roamwright/rendering/people/worn-props.js';

const hat = { bone: actor.head, obj: new THREE.Mesh(geometry) };
placeWornProp(hat); // each frame, after the pose
```

## A hundred people of a film who sit or stand far off, for one draw

`createStillCast` of `rendering/people/cast-still.js` ([Wholes](whole.md)). The people of a scene who rest far off, drawn together: each pose is worked out once and kept, so a hundred cost one draw.

```js
import { createStillCast } from 'roamwright/rendering/people/cast-still.js';

const still = createStillCast({ scene, material, gatheringOf: actor => actor.gathering });
still.keep(actor); // no longer drawn by himself while he rests
```

**Gives back:** `keep`, `still`, `wake`, `drop`, `track`, `settle`, `warm`, `gatherings`.

**Made of:**

- `rendering/people/cast-still-sources.js`: What a still cast (rendering/people/cast-still.js) bakes besides a far body's own arrays: a lighter body as the workers built it, and a rider's horse, its far skin held from the horse's raising until it is baked and both its skins let go after.
- `rendering/people/still-runs.js`: What a draw of resting bodies shows and keeps (cast-still.js): the runs of the bodies in it that are shown, and the arrays let go once the GPU has them.

## A list of people I placed, given to the crowd that draws them

`registerCrowd` of `rendering/people/crowd-register.js` ([Groups and places](place.md)). Crowd registration: normalizes crowd member specs into monomorphic `CrowdFigure` instances, assigns seeded tints, caches static ground heights, and appends the group to a world's crowd list, either synchronously (`registerCrowd`) or paced across frames (`registerCrowdPaced`).

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { registerCrowd } from 'roamwright/rendering/people/crowd-register.js';

const crowds = [];
registerCrowd(crowds, [{ ax: 0, az: 0, bx: 20, bz: 4, sp: 1.1 }], { tones: [0x667788], x: 10, z: 2, range: 120, kind: 'city', groundAt });
```

**Gives back:** Registered crowd record.

## A painted round shield on a warrior's arm

`createShields` of `rendering/people/figure-shield.js` ([Parts](part.md)). A round shield strapped on a figure's left hand (createShields): a board dished outward, faced with painted hide, an iron rim and a domed iron boss over the fist that holds its grip. It hangs at the side, face out, and comes up before the body as its bearer fights (whoever poses the arm turns it; motion/fights/shield-hold.js turns the board in the hand).

```js
import { createShields } from 'roamwright/rendering/people/figure-shield.js';

const { strapShield } = createShields({ material, radius: 0.36 });
strapShield({ def: { look: { shield: 0x2040c0 } }, handL: actor.handL }); // the look's colour is its paint
```

**Gives back:** strapShield(actor): straps a shield on the left hand (`handL`) of an actor whose look carries one (`def.look.shield`: the colour its face is painted), once its figure is built, and keeps it as `actor.shield`.

## A painting or a severed head whose eyes follow the visitor

`createWatchingEyes` of `rendering/people/watching-eyes.js` ([Wholes](whole.md)). Irises that turn in their sockets to follow someone: the open eyes of the dead that still see (a heap of severed heads whose countless eyes shift toward whoever moves past). One instanced mesh for all of them; `look` turns each toward a point, as far as its socket lets it, and leaves an eye still when the point is behind it. The sockets are given as `geometry/props/remains.js` `severedHead` returns them, in the frame of the object the mesh is added to.

```js
import * as THREE from 'three';
import { createWatchingEyes } from 'roamwright/rendering/people/watching-eyes.js';

const eyes = createWatchingEyes([{ centre: [0, 1.6, 0], forward: [0, 0, 1], radius: 0.012 }]);
scene.add(eyes);
eyes.userData.look(new THREE.Vector3(1, 1.6, 2));
```

**Gives back:** The irises; `userData.look(point)` turns them toward `point`, given in the frame of the mesh's parent.

## A person's fine skin and hair fetched only as the camera comes near

`dropNearSkins` of `rendering/people/figure-near-skins.js` ([Parts](part.md)). The skins of a figure's near body: the body's own, and for a known person (geometry/people/figure-person.js) the flesh of their head and hands and their hair, each a mesh on the same skeleton under the near one, in a material of its own (surface-material.js, `person`). They are given and taken together, so whoever raises a near body late or lets it go (cast-stage.js) minds only the one mesh.

```js
import * as THREE from 'three';
import { NO_SKIN, dropNearSkins, giveNearSkins } from 'roamwright/rendering/people/figure-near-skins.js';

const near = new THREE.SkinnedMesh(NO_SKIN, material);
giveNearSkins(near, geometry); // as the camera comes near
dropNearSkins(near); // and as it goes
```

## A real face on whoever of a crowd stands near

`createCrowdHeads` of `rendering/people/crowd-heads.js` ([Groups and places](place.md)). The near heads and hands of a crowd: the few people nearest the eye are drawn with the head and the hands a known person has (geometry/people/figure-person.js: skin, eyes, the strands of the hair, fingers that bend: crowd-hands.js), and everybody else with their body's plain ones. Each head stands on its body's own row of the poses, so that it goes with every step; it blinks, looks and speaks (motion/crowds/crowd-face.js). Heads are made elsewhere when somebody comes near (`order`) and sent to the card one a frame. One takes the plain head's place at once, the plain one drawn in under it (crowd-heads-shader.js), and does so behind a blink of its wearer's: two faces that are not quite alike are never seen through one another. Heads are let go when others need the room.

```js
import { createCrowdHeads } from 'roamwright/rendering/people/crowd-heads.js';

const heads = createCrowdHeads({
  scene,
  createMaterials: () => ({ flesh: material, hair: material }), // those of a person
  order: async () => null, // has a head made of a look: a worker's `crowdJobs` do it
});
```

**Made of:**

- `rendering/people/crowd-hands.js`: The bones of a crowd's near hands (geometry/people/crowd-hands.js): from what somebody does, how each of their fingers lies in this frame.

## A rope from waist to waist of climbers or prisoners who walk in a row

`createTiedRope` of `rendering/people/tied-rope.js` ([Parts](part.md)). A rope tying people together at the waist, one to the next: from each one's hips to the next one's, hanging slack between them, and going with them as they move. One tube for the whole rope, its points worked out again each tick into the same arrays (`geometry/shapes/sagging-tube`). A figure is read as the engine's actors are: its hips (`pelvis`) where it has them, else its ground position (`x`, `z`, `group.position.y`) and `height`, and the way it faces (`yaw`). A rope held in the hand (`hold: 'hand'`) runs from each figure's right hand (`handR`) instead, where it has one. A fixed point (a `THREE.Vector3` in the world) may be tied in among the people: a line made fast to a rail, or running down into the water.

```js
import * as THREE from 'three';
import { createTiedRope } from 'roamwright/rendering/people/tied-rope.js';

const rope = createTiedRope({ most: 3 });
scene.add(rope);
rope.userData.tie([0, 2, 4].map(x => new THREE.Vector3(x, 0, 0))); // where each of them is; they may go on
rope.userData.tick(); // each frame
```

**Gives back:** The rope; its one mesh casts shadows and is never culled (it is wherever its people are). **Shown by:** [scenes-tied.js](../../examples/scenes-tied.js).

## A severed head, a mask or an oracle's head that looks about and blinks

`createBlinkingHead` of `rendering/people/blinking-head.js` ([Wholes](whole.md)). A cut-off head that has not stopped living: it blinks in its own time, wherever it is carried or has come to rest. The shape is `severHead`'s (geometry/people/severed-head.js) and is made once for all of the same `name`.

```js
import { createBlinkingHead } from 'roamwright/rendering/people/blinking-head.js';

const head = createBlinkingHead({ skin: 0x8a7a70, hair: 0x2a2220 }, { name: 'the oracle', eyes: 0xc9c3ae, smile: 0xcfc8b4, material, nth: 2 });
scene.add(head.group);
head.update(seconds); // since it was shown
```

**Gives back:** `update` is told how long it has been seen.

## A statue of somebody or of a beast, in bronze, marble or stone, on its base with words

`createStatue` of `rendering/people/statue.js` ([Wholes](whole.md)). A statue: a person of `createPerson` in their clothes, or any figure of yours, a beast, a group, cast in bronze or hewn in stone, at any height, with what stands beside it, on a base of its own parts with words cut into it. The years are on it: rain, green, dirt in its folds, places that hands have rubbed bright.

```js
import * as THREE from 'three';
import { createStatue } from 'roamwright/rendering/people/statue.js';

const poet = createStatue({
  person: { age: 70, hairStyle: 'short', wears: ['shoes', 'trousers', 'buttoned shirt', 'blazer'].map(cut => ({ cut })) },
  people: { kinds: todaysGarments() }, // from geometry/people/wardrobe-today.js
  move: ['reach', { to: [0.42, 0.9, 0.12], hand: 'right' }],
  beside: [{ thing: 'stonePillar', at: [0.45, 0, 0.12], high: 0.85 }], // under that hand
  tall: 2.6,
  base: { steps: { count: 2, wide: 3 }, name: { text: 'THE POET' } },
});
scene.add(poet.group);

const carvedLion = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 1.2).translate(0, 1, 0)); // any shape of yours
const lion = createStatue({ figure: carvedLion, stuff: 'marble', tall: 1.8, base: { sides: 4, slab: null }, age: 0.9 });
```

**Gives back:** `stands` is how high its feet are over the ground, `high` the whole of it; `solids` as `addHouses` takes them; `ready`, once the figure is on its base. **Ends:** `dispose()`. **Shown by:** [bilkent/gate-circle.js](../../examples/bilkent/gate-circle.js), [bilkent/world.js](../../examples/bilkent/world.js).

## Arrows and javelins that fly between two hosts and raise dust where they land

`createTroopVolleys` of `rendering/people/troop-volleys.js` ([Groups and places](place.md)). Instanced arrow/javelin volley pool bound to `createVolleyState`, warming its shader asynchronously before drawing and firing optional impact-dust and launch-foley callbacks with zero per-frame allocations.

```js
import { createTroopVolleys } from 'roamwright/rendering/people/troop-volleys.js';

const volleys = createTroopVolleys({ group: worldGroup, camera });
```

**Gives back:** `mesh`, `reset`, `launch`, `loose`, `draw`.

## Edges without stairs on whoever walks close by

`createNearWalkers` of `rendering/people/near-walkers.js` ([Parts](part.md)). Who walks near the lens in a frame, and where they were drawn: temporal anti-aliasing carries their points back by their own steps (`carryWalkers`, rendering/picture/taa.js), or what is a dozen pixels further on in each frame would show the hard stairs of one frame alone at its hems and arms.

```js
import { createNearWalkers } from 'roamwright/rendering/people/near-walkers.js';

const near = createNearWalkers();
near.begin(); // each frame, before the crowd is laid
near.note({ name: 'whoever comes by' }, { x: 2, y: 0, z: 3, scale: 1, distanceSquared: 13 }); // whoever walks and is drawn
console.log(near.list.length); // 1
```

**Gives back:** `list`, `begin`, `note`.

## Far people who walk though nobody works out their steps

`bakeCrowdWalks` of `rendering/people/crowd-walks.js` ([Groups and places](place.md)). The walk of a far crowd, posed once and kept as rows of a texture.

```js
import { farCrowdFigure } from 'roamwright/geometry/people/crowd-far.js';
import { bakeCrowdWalks } from 'roamwright/rendering/people/crowd-walks.js';

const pose = () => {}; // a crowd's own is `crowdPose`
const [walk] = bakeCrowdWalks([farCrowdFigure('distant')], { tall: 1 }, pose); // a texture to each far body
```

## Figures of my world's people for a cast or a crowd, from my own builder of bodies

`createFigureMaker` of `rendering/people/figure-maker.js` ([Wholes](whole.md)). People's figures from whatever builds their bodies and whatever puts them on bones: a body for near by and one for far off on one skeleton, made here or by a worker beforehand, and the near one later where it was left out.

```js
import * as THREE from 'three';
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { createFigureMaker } from 'roamwright/rendering/people/figure-maker.js';
import { createFigureAssembler } from 'roamwright/rendering/people/figure-skeleton.js';

const cloth = new THREE.MeshStandardMaterial({ vertexColors: true });
const { buildFigure, nearBody } = createFigureMaker({ ...createFigureBuilder(), ...createFigureAssembler({ material: cloth }) });
const ferryman = buildFigure({ garb: 'tunic', c1: 0x4a5a66 }, 5, false); // for now only the body seen from afar
scene.add(ferryman.group);
nearBody({ garb: 'tunic', c1: 0x4a5a66 }, 5).attributes.position.count > ferryman.lo.geometry.attributes.position.count; // true
```

**Gives back:** `buildFigure` makes a figure: `near` false leaves the near body for later, and `bodies` are those a worker has made already, the far one first; what is not among them is built here. `nearBody` gives the near body's geometry for a figure that was made without it, from what a worker `built` or built here; `farBody` the far one's, of a builder's `parts`. **Shown by:** [scenes.js](../../examples/scenes.js).

## Flags and standards carried at the head of a marching troop

`createTroopStandards` of `rendering/people/troop-standards.js` ([Groups and places](place.md)). Carried troop standards: instanced pole and flag meshes built per faction/body, tracked into the standard-bearer's posed right fist while standing or riding, and toppled flat onto sloped terrain when the bearer falls.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { createTroopStandards } from 'roamwright/rendering/people/troop-standards.js';

const { kitNew, kitAt } = createHouseKit({ shapes: createUnitShapes() });
const standards = createTroopStandards({ kitNew, kitAt, kitInstanced: () => [], propStandard() {}, standardOf: () => [0x6e2824, 0xd4c298] });
```

**Gives back:** `makeStandards`.

## Glasses with real lenses, on somebody's face or on a table

`createGlasses` of `rendering/people/glasses.js` ([Parts](part.md)). Glasses whose lenses are looked through: the engine's part (geometry/people/glasses-part.js) with a frame that shines, metal that is polished and tinted glass that colours what is behind it, mirrors the sky faintly and throws a thinner shadow than its frame.

```js
import { createPerson } from 'roamwright/rendering/people/person.js';
import { createGlasses, wearGlasses } from 'roamwright/rendering/people/glasses.js';

const pair = createGlasses({ tint: 0xc8641e, tintAbove: 0x6a3a1c, inlay: 0xd0d4d8 });
scene.add(pair.group);
const reader = createPerson({ age: 60 });
wearGlasses(reader, { frame: 0x141210 }); // or on a person of createPerson, fitted to their nose and ears
```

**Gives back:** The pair, resting with its bridge on the origin and looking along +z. **Ends:** `dispose()`. **Shown by:** [bilkent/graduate-company.js](../../examples/bilkent/graduate-company.js), [bilkent/graduate.js](../../examples/bilkent/graduate.js).

## Hair, a beard, brows and lashes on any head

`createHair` of `rendering/people/hair.js` ([Parts](part.md)). Hair by itself: a head of hair, a beard, brows and lashes for any head, one mesh a world sets where it likes. With nothing passed it is short brown hair on the engine's own head. A person of the engine (createFigureBuilder, geometry/people/figure-body.js) has theirs already.

```js
import { createHair } from 'roamwright/rendering/people/hair.js';

const hair = createHair({ cut: 'cropped', beardCut: 'short', hairColour: 0x7a4a34, grey: 0.25 });
scene.add(hair.mesh);
```

**Gives back:** The mesh, in the measure and from the origin of `head`, to be added beside it (without one: metres, from the middle of the head at the height of its pupils); `scalpAt` how thick hair stands over a point of the engine's head (millimetres); `shadeScalp` tints the colours of a head (three linear numbers a point) where hair stands on it, so that no bare skin shows between the locks; `dispose` lets its arrays go. **Ends:** `dispose()`.

## Horses under a troop of riders, and the ox carts behind them

`createTroopMounts` of `rendering/people/troop-mounts.js` ([Groups and places](place.md)). Instanced troop mounts, baggage cattle herds, lances, and ox-drawn wagons: poses cast on worker pools or over the page's frames, drawn by rendering/animals/pose-beasts.js, and rider seat-bounce/lean readouts.

```js
import { createTroopMounts } from 'roamwright/rendering/people/troop-mounts.js';

const mounts = createTroopMounts(); // its beasts are cast at the first `orderBeasts()`, or as a troop asks for them
```

**Gives back:** `makeMounts`, `makeHerd`, `makeWagons`, `orderBeasts`.

## How a crowd's looks, paces and colours are laid out for the card

`poseRowFor` of `rendering/people/crowd-rows.js` ([Groups and places](place.md)). The crowd pose texture's rows for every member of the crowds batched together: each one's look, pace and stride, and its clothes', skin's and hair's tints written into the pose array. Planned a slice at a time (a generator) so that the tens of thousands of a land's hosts are planned over frames, and swapped into the batches at once (`crowd-batches.js`).

```js
import { poseRowFor } from 'roamwright/rendering/people/crowd-rows.js';

const row = poseRowFor(7, true, 4); // where the next of a crowd, who has four arms, is written
```

**Gives back:** The row; whoever has more arms has the one after it too.

## How finely somebody is drawn at a distance, as a crowd does it

`crowdLevel` of `rendering/people/crowd-levels.js` ([Matter and motion](matter.md)). The levels a crowd draws its people at: the handover distances between the near, medium and light rigged forms and the shared walker beyond, widened by a zoomed camera's magnification (capped for the nearer forms).

```js
import * as THREE from 'three';
import { crowdLens, crowdLevel } from 'roamwright/rendering/people/crowd-levels.js';

const lens = crowdLens(new THREE.PerspectiveCamera(50)),
  level = crowdLevel(12 ** 2, 0, lens); // 12 m away: 3 is the finest, 0 the far form
```

## Many bodies that writhe, struggle or turn in their sleep, each in its own time

`stirringFigures` of `rendering/people/stirring-figures.js` ([Groups and places](place.md)). Many figures that stir where they are bound: the dead writhing in a gate, sleepers who turn, a host in chains. One body in two attitudes (posed-figure.js), and each of its copies goes from the one to the other and back in its own time. The graphics card mixes the two, so a hundred of them cost the script nothing in a frame.

```js
import { geometryOf, mulberry32, posedFigureGeometry } from 'roamwright';
import { stirringFigures } from 'roamwright/rendering/people/stirring-figures.js';

// a body of the page's `buildBody`, on bones by its `assembleFigure`, fixed in each of two attitudes
const look = { garb: 'skin', h: 1, w: 1, skin: 0x8a6a50, hair: 0x2a2018, hairStyle: 'short' },
  posed = attitude => {
    const built = buildBody(look, 7, 1);
    return posedFigureGeometry(assembleFigure(look, 'human', { ...built, geo: geometryOf(built.parts) }), attitude);
  };
const clock = { value: 0 }; // seconds; the world winds it on each frame
stirringFigures(scene, [posed({ arms: [-2.4, -2.2], legs: [-0.3, 0.1] }), posed({ arms: [-2.8, -1.7], legs: [-0.7, 0.2], shins: [0.8, 0.2], nod: -0.4 })], material, [{ at: matrix, tone: 0x3a2c20 }], { clock, random: mulberry32(5) });
```

## Many riders on their mounts in one draw, seated, rising and getting down

`createMountedCompany` of `rendering/people/mounted-stances.js` ([Groups and places](place.md)). A company in the saddle, drawn as one: every rider of the same look, seated astride with his soles where the stirrups are, rising as the mount comes down, standing on a slope with one knee more bent than the other, and tucked for the leap off. Each stance is a figure fixed in it (posed-figure.js), and the draw goes from one to the next by how much of each it is told. The one rider the lens is close to may be a mesh of his own, finely made.

```js
import { createMountedCompany, SADDLE } from 'roamwright/rendering/people/mounted-stances.js';

export function ridersOf(buildBody, look) {
  const { mesh } = createMountedCompany({
    ...{ count: 12, look, seed: 3, buildBody, saddle: { ...SADDLE, hip: 1.1 } },
    seated: { bow: 0.3, arms: -0.6, fore: -0.5 },
    stances: [{ reach: [0.3, 0.3], bow: 0.1, arms: 0.1, fore: -0.7 }], // up in the stirrups
  });
  mesh.setMorphAt(0, { morphTargetInfluences: [0.5] }); // the first half risen
  return mesh; // its instances are set as any other's
}
```

**Gives back:** Neither is culled by its bounds; `close` is set by its own matrix.

## One person of my own making, whose head, hands or feet may be another's, and who moves

`createPerson` of `rendering/people/person.js` ([Wholes](whole.md)). One person in one call, put together from the engine's parts: a trunk with a head, arms, hands, legs and feet on its joints, clothes on them, and bones a movement turns. Every part is given back by its name with its joints, and each may be another one, one of yours among them.

```js
import { createPerson } from 'roamwright/rendering/people/person.js';

const smith = createPerson({ skin: 0x8a5a3c, age: 55, build: 1.2, wears: [{ cut: 'tunic', colour: 0x6a4a3a }, { cut: 'hose', colour: 0x2c2a28 }] });
scene.add(smith.group);
smith.move('walk');
// each frame: smith.update(seconds, camera.position); told where the eye is, they go over to a plain body from afar
```

**Shown by:** [bilkent/graduate-company.js](../../examples/bilkent/graduate-company.js), [bilkent/graduate.js](../../examples/bilkent/graduate.js).

## People in a room at night who are as well lit as the room

`crowdRoomLight` of `rendering/people/crowd-room-light.js` ([Groups and places](place.md)). The light of lit rooms on those of a crowd who are in them: a room's lamps are baked into its walls and furniture, and light nobody by themselves. Whoever is `inRoom` gets what they give in the middle of a room of today, much from above, a third of it from the side, little from below.

```js
import { crowdRoomLight } from 'roamwright/rendering/people/crowd-room-light.js';

const roomLight = crowdRoomLight(); // for `createCrowdSystem({ roomLight })`
roomLight.value.setRGB(1, 0.9, 0.76).multiplyScalar(0.96); // as bright as the lamps burn: `lightRooms` of a world's people, `lampLight` of a walk-in kit
```

**Gives back:** The uniform they share: the lamps' colour, as bright as they burn now; black, none.

## People of a crowd who make way for one another and look up as one passes

`peopleNear` of `rendering/people/crowd-minding.js` ([Groups and places](place.md)). What the crowd updater keeps for people who mind one another: the record of the member at hand, with where they look, and the step that lays their sidestep and glance over their routine (motion/crowds/crowd-company.js); how they turn, and the ground they stand on.

```js
import { peopleNear } from 'roamwright/rendering/people/crowd-minding.js';

const near = peopleNear({
  eye: { x: 0, z: 0 },
  space: { id: 'world', ground: () => 0 },
  crowds: [{ list: [{ x: 3, z: 4, height: 1.7 }] }],
});
console.log(near.length); // who stands within 40 metres of a point
```

**Gives back:** Where their feet are, metres.

## People who never move: oarsmen, the fallen on a battlefield, statues

`posedFigureGeometry` of `rendering/people/posed-figure.js` ([Groups and places](place.md)). A figure fixed in one attitude, as plain geometry: oarsmen at their benches, the fallen of a battle, the people of a city turned to stone. A figure is built as any other is, its bones are set once, and its skin is worked out where they leave it; what comes back is drawn many times over as instances, with no bones to move.

```js
import { FIGURE_ATTITUDES, placePosedFigures, posedFigureGeometry } from 'roamwright/rendering/people/posed-figure.js';

const seated = posedFigureGeometry(actor, FIGURE_ATTITUDES.seated);
placePosedFigures(scene, seated, material, [[0, 0, 0, 0.4], [2, 0, 0, 1.8]]); // x, y, z and the way each faces
```

**Shown by:** [scenes-fallen.js](../../examples/scenes-fallen.js).

## People, souls or spirits shut up in a jewel, a sphere, a bubble or a phial

`crowdedOrb` of `rendering/people/crowded-orb.js` ([Groups and places](place.md)). A hollow ball of clear stone packed with figures who writhe in it, so close that none can get away: prisoners in a jewel, souls in a phial, a drowned host in a drop of water. From outside one looks through its skin at those who press against it; from inside its wall shuts out all else. The figures are one draw, and the skin two.

```js
import * as THREE from 'three';
import { crowdedOrb } from 'roamwright/rendering/people/crowded-orb.js';
import { createLitRimStone } from 'roamwright/rendering/materials/lit-rim-stone.js';

const atRest = new THREE.CapsuleGeometry(0.25, 1.3, 4, 8), // one body in two attitudes, as for the stirring figures
  strained = atRest.clone().rotateX(0.6);
const orb = crowdedOrb(scene, {
  at: [0, 30, 0],
  radius: 18,
  attitudes: [atRest, strained],
  material: createLitRimStone(),
  skin: createLitRimStone({ opacity: 0.4 }),
  wall: 0x184830,
  clock: { value: 0 }, // seconds, wound on by the world
});
```

**Gives back:** `dispose` leaves the materials given to their owner. **Ends:** `dispose()`.

## Rowers and passengers in the small boats of a harbour

`boatCrew` of `rendering/people/boat-crew.js` ([Groups and places](place.md)). Those who sit in a small boat, as one set of arrays in her own frame, worker-safe: men at her oars, passengers on her thwarts. A moored fleet carries them on every boat of a kind with no more work a frame (`createMooredFleet`, `aboard`). A man whose stroke is to be seen from beside him is `createRower`.

```js
import { boatCrew } from 'roamwright/rendering/people/boat-crew.js';
import { SHIP_PRESETS } from 'roamwright/geometry/ships/ship-presets.js';

const crew = boatCrew({
  ship: SHIP_PRESETS.waterSkiff,
  people: [
    { thwart: 1, does: 'rowing', look: { h: 1, w: 1, skin: 0xc99a7b, hair: 0x211914, wears: [{ cut: 'tunic', colour: 0x9c8f78 }] } },
    { thwart: 3, does: 'seated', looksAft: false, look: { h: 1, w: 1, skin: 0xd6a784, hair: 0x2d2420, garb: 'robe', c1: 0x69352c, c2: 0x2b2520 } },
  ],
});
crew.near; // some 3,000 triangles each; crew.far, forty
```

**Gives back:** Arrays for `geometryOf`, in the boat's frame, her bow to -z, with the colours at their corners. **Shown by:** [istanbul-1580/worker.js](../../examples/istanbul-1580/worker.js).

## Somebody for an advertisement, a poster or a film on a screen

`createScreenActor` of `rendering/people/screen-actors.js` ([Wholes](whole.md)). People to be on screens (`rendering/light/screen-cast.js`): each made as `createPerson` makes one, in the clothes of today, moving as asked, and filmed twice, once whole and once close, where they look into the camera, turn, smile and blink.

```js
import { createScreenActor } from 'roamwright/rendering/people/screen-actors.js';
import { createScreenCast } from 'roamwright/rendering/light/screen-cast.js';

const singer = createScreenActor({ fem: true, hairStyle: 'wavy', skin: 0x8a5a3c, does: ['cheer', 'stand'], wears: [{ cut: 'dress', colour: 0xc02040 }] }),
  walker = createScreenActor({ hairStyle: 'fade', does: ['walk'], mood: 'proud', turned: 0.4, wears: [{ cut: 'jeans', colour: 0x2a3850 }] }),
  elder = createScreenActor({ age: 0.9, hairStyle: 'combed', smiles: 1, does: ['nod', 'stand'] });
const cast = createScreenCast({ faces: [singer.face, elder.face], figures: [singer.figure, walker.figure] });
```

**Gives back:** `face`, `figure`, `person`.

## Somebody of my own making who comes into my world without the page standing still

`personJobs` of `rendering/people/person-jobs.js` ([Wholes](whole.md)). The bodies of people a page knows by name, built on a worker: somebody in clothes of their own takes some seconds, which no page has while it is looked at.

```js
import { createPerson } from 'roamwright/rendering/people/person.js';
import { personJobs } from 'roamwright/rendering/people/person-jobs.js';

// what they are made of, in a module that the page and its worker both read
const people = { smith: { person: { seed: 3, age: 55, build: 1.2 } } };
// the worker does it with the rest of its work: `attachWorker({ port: self, jobs: { ...worldJobs(), ...jobs } })`
const jobs = personJobs(people);
// and the page asks for it by `world.workers.run('person bodies', { name: 'smith' })`
const smith = createPerson(people.smith.person, { bodies: jobs['person bodies']({ name: 'smith' }) });
```

**Gives back:** The jobs, for `attachWorker`. The first gives `{ near, far }`, the `bodies` `createPerson` takes. **Shown by:** [bilkent/own-jobs.js](../../examples/bilkent/own-jobs.js).

## Somebody of my own making who stands in a place of my world and turns to whoever comes near

`standPerson` of `rendering/people/standing-person.js` ([A world](world.md)). Somebody of one's own who stands in their place in a world: a guide at a gate, a keeper beside a door, a man by a statue. A worker builds them, their shapes go to the card a part in each frame, nobody walks through them, and they heed what goes on about them. Who they are, where they stand and what they look at is told.

```js
import { createPerson } from 'roamwright/rendering/people/person.js';
import { standPerson } from 'roamwright/rendering/people/standing-person.js';

// `keeper` is one of the people of the worker's `personJobs`; `build` is the `build` of `createWorld`, given the world
const build = world => {
  const keeper = standPerson(world, {
    name: 'keeper',
    make: bodies => createPerson({ seed: 3, age: 55 }, { bodies }),
    at: { x: 4, z: -7, yaw: Math.PI },
    heeds: { near: 3, sights: [{ x: 0, y: 2, z: -30 }] },
  });
  return seconds => keeper.update(seconds); // once a frame
};
```

**Gives back:** `ready` is kept with them once they stand. `update` goes once a frame: the seconds since the last, and the bodies of whoever moves about. **Shown by:** [bilkent/world.js](../../examples/bilkent/world.js).

## Somebody with a coffee, a telephone or a thing of mine in the hand

`holdInHand` of `rendering/people/held-in-hand.js` ([Wholes](whole.md)). A thing put into somebody's hand, in its own size whatever theirs is, with the fingers closed on it: a paper cup, a telephone, or a thing of one's own that is round or flat. It goes with the hand from then on; what the arm does with it is another's (motion/people/standing-hands.js), who takes what this gives back.

```js
import { holdInHand } from 'roamwright/rendering/people/held-in-hand.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const friend = createPerson({ seed: 4, grip: true, leftGrip: true }), // fingers that bend
  coffee = holdInHand(friend, 'cup', { hand: 'right', sleeve: { color: 0x2f5a46 } });
coffee.name; // 'cup': for `createStandingHands` and `createTalk`, as `holds: { right: coffee }`
```

**Gives back:** `thick`: half its thickness, `rim` and where their `lips` are, in the figure's own metres. **Ends:** `dispose()`.

## The ball of a match somebody watches

`createGameBall` of `rendering/people/game-ball.js` ([Groups and places](place.md)). The ball of each game (`createCourtGame` or `createBowlingGame`), drawn. It is where the players have it, turns as it flies, and is put away while nobody plays.

```js
import { MeshStandardMaterial } from 'three';
import { createCourtGame } from 'roamwright/motion/towns/court-game.js';
import { createGameBall } from 'roamwright/rendering/people/game-ball.js';

const game = createCourtGame({ court: { x: 0, z: 0 } }), // one of the `movers` of a world's people
  ball = createGameBall(scene, new MeshStandardMaterial({ vertexColors: true })); // in a house its kit's `inside.cloth`
const movers = [game];
onFrame(seconds => ball.follow(movers, seconds));
```

**Gives back:** `mesh`, `follow`, `dispose`. **Ends:** `dispose()`. **Shown by:** [bilkent/building.js](../../examples/bilkent/building.js), [bilkent/world.js](../../examples/bilkent/world.js).

**Made of:**

- `rendering/people/bowling-pieces.js`: One rack drawn as instances of a single tenpin.

## The objects a crowd holds, with one material for all of them

`createThingsAtHand` of `rendering/people/things-at-hand.js` ([Parts](part.md)). Draws what a crowd's people have in their hands and laps (crowd-pastimes.js says where): one draw for each form of a kind that anybody near has, none where nobody has any.

```js
import { createThingMaterial, createThingsAtHand } from 'roamwright/rendering/people/things-at-hand.js';

const things = createThingsAtHand({ parent: scene, createMaterial: createThingMaterial });
const member = { ph: 0.35, bag: true, settled: 1 };
const place = { x: 0, y: 0, z: 0, s: 1, rx: 0, ry: 0, rz: 0 };
things.begin(); // each frame, before the crowd is gone through
things.show(member, place); // for each who is near
things.end();
```

**Gives back:** `begin`, `show`, `end`, `dispose`. **Ends:** `dispose()`.

## The shape of a statue, or of any figure at rest, made on a worker as one still mesh

`statueJobs` of `rendering/people/statue-shape.js` ([Wholes](whole.md)). The shape of a statue before it is cast: a person in their clothes, or any figure, at rest, with what stands beside it, as one still shape. A dressed person takes seconds to make, so a page has it made on a worker.

```js
import * as THREE from 'three';
import { statueJobs } from 'roamwright/rendering/people/statue-shape.js';
import { createStatue } from 'roamwright/rendering/people/statue.js';

// the statues of a world by names of your own; most have a `person` in place of a `figure`
const statues = { sage: { figure: new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.1).translate(0, 0.85, 0)), stuff: 'marble', tall: 2 } };
// the world's worker does it with the rest of its work: `attachWorker({ port: self, jobs: { ...worldJobs(), ...jobs } })`
const jobs = statueJobs(statues);
// and the page asks for it by `world.workers.run('statue shape', { name: 'sage' })`: the base stands at once, the figure on it as soon as it is made
const statue = createStatue({ ...statues.sage, shape: Promise.resolve(jobs['statue shape']({ name: 'sage' })) });
await statue.ready;
```

**Gives back:** The job, for `attachWorker`. **Shown by:** [bilkent/own-jobs.js](../../examples/bilkent/own-jobs.js).

## Thousands of people in one draw, each in a pose of its own

`createCrowdBatch` of `rendering/people/crowd-skinning.js` ([Groups and places](place.md)). Draws a crowd's bodies: many people in one draw, each bent by its own row of bones in a texture, and lighter copies of them for the distance and for shadows.

```js
import * as THREE from 'three';
import { createCrowdBatch } from 'roamwright/rendering/people/crowd-skinning.js';

const casting = [new THREE.MeshDepthMaterial(), new THREE.MeshDistanceMaterial()];
const walkers = createCrowdBatch(scene, geometry, { name: 'walkers', capacity: 200, material, casting });
```

**Gives back:** `mesh`, `first`, `rows`, `count`, `capacity`, `casts`, `casting`, `depthFirst`, `afterDepthOrder`, `shadow`, `shadowRows`, `shadowCount`, `shadowCapacity`, `shadowIndependent`.

**Made of:**

- `rendering/people/crowd-own-shader.js`: The part of a crowd's vertex shaders that makes each one their own: the one resting body of a look, bent by the person's last texel (geometry/people/crowd-own.js) into their face and girth, without what others of the look wear, and in their second colour.

## Thousands of townspeople drawn in a few calls, each with a face and clothes near by

`createCrowdBatches` of `rendering/people/crowd-batches.js` ([Groups and places](place.md)). Instanced crowd batch management: caches crowd materials, warms near-figure shaders ahead of need, orders welded look geometries from a worker pool, bakes distant/remote gait walk textures, and allocates the per-person pose texture and instanced draw/shadow batches. The optional depth pass rejects hidden fragments before the much more expensive colour pass.

```js
import { createCrowdLookBuilder } from 'roamwright/geometry/people/crowd-look.js';
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { crowdPose } from 'roamwright/motion/crowds/crowd-pose.js';
import { createCrowdBatches } from 'roamwright/rendering/people/crowd-batches.js';
import { createFigureAssembler } from 'roamwright/rendering/people/figure-skeleton.js';

const { buildBody } = createFigureBuilder(),
  { assembleFigure } = createFigureAssembler({ material });
const batches = createCrowdBatches({
  ...{ scene, crowdPose, buildCrowdLook: createCrowdLookBuilder({ buildBody }) },
  buildFigure: (look, seed, near, bodies) => assembleFigure(look, 'human', bodies[0], bodies[1] ?? null),
});
```

**Made of:**

- `rendering/people/crowd-append.js`: Incremental crowd batch and pose-texture growth helpers used by `crowd-batches.js`: uploads contiguous pose-texture row bands, appends new member tints into reserved tail rows (or grows the pose texture preserving existing rows verbatim), and grows only overflowed instanced batches in place.
- `rendering/people/crowd-point-shadow.js`: Keeps a crowd out of the lamp shadows it cannot fall into, which would otherwise draw every figure six times.
- `rendering/people/crowd-wanted-looks.js`: The looks a crowd is waiting for: which people's bodies are wanted, how near whoever wears them is, and which of them the workers have been asked for.
- `rendering/people/crowd-warm.js`: Stand-ins that make the graphics card ready for a crowd before the first person is in sight, so that nobody's arrival holds a frame.

## To add a crowd to a place that is already being shown

`createCrowdLifecycle` of `rendering/people/crowd-lifecycle.js` ([Groups and places](place.md)). Crowd prepare-and-batch lifecycle around `createCrowdBatches`: registers crowd groups, caches shared distant/remote walk geometries, bakes their walk textures when the walker rig is ready, and rebuilds instanced batches whenever the registered crowd count changes.

```js
import { buildCrowdLook } from 'roamwright/geometry/people/crowd-look.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { crowdPose } from 'roamwright/motion/crowds/crowd-pose.js';
import { createCrowdBatches } from 'roamwright/rendering/people/crowd-batches.js';
import { createCrowdLifecycle } from 'roamwright/rendering/people/crowd-lifecycle.js';

const crowds = [];
const { addCrowd } = createCrowdLifecycle({ crowds, groundAt, batchManager: createCrowdBatches({ scene, buildFigure() {}, buildCrowdLook() {}, crowdPose }) });
addCrowd([{ ax: 0, az: 0, bx: 20, bz: 0, sp: 1.1, ph: 0.2, s: 1 }], { kind: 'city', tones: [0x667788], x: 10, z: 0, range: 120 }); // one who walks between two places
```

**Gives back:** `addCrowd`, `addCrowdPaced`, `prepareCrowds`, `prepareWhenReady`, `batchCrowds`, `batchCrowdsPaced`, `releaseSpace`, `clearFarFigures`.

## To know who of a crowd is in the picture, in the water's mirror or throws a shadow into it

`createCrowdVisibility` of `rendering/people/crowd-visibility.js` ([Groups and places](place.md)). Frustum, planar-reflection, and directional shadow-box visibility tests for instanced crowds, reusing internal scratch matrices and vectors with zero per-frame allocations.

```js
import { createCrowdVisibility } from 'roamwright/rendering/people/crowd-visibility.js';

const visibility = createCrowdVisibility(); // `createCrowdUpdater` asks it, for each frame
```

## Two armies of a film that march, form up and clash

`createTroopDirector` of `rendering/people/troop-director.js` ([Groups and places](place.md)). Troop director rendering binding: raises scene hosts into instanced crowd batches, mounts, herds, wagons, carried standards, and ballistic volley shafts, stepping formations and effects each frame with zero per-frame allocations.

```js
import { createTroopDirector } from 'roamwright/rendering/people/troop-director.js';

const director = createTroopDirector({ camera, getTime: () => seconds, addCrowd: () => ({}) }); // a page's own `addCrowd` is `createCrowdLifecycle`'s
```

**Gives back:** `raiseHost`, `cue`, `resetHost`, `resetAll`, `releaseSpace`, `hostTroop`, `getHost`.

## Inner parts that several share

- `rendering/people/crowd-far-batches.js`: The draws of a crowd far off: light bodies and the shapes that stand for their shadows, and who of a mass is moved on in which frame.
- `rendering/people/crowd-heads-shader.js`: What a crowd's shaders do for its near heads (crowd-heads.js): a body whose own plain head is stood in for draws that head in under the near one.
- `rendering/people/crowd-rig.js`: Crowd figure GPU geometry and lightweight Euler skeleton rig for instanced crowd pose-texture skinning.
