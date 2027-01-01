---
title: rendering/materials
---

# rendering/materials

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/materials/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A cliff over a lake, wet where water runs down it, with pale flowstone in its channels

`seepingWall` of `rendering/materials/wall-seeps.js` ([Parts](part.md)). Water that runs down a cliff or a quarried face over a lake: it follows channels in the stone, wets it, and leaves pale fluted flowstone where it has run for long. Laid over a surface material that lies on three planes (`createSurfaceMaterialFactory`, `kind: 'tri'`).

```js
import { createSurfaceMaterialFactory } from 'roamwright/rendering/materials/surface-material.js';
import { seepingWall } from 'roamwright/rendering/materials/wall-seeps.js';

const { surfaceMaterial } = createSurfaceMaterialFactory(),
  stone = seepingWall(surfaceMaterial({ kind: 'tri', vc: true }), { bank: { x: 40, z: -120, half: 60, level: 3 }, time: { value: 0 } });
```

**Gives back:** The same material.

## A dried lake or mud that has cracked into plates

`crustGLSL` of `rendering/materials/crust.js` ([Matter and motion](matter.md)). Ground that has dried and cracked into plates, as a part of a shader.

```js
import { crustGLSL } from 'roamwright/rendering/materials/crust.js';

material.onBeforeCompile = shader => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + crustGLSL); // `crustCracks`
};
```

## A glass curtain on cables, a shingled glass roof, a net with panes in it

`createPaneNet` of `rendering/materials/pane-net.js` ([Matter and motion](matter.md)). A net of cables that carries small square panes, each hung a little askew over the next like a shingle: a glass curtain over a stage, a conservatory's roof, a screen against rain. One sees through it, each pane mirrors the sky its own way, and far off its lines grow even. It reads the geometry's `uv` as metres.

```js
import * as THREE from 'three';
import { createPaneNet } from 'roamwright/rendering/materials/pane-net.js';

const curtain = new THREE.Mesh(new THREE.PlaneGeometry(20, 8), createPaneNet({ pane: 0.75 })); // its uv scaled to metres by its maker
```

**Gives back:** Transparent, seen from both sides; it writes no depth. **Shown by:** [bilkent/odeon/stand.js](../../examples/bilkent/odeon/stand.js).

## A lamp's shadow of what never moves, drawn once

`stillCastersFor` of `rendering/materials/still-casters.js` ([Matter and motion](matter.md)). Static shadow-caster layer markers and per-renderer point-shadow cache revision tracking.

```js
import * as THREE from 'three';
import { stillCastersFor } from 'roamwright/rendering/materials/still-casters.js';

const table = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
stillCastersFor(renderer).markStill(table); // a cached lamp's shadow keeps it
```

## A mirror over a washbasin, on a wardrobe, behind a bar

`createRoomMirror` of `rendering/materials/room-mirror.js` ([Matter and motion](matter.md)). A looking-glass on the wall of a room. Nothing is drawn twice for it: it shows a blurred room of its own across from it, with windows, a door, what stands along its wall and lamps on its ceiling, in the light that falls on the glass, so that what is seen moves as one walks by, and goes dark with the room.

```js
import { createRoomMirror } from 'roamwright/rendering/materials/room-mirror.js';
import { createWalkInKit } from 'roamwright/rendering/premises/walk-in-kit.js';

const mirror = createRoomMirror({ wall: 0xd8d2c4, low: 0x5a4632, deep: 3 });
const kit = createWalkInKit({ mirrored: skyTexture, stuffs: { mirror } }); // a world's own; the kit has one already
```

## A near form that gives way to a far one without a jump

`reachOf` of `rendering/materials/material-lod.js` ([Matter and motion](matter.md)). Ways to draw the same material when a thing's near version gives way to its far one: dissolving, or handed over at a distance pixel by pixel. Each is a copy that keeps what was patched into the first.

```js
import * as THREE from 'three';
import { reachOf } from 'roamwright/rendering/materials/material-lod.js';

const oak = new THREE.MeshStandardMaterial({ vertexColors: true }),
  near = reachOf(oak, { value: 60 }),
  far = reachOf(oak, { value: 60 }, true); // the two meet at sixty metres, pixel by pixel
```

**Gives back:** The copy; the same one for the same material, distance, side and band.

## A neck and a chest in the shade of the head over them

