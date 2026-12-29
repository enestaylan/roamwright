/**
 * Temporal anti-aliasing: the lens is moved by a fraction of a pixel each frame (eight points of the Halton 2, 3 sequence), so that
 * over a few frames every pixel sees its whole span, and the final pass keeps a running picture of what it saw: last frame's picture,
 * carried to where each pixel's point now stands (by the scene's depth and the lens's own motion), takes a sixteenth of this frame.
 * What last frame's picture holds that this frame's pixel and the eight round it do not (a person who walked on, smoke that drifted, a
 * place first uncovered) is clipped back to the spread of that neighbourhood, so nothing leaves a trail. What moves by itself, as a beast
 * that walks before a lens that stands, is found by its depth, which the running picture keeps beside its light: where a smooth surface
 * lies otherwise than its own slope and the lens's motion tell, it has slid, by as many pixels as the difference is slopes. There the
 * picture is most of all this frame, or it would be a smear of the sixteen before it. Grass blades, leaf edges,
 * roof tiles, railings and glints that crawled and flickered as the lens moved settle. Only the scene is drawn with the lens moved:
 * the names drawn after it, the sky's mask and anything worked out from the lens between frames see it where it stands. The running
 * picture is light before tone mapping, exposed and squashed into 0 to 1 by its brightest channel (SQUASH), so a blinding lamp weighs
 * no more than white and cannot flicker through the clip; the present pass (post-shaders.js) undoes that and tone-maps it.
 *
 * ```js
 * const taa = createTemporalAA(camera);
 * ```
 *
 * @level part
 * @need edges, hair and rigging that do not crawl
 * @module
 */

import * as THREE from 'three';
import { carriedFs, createCarriedHistory } from './carried-history.js';
import { WALKERS_FS, createCarriedWalkers } from './carried-walkers.js';
import { changing } from '../materials/material-lod.js';

const GOLDEN = 0.618034; // steps of it, each taken without its whole part, fill the span from 0 to 1 evenly however many are taken

/**
 * The figures of temporal smoothing: how much of each new frame the running picture takes when it stands and when it moves, how far an
 * old colour may stray, and what starts the picture afresh. Pass changes to `createTemporalAA`.
 */
const TAA_DEFAULTS = Object.freeze({
  jitterPoints: 8, //    the Halton points the lens steps through, then again
  keep: 0.06, //         the share of this frame in the running picture while the picture stands still,
  keepMoving: 0.2, //    and at most, while it slides under the lens (keepSlide pixels a frame or more): less blur in motion
  keepSlide: 8,
  // how many deviations of the neighbourhood the running picture may stray from its mean: in a still picture wide, or each
  // step of the lens clips it anew and every edge flickers; in a sliding one narrow, or what passed leaves a trail
  clipStill: 2.0,
  clipMoving: 1.0,
  keepOwn: 0.7, //       the share of this frame in what moves by itself, as a beast before a still lens, which is so never smeared,
  softOwn: 0.4, //       and there how much of this frame's pixel is the eight round it: one frame alone has a hard, crawling grain
  // what is thinner than a pixel, as a wire, a stroke of writing or a joint between tiles, is seen in some of the lens's steps and missed in others:
  thin: 0.04, //         how much lighter or darker than what lies on both its sides a pixel is there, of the squashed light,
  thinFrames: 8, //      for how many frames after it was seen the running picture is clipped less for lack of it: all steps of the lens; 0 for never,
  thinKept: 0.6, //      how much less: of what lies past the clip so much stays each frame, a sixtieth after eight, so nothing that came before it shines through,
  thinStray: 0.18, //    how far it may then lie from the pixels round it, squashed: beyond it something else has come there,
  keepThin: 0.04, //     and the share of this frame there while the picture stands still
  keepWalker: 0.2, //    the share of this frame in somebody who walks near the lens, whose points are followed (carried-walkers.js)
  jumpDistance: 40, //   metres the lens moves in one frame that start the picture afresh (a jump to a place; a cut says so itself)
  staleMs: 1000, //      milliseconds between two frames that start it afresh (a page that was hidden, a long pause)
});

