/**
 * Post-processing: HDR scene, occlusion and light shafts, bloom -> ACES filmic, grade, vignette, sRGB.
 *
 * Two full-size passes a frame: the scene, and the final pass that puts everything together and writes the screen. Occlusion and
 * light shafts are soft, so they are worked out at half size; bloom works at half size and below. None of them writes a
 * full-size copy of the frame. Where a device cannot hold its preset at the picture's size, the world is drawn smaller
 * (`post.scale` of each side, set by the quality fit) and brought up to the picture's size after the final pass, by an
 * edge-adaptive upscale and a sharpening pass (the method of AMD's FSR 1). Overlay sprites render at the output resolution
 * (`drawnAtFullSize`). With temporal anti-aliasing (`taa.js`) the scene is drawn with the lens moved a little each frame, the
 * final pass keeps a running picture of it, tone-mapped, and a third full-size pass grades that onto the screen.
 *
 * The work is shared among the modules beside this one: the chain's targets (`post-targets.js`), the scene pass with its
 * occlusion, depth of field and shafts (`post-scene.js`), the particles over it (`post-particles.js`), the bloom
 * (`post-bloom.js`), the final and present passes (`post-final.js`), the upscale (`post-upscale.js`), what is drawn over the
 * picture at full size (`post-overlay.js`) and the quad every pass draws with (`post-quad.js`). This factory holds the chain's
 * records, builds the chain in order and sizes it.
 *
 * ```js
 * const post = createPostProcessing({ renderer, camera, scene, fxScene, skyMask, createComposer, getFrame });
 * ```
 *
 * @level part
 * @need a picture finished as a film is: glow, shade in the corners, a grade
 * @module
 */
import { createEyeAdaptation } from './eye-adapt.js';
import { createDepthOfField } from './dof.js';
import { createTemporalAA } from './taa.js';
import { BLOOM, postShaders } from './post-shaders.js';
import { createBloomPass } from './post-bloom.js';
import { createFinalPass, createGrade, createPresentMaterial, sizePresent } from './post-final.js';
import { createOverlay } from './post-overlay.js';
import { asHalfSizeParticles, createSceneDepth, drawParticlesOver, halfSizeParticlesTarget } from './post-particles.js';
import { createScenePass } from './post-scene.js';
import { createChainTargets, releaseChain } from './post-targets.js';
import { createUpscale, sizeUpscale } from './post-upscale.js';

/**
 * The chain's record, which hosts read and tools measure. Its targets and passes are made anew whenever the chain is built
 * (`setPost` with other samples or temporal anti-aliasing).
 * @typedef {object} PostRecord
 * @property {boolean} on - Whether post-processing is on.
 * @property {object | null} composer - The `EffectComposer` whose passes are the chain's.
 * @property {object | null} bloom - The bloom pass (`post-bloom.js`).
 * @property {object | null} final - The final pass (`post-final.js`), whose `uniforms` the host sets for the lens and the light.
 * @property {number} samples - Samples a pixel of the scene's target (-1 before the chain is built).
 * @property {boolean} taa - Whether the chain keeps a running picture for temporal anti-aliasing.
 * @property {number} scale - The share of each side of the screen the world is drawn at (1: at the screen's size).
 * @property {Array<number>} drawn - Pixels across and down the world is drawn at.
 * @property {THREE.WebGLRenderTarget} [sceneRT] - The scene's target, with its depth texture.
 * @property {THREE.WebGLRenderTarget} [aoRT] - Half size, or less with `occlusionSmallDepth`: the occlusion, and the scene's depth beside it.
 * @property {THREE.WebGLRenderTarget} [aoBlurRT] - The size of `aoRT`: intermediate target for the separable bilateral AO blur.
 * @property {THREE.WebGLRenderTarget} [rayRT] - Half size: the light shafts.
 * @property {THREE.WebGLRenderTarget} [maskRT] - Half size: the sky mask the shafts are cast from.
 * @property {THREE.Scene} [maskScene] - The sky mask's scene.
 * @property {THREE.ShaderMaterial} [aoMat] - The occlusion pass.
 * @property {THREE.ShaderMaterial} [aoBlurMat] - The separable bilateral AO blur pass.
 * @property {THREE.ShaderMaterial} [rayMat] - The light shafts' pass.
 * @property {ReturnType<typeof import('./water-cover.js').createWaterCover>} [waterCover] - Takes the occlusion off what water covers.
 * @property {THREE.Scene} [aoScene] - The occlusion pass's quad.
 * @property {THREE.Scene} [aoBlurScene] - The occlusion blur pass's quad.
 * @property {THREE.Scene} [rayScene] - The light shafts' quad.
 * @property {THREE.Scene} [dofScene] - The depth of field's quad.
 * @property {THREE.OrthographicCamera} [aoCam] - The camera the passes' quads are drawn through.
 */