`underHeadUniforms` of `rendering/materials/under-head.js` ([Parts](part.md)). What a head keeps off the neck and the chest under it. The slopes at a neck's foot look up, at the sky, the lamps of a room and the sun, and were lit as if nothing stood over them: beside a face, which looks ahead, that neck was another, lighter skin. The sky and the lamps cast no shadow, and the sun's is asked for too far from the skin to find the head. So a head is taken for two balls, its skull and its jaw, and the material asks how far either stands in the way.

```js
import { standUnderHead, underHeadUniforms } from 'roamwright/rendering/materials/under-head.js';

const uniforms = underHeadUniforms(); // for the flesh's shader
standUnderHead(uniforms, actor.head.matrixWorld, camera); // as it is drawn
```

**Gives back:** The uniforms it reads; until `standUnderHead` nothing is kept off.

## A sheet of cloth, net or pierced metal whose corners came from a worker, as a mesh

`sheetMesh` of `rendering/materials/sheet-mesh.js` ([Matter and motion](matter.md)). A thin sheet whose corners a worker has worked out (a stretched roof, a hung cloth, a net of glass, the pierced shell of a chair) as three.js takes it. It lets go of its numbers once the card has them.

```js
import * as THREE from 'three';
import { sheetMesh } from 'roamwright/rendering/materials/sheet-mesh.js';

const corners = { position: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), uv: new Float32Array([0, 0, 1, 0, 0, 1]) };
const sheet = sheetMesh(corners, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }));
```

**Shown by:** [bilkent/odeon/stand.js](../../examples/bilkent/odeon/stand.js).

## A tree's crown of thousands of leaves that costs less to draw

`depthFirstMesh` of `rendering/materials/depth-first.js` ([Parts](part.md)). Depth before colour, for things whose pieces lie many deep before one another and are cut out by their shader, as the leaves of a crown: the depth of all of them is drawn first by a shader that only cuts, and the costly one then lights the foremost alone.

```js
import * as THREE from 'three';
import { depthFirstMesh } from 'roamwright/rendering/materials/depth-first.js';

const crown = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial(), 40);
scene.add(crown, depthFirstMesh(crown));
```

**Gives back:** In no scene yet.

## Awnings, tents and sails that show their weave and let the sun through

`createClothMaterial` of `rendering/materials/cloth-material.js` ([Matter and motion](matter.md)). Woven architectural cloth material (awnings, tents, sails, banners) with triplanar weave and crumple relief, distance-faded normal perturbation, backlit translucency, and optional street-lamp bounce at night.

```js
import { createClothMaterial } from 'roamwright/rendering/materials/cloth-material.js';

const canvas = createClothMaterial({ weaveTexture: weave, crumpleTexture: crumple });
```

## Blood on a figure where an arrow or a blade struck

`figureStateUniforms` of `rendering/materials/figure-wounds.js` ([Parts](part.md)). Wounds on a figure: where something struck the body (a shaft, a blade), blood shows at the point and runs down from it, darkening what it lies on. Each is a point in the figure's built space (the `vL` of the garment shader, in metres) with a size, kept on the actor as `wounds`: a flat array of `WOUNDS` points (`x, y, z, size`; a size of 0 is an empty place) that the figure's draw hands to its material's `uActorWounds` beside its wear (figure-skeleton.js, garment-material.js). Also the figure material's side of it: the uniforms, the held-item varying and the clearing of a still cast's.

```js
import { clearFigureState, figureStateUniforms } from 'roamwright/rendering/materials/figure-wounds.js';

const uniforms = figureStateUniforms(); // what a figure's material reads its wounds from
clearFigureState(uniforms);
```

**Gives back:** `uActorWounds`, `uActorBurn`.

## Bronze, marble or granite of a statue that has stood in the rain for years

`createMonumentMaterial` of `rendering/materials/monument-material.js` ([Matter and motion](matter.md)). What monuments are made of, as years in the open leave it: bronze that has gone green where rain runs down it and shines where hands touch it, copper that is green all over, marble and limestone with grey under every fold, polished or rough granite, gilding. The weather finds its own places: it lies on what faces the sky, runs down what is upright, keeps in hollows and leaves edges bright. For anything that stands still.

