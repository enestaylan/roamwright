---
title: rendering/picture
---

# rendering/picture

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/picture/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A change of the picture that nobody sees happen

`createUnseenMoment` of `rendering/picture/unseen-moment.js` ([Parts](part.md)). Tells the moments at which a picture may change without anybody seeing it change: while the lens turns fast, and at a cut.

```js
import { createUnseenMoment } from 'roamwright/rendering/picture/unseen-moment.js';

const isUnseen = createUnseenMoment({ camera });
if (isUnseen(performance.now())) drawMore(); // asked once a frame
```

**Gives back:** Asked once a frame with the frame's time in milliseconds; the first of several frames is never such a moment.

## A lens that is sharp on one face and soft behind it

`createDepthOfField` of `rendering/picture/dof.js` ([Parts](part.md)). Depth of field, as a long lens has it in a scene's closer shot: the subject sharp, what stands behind softening the further it lies, and what passes close before the lens soft too. A scene's shot names its focus each frame (focusOn); with none named this frame the pass is skipped and costs nothing. The picture is gathered at half size, each pixel from a disk of samples as wide as its circle of confusion, each sample counting only as far as its own circle reaches this pixel (so a sharp subject does not smear over the blurred ground behind it); the final pass mixes that in by the circle.

```js
import { createDepthOfField } from 'roamwright/rendering/picture/dof.js';

const lens = createDepthOfField();
lens.focusOn(4.5); // metres, each frame the shot asks for it
```

**Gives back:** `dof` holds the pass's target and material; `focusOn(metres, frame, options)` names the distance that is sharp this frame. Where nobody names one, the pass costs nothing.

## A pass of my own over the finished picture

`fullScreen` of `rendering/picture/post-quad.js` ([Parts](part.md)). The quad a post-processing pass draws with: one plane covering the screen, and the camera that frames it.

```js
import * as THREE from 'three';
import { fullScreen, quadCamera } from 'roamwright/rendering/picture/post-quad.js';

const pass = fullScreen(new THREE.ShaderMaterial());
renderer.render(pass, quadCamera());
```

**Gives back:** The scene, its quad its only child and never culled.

## A picture finished as a film is: glow, shade in the corners, a grade

`createPostProcessing` of `rendering/picture/post.js` ([Parts](part.md)). Post-processing: HDR scene, occlusion and light shafts, bloom -> ACES filmic, grade, vignette, sRGB.

```js
import { createPostProcessing } from 'roamwright/rendering/picture/post.js';

const post = createPostProcessing({ renderer, camera, scene, fxScene, skyMask, createComposer, getFrame });
```

**Gives back:** `post` with its targets and materials, `grade` with the shared colour uniforms, and the functions that size, draw and change the chain.

**Made of:**

- `rendering/picture/post-bloom.js`: The bloom pass of the post-processing chain: the bright parts of the scene blurred at falling sizes, which the final pass adds back over the picture.
- `rendering/picture/post-final.js`: The last passes of the post-processing chain.
- `rendering/picture/post-overlay.js`: What is drawn over the finished picture at the screen's full size, whatever size the world is drawn at: names and marks, depth-tested against the scene and graded as the picture is.
- `rendering/picture/post-particles.js`: Particles drawn over the picture the scene pass made, and what they read to fade where they meet the scene.
- `rendering/picture/post-scene.js`: The first pass of the post-processing chain: the scene drawn into its target, then, worked out from it at half size, ambient occlusion, the particles over it, the eye's adaptation, depth of field and the light shafts.
- `rendering/picture/post-small-depth.js`: The scene's depth made small, for an ambient occlusion that is worked out at that size anyway: it reads the depth up to seventeen times a pixel all over a patch of the picture, and out of a large picture nearly every one of those reads goes past the card's cache.
- `rendering/picture/post-targets.js`: The targets of the post-processing chain: the scene's, the half-size ones that occlusion, light shafts and depth of field draw into, and the composer's own; and their release when the chain is built anew.
- `rendering/picture/post-upscale.js`: The upscale at the end of the post-processing chain.