// What tells that a surface slid by itself (`taaFragment`): pixels it must have slid at the least and surely; those from which it is another surface that is seen
// there; how far it may bend, of its slope, and still be one; how steep it may be, past which it is one blade of grass before another; the slope a level one counts with; the metres as far as which depth tells it; and for how many
// frames a pixel is taken to move on.
const OWN = { slides: [0.5, 1.3], leaps: [24, 40], bend: [0.3, 0.8], sheer: [0.35, 0.7], flat: 0.006, far: 90, frames: 3, left: 4 },
  glsl = v => v.toFixed(3);

const halton = (i, base) => {
  let digitWeight = 1,
    sequenceValue = 0;
  for (; i > 0; i = Math.floor(i / base)) {
    digitWeight /= base;
    sequenceValue += digitWeight * (i % base);
  }
  return sequenceValue;
};

/**
 * Create a per-camera temporal anti-aliasing controller managing Halton sub-pixel lens jitter,
 * history ping-pong render targets, and reprojection/fresh-frame uniforms.
 *
 * @param {THREE.PerspectiveCamera} camera Main scene camera whose projection matrix is jittered per frame.
 * @param {object} [options]
 * @param {number} [options.jitterPoints=TAA_DEFAULTS.jitterPoints] Number of Halton (2, 3) sub-pixel offsets in the cycle.
 * @param {number} [options.jumpDistance=TAA_DEFAULTS.jumpDistance] Camera jump distance (metres) that resets history.
 * @param {number} [options.staleMs=TAA_DEFAULTS.staleMs] Inter-frame elapsed gap (milliseconds) that resets history.
 * @param {() => number} [options.now] Clock function returning milliseconds (defaults to `performance.now()`).
 */