```js
import * as THREE from 'three';
import { createMonumentMaterial } from 'roamwright/rendering/materials/monument-material.js';

const geometry = new THREE.CapsuleGeometry(0.4, 1.2);
const lion = new THREE.Mesh(geometry, createMonumentMaterial('marble', { age: 0.8 }));
const bull = new THREE.Mesh(geometry, createMonumentMaterial('bronze', { touched: [{ x: 0, y: 1.1, z: 2.2, r: 0.3 }] })); // its nose, in the world
```

## Clothes of today with their seams, pockets and zips, seen near by

`drawClothes` of `rendering/materials/clothes-surface.js` ([Parts](part.md)). How clothes of today look near by, as parts of a standard material's shader: the weave of each stuff, the seams, hems, stitches, plackets, pockets, zips and ribs that a garment's own lines say run there (geometry/people/sewn-lines.js), and the creases where a body bends. All of it is one height in millimetres, whose slope turns the light, and fades out as it grows finer than a pixel.

```js
import { drawClothes } from 'roamwright/rendering/materials/clothes-surface.js';

material.onBeforeCompile = shader => drawClothes(shader, { value: texture });
```

## Cows and horses of a crowd that each have their own coat, with white and dark

`createBeastMaterial` of `rendering/materials/beast-coat.js` ([Parts](part.md)). What a crowd's beasts are drawn with where each has a coat of its own: the colour of its instance holds that coat packed (`wearCoat`, geometry/animals/coat-breeds.js), and this paints it hair by hair. A plain material would take the packed numbers for a light brighter than the sun.

```js
import { createBeastMaterial } from 'roamwright/rendering/materials/beast-coat.js';

const material = createBeastMaterial();
```

**Gives back:** For `herdMaterial` of `createCrowdSystem`; another is made each time.

## Fur, sacks, earth, coins, blades, crowns, polished stone, obsidian, coals

`createMatteMaterial` of `rendering/materials/bright-materials.js` ([Parts](part.md)). Three plain materials: one for what is dull, as hide, cloth and earth; one that takes the light as metal, polished stone or something wet does, by the name of its look, and one that no light changes, for coals, a light in ice, or a shadow that goes by itself. All take the colours of the builders' corners.

```js
import { createMatteMaterial, createShinyMaterial, createUnlitMaterial } from 'roamwright/rendering/materials/bright-materials.js';

const coins = createShinyMaterial('struck'),
  embers = createUnlitMaterial(),
  rats = createMatteMaterial(), // the cheapest that takes the light
  shadow = createUnlitMaterial({ opacity: 0.24 }),
  threads = createUnlitMaterial({ color: 0xdde6f6, opacity: 0.4, both: true });
```

## Hair near by that shines strand by strand, and thins out far away

`hairShown` of `rendering/materials/person-strands.js` ([Parts](part.md)). How a near person's hair meets the light (geometry/people/person-hair.js grows it): GLSL stages for the surface material (surface-material.js, `person: 'strands'`), the same stages their flesh gives (person-skin.js).

```js
import { hairShown } from 'roamwright/rendering/materials/person-strands.js';

const [share, breadth] = hairShown(300, [1, 1]); // where a metre of it covers 300 pixels
```

**Gives back:** `out`.

## Jade, amber or alabaster lit from within, a statue or a spirit whose edges shine in the dark

`createLitRimStone` of `rendering/materials/lit-rim-stone.js` ([Parts](part.md)). Stone that glows from within: jade, amber or alabaster with a light in it. It is polished and takes the light of its place, gives back a colour of its own out of its depth where one looks straight at it, and is brightest along its rims, where light would come through. So a thing of it reads against the dark from far off.

```js
import { Mesh, SphereGeometry } from 'three';
import { createLitRimStone } from 'roamwright/rendering/materials/lit-rim-stone.js';

const amber = createLitRimStone({ color: 0x9a5a14, glow: 0x3a1a04, rim: [1, 0.6, 0.2], heart: [0.12, 0.05, 0.01] });
const bead = new Mesh(new SphereGeometry(0.2), amber);
const husk = createLitRimStone({ opacity: 0.4 }); // seen through, but for its rims
```

**Gives back:** Two of one look share their program.

## Leaves and bark for every plant of a page

`askForPlantTextures` of `rendering/materials/plant-textures.js` ([Matter and motion](matter.md)). The two textures every plant is drawn with, one of each to a page: the leaf atlas its leaf cards are cut out of (geometry/plants/leaf-atlas.js) and the barks its wood wears (geometry/plants/bark-atlas.js). Their pixels are drawn in code: by an application's workers where it offers them (`paintPlantTexturesBy`), else here on first use.