## A quality change with cancellation and a time limit

`createLevelChange` of `rendering/picture/level-change.js` ([Parts](part.md)). Keeps drawing at the current quality while the next level’s programs link. A newer request cancels the pending one. If linking fails or takes too long, the current level stays in use. The timeout can run only when the page’s thread is free.

```js
import { createLevelPrograms } from 'roamwright/rendering/loading/level-programs.js';
import { createShaderWarmup } from 'roamwright/rendering/loading/shader-warmup.js';
import { createLevelChange } from 'roamwright/rendering/picture/level-change.js';

const warmup = createShaderWarmup({ renderer, scene, camera });
const change = createLevelChange({
  isAnother: (from, to) => from.post !== to.post,
  link: createLevelPrograms({ warmup, scene, camera, sun }),
  draw: (figures, told) => console.log(told.name),
  onGivenUp: told => console.log(`still at ${told.name}`),
});
change.to({ post: true }, { name: 'medium' }); // the first level is drawn at once
change.to({ post: false }, { name: 'low' }); // wait for the new programs
change.now({ post: true }, { name: 'medium' }); // cancel the change and draw immediately
```

**Gives back:** `to` changes when all is ready, and a newer change takes the place of one that waits; `now` changes at once, whatever it costs.

## A town or a campus where most of what lies in the view stands behind something else

`createBehindOthers` of `rendering/picture/behind-others.js` ([A world](world.md)). Leaves out of a picture what stands wholly behind other things: a house behind a wood, the rooms of a library seen from its yard. The card itself is asked, by the box of each thing against the depth of the picture just drawn, and answers a frame or two later; so a thing is drawn until it has been hidden for a whole second, and its box is taken larger by what the next steps of the viewer may uncover. Somebody who flies or is set down elsewhere has everything drawn, and what goes about, people and cars, always is. Shadows are not touched: what is behind a wall still casts its own. `createWorld` does this for its camera and its mirrors.

```js
import { createBehindOthers } from 'roamwright/rendering/picture/behind-others.js';

const behind = createBehindOthers({ renderer, scene });
behind.watch(camera); // from now on, whenever the scene is drawn through it
```

**Gives back:** `leftOut`: what was left out of the last picture drawn through it. **Ends:** `dispose()`. **Costs:** a box of twelve triangles for each hidden thing every second frame, without colour

## An even rate of frames at any level of quality

`createLevelPace` of `rendering/picture/level-pace.js` ([A page](page.md)). Holds an even rate on a phone that is a little short of sixty frames at its level: the world is drawn smaller inside the picture, down to the least its level allows, and where even that is uneven every other refresh is drawn.

```js
import { createLevelPace } from 'roamwright/rendering/picture/level-pace.js';

const pace = createLevelPace({ levels, fit, post, state, figures, resize, noteLog: console.log });
if (pace.frame(performance.now())) console.log('this refresh is drawn'); // asked at each refresh
pace.presetChanged(); // after each change of the level
```

**Gives back:** What `createSteadyFrames` gives. A desk and a tablet draw every refresh at their own size.

## An eye that opens in a dark room and closes in the sun

`createEyeAdaptation` of `rendering/picture/eye-adapt.js` ([Parts](part.md)). The eye's adaptation: how bright the picture is, metered on the card each frame (centre-weighted, as a camera meters) and followed slowly, so that stepping from the street into a dark room opens the eye over a second or two, and facing a bright sky closes it. The meter never leaves the card (no reading back, which would stall the frame): the scene is boiled down to one texel of mean log brightness, and a second texel follows it over time; the final pass reads that one (tEye). The eye adapts only round what the hour leads one to expect (ref, from the sun's height), and by a part of the difference, held within a stop or so: night stays night and noon noon, as they were graded; what changes is a dark room, a bright sky.