/**
 * The grade's uniforms, shared by the final and present passes and the names drawn after them.
 * @typedef {object} PostGrade
 * @property {{ value: number }} uVig - The vignette's strength.
 * @property {{ value: number }} uSat - The saturation.
 * @property {{ value: number }} [uOpen] - How many times over the deepest shade is lifted, for grades with daylight lift.
 * @property {{ value: number }} uTime - Seconds, for the grade's dither.
 * @property {{ value: number }} uGraded - 1 while post-processing is on: the names are then graded here as the picture is;
 *   else as the canvas does.
 * @property {{ value: THREE.Vector2 }} uScreenPx - One pixel of the screen, as a share of it.
 */

/**
 * What the passes of one chain share: the options the chain was made with, its records and its subsystems.
 * @typedef {object} PostChain
 * @property {THREE.Camera} camera - The camera the world is seen through.
 * @property {THREE.Scene} scene - The world.
 * @property {THREE.Scene} fxScene - The particles, drawn over the world.
 * @property {THREE.Mesh} skyMask - The sky mask the light shafts are cast from.
 * @property {() => number} getFrame - The current frame, for depth of field's `focusOn`.
 * @property {() => number} expectedLogLuminance - The scene's reference brightness, in stops.
 * @property {number} referenceLogLuminance - The brightness the exposure is reckoned from, in stops.
 * @property {number} adaptationStrength - How far the exposure follows the eye's adaptation.
 * @property {number} maxExposureStops - The most the exposure is corrected by, in stops.
 * @property {number} contactRadius - The reach of contact shadows.
 * @property {() => number} contactStrength - The strength of contact shadows, read each frame.
 * @property {ReturnType<typeof postShaders>} shaders - The chain's shaders and their figures.
 * @property {PostRecord} post - The chain's record.
 * @property {PostGrade} grade - The grade's uniforms.
 * @property {import('./post-particles.js').SceneDepth} sceneDepth - What the particles read to fade into the scene.
 * @property {boolean} wholePasses - Whether what is otherwise worked out at half size is at the picture's own.
 * @property {object} dof - The depth of field's state (`dof.js`).
 * @property {object} eyeAdaptation - The eye's adaptation (`eye-adapt.js`).
 * @property {object} temporalAA - The temporal anti-aliasing (`taa.js`).
 */

// The bloom begun at the picture's own size and as broad on the screen as from a smaller one: its kernels grow by what its start is finer.
const wholeBloom = bloom => ({ ...bloom, startDivisor: 1, kernels: bloom.kernels.map(size => size * bloom.startDivisor) });