```js
import { askForPlantTextures, plantTexturesPainted } from 'roamwright/rendering/materials/plant-textures.js';

askForPlantTextures(what => pool.run('plant texture', what), { fine: true });
await plantTexturesPainted();
```

**Shown by:** [bilkent/planting.js](../../examples/bilkent/planting.js).

## Leaves on flat cards, cut out by a texture, their shadows too

`leafCardCutout` of `rendering/materials/leaf-card-texture.js` ([Matter and motion](matter.md)). Leaf cards under a material: cut out of the shared leaf atlas (`leafCardTexture`, plant-textures.js), and their shadow cut the same way.

```js
import * as THREE from 'three';
import { leafCardCutout } from 'roamwright/rendering/materials/leaf-card-texture.js';

const leaves = leafCardCutout(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }));
```

**Shown by:** [from-map-town.js](../../examples/from-map-town.js).

## Leaves, sails and tents that the sun shines through, and streets that gleam in the rain

`patchGroundPhotographicLight` of `rendering/materials/surface-light.js` ([Matter and motion](matter.md)). Light on surfaces for less than the full price: thin things lit from behind, wet ground, ground and walls without shine.

```js
import * as THREE from 'three';
import { patchGroundPhotographicLight } from 'roamwright/rendering/materials/surface-light.js';

const ground = new THREE.MeshStandardMaterial();
ground.onBeforeCompile = shader => patchGroundPhotographicLight(shader, { uGroundLift: { value: 0.1 } });
```

## Lit rooms behind a street's windows, with no furniture built

`mappedRoom` of `rendering/materials/interior-mapping.js` ([Matter and motion](matter.md)). Rooms behind windows that are only drawn: a shader sees a lit box behind the glass, so a street has rooms with no geometry in them.

```js
import { mappedRoom } from 'roamwright/rendering/materials/interior-mapping.js';

const glsl = mappedRoom({ dimensions: '3.2, 2.8, 4.0', shade: 'return vec3(0.6, 0.5, 0.35);' });
```

**Gives back:** Shader text with `roomBehind(fine, viewNormal)`, which gives the light seen through the glass.

## Mist, smoke or water that drifts, in a shader of my own

`driftNoiseGLSL` of `rendering/materials/drift-noise-glsl.js` ([Matter and motion](matter.md)). The soft noise that mist, water and torn air are drawn with, in GLSL: cheap, unseeded and smooth, for what only drifts and stands nowhere. What must lie where the page put it takes `worldNoiseGLSL` instead.

```js
import { driftNoiseGLSL } from 'roamwright/rendering/materials/drift-noise-glsl.js';

material.onBeforeCompile = shader => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + driftNoiseGLSL);
};
```

## Noise in a shader that agrees with the noise the page builds by

`worldNoiseGLSL` of `rendering/materials/world-noise-glsl.js` ([Matter and motion](matter.md)). A world's seeded hash and value noise in GLSL, to the bit what `createHash` and `createNoise` give on the page: whole-number arithmetic, so that what a shader draws from them is where the page plants, walks and builds. A shader may take the block from several of its parts: it declares itself once.

```js
import { worldNoiseGLSL } from 'roamwright/rendering/materials/world-noise-glsl.js';

const glsl = worldNoiseGLSL(7); // of the world with seed 7
```

**Gives back:** GLSL: `fieldHash(ix, iz, seed)`, `fieldHash4(h)`, `fieldNoise(p, seed)`, `fieldNoise2(p, seed)` (that seed's and the next one's at one point) and `fieldFbm(p, octaves, seed)`.

## Old windows of small panes in lead

`quarryGlass` of `rendering/materials/quarry-glass.js` ([Matter and motion](matter.md)). Old window glass: small panes in lead, each a little uneven.

```js
import { quarryGlass } from 'roamwright/rendering/materials/quarry-glass.js';

material.onBeforeCompile = shader => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + quarryGlass);
};
```

## People or creatures with striped or painted skin

`skinPatternShader` of `rendering/materials/skin-pattern.js` ([Matter and motion](matter.md)). Generic per-pixel procedural skin stripe shader snippets for figure materials.