```js
import { createEyeAdaptation } from 'roamwright/rendering/picture/eye-adapt.js';

const { adaptEye } = createEyeAdaptation();
```

**Gives back:** `adaptEye(renderer, sceneTexture)` once a frame with the picture before tone mapping; `eye.level` is a texture of one texel that the final pass reads; `eyeMaterials` are its passes, to be compiled ahead.

## Clear water without dark smudges on its bed

`coversBed` of `rendering/picture/water-cover.js` ([Parts](part.md)). Keeps ambient occlusion off what lies under water. Water is see-through and leaves the scene's depth to the bed, so the occlusion worked out from that depth would darken the creases of a drowned boulder over the water's own light, as blurred lines on its face.

```js
import * as THREE from 'three';
import { coversBed } from 'roamwright/rendering/picture/water-cover.js';

const water = coversBed(new THREE.MeshStandardMaterial({ transparent: true }));
```

**Gives back:** The same.

## Edges, hair and rigging that do not crawl

`createTemporalAA` of `rendering/picture/taa.js` ([Parts](part.md)). Temporal anti-aliasing: the lens is moved by a fraction of a pixel each frame (eight points of the Halton 2, 3 sequence), so that over a few frames every pixel sees its whole span, and the final pass keeps a running picture of what it saw: last frame's picture, carried to where each pixel's point now stands (by the scene's depth and the lens's own motion), takes a sixteenth of this frame. What last frame's picture holds that this frame's pixel and the eight round it do not (a person who walked on, smoke that drifted, a place first uncovered) is clipped back to the spread of that neighbourhood, so nothing leaves a trail. What moves by itself, as a beast that walks before a lens that stands, is found by its depth, which the running picture keeps beside its light: where a smooth surface lies otherwise than its own slope and the lens's motion tell, it has slid, by as many pixels as the difference is slopes. There the picture is most of all this frame, or it would be a smear of the sixteen before it. Grass blades, leaf edges, roof tiles, railings and glints that crawled and flickered as the lens moved settle. Only the scene is drawn with the lens moved: the names drawn after it, the sky's mask and anything worked out from the lens between frames see it where it stands. The running picture is light before tone mapping, exposed and squashed into 0 to 1 by its brightest channel (SQUASH), so a blinding lamp weighs no more than white and cannot flicker through the clip; the present pass (post-shaders.js) undoes that and tone-maps it.

```js
import { createTemporalAA } from 'roamwright/rendering/picture/taa.js';

const taa = createTemporalAA(camera);
```

**Made of:**

