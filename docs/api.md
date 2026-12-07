**Roamwright is a procedural worldbuilding engine for Three.js.** You describe how high the ground rises, where water runs and what can grow on a slope. Roamwright gives you functions for building and querying that world. Three.js draws it. You can use those functions in an existing scene or start one with Roamwright’s rendering context.

[Explore the alpine viaduct](https://enestaylan.github.io/roamwright/examples/viaduct.html?seed=42). From the riverbank, look at where the piers meet the ground and where trees give way to exposed rock. The landscape provides both the visible mesh and the heights that guide placement.

## How a world fits together

Three.js uses Y for height. On a map viewed from above, X and Z locate a point and a **height field** gives the ground elevation there. A **seed** selects a repeatable pattern. With the same seed, coordinates and generation settings, you can rebuild the same hills.

```text
seed + landscape rules
          |
          v
   terrain vertices -----> ground mesh -----------------+
          |                                              |
          v                                              v
   height at (x, z) ---> place trees and buildings ---> scene
          |                                              |
          +-----------> ground beneath the player        v
                                                   camera view
```

A mesh joins its vertices with flat triangles. Between vertices, a noise formula can give a slightly different height from the triangle on screen. To seat a bridge pier exactly on a rendered slope, generate the vertices first and then query the mesh with {@link geometry/heightfield!heightfieldSampler | heightfieldSampler}.

## Find the module you need

| When you want to…                                                | Start here                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Rebuild the same landscape from a seed                           | {@link math/noise!createNoise createNoise} samples a pattern by location. {@link math/random!mulberry32 mulberry32} gives a repeatable sequence for choices such as tree sizes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Shape terrain and water                                          | {@link math/mountain-ranges!createMountainRanges createMountainRanges} adds relief to ground heights. {@link geometry/stream!streamGeometry streamGeometry} turns a downstream path and water elevations into a river ribbon.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Build and place scenery                                          | {@link geometry/builder!GB GeometryBuilder} collects coloured pieces into a mesh. {@link geometry/scatter-grid!createScatterGrid createScatterGrid} generates repeatable placement candidates around a moving observer, {@link rendering/scatter-instances!scatterTrees scatterTrees} and {@link rendering/scatter-instances!scatterTussocks scatterTussocks} instance plant-kit cover over a sampler, and {@link geometry/timber-fence!buildFenceRing buildFenceRing} grounds a timber post-and-rail paddock fence.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Build tubes and outlines                                         | {@link math/wandering-path!wanderingPath wanderingPath} supplies seeded centers for {@link geometry/swept-tube!sweepTube sweepTube}. {@link geometry/outline-segments!createOutlineRecorder createOutlineRecorder} collects outline and highlight segments across builders or workers.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Walk through the world                                           | {@link motion/spaces!createSpaces createSpaces} holds ground, deck and collision queries. {@link motion/player!createPlayer createPlayer} uses them to move the player and position the camera.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Build ships and sail them                                        | {@link geometry/ship-kit!createShipKit createShipKit} builds a vessel from a spec such as {@link geometry/ship-presets!SHIP_PRESETS SHIP_PRESETS}. {@link rendering/ship-meshes!createShipMeshes createShipMeshes} meshes her, and {@link motion/boat-sailing!createBoatSailing createBoatSailing} sails boats round their courses through the day.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Raise towns and stream their blocks                              | {@link rendering/settlement-quarter!createQuarterStream createQuarterStream} builds a settlement's detailed blocks by distance from a {@link geometry/house-kit!createHouseKit createHouseKit} kit, and {@link rendering/settlement-town!createTowns createTowns} draws them far off.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Bake a land with rivers, lakes and earthworks                    | {@link geometry/land-sheet!createLandSheet createLandSheet} holds a land's heights and slopes, {@link geometry/land-waters!createLandWaters createLandWaters} cuts rivers and lakes into it, and {@link runtime/land-bake!createLandBake createLandBake} bakes it on workers.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Draw a land: its ground, the land past its edge, its still water | {@link rendering/land-material!createLandMaterial createLandMaterial} builds a ground material from a world's own shader layers and maps ({@link rendering/land-material!sheetTexture sheetTexture} makes a sheet's map a texture); {@link rendering/land-variants!landMaterialVariant landMaterialVariant} compiles a region's layer only for the chunks that lie there, and {@link rendering/land-variants!patchLandMaterial patchLandMaterial} lays maps baked later into the ground and its variants. {@link rendering/land-edge-meshes!landEdgeMesh landEdgeMesh} and {@link rendering/land-edge-meshes!landEdgeSea landEdgeSea} draw the grid of {@link geometry/land-edge!landEdgeGrid landEdgeGrid}, and {@link geometry/land-edge!landEdgeHeightAt landEdgeHeightAt} reads its height where it is drawn; {@link rendering/still-water!lakeSheet lakeSheet} lays a lake's water and {@link rendering/still-water!streamIntoStill streamIntoStill} carries a river's ribbon on into a lake or the sea, for {@link geometry/stream!streamGeometry streamGeometry}. |
| Furnish rooms and light them                                     | {@link geometry/room-kit!createRoomKit createRoomKit} builds a room from a description, and {@link rendering/room-space!finishRoom finishRoom} bakes its light.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Build people and pose them                                       | {@link geometry/figure-body!createFigureBuilder createFigureBuilder} builds a person from a look and a seed, and {@link motion/figure-pose!figureActor figureActor} walks, sits and gestures.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Add animals                                                      | {@link rendering/animal-horse-figure!rigHorse rigHorse}, {@link rendering/animal-cattle-figure!buildCattle buildCattle}, {@link rendering/animal-camel-figure!buildCamel buildCamel} and {@link rendering/animal-canine-figure!buildCanine buildCanine} share one four-legged skeleton.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Fill the air with birds and swarms                               | {@link rendering/flier-swarm!createSwarm createSwarm} flies a swarm of small fliers, and {@link rendering/flier-corvid-figure!createCorvidFigure createCorvidFigure} builds a large bird.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Light fires and schedule effects                                 | {@link rendering/fire-light-watch!createFireLightWatch createFireLightWatch} keeps the nearest flames lit, {@link rendering/particles!createParticleSystem createParticleSystem} and {@link rendering/particles!createParticleNoiseTexture createParticleNoiseTexture} drive billowing smoke and flames, and {@link runtime/effect-sites!createSiteSchedule createSiteSchedule} runs the effects near the viewer.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Add weather                                                      | {@link motion/weather!createWeather createWeather} advances rain, dampness and mist.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Generate large worlds in the background                          | {@link runtime/pool!createPool createPool} distributes jobs to workers.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