```js
import { skinPatternShader } from 'roamwright/rendering/materials/skin-pattern.js';

const { declarations } = skinPatternShader({ colour: [0.1, 0.2, 0.4], spacing: 0.05 });
```

**Gives back:** GLSL snippets stitched into `surface-material.js`.

## Perforated metal, wire net or a fine grille one can see through

`createPiercedSheet` of `rendering/materials/pierced-sheet.js` ([Matter and motion](matter.md)). Sheet metal with round holes punched in rows, seen through close by and grown even with distance: a stand's seats, a balustrade, a screen before a machine. It reads the geometry's `uv` as metres.

```js
import * as THREE from 'three';
import { createPiercedSheet } from 'roamwright/rendering/materials/pierced-sheet.js';

const panel = new THREE.PlaneGeometry(1, 1);
const enamel = { color: 0xe8e6de, hole: 0.008, pitch: 0.012 };
const outside = new THREE.Mesh(panel, createPiercedSheet(enamel));
// The same paint under an awning. Only the light arriving indirectly is dimmer.
const sheltered = new THREE.Mesh(panel, createPiercedSheet({ ...enamel, sky: [0.55, 0.6, 0.65] }));
```

**Gives back:** Seen from both sides. **Shown by:** [bilkent/odeon/stand.js](../../examples/bilkent/odeon/stand.js).

## Plain painted things, or far stand-ins, with no texture

`createDullMaterial` of `rendering/materials/dull-material.js` ([Parts](part.md)). The plainest material: dull, with no texture, in the colours of the builders' corners or in one of its own.

```js
import { createDullMaterial } from 'roamwright/rendering/materials/dull-material.js';

const posts = createDullMaterial(),
  farTrees = createDullMaterial({ roughness: 1 });
```

## Scorched earth or snow laid over a ground that is made already

`patchLandMaterial` of `rendering/materials/land-variants.js` ([Matter and motion](matter.md)). Regional variants of a land's ground material, and patches laid into a ground after it is made (`rendering/land/land-material.js` makes the ground itself).

```js
import { patchLandMaterial } from 'roamwright/rendering/materials/land-variants.js';

patchLandMaterial(material, shader => (shader.uniforms.uScorch = { value: 1 }), '-scorched');
```

## Seams, pockets and creases in the clothes of one person of today who is seen near by

`sewnClothes` of `rendering/materials/sewn-clothes.js` ([Parts](part.md)). The material of somebody seen near by in clothes of today: the weave, seams, plackets, pockets, buttoned cuffs and creases of what they wear (clothes-surface.js), on the plain colours of their body.

```js
import { createPerson } from 'roamwright/rendering/people/person.js';
import { sewnClothes } from 'roamwright/rendering/materials/sewn-clothes.js';
import { todaysGarments } from 'roamwright/geometry/people/wardrobe-today.js';

const wears = [{ cut: 'jeans', colour: 0x2f3d55 }, { cut: 'buttoned shirt', colour: 0xe9ebee, pocket: true }];
const friend = createPerson({ wears }, { kinds: todaysGarments(), material: sewnClothes() });
```

**Gives back:** Do not dispose of it. **Shown by:** [bilkent/graduate-company.js](../../examples/bilkent/graduate-company.js), [bilkent/graduate.js](../../examples/bilkent/graduate.js).

## Shader code to soften the edges marked in a mesh’s normals

`wornEdgeAssign` of `rendering/materials/worn-edges.js` ([Matter and motion](matter.md)). Wears the outward edges of a thing round by its light alone: no knife edge on a wall's corner, a step, a kerb or a beam, and not one vertex or byte more. Each corner of a four-cornered face says which of its sides are edges (`wornSides`, `wornParts`: geometry/meshes); by the pixel the face then turns towards its neighbour over the last millimetres, as stone does that hands, wheels and frost have worn, here more and there less.

```js
import { marksInNormal, rubbedEdges, wornEdgeAssign, wornEdgeVertex } from 'roamwright/rendering/materials/worn-edges.js';

const vertex = wornEdgeVertex;
const assign = wornEdgeAssign(marksInNormal);
const color = rubbedEdges(0.006);
```

**Gives back:** The statements.

## Shadows of leaves, cloth and crowds that have the shape they are drawn in

`installShadowDepth` of `rendering/materials/shadow-depth.js` ([Matter and motion](matter.md)). Shadows of materials that cut or move their own shape, all through one shared shadow material to a kind.