- `rendering/picture/carried-history.js`: What the lens rides on (a deck, a cart's bed), for temporal anti-aliasing (`taa.js`): the running picture is looked up where a point stood on the screen a frame ago, and that is worked out from the lens's motion alone, as if everything stood still in the world.
- `rendering/picture/carried-walkers.js`: Whoever walks near the lens, for temporal anti-aliasing (`taa.js`): each of their points is looked up in the last frame's picture where they were a step before, so that a hem, an arm or a shoulder is as smooth on somebody who walks past as on somebody who stands.

## One level of quality put to use over a whole picture, and a close view that asks for less

`createPictureQuality` of `rendering/picture/picture-quality.js` ([Parts](part.md)). Draws a picture at the level of quality it is told: the sun's shadow, the passes over the picture, how far one sees and the size it is drawn at, all from one preset's figures. A close view, such as a film's in a courtyard, may ask for less while it lasts.

```js
import { createPictureQuality } from 'roamwright/rendering/picture/picture-quality.js';

const figures = { grass: 0 },
  quality = createPictureQuality({
    ...{ figures, taken: ['grass'], camera, sun, shadows: { range: 90, every: 1 }, post },
    apply: { resize },
  });
quality.draw({ shadow: 2048, range: 120, grass: 40, post: true }); // the sun casts, over 120 m, and figures.grass is 40
```

**Gives back:** `draw` puts a level's figures to use. A level the page takes by itself, in the middle of a visit, brings its figures and keeps the shading in use (`kept`, from `shading()`): the lighting, the shadows and the passes, any of which builds nearly every shader anew and holds the picture for seconds. `view` asks for a close view, which sees `far` metres, or for none; `leaveView` puts it off until a level is drawn again.

## The frame on which a film cuts, so that nothing drags behind it

`createShotCuts` of `rendering/picture/shot-cuts.js` ([Parts](part.md)). Tells the frame on which the picture jumps to another view, for everything that follows the camera slowly and must not lag behind a cut.

```js
import { createShotCuts } from 'roamwright/rendering/picture/shot-cuts.js';

const cuts = createShotCuts({ camera });
```

**Gives back:** `inScene`: whether the last ask was in a scene; `poll()`, asked once a frame: whether this frame is a cut; `reset()`: makes the next ask a cut, wherever the camera is.

## The level of quality that this graphics card holds, and the visitor's own over it

`createLevelFit` of `rendering/picture/level-fit.js` ([Parts](part.md)). Puts the levels of a world to use on the graphics card at hand: a first guess of what it can draw, its frames timed and the level moved until they hold, and the visitor's own pick over it all.

```js
import { createLevelFit } from 'roamwright/rendering/picture/level-fit.js';
import { DESK_STEPS, QUALITY_LEVELS } from 'roamwright/rendering/world/world-quality.js';
import { createQualityLevels } from 'roamwright/runtime/device/quality-levels.js';

const levels = createQualityLevels({ name: 'harbour', desk: { steps: DESK_STEPS }, whole: { ultra: QUALITY_LEVELS.ultra } }),
  fit = createLevelFit({ levels, renderer, camera, post, draw: (figures, { name }) => console.log(name, figures.shadow) });
fit.startQuality(); // before the first picture
fit.settleQuality(); // once the first pictures have been drawn: from here the frames are timed
fit.chooseQuality('ultra'); // the visitor's pick, kept for the next visit; null follows the device again
```

**Gives back:** All that `createQualityFit` gives, and: `start()`, which draws at the level held or found; `applyQuality(level, { byItself })`; `deviceQuality()`, the guess, and `drawnInSoftware()`; `reducedNow()`, in words, what is less than High's now; `timing` for `createFrameLoop`, nothing where the level is held; `byHand`: the `steps`, where this device `start`s on them, what is `full`, and `use(place, share)`, which draws with any place on them at a share of each side of the picture's size, for a tool that measures what each gains and loses; `withSize(resize, sizes)` is the same with one step more, the shares of each side that the world is drawn at, for a device whose levels never give that up.

## The picture's passes, fetched beside the page and not before it

`EffectComposer` of `rendering/picture/post-addons.js` ([A world](world.md)). The add-on of three.js that draws a picture's passes one after another, fetched while the visitor still chooses. A world whose add-on does not come is drawn without its glow, and not left standing.

```js
import { EffectComposer, loadPostAddons, postAvailable } from 'roamwright/rendering/picture/post-addons.js';

await loadPostAddons(() => import('three/addons/postprocessing/EffectComposer.js'));
const composer = postAvailable ? new EffectComposer(renderer) : null; // live names: read them once the promise is kept
```

## The texts of the passes that give glow, soft corners and colour to the picture

`postShaders` of `rendering/picture/post-shaders.js` ([Parts](part.md)). The shaders of post-processing (post.js): light shafts, ambient occlusion, bloom's blur, the final pass that puts them together with tone mapping and the grade, and the two halves of the upscale. The bloom's blur and the grade are written from the caller's options (post.js), since they bake their figures in.

```js
import { postShaders } from 'roamwright/rendering/picture/post-shaders.js';

const texts = postShaders({ bloom: { strength: 0.4 }, grade: { saturation: 1.05 } });
```

**Gives back:** The shader texts and `bloom`, the figures they were written with.