export function createTemporalAA(
  camera,
  {
    jitterPoints = TAA_DEFAULTS.jitterPoints,
    jumpDistance = TAA_DEFAULTS.jumpDistance,
    staleMs = TAA_DEFAULTS.staleMs,
    now: nowFn = () => performance.now(),
  } = {},
) {
  // The lens's offsets, in pixels from the pixel's centre.
  const jitter = Array.from({ length: jitterPoints }, (_, i) => [halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5]);
  const jumpSq = jumpDistance * jumpDistance;
  const carried = createCarriedHistory(), // what the lens rides on, whose points are carried back by its motion too,
    walkers = createCarriedWalkers(); // and whoever walks near it, by theirs
  // The uniforms the final pass reads: last frame's picture, the matrix that carries a point of this frame's picture to where it
  // stood in the last (both without the offset), this frame's offset in clip space and the last one's, and whether to start afresh.
  const taaUniforms = {
    tHistory: { value: null },
    uReproj: { value: new THREE.Matrix4() },
    uJit: { value: new THREE.Vector2() },
    uJitLast: { value: new THREE.Vector2() },
    uFresh: { value: 1 },
    uStill: { value: 0 },
    ...carried.uniforms,
    ...walkers.uniforms,
  };
  const taa = { history: [], flip: 0, fresh: true, last: 0, index: 0, saved: [0, 0] };
  const viewProj = new THREE.Matrix4(),
    lastViewProj = new THREE.Matrix4(),
    lastLens = new THREE.Vector3();

  // The two running pictures (read one, write the other), in half floats. Not the scene target's packed floats: with 5 or 6 bits of
  // mantissa a step of that store is 1.5 to 3 percent of the light, a sixteenth of a difference under about eight steps rounds back to
  // what was there, and the running picture stuck a step or two off the frame: in a moving view the sky behind birds kept faint lines
  // along its bands. A half float's step is a thousandth. A card draws into half floats only with alpha (RGB16F cannot be drawn
  // into), so each is 8 bytes a pixel.
  function makeHistory() {
    taa.history = [0, 1].map(
      () => new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false }),
    );
    taa.fresh = true;
  }
  function disposeHistory() {
    for (const t of taa.history) t.dispose();
    taa.history = [];
  }
  function sizeHistory(width, height) {
    for (const t of taa.history) t.setSize(width, height);
    taa.fresh = true;
  }
  // The running picture starts afresh on the next frame: a cut, a crossing, a new size.
  function dropHistory() {
    taa.fresh = true;
  }
  // The target this frame's running picture is written into; the last frame's is handed to the final pass.
  function historyInto() {
    taaUniforms.tHistory.value = taa.history[taa.flip].texture;
    taa.flip = 1 - taa.flip;
    return taa.history[taa.flip];
  }
  const historyNow = () => taa.history[taa.flip];

  // Moves the lens by this frame's offset for a viewport of the given width and height in pixels, after noting how the lens moved since the last frame.
  function jitterLens(width, height) {
    const now = nowFn(),
      projectionMatrix = camera.projectionMatrix,
      elements = projectionMatrix.elements;
    if (now - taa.last > staleMs || camera.position.distanceToSquared(lastLens) > jumpSq) taa.fresh = true;
    taa.last = now;
    lastLens.copy(camera.position);
    viewProj.multiplyMatrices(projectionMatrix, camera.matrixWorldInverse);
    // Compare before applying jitter. Only an identical lens maps every history texel to itself.
    const still = viewProj.equals(lastViewProj),
      ridden = carried.follow(viewProj, lastViewProj),
      isWalked = walkers.follow(viewProj, lastViewProj);
    taaUniforms.uStill.value = still && !ridden && !isWalked ? 1 : 0;
    if (still) taaUniforms.uReproj.value.identity();
    else taaUniforms.uReproj.value.copy(viewProj).invert().premultiply(lastViewProj);
    lastViewProj.copy(viewProj);
    taaUniforms.uFresh.value = taa.fresh ? 1 : 0;
    taa.fresh = false;
    changing.scatter.value = ((taa.index % jitterPoints) * GOLDEN) % 1;
    const point = jitter[taa.index++ % jitterPoints], // read by index: no iterator made in a frame
      dx = (2 * point[0]) / width,
      dy = (2 * point[1]) / height;
    taaUniforms.uJitLast.value.copy(taaUniforms.uJit.value);
    taaUniforms.uJit.value.set(dx, dy);
    taa.saved[0] = elements[8];
    taa.saved[1] = elements[9];
    elements[8] -= dx; // a point's clip x gains -dx times its view depth, which is dx once divided by w = -depth
    elements[9] -= dy;
    camera.projectionMatrixInverse.copy(projectionMatrix).invert();
  }
  // Puts the lens back where it stands, for everything drawn after the scene.
  function steadyLens() {
    changing.scatter.value = 0;
    const elements = camera.projectionMatrix.elements;
    elements[8] = taa.saved[0];
    elements[9] = taa.saved[1];
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
  // The running pictures while they exist, for the reckoning of memory.
  const taaTargets = () => taa.history;

  return {
    carryHistory: carried.carry,
    carryWalkers: walkers.carry,
    disposeHistory,
    dropHistory,
    historyInto,
    historyNow,
    jitterLens,
    makeHistory,
    sizeHistory,
    steadyLens,
    taaTargets,
    taaUniforms,
  };
}

/** Exposed light squashed into 0 to 1 and back: the running picture's form. */
const SQUASH = `/* glsl */ vec3 squash(vec3 hdrColor){ return hdrColor / (1.0 + max(hdrColor.r, max(hdrColor.g, hdrColor.b))); }
  vec3 unsquash(vec3 compressedColor){ return compressedColor / max(1.0 - max(compressedColor.r, max(compressedColor.g, compressedColor.b)), 1e-3); }`;