Core entry points such as `GeometryBuilder` and `createNoise` are available from `roamwright`. For a specialised function, use the module path, for example `roamwright/geometry/heightfield.js`. The {@link index | package entry point} lists the core exports.

### Animals

The animal kit builds real four-legged animals on one skeleton: horses ({@link rendering/animal-horse-figure!rigHorse | rigHorse}: riding, fine, draught and mule builds), cattle and sheep ({@link rendering/animal-cattle-figure!buildCattle | buildCattle}), the camel ({@link rendering/animal-camel-figure!buildCamel | buildCamel}), and dogs, wolves and cats ({@link rendering/animal-canine-figure!buildCanine | buildCanine}). {@link motion/animal-bearing!horsePose | horsePose} and {@link motion/animal-canine-bearing!caninePose | caninePose} walk, trot, gallop, graze and rest them each frame, and {@link motion/animal-herd-cast!herdArrays | herdArrays} casts a whole herd into still poses on a pool's workers. Every builder takes an optional last argument, {@link geometry/animal-options!AnimalKitOptions | AnimalKitOptions}: your world's seeded noise, and builds, breeds and coats of its own beside the kit's. [See them in a paddock](https://enestaylan.github.io/roamwright/examples/animals.html?seed=42).

### People in motion

{@link motion/figure-pose!createFigurePose | createFigurePose} moves the people that {@link rendering/figure-skeleton!createFigureAssembler | createFigureAssembler} puts together: a table of poses eased as springs ({@link motion/figure-pose-table!FIGURE_POSES | FIGURE_POSES}), acts done once such as a bow or a blade drawn and sheathed ({@link motion/figure-acts!FIGURE_ACTS | FIGURE_ACTS}), walks and runs that arrive on time on uneven ground and step round each other, seats and kneels, a head that turns to whoever holds the stage, riders who get up on the horse beside them and down again, and one person carried, held back or cradled by another. Pass your world's ground, walls, wind, clock and seeded hash, its creatures and its own acts and tuning; the defaults are plain. {@link motion/figure-pose!figureActor | figureActor} makes the actor record it reads. [See one walk, sit, bow, draw and ride](https://enestaylan.github.io/roamwright/examples/figure-motion.html).