/**
 * Create HDR, bloom, exposure, antialiasing and presentation passes for one camera.
 * createComposer(target) must return an EffectComposer using the supplied color target.
 * skyMask is a mesh whose material has tDepth and uPx uniforms and encodes occlusion in red.
 * getFrame() identifies the current frame for focusOn. expectedLogLuminance() gives the
 * scene's reference brightness in stops; adaptationStrength and maxExposureStops control
 * the exposure correction. `bloom` and `grade` replace any of the figures of post-shaders.js's BLOOM and GRADE_LOOK (by default a
 * bloom of bright lights and a grade that leaves the picture as it is). Subsystems can also be shared with the host's camera controls.
 * Call setPost before sizePost, then render post.composer for each enabled frame.
 *
 * @param {object} o
 * @param {THREE.WebGLRenderer} o.renderer The renderer.
 * @param {THREE.Scene} [o.fxScene] Particles and other things without depth of their own, drawn after the scene.
 * @param {number} [o.referenceLogLuminance=0] The brightness the picture is exposed for when it is not told another, in stops (powers
 *   of two).
 * @param {number} [o.contactRadius=0.25] How far the darkening where things meet reaches, metres.
 * @param {() => number} [o.contactStrength] How strong it is, asked each frame; 0 for none.
 * @param {object} [o.eyeAdaptation] What meters the picture (`createEyeAdaptation`).
 * @param {object} [o.depthOfField] What softens the distance (`createDepthOfField`).
 * @param {object} [o.taa] Changes to temporal smoothing's figures.
 * @param {object} [o.temporalAA] What smooths edges over several frames (`createTemporalAA`).
 * @param {boolean} [o.shareSpriteSizePrograms=true] Whether particles that shrink with distance and those that do not share a program.
 * @param {boolean} [o.halfResParticles=false] Whether particles are drawn at half the size.
 * @param {boolean} [o.wholePasses=false] Whether the shade of corners, the light shafts, the lens's blur and the glow are worked out at every
 *   pixel of the picture rather than at half its size: finer at outlines, and four times their cost.
 * @param {boolean} [o.occlusionSmallDepth=false] Whether the ambient occlusion reads a depth of its own size (`post-small-depth.js`), half
 *   the picture's and for a very large one a third: the same to the eye but at outlines a pixel broad, and much the cheaper there.
 * @param {boolean} [o.fastUpscale=false] Whether a smaller picture is brought to the screen by the cheaper way.
 * @param {number} [o.raySteps=30] Steps of the light shafts to a pixel.
 * @returns {object} `post` with its targets and materials, `grade` with the shared colour uniforms, and the functions that size, draw and change the chain.
 */
