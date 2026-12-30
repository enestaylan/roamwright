---
title: rendering/ships
---

# rendering/ships

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/ships/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A gangway from the quay to a ship that rolls

`createMovingGangway` of `rendering/ships/moving-gangway.js` ([Wholes](whole.md)). A boarding bridge with a fixed hinge and a shoe that follows a rolling deck.

```js
import * as THREE from 'three';
import { createMovingGangway } from 'roamwright/rendering/ships/moving-gangway.js';

const bridge = createMovingGangway({ shore: new THREE.Matrix4().setPosition(0, 1.5, 0), shoe: new THREE.Matrix4().setPosition(0, 1.8, 0), length: 4 });
scene.add(bridge.mesh);
bridge.update(new THREE.Matrix4().setPosition(0, 0, 4)); // each frame: where the hull is
```

## A harbour full of ships that ride at their moorings

`mooredMatrix` of `rendering/ships/moored-fleet.js` ([Groups and places](place.md)). The vessels moored in a harbour, drawn as instances of their kinds: near the viewer each in full, plank by plank, further off as her light hull, all in a few draw calls. Each rides the water at her berth, lifting, rolling and snubbing at her lines, each in her own time. A fishing boat puts out to her ground offshore and lies there at anchor through her hours, home after: she goes, and comes back, while neither her berth nor her ground is in sight, or when the clock is turned. A vessel given a course sails it.

```js
import * as THREE from 'three';
import { mooredMatrix } from 'roamwright/rendering/ships/moored-fleet.js';

const berth = { x: 40, y: 0, z: 8, ry: 0.2, ph: 0.4, k: 1, len: 12, beam: 4 };
const hull = mooredMatrix(new THREE.Matrix4(), berth, seconds); // where she lies this moment
```

**Gives back:** `out`.

## A ship with her rigging and her sails

`createShipMeshes` of `rendering/ships/ship-meshes.js` ([Wholes](whole.md)). A ship of the kit as meshes on the page: her timber, rigging and canvas set or furled, a lateen yard built apart in both its poses, her riding light, and oars instanced to pull in time.

```js
import { createShipKit } from 'roamwright/geometry/ships/ship-kit.js';
import { createHash } from 'roamwright/math/numbers/random.js';
import { createShipMeshes } from 'roamwright/rendering/ships/ship-meshes.js';

const ships = createShipMeshes({ kit: createShipKit({ hash: createHash(7) }) });
const cog = ships.buildShip('cog', { riding: true }); // at anchor, her sail furled
scene.add(cog.group);
```

**Gives back:** buildShip(spec, options) a ship now, her `spec` the name of a kind, a row, or a kind with other words beside it (`Ship`, geometry/ships/ship-kinds.js); orderShip(spec, options) the promise of her, built by the pool; shipOf(spec, options, parts) one from her arrays; raiseOars(parent, spec, lines) her oars to pull. A ship is `{ group, set, setOther, furl, yard, stow, half, lines, ridingLight, deckAt? }`: her canvas set either way or furled (meshes, null where none), a lateen yard's two poses (groups), half(z) half her breadth, deckAt(x, z) a decked ship's deck height. Options: `far` (the light hull, which casts no shadow), `moving` (oars left out, to be rowed), `tacks` (lateen sails set on both sides), `yardApart` (the lateen yard built apart, hoisted or stowed), `riding` (the riding light, a group to take in when she puts out). `splitMast` builds a square mast above its break as `mast`, with a pivoted group and hull-connected stays that can be hidden. **Shown by:** [from-map-town.js](../../examples/from-map-town.js), [small-world-life.js](../../examples/small-world-life.js).

## An anchor, a grapnel or a load let down on a rope while one looks

`createAnchorCable` of `rendering/ships/anchor-cable.js` ([Parts](part.md)). An anchor that is let down and hove up again on its cable, with knots on it to climb by if they are wanted: from a ship, an airship, a crane. The cable runs straight down from where it leaves her side.

```js
import { Group, MeshLambertMaterial } from 'three';
import { createAnchorCable } from 'roamwright/rendering/ships/anchor-cable.js';

const ship = new Group(), wood = new MeshLambertMaterial({ vertexColors: true });
const cable = createAnchorCable({ from: [-4.4, 3.1, 4.6], size: 1.8, knots: [12, 19], material: wood, parent: ship });
cable.pay(24); // so many metres of it are out
```

**Gives back:** `pay` says how much cable is out. **Ends:** `dispose()`.

## Sails that the light shines through and the wind moves

`createSailclothMaterial` of `rendering/ships/sailcloth-material.js` ([Matter and motion](matter.md)). A ship's canvas and rope as one ready material that works in the wind, for a world that builds its ships with the ship kit and has no cloth of its own.

```js
import { createSailclothMaterial } from 'roamwright/rendering/ships/sailcloth-material.js';

const canvasCloth = createSailclothMaterial({ time: { value: 0 } });
```

**Gives back:** The material; its two textures are its own. **Shown by:** [bilkent/odeon/stand.js](../../examples/bilkent/odeon/stand.js), [camps-shelters.js](../../examples/camps-shelters.js).

## The ropes a ship, a boat or a balloon is tied up by, which follow it as it rides

`createMooringLines` of `rendering/ships/mooring-lines.js` ([Parts](part.md)). The hawsers a ship is made fast by: each from a bollard, which stands still, to a place on her rail, which rides and rolls with her. They are drawn anew as she moves, and not at all from so far off that nobody sees a rope.

```js
import { Matrix4 } from 'three';
import { createMooringLines } from 'roamwright/rendering/ships/mooring-lines.js';

const lines = createMooringLines(scene, { leads: [{ from: [12, 2.8, 7.4], to: [2.1, 3.2, -9] }], name: 'The Gull' });
lines.update(new Matrix4(), camera.position); // each frame, with where she rides
```

**Gives back:** `update` lays them to where she rides now.

## Things of my own standing on a ship, a cart or a lift that ride with it

`createRidingGroup` of `rendering/ships/riding-group.js` ([Parts](part.md)). What stands aboard something that rides and goes with it: the great bow on a fore deck, casks, a lookout's basket. Built in the frame of the ship, in a group that takes her matrix each frame, instead of being moved piece by piece.

```js
import { Group, Matrix4 } from 'three';
import { createRidingGroup } from 'roamwright/rendering/ships/riding-group.js';

const matrix = new Matrix4();
const { group, ride } = createRidingGroup(scene, matrix, 'The Gull rigging'); // `matrix` is where she rides
group.add(new Group());
ride(); // each frame, after her matrix was set
```

**Gives back:** The group to fill, and what says that the matrix is another.