```js
import { installShadowDepth } from 'roamwright/rendering/materials/shadow-depth.js';

installShadowDepth(renderer); // once, before the first shadow is drawn
```

**Gives back:** Cleanup handle that uninstalls this renderer's hooks and frees shared materials. **Ends:** `dispose()`.

## Shadows warmed by the light the ground throws back

`setReturnedLight` of `rendering/materials/returned-light.js` ([Matter and motion](matter.md)). The light that sunlit ground and walls throw back into the shade. A clear sky alone lights a shadow far bluer than any seen outdoors: with the sun up, some of what reaches the shade has struck the ground first and carries its colour. The sky's share of the light leans to that colour at its own brightness, so shadows keep their depth and lose only the excess blue. What is left keeps to the colours daylight can have, from a fire's red over white to a clear sky's blue: under a low sun a red horizon and a blue height would else add up to violet, which no daylight is.

```js
import * as THREE from 'three';
import { layReturnedLight, setReturnedLight } from 'roamwright/rendering/materials/returned-light.js';

const returned = setReturnedLight(new THREE.Vector4(), new THREE.Color(0.5, 0.4, 0.25), 0.3); // sunlit sand
const shade = layReturnedLight(new THREE.Color(0.3, 0.4, 0.7), returned);
```

## Skin that takes light past the edge where a wall would be dark

`litFrom` of `rendering/materials/lit-from.js` ([Matter and motion](matter.md)). From where a surface is lit at all, as the cosine between its normal and the way to the light. A plain surface turned away from a light takes none of it, so its shadow there is never read (far-shadow.js, local-lights.js). Skin, hair and nap carry light past that edge: one that does says how far by its own `#define LIT_FROM`, or it would be lit there through whatever stands in the way, a bright line along the edge of the light on a face in shade.

```js
import { litFrom } from 'roamwright/rendering/materials/lit-from.js';

const chunk = litFrom('float lit = step(LIT_FROM, cosine);');
```

**Gives back:** The same, with a plain surface's value where the material gives none; once, however often it is asked.

## Skin with pores, a beast's coat and worn cloth that look real close to

`livingSurface` of `rendering/materials/living-surface.js` ([Matter and motion](matter.md)). What makes skin, a beast's coat and worn cloth look like themselves close to: GLSL stages for a figure's material, added to the garment stages (garment-material.js), which hand them the surface's tag and its point as built.

```js
import { livingSurface } from 'roamwright/rendering/materials/living-surface.js';

const { declarations, skin, cloth } = livingSurface(); // stages for a figure's shader
```

**Gives back:** `skin` comes before the garment's folds and `cloth` after them; `light` belongs in the body of main before the lights; `roughness` follows the material's own.

## Something seen through mist or magic, half there

`createFaintMaterial` of `rendering/materials/faint-material.js` ([Parts](part.md)). The material of what is barely there: a hill or a town seen through another world's air, a ghost of a house. It is lit as things are, takes the builders' colors, lets what is behind it through, and thins away towards its foot, so that it stands on nothing.

```js
import { createFaintMaterial } from 'roamwright/rendering/materials/faint-material.js';

const ghost = createFaintMaterial({ opacity: 0.12, foot: 0, whole: 20 });
```

**Gives back:** It writes no depth, so that nothing behind it is lost.

## Soot, rain runs and trodden earth over a wall or a yard

`createStainMaterial` of `rendering/materials/stain-material.js` ([Matter and motion](matter.md)). Procedural weathering stain decal material: sill rain runoff streaks, chimney soot washes, tilled garden furrows/clods, and ragged ground wear blotches, all encoded in vertex RGB.

```js
import { createStainMaterial } from 'roamwright/rendering/materials/stain-material.js';

const stain = createStainMaterial();
```

**Shown by:** [from-map-town.js](../../examples/from-map-town.js).

## Stone or planks laid over any shape at their true size

`triplanarColor` of `rendering/materials/surface-projection.js` ([Matter and motion](matter.md)). Lays a texture over any shape by metres and not by its own coordinates, so that stones and planks keep their size, with relief and dust at its foot.