### Rooms

{@link geometry/room-kit!createRoomKit | createRoomKit} builds interiors from code: a room started at its origin ({@link geometry/room-frame!startRoom | startRoom}), walls run from corner to corner with windows and doors cut in them, boards, tiles and beamed or plain ceilings, a dome, a hearth, a straight stair with its balustrade or a spiral round a newel, arcades of pointed arches with galleries over them, candles, hanging lamps and lanterns, and furniture. Pass your world's seeded hash, its unit shapes and a hook for each fire and light site. {@link rendering/room-materials!createRoomMaterials | createRoomMaterials} makes the materials that read the light baked into each room, and {@link rendering/room-space!finishRoom | finishRoom} meshes a room, bakes its light from its windows, lamps and hearth, and hands back a space with its floor, ceiling and the light and dust that follow the sky outside. [See a small room and a hall](https://enestaylan.github.io/roamwright/examples/rooms.html?seed=42).

## Build a hillside and place three posts

This small scene shows the full path from a seed to something you can inspect. The terrain uses a grid of triangles, and each post’s base sits at the height of the triangle beneath it. Drag to orbit and scroll to zoom.

In an empty directory with Node.js 24 and npm installed, run these commands.

```sh
npm install roamwright three@0.187.0
npm install --save-dev vite
```

Save this as `index.html`.

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Roamwright hillside</title>
  <style>body { margin: 0 } canvas { display: block; width: 100vw; height: 100dvh }</style>
</head>
<body>
  <canvas aria-label="Three posts on a seeded hillside"></canvas>
  <script type="module" src="./main.js"></script>
</body>
</html>
```

Save the scene in `main.js` alongside it.

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createNoise, createRenderContext, GeometryBuilder } from 'roamwright';
import { heightfieldSampler } from 'roamwright/geometry/heightfield.js';

const canvas = document.querySelector('canvas');
const { renderer, scene, camera, worldGroup } = createRenderContext(canvas);
const { fbm: fractalNoise } = createNoise(42);

// Sample the terrain once per vertex. Smaller input frequencies make broader hills.
const terrain = new THREE.PlaneGeometry(40, 40, 32, 32).rotateX(-Math.PI / 2);
const positions = terrain.getAttribute('position');
for (let vertexIndex = 0; vertexIndex < positions.count; vertexIndex++) {
  const x = positions.getX(vertexIndex);
  const z = positions.getZ(vertexIndex);
  const elevation = 8 * fractalNoise(x / 18, z / 18, 4, 7);
  positions.setY(vertexIndex, elevation);
}
terrain.computeVertexNormals();
worldGroup.add(new THREE.Mesh(terrain, new THREE.MeshStandardMaterial({ color: 0x739362 })));

// Sample the finished mesh anywhere on the hillside, including between vertices.
const groundAt = heightfieldSampler(terrain);
const posts = new GeometryBuilder();
for (const [x, z] of [[-7, -3], [0, 1], [6, 4]]) {
  posts.box(x, groundAt(x, z), z, 0.8, 4, 0.8, [0.55, 0.24, 0.08]);
}
posts.mesh(new THREE.MeshStandardMaterial({ vertexColors: true }), worldGroup);

scene.background = new THREE.Color(0xc9dce4);
scene.add(new THREE.HemisphereLight(0xffffff, 0x897357, 2));
const sun = new THREE.DirectionalLight(0xfff1d0, 2);
sun.position.set(10, 18, 7);
scene.add(sun);

camera.position.set(29, 23, 31);
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 4, 0);
controls.update();

function draw() {
  renderer.render(scene, camera);
}
function resize() {
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  camera.aspect = canvas.clientWidth / canvas.clientHeight;
  camera.updateProjectionMatrix();
  draw();
}
controls.addEventListener('change', draw);
window.addEventListener('resize', resize);
resize();
```

Run `npx vite` and open the local address it prints. Change `42` to another seed to reshape the hill. The posts keep their X/Z locations and settle at new elevations. To see the same technique used for trees, rock and rail, explore the [alpine viaduct source](https://github.com/enestaylan/roamwright/blob/main/examples/viaduct.js).