// What this frame's light at the pixel is short of the mean along the edge that runs through it (`edge`, across which light rises): four filtered lookups up to half of `EDGE` pixels to either side, or
// the two inner ones where the outer meet something else. A frame alone has stairs there, as long as the edge is nearly level or upright.
const EDGE = 8,
  ALONG_EDGE = `
  float lumaOf(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
  vec3 lightAt(vec2 uv){ return squash(max(min(texture2D(tScene, uv).rgb, vec3(48.0)), 0.0)); }
  vec3 alongEdge(vec2 edge){
    vec3 here = lightAt(vUv);
    float a = lumaOf(lightAt(vUv + vec2(uPx.x, 0.0))), b = lumaOf(lightAt(vUv - vec2(uPx.x, 0.0))), c = lumaOf(lightAt(vUv + vec2(0.0, uPx.y))), d = lumaOf(lightAt(vUv - vec2(0.0, uPx.y))), e = lumaOf(here),
      least = min(e, min(min(a, b), min(c, d))), most = max(e, max(max(a, b), max(c, d)));
    if (most - least < max(0.03, 0.2 * most)) return vec3(0.0); // (a fold or a cheek, no edge)
    vec2 way = vec2(-edge.y, edge.x), size = abs(way);
    way = clamp(way / (min(size.x, size.y) + 0.02), -${EDGE.toFixed(1)}, ${EDGE.toFixed(1)}) * uPx;
    vec3 inner = 0.5 * (lightAt(vUv - way / 6.0) + lightAt(vUv + way / 6.0)), whole = 0.5 * inner + 0.25 * (lightAt(vUv - way * 0.5) + lightAt(vUv + way * 0.5));
    float l = lumaOf(whole);
    bool strays = l < least || l > most;
    return unsquash(strays ? inner : whole) - unsquash(here); }`;
/**
 * The final pass's part (post-shaders.js, under TAA): steady(cur, mean, spread) returns the running picture at this pixel (squashed)
 * from this frame's exposed light cur and its neighbourhood's mean and spread (standard deviation) in YCoCg. It needs the final pass's
 * tDepth, uPx and uNF (the lens's near and far). `depthKept(depth)` is what the running picture keeps of the depth, in its fourth number; the fast one keeps none. `edge` is the way light rises about the pixel, by which a walker's edge is smoothed within the frame, and `gain` what the frame's own light is lifted by; the fast one follows no walkers.
 *
 * @param {object} [options] Those left out are {@link TAA_DEFAULTS}'s.
 * @param {number} [options.keep] The share of this frame the running picture takes while it stands still.
 * @param {number} [options.keepMoving] The most it takes while it slides under the lens.
 * @param {number} [options.keepSlide] Pixels a frame at which it takes the most.
 * @param {number} [options.clipStill] How many deviations an old colour may stray from those round it, standing still.
 * @param {number} [options.clipMoving] And while it moves.
 * @param {number} [options.keepOwn] The share of this frame in what moves by itself.
 * @param {number} [options.softOwn] How much of a pixel is there its neighbourhood.
 * @param {number} [options.keepWalker] The share of this frame in somebody who walks near the lens.
 * @param {number} [options.thin] How much a pixel differs from both its sides that something thinner than it is there.
 * @param {number} [options.thinFrames] For how many frames it is then kept; 0 for none. The fast one keeps nothing.
 * @param {number} [options.thinKept] How much of what lies past the clip then stays each frame.
 * @param {number} [options.thinStray] How far it may stray from what is round it.
 * @param {number} [options.keepThin] The share of this frame there.
 * @param {boolean} [options.fast=false] Reads the last picture once and not five times: softer, for a weak device.
 */