```js
import { createProjectedMaterial, projectedVaryings, triplanarColor } from 'roamwright/rendering/materials/surface-projection.js';

const stone = createProjectedMaterial({ roughness: 0.92 }, {
  cacheKey: 'my-stone',
  uniforms: { grain: { value: texture } },
  declarations: projectedVaryings + '\nuniform sampler2D grain;',
  color: triplanarColor({ texture: 'grain', scale: '0.5', gain: '1.0', height: '0.0' }),
});
```

## Stone, plaster, brick, wood, roofs and people's clothes, all of one family

`createSurfaceMaterialFactory` of `rendering/materials/surface-material.js` ([Parts](part.md)). Factory for procedural world surface materials: triplanar stone, plaster, brick, wood and rock, timber-framed facades with window grids, sloped and tiled roofs, foliage crowns, figures with garment, hair and coat shading, cloud shadows, rain wetting, sky occlusion, night wall lift, and optional street-lamp wash.

```js
import { createSurfaceMaterialFactory } from 'roamwright/rendering/materials/surface-material.js';

const { surfaceMaterial } = createSurfaceMaterialFactory(),
  wall = surfaceMaterial({ kind: 'tri', vc: true, tex: stone, scale: 0.17 }),
  cut = surfaceMaterial({ kind: 'tri', vc: true, tex: blocks, scale: 0.34, fine: 1.2, grain: plaster });
```

**Gives back:** `surfaceMaterial`, `lightThrough`.

**Made of:**