export function createPostProcessing({
  renderer,
  camera,
  scene,
  fxScene,
  skyMask,
  createComposer,
  getFrame,
  referenceLogLuminance = 0,
  expectedLogLuminance = () => referenceLogLuminance,
  adaptationStrength = 0.35,
  contactRadius = 0.25,
  contactStrength = () => 0,
  maxExposureStops = 0.8,
  eyeAdaptation = createEyeAdaptation(),
  depthOfField = createDepthOfField(),
  taa = {},
  temporalAA = createTemporalAA(camera, taa),
  bloom = {},
  grade: gradeLook = {},
  shareSpriteSizePrograms = true,
  halfResParticles = false,
  wholePasses = false,
  occlusionSmallDepth = false,
  fastUpscale = false,
  raySteps = 30,
}) {
  const glow = wholePasses ? wholeBloom({ ...BLOOM, ...bloom }) : bloom,
    shaders = postShaders({ bloom: glow, grade: gradeLook, taa, raySteps });
  const { eyeMaterials } = eyeAdaptation;
  const { dof } = depthOfField;
  const { disposeHistory, historyNow, makeHistory } = temporalAA;
  const sceneDepth = createSceneDepth();
  const post = {
    composer: null,
    bloom: null,
    final: null,
    on: false,
    samples: -1,
    taa: false,
    scale: 1,
    drawn: [1, 1],
    aoEnabled: true,
    bloomEvery: 1,
    eyeEvery: 1,
  };
  const grade = createGrade(shaders.look);
  const upscale = createUpscale(grade.uTime, { fast: fastUpscale });
  const present = createPresentMaterial(shaders, grade);
  const presentUpscale = fastUpscale ? createPresentMaterial(shaders, grade, { upscale: true }) : null;
  const { overlay, drawnAtFullSize, drawOverlay } = createOverlay({
    renderer,
    camera,
    grade,
    gradeText: shaders.GRADE,
    shareSizePrograms: shareSpriteSizePrograms,
  });
  /** @type {PostChain} */
  const chain = {
    camera,
    scene,
    fxScene,
    skyMask,
    getFrame,
    expectedLogLuminance,
    referenceLogLuminance,
    adaptationStrength,
    maxExposureStops,
    contactRadius,
    contactStrength,
    shaders,
    post,
    grade,
    sceneDepth,
    dof,
    eyeAdaptation,
    temporalAA,
    halfResParticles,
    wholePasses,
    occlusionSmallDepth: occlusionSmallDepth && !wholePasses && renderer.extensions.has('EXT_color_buffer_float'),
  };
  const drawParticles = (passRenderer, target) => drawParticlesOver(chain, passRenderer, target);
  // The target the particles draw into on their own (the half-size one) or null, and a draw run with their materials set as
  // they draw there: for a pipeline warm-up to build that pass's pipelines (warm-pipelines.js's `targetOf` and `around`).
  const particlesTarget = () => halfSizeParticlesTarget(chain);
  const asParticlesDraw = draw => (particlesTarget() ? asHalfSizeParticles(fxScene, draw) : draw());

  // Builds the chain described at the top of this module, with samples of anti-aliasing, and temporal anti-aliasing where taa
  // is true: the targets, then the scene pass, the bloom from the scene's target, and the final pass.
  function buildPost(samples, taa) {
    if (post.composer) releaseChain(post, dof, disposeHistory);
    if (taa) makeHistory();
    post.taa = taa;
    post.samples = samples;
    createChainTargets(post, dof, samples, createComposer, halfResParticles);
    post.composer.addPass(createScenePass(chain, taa));
    post.bloom = createBloomPass(shaders, post.sceneRT, { getFrame, getEvery: () => post.bloomEvery });
    post.composer.addPass(post.bloom);
    post.final = createFinalPass(chain, taa, upscale, present, presentUpscale);
    post.composer.addPass(post.final);
  }
  // The materials of the passes after the scene, each with the target it is drawn into (null: the screen), for warming their
  // programs before the first frame. With `fastUpscale` the screen has one pass for a world drawn smaller and one for a world at the
  // screen's size: both are named, since a page that finds room goes from the one to the other while it is watched.
  function postMaterials() {
    if (!post.composer) return [];
    const list = [
      [post.aoMat, post.aoRT],
      [post.aoBlurMat, post.aoBlurRT],
      [post.waterCover.material, post.aoRT],
      [post.rayMat, post.rayRT],
      [post.final.material, post.taa ? historyNow() : upscale.low],
    ];
    if (post.smallDepth) list.unshift([post.smallDepth.material, post.smallDepth.target]);
    if (post.taa) {
      if (presentUpscale) list.push([presentUpscale, null]);
      list.push([present, upscale.low]);
    }
    for (const { h, v, hMat, vMat } of post.bloom.levels) list.push(...(hMat ? [[hMat, h]] : []), [vMat, v]);
    list.push([post.bloom.combineMat, post.bloom.wide]);
    list.push(...eyeMaterials());
    list.push([dof.material, dof.target]);
    if (post.fxCompMat) list.push([post.fxCompMat, post.sceneRT]);
    if (upscale.low) {
      if (upscale.full) list.push([upscale.easu, upscale.full]);
      list.push([upscale.rcas, null]);
    }
    return list;
  }
  function setPost(on, samples, taa) {
    if (on && (!post.composer || post.samples !== samples || post.taa !== taa)) buildPost(samples, taa);
    post.on = on;
    grade.uGraded.value = on ? 1 : 0;
  }
  // Sizes the passes for a screen of width x height pixels: the scene and everything worked out from it at post.scale of each side, and
  // where that is less than the screen the upscale's targets, which are let go again when the world is drawn at the screen's size.
  function sizePost(width, height) {
    const w = Math.max(1, Math.round(width * post.scale)),
      h = Math.max(1, Math.round(height * post.scale));
    post.drawn = [w, h];
    grade.uScreenPx.value.set(1 / width, 1 / height);
    for (const pass of post.composer.passes) pass.setSize(w, h);
    const smaller = w < width || h < height;
    sizePresent(present, { drawnWidth: w, drawnHeight: h, smaller });
    if (presentUpscale) sizePresent(presentUpscale, { drawnWidth: w, drawnHeight: h, smaller, width, height, fastUpscale: true });
    sizeUpscale(upscale, { drawnWidth: w, drawnHeight: h, width, height, taa: post.taa });
  }
  // The upscale's targets while they exist, for the reckoning of memory.
  const upscaleTargets = () => [upscale.low, upscale.full];

  return {
    asParticlesDraw,
    drawOverlay,
    drawParticles,
    drawnAtFullSize,
    grade,
    overlay,
    particlesTarget,
    post,
    postMaterials,
    sceneDepth,
    setPost,
    sizePost,
    upscaleTargets,
    depthOfField,
    temporalAA,
    eyeAdaptation,
  };
}