function taaFragment({
  keep = TAA_DEFAULTS.keep,
  keepMoving = TAA_DEFAULTS.keepMoving,
  keepSlide = TAA_DEFAULTS.keepSlide,
  clipStill = TAA_DEFAULTS.clipStill,
  clipMoving = TAA_DEFAULTS.clipMoving,
  keepOwn = TAA_DEFAULTS.keepOwn,
  softOwn = TAA_DEFAULTS.softOwn,
  keepWalker = TAA_DEFAULTS.keepWalker,
  thin = TAA_DEFAULTS.thin,
  thinFrames = TAA_DEFAULTS.thinFrames,
  thinKept = TAA_DEFAULTS.thinKept,
  thinStray = TAA_DEFAULTS.thinStray,
  keepThin = TAA_DEFAULTS.keepThin,
  fast = false,
} = {}) {
  // How far a surface has moved by itself, 0 to 1. The picture keeps the depth it saw as the fraction of a doubling's thirty-second, which a half float tells to a
  // tenth of a pixel's slope at any distance, and over it for how many frames more the pixel counts as moving: what slides shows it here and there, where it
  // slopes. An edge or a thin leaf, whose depth leaps from pixel to pixel, says nothing of motion and is left to the clip.
  const LEFT = OWN.frames + thinFrames, // the numbers past which the picture's fourth part says that somebody walked there
    own = fast
      ? ''
      : `
  // for how many frames more a pixel counts as moving, as one with something thin in it, and as one where somebody walked
  uniform vec2 uJitLast; float movedFor = 0.0, thinFor = 0.0, leftFor = 0.0;
  float depthOf(float w){ return 32.0 * log2(max(w, 1e-3)); }
  float viewDepth(float d){ return -uNF.x * uNF.y / ((uNF.y - uNF.x) * d - uNF.y); }
  float depthKept(float depth){ return fract(depthOf(viewDepth(depth))) * 0.998
    + (movedFor > 0.0 ? movedFor : leftFor > 0.0 ? ${glsl(LEFT)} + leftFor : thinFor > 0.0 ? ${glsl(OWN.frames)} + thinFor : 0.0); }
  void recall(float kept){
    leftFor = max(floor(kept) - ${glsl(LEFT)}, 0.0);
    thinFor = leftFor > 0.0 ? 0.0 : max(floor(kept) - ${glsl(OWN.frames)}, 0.0); }
  void count(){
    if (uJit.x >= uJitLast.x) leftFor = max(leftFor - 1.0, 0.0); // every other step of the lens
    thinFor = movedFor > 0.0 || leftFor > 0.0 ? 0.0 : max(thinFor - 1.0, 0.0); }
  float slid(float depth){
    float far = viewDepth(depth);
    if (far > ${glsl(OWN.far)}) return 0.0;
    ivec2 fc = ivec2(gl_FragCoord.xy), lim = textureSize(tDepth, 0) - 1, texel = fc;
    float now = depthOf(far),
      a = depthOf(viewDepth(texelFetch(tDepth, min(fc + 1, lim), 0).x)), b = depthOf(viewDepth(texelFetch(tDepth, max(fc - 1, 0), 0).x)),
      c = depthOf(viewDepth(texelFetch(tDepth, clamp(fc + ivec2(1, -1), ivec2(0), lim), 0).x)), d = depthOf(viewDepth(texelFetch(tDepth, clamp(fc + ivec2(-1, 1), ivec2(0), lim), 0).x));
    vec2 slope = 0.25 * vec2(a - b + c - d, a - b - c + d), stood = gl_FragCoord.xy - 0.5 * uJit / uPx; // in pixels, where the point is without this frame's offset
    float steep = length(slope) + ${glsl(OWN.flat)}, bend = 0.5 * max(abs(a + b - 2.0 * now), abs(c + d - 2.0 * now)) / steep;
    if (uStill < 0.5) {
      vec4 h = lastClip(vec4(vUv * 2.0 - 1.0 - uJit, depth * 2.0 - 1.0, 1.0));
      stood = (h.xy / h.w * 0.5 + 0.5) / uPx; now = depthOf(far * h.w);
      texel = clamp(ivec2(stood + 0.5 * uJitLast / uPx), ivec2(0), textureSize(tHistory, 0) - 1);
    }
    // the last frame saw in this texel the point its own offset had moved there
    float kept = texelFetch(tHistory, texel, 0).a, pixels = 1e3;
    // what slid was off by as much on every side; where one of the texels round it had this very surface, a wire or the other of two
    // forms scattered into one another stood in this one, and nothing slid
    for (int k = 0; k < 5 && pixels > ${glsl(OWN.slides[0])}; k++) {
      ivec2 seen = clamp(texel + (k == 0 ? ivec2(0) : k < 3 ? ivec2(2 * k - 3, 0) : ivec2(0, 2 * k - 7)), ivec2(0), textureSize(tHistory, 0) - 1);
      float off = fract(texelFetch(tHistory, seen, 0).a) / 0.998 - now - dot(slope, vec2(seen) + 0.5 - 0.5 * uJitLast / uPx - stood);
      pixels = min(pixels, abs(off - round(off)) / steep);
    }
    // where more is kept beside it the depth is kept less finely
    recall(kept);
    if (thinFor + leftFor > 0.0) { pixels = max(pixels - 0.008 / steep, 0.0); kept = 0.0; }
    float own = smoothstep(${glsl(OWN.slides[0])}, ${glsl(OWN.slides[1])}, pixels) * (1.0 - smoothstep(${glsl(OWN.leaps[0])}, ${glsl(OWN.leaps[1])}, pixels))
      * (1.0 - smoothstep(${glsl(OWN.bend[0])}, ${glsl(OWN.bend[1])}, bend)) * (1.0 - smoothstep(${glsl(OWN.sheer[0])}, ${glsl(OWN.sheer[1])}, steep)) * (1.0 - smoothstep(${glsl(OWN.far * 0.7)}, ${glsl(OWN.far)}, far));
    movedFor = own > 0.5 ? ${glsl(OWN.frames)} : max(floor(kept) - 1.0, 0.0);
    count();
    return max(own, movedFor / ${glsl(OWN.frames)}); }`,
    loose = fast ? 'slide' : 'slide + own',
    share = `mix(${keep.toFixed(3)}, ${keepMoving.toFixed(3)}, clamp(slide / ${keepSlide.toFixed(1)}, 0.0, 1.0))`;
  const reproj = fast
    ? `vec2 lastUv(vec2 uv, float d){
    vec2 ndc = uv * 2.0 - 1.0 - uJit;
    vec4 h = lastClip(vec4(ndc, d * 2.0 - 1.0, 1.0));
    return uv + (h.xy / h.w - ndc) * 0.5; }`
    : `float nearest = 0.0; // the nearest of the five depths
  vec2 lastUv(vec2 uv, float d){
    vec2 at = uv;
    for (int k = 0; k < 4; k++) {
      vec2 o = uv + vec2(k < 2 ? -1.0 : 1.0, k == 0 || k == 2 ? -1.0 : 1.0) * uPx; float e = texture2D(tDepth, o).x;
      if (e < d) { d = e; at = o; }
    }
    nearest = d;
    vec2 ndc = at * 2.0 - 1.0 - uJit;                    // where the point would stand without this frame's offset
    vec4 h = lastClip(vec4(ndc, d * 2.0 - 1.0, 1.0));
    return uv + (h.xy / h.w - ndc) * 0.5; }`;
  const historySample = fast
    ? `vec3 lastAt(vec2 uv){ return max(texture2D(tHistory, uv).rgb, 0.0); }`
    : `vec3 lastAt(vec2 uv){
    vec2 p = uv / uPx, t1 = floor(p - 0.5) + 0.5, f = p - t1;
    vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f);
    vec2 w12 = w1 + w2, t0 = (t1 - 1.0) * uPx, t3 = (t1 + 2.0) * uPx, t12 = (t1 + w2 / w12) * uPx;
    vec3 s = texture2D(tHistory, vec2(t12.x, t0.y)).rgb * (w12.x * w0.y) + texture2D(tHistory, vec2(t0.x, t12.y)).rgb * (w0.x * w12.y)
      + texture2D(tHistory, t12).rgb * (w12.x * w12.y) + texture2D(tHistory, vec2(t3.x, t12.y)).rgb * (w3.x * w12.y)
      + texture2D(tHistory, vec2(t12.x, t3.y)).rgb * (w12.x * w3.y);
    return max(s / (w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y), 0.0); }`;
  return `/* glsl */ uniform sampler2D tHistory; uniform mat4 uReproj; uniform vec2 uJit; uniform float uFresh, uStill; ${carriedFs(fast ? '' : WALKERS_FS)} ${SQUASH}${fast ? '' : ALONG_EDGE}
  vec3 toYCoCg(vec3 rgbColor){ return vec3(0.25 * rgbColor.r + 0.5 * rgbColor.g + 0.25 * rgbColor.b, 0.5 * rgbColor.r - 0.5 * rgbColor.b, -0.25 * rgbColor.r + 0.5 * rgbColor.g - 0.25 * rgbColor.b); }
  vec3 fromYCoCg(vec3 lumaChroma){ return vec3(lumaChroma.x + lumaChroma.y - lumaChroma.z, lumaChroma.x + lumaChroma.z, lumaChroma.x - lumaChroma.y - lumaChroma.z); }
  // where this pixel's point stood in the last frame's picture: carried by the nearest of five depths round it, so an edge moves
  // with what stands in front of it
  ${reproj}
  // the last picture at uv, by a Catmull-Rom spline from five filtered lookups: one filtered lookup would soften it a little more each frame
  ${historySample}${own}
  vec3 steady(vec3 cur, vec3 mean, vec3 spread, float depth, vec2 edge, float gain, float ridge){
    vec3 now = squash(cur);
    if (uFresh > 0.5) return now;${fast ? '' : `\n    float own = slid(depth); now = squash(mix(cur, max(fromYCoCg(mean), 0.0), ${softOwn.toFixed(3)} * own));`}
    ${fast ? '' : 'walked = 0.0; '}vec2 uv = uStill > 0.5 ? vUv : lastUv(vUv, depth);${
      fast
        ? ''
        : `
    // What stands beside whoever walks, as a page on a table, is not theirs: the last picture is then much nearer to this one where it stood. Not asked at their outline, where
    // one of the five depths is another surface's: there the point goes with them.
    float theirs = walked;
    if (walked > 0.5 && depthOf(viewDepth(depth)) - depthOf(viewDepth(nearest)) < 0.1) {
      vec4 stood = uReproj * vec4(vUv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
      vec2 there = stood.xy / stood.w * 0.5 + 0.5;
      vec3 a = texture2D(tHistory, there).rgb - now, b = texture2D(tHistory, uv).rgb - now;
      if (dot(a, a) < 0.5 * dot(b, b)) { uv = there; walked = 0.0; }
    }
    if (walked > 0.5) now = squash(max(cur + alongEdge(edge) * gain, 0.0));`
    }
    if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return now;${
      fast
        ? ''
        : `
    if (viewDepth(depth) > ${glsl(OWN.far)}) { recall(texelFetch(tHistory, ivec2(uv / uPx), 0).a); count(); }
    // nothing thin is remembered of whoever walks, nor for a while where they were: a fold or a joint of the wall behind them would hold the one before the other
    if (theirs > 0.5) { leftFor = ${glsl(OWN.left)}; thinFor = 0.0; }
    if (ridge > ${glsl(thin)} && movedFor < 0.5 && leftFor < 0.5) thinFor = ${glsl(thinFrames)};`
    }
    float slide = length((uv - vUv) / uPx);           // pixels the picture slid under the lens since the last frame
    // History and its target have the same dimensions. At a pixel centre the spline has a single nonzero weight.
    vec3 history = uStill > 0.5 ? max(texelFetch(tHistory, ivec2(gl_FragCoord.xy), 0).rgb, 0.0) : lastAt(uv);
    vec3 last = toYCoCg(unsquash(history)), off = last - mean,
      a = abs(off / (spread * mix(${clipStill.toFixed(2)}, ${clipMoving.toFixed(2)}, clamp(${loose}, 0.0, 1.0)) + 1e-4));
    float m = max(a.x, max(a.y, a.z));
    if (m > 1.0) last = mean + off / m;                // clipped to the neighbourhood's box, along the line to its middle
    float keep = ${fast ? share : `mix(max(${share}, ${keepWalker.toFixed(3)} * walked), ${keepOwn.toFixed(3)}, own)`};
    vec3 before = squash(max(fromYCoCg(last), 0.0));${
      fast
        ? ''
        : `
    // something thin that this step of the lens missed: most of the running picture stays, unless it has strayed too far from what is here now
    vec3 stray = abs(history - squash(max(fromYCoCg(mean), 0.0)));
    float held = thinFor > 0.0 ? 1.0 - smoothstep(${glsl(thinStray * 0.6)}, ${glsl(thinStray)}, max(stray.r, max(stray.g, stray.b))) : 0.0;
    if (held <= 0.0) thinFor = 0.0;
    keep = mix(keep, min(keep, ${glsl(keepThin)}), held * (1.0 - clamp(slide, 0.0, 1.0)));
    before = mix(before, history, ${glsl(thinKept)} * held);`
    }
    return mix(before, now, keep); }
`;
}
/** The final pass's fragment shader part of temporal smoothing with {@link TAA_DEFAULTS}: {@link taaFragment} with nothing changed. */
const TAA_FS = taaFragment();

export { SQUASH, TAA_DEFAULTS, TAA_FS, taaFragment };