- `rendering/materials/bark-color.js`: The bark of a tree in the shader that draws plants: which kind it is, its colour and its relief.
- `rendering/materials/coat-hairs.js`: Shader snippets for a coat of hair on a figure's skin, from the bridge of a nose to a ruff.
- `rendering/materials/coat-marks.js`: Shader snippets that paint each beast of a herd its own coat (geometry/animals/coat-breeds.js) on the one skin they share.
- `rendering/materials/eye-dark.js`: Shader snippets that open a beast's pupils as it grows dark.
- `rendering/materials/facade-body-dress.js`: The far facade's body house dressings beyond its windows, as its near build lays them: a ground storey of another material than its walls, a wall of planks, and a boarded front (surface-snippets.js's facadeColorGLSL reads these for a wall dressed with layout body: window-dress.js's DRESS_FOOT, the wooden house's `wood` and BOARDS).
- `rendering/materials/facade-color.js`: The colour of a house's front as GLSL: its plaster, timber or brick, its rows of windows with their frames and shutters, its ground storey and its loft door.
- `rendering/materials/facade-courtyard.js`: The far facade's windows of a courtyard house and of the room on its roof, as their near builds lay them (surface-snippets.js's facadeColorGLSL reads this for a wall dressed with layout courtyard or room: window-dress.js).
- `rendering/materials/facade-drum.js`: The far facade's windows of a round tower, as its near build lays them (house-kit-forms.js's kitRound): four to a storey, at the middles of the drum's facets, a quarter turn apart, each odd storey's ring staggered on from the one below; the first ring's facet, whether the ground storey's windows stand and each window's light are the tower's own (window-dress.js's packDrumDress).
- `rendering/materials/figure-stages.js`: What a figure's surface adds to a world's surface material (surface-material.js): the cloth, hair, coat and skin pattern of a dressed body, or a near person's own flesh and hair, as the pieces of shader text each stage takes.
- `rendering/materials/garment-material.js`: How cloth, leather, mail, plate and iron look on a figure: the folds they hang in, their weave and shine, and what dust, blood, soot and wounds leave on them, as parts of a standard material's shader.
- `rendering/materials/hair-strands.js`: Hair on a body, drawn as strands by the shader: their tone, their sheen and which way they lie, without a strand of geometry.
- `rendering/materials/old-plaster.js`: Old limewashed plaster on a tagged wall (`weatheredWallGLSL`): a coat laid by hand, so its face swells and dips; worn thin in patches; made good here and there with a newer mix; cracked in hairlines; and on the older houses fallen from the bricks under it, mostly near the street.
- `rendering/materials/rock-surface.js`: The look of bare rock: broken faces lit by their own slopes, stains where water has run, paler weathered tops, blotches of iron and lichen each a metre or two across, moss where it is damp, and the light the ground throws back at a face turned from the sun.
- `rendering/materials/surface-snippets.js`: Procedural GLSL fragment snippets for sloped and tiled roofs, foliage crowns, bedded rock, moss/lichen, and weathered walls.
- `rendering/materials/timber-surface.js`: The look of a ship's timber: grain that runs along every plank and spar whatever way it lies, the caulked seams, butts and fastenings of a hull's strakes and a deck's planks, boards let in new, and what the sea does to her side: weed under the water, a ragged wet line, a bloom of salt over it, streaks where water has run down, paint worn off to the wood.

## The grain and the marks of skin, one image for everybody

`paintPersonTexturesBy` of `rendering/materials/person-textures.js` ([Matter and motion](matter.md)). The images every person's skin is drawn with (math/people/skin-textures.js), made once for the page and shared: by an application's workers where it offers them (`paintPersonTexturesBy`), else here on first use.

```js
import { paintPersonTexturesBy, personTexturesPainted } from 'roamwright/rendering/materials/person-textures.js';

paintPersonTexturesBy(what => pool.run('skin texture', what)); // or leave it out, and the page paints them
await personTexturesPainted();
```

## The skin of a frog, a seal or a beetle to shine as wet skin and shell do

`hideStages` of `rendering/materials/creature-hide.js` ([Matter and motion](matter.md)). How the hide of an animal without hair meets the light (geometry/animals/hide-builder.js builds it): GLSL stages for the surface material (surface-material.js, `hide: true`), the same stages a garment gives. What a point is comes by its `aHide` (geometry/animals/hide-tags.js).

```js
import { hideStages } from 'roamwright/rendering/materials/creature-hide.js';

const { fragment } = hideStages(); // what `surfaceMaterial({ skin: true, hide: true })` puts in its shader
```

**Made of:**

- `rendering/materials/hide-leather.js`: The hide of a great beast without hair, reptile or mammal, near and far (the `pebbles` of geometry/animals/hide-tags.js), as GLSL for rendering/materials/creature-hide.js.

## Things under an awning, a tent or a membrane roof that are not to look blue

`throughCloth` of `rendering/materials/light-through-cloth.js` ([Matter and motion](matter.md)). The light under a stretched cloth, a tent, an awning or a stadium's skin: the cloth takes in what falls on it from every side and gives it off below, evenly and in its own colour. So the shade under it is neither the blue of a clear sky on what looks up nor the brown of the ground on what looks down.

```js
import { throughCloth } from 'roamwright/rendering/materials/light-through-cloth.js';

const statement = `reflectedLight.indirectDiffuse *= ${throughCloth([0.9, 0.8, 0.66])};`; // after `#include <lights_fragment_end>` of a standard material
```

**Gives back:** A shader's `vec3`: what the light of the sky at a point, `irradiance` of a standard material, is multiplied by to be the cloth's instead.

## Windows with rooms behind them at night

`createFacadeGlassMaterial` of `rendering/materials/facade-glass-material.js` ([Matter and motion](matter.md)). Exterior building glass, doorway lamp, and live-flame material with Fresnel sky reflection and procedural interior-mapped rooms visible behind lit panes at night.

```js
import { createFacadeGlassMaterial } from 'roamwright/rendering/materials/facade-glass-material.js';

const glass = createFacadeGlassMaterial();
```

## Wood that takes the light and shows its grain

`createTimberMaterial` of `rendering/materials/timber-material.js` ([Parts](part.md)). A ship's timber as one ready material: the look of timber-surface.js on its own grain sheet, for a world that builds its ships with the ship kit and has no materials of its own to fit it into.

```js
import * as THREE from 'three';
import { SHIP_PRESETS, createShipKit, createShipMeshes, createTimberMaterial } from 'roamwright';

const scene = new THREE.Scene();
const cloth = new THREE.MeshStandardMaterial({ vertexColors: true });
const glass = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0x332211 });
const ships = createShipMeshes({ kit: createShipKit(), materials: { wood: createTimberMaterial(), cloth, glass } });
scene.add(ships.buildShip(SHIP_PRESETS.cog).group);
```

**Gives back:** The material; its `uTex` texture is its own. **Shown by:** [small-world-life.js](../../examples/small-world-life.js).

## Inner parts that several share

- `rendering/materials/low-light.js`: How eyes see at night: colours pale and shift towards blue where the light is dim.
- `rendering/materials/person-skin.js`: How a near person's own flesh meets the light (geometry/people/person-head.js builds it): GLSL stages for the surface material (surface-material.js, `person: 'flesh'`), the same stages a garment gives.
