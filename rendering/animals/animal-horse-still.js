/**
 * A horse that does not move, written into a builder of plain geometry (a camp's, a battlefield's): the same horse a rider sits, posed
 * on its skeleton and cast. At a picket line it stands as horses stand: a hind leg rested, an ear turned, its head up or down at its
 * fodder; on a battlefield it lies on its side.
 *
 * ```js
 * const horses = await stillHorses({ lod: 0 });
 * horses.standing(into, 0, 0, 0, 0.4, [0.3, 0.2, 0.1], mulberry32(4)); // x, y, z, the way it faces, its coat
 * horses.fallen(into, 4, 0, 0, 1.2, [0.2, 0.14, 0.1], mulberry32(5));
 * ```
 *
 * @level whole
 * @need a horse that stands still in a camp or lies dead on a battlefield, laid into a builder
 * @module
 */

import * as THREE from 'three';
import { EYE_TAG } from '../../geometry/animals/animal-skin.js';
import { COATS, coatBySeed } from '../../geometry/animals/coat-breeds.js';
import { paintCoat } from '../../geometry/animals/coat-paint.js';
import { REST_SPAN, isHair } from '../../geometry/animals/coat-shares.js';
import { COAT_FAR, isCoat } from '../../geometry/animals/coat-tags.js';
import { NO_ANIMAL_OPTIONS, cachePerOptions } from '../../geometry/animals/animal-options.js';
import { horseWork } from '../../geometry/animals/animal-horse-body.js';
import { horseBuild } from '../../geometry/animals/horse-breeds.js';
import { sstep } from '../../math/numbers/scalar.js';
import { rigHorse } from './animal-horse-figure.js';
import { frame, overFrames } from '../../runtime/frames/in-steps.js';
import { horsePose } from '../../motion/animals/animal-bearing.js';
import { visitSkinnedVertices } from '../../motion/bodies/skin-vertices.js';

/**
 * How a horse that does not move lies and stands: `HALF_BARREL` is metres from a lying horse's spine line to the ground under its
 * flank, `SPINE_UP` metres from a standing one's hooves to that line, about which it rolls over, and `LIE_ROLL` how far over a fallen
 * one lies, radians.
 */
const COAT_GAIN = 1.5, // a coat's colour is lifted by this, to match a ridden horse's
  REST_UNIT = REST_SPAN / 32767, // withers heights a step of a stored resting place is worth
  PATCH_EDGE = 0.25, // how far to either side of a white patch's edge, of `paintCoat`'s depth, a corner is part white
  HALF_BARREL = 0.26, // metres from a lying horse's spine line to the ground under its flank
  SPINE_UP = 1.1, // and from a standing horse's hooves to its spine line, the line it rolls over about
  LIE_ROLL = 1.5, // radians a fallen horse lies over on its side
  keptFor = cachePerOptions(),
  _m = new THREE.Matrix4(),
  _r = new THREE.Matrix4();
// what one step of a stored number is worth: a compact geometry keeps colours and bone weights as bytes (geometry/builder/builder.js)
const unitOf = attribute => (attribute.normalized ? 1 / (attribute.array instanceof Uint8Array ? 255 : 65535) : 1);

// The model is unsaddled, its skin in the shares of a coat (geometry/animals/coat-shares.js), at the full near detail by default; only posed and
// cast, so it has no material.
const SKIN = { cloth: 0, tack: false, build: 'horse', lod: 2 };
const rigged = (skin, options, lod = SKIN.lod) =>
  rigHorse(null, {
    hex: 'shared',
    cloth: SKIN.cloth,
    tack: SKIN.tack,
    build: SKIN.build,
    marked: false,
    detail: [lod, lod],
    parts: [skin, skin],
    options,
  });
const skinWork = (options, lod = SKIN.lod) =>
  horseWork('shared', {
    cloth: SKIN.cloth,
    tack: SKIN.tack,
    build: horseBuild(SKIN.build, options),
    detail: lod,
    marked: false,
    kit: options,
  });

/**
 * The still horses of a world, for a builder on a page: kept once their model is made, off the page's thread or a few milliseconds of a
 * frame at a time, so that nobody holds a caster that has yet to sculpt a horse. The model is made once and kept for the next to ask.
 * @param {object} [options]
 * @param {import('../../geometry/animals/animal-options.js').AnimalKitOptions} [options.options]
 * @param {number} [options.lod=2] Level of detail (0 far, 1 middle, 2 full near).
 * @param {() => Promise<object>} [options.skin] Gives the unindexed `horseParts` arrays of a horse in a 'shared' coat, bare, at `lod`: a pool's
 *   worker's. Made on the page over its frames if not given.
 * @param {() => Promise<unknown>} [options.breathe] Gives the page a frame before the model is put on its bones.
 * @returns {Promise<StillHorses>}
 */
function stillHorses({
  options = NO_ANIMAL_OPTIONS,
  lod = SKIN.lod,
  skin = () => overFrames(skinWork(options, lod)),
  breathe = frame,
} = {}) {
  const kept = keptFor(options),
    key = 'horses_' + lod;
  return (kept[key] ??= (async () => {
    const arrays = await skin();
    await breathe();
    const model = rigged(arrays, options, lod),
      hide = await overFrames(hideWork(model.near));
    await breathe(); // the first horse cast is a frame's work beside the model's rigging
    return castersOf(model, hide);
  })().catch(error => {
    kept[key] = null; // the next to ask tries again
    throw error;
  }));
}

/**
 * Still horses of a builder's own, in steps (runtime/frames/in-steps.js), for a builder that is itself work of a worker's. Each horse is posed from
 * where the one before it left the skeleton, so a place whose horses must be the same wherever and however often its builders run has a
 * model that no other casts from.
 * @param {import('../../geometry/animals/animal-options.js').AnimalKitOptions} [options]
 * @param {number} [lod=2] Level of detail (0 far, 1 middle, 2 full near).
 * @returns {Generator<void, StillHorses>}
 */
function* stillHorsesWork(options = NO_ANIMAL_OPTIONS, lod = SKIN.lod) {
  const model = rigged(yield* skinWork(options, lod), options, lod);
  yield;
  return castersOf(model, yield* hideWork(model.near));
}

/**
 * @typedef {object} StillHorses
 * @property {(into: object, x: number, y: number, z: number, yaw: number, col: number[], R: () => number, graze?: boolean) => void} standing
 *   Casts a horse that stands, its head up, or down at its fodder.
 * @property {(into: object, x: number, y: number, z: number, yaw: number, col: number[], R: () => number) => void} fallen Casts a dead one,
 *   on its side.
 */
const castersOf = (model, hide) => ({
  standing: (into, x, y, z, yaw, col, R, graze = false) => castHorse(model, hide, into, x, y, z, yaw, col, R, graze, false),
  fallen: (into, x, y, z, yaw, col, R) => castHorse(model, hide, into, x, y, z, yaw, col, R, false, true),
});

/**
 * The points of a skin of shares that differ in place or share, for a coat to be painted on each of them once: a skin's triangles are written out
 * corner by corner, and each point comes back in all the triangles about it.
 * @param {THREE.BufferGeometry} geo
 * @returns {Generator<void, { pointOf: Uint32Array, corners: number[], colours: Float32Array }>} In steps: each corner's point, a corner of each
 *   point, and room for the points' colours, which every horse is painted in anew.
 */
function* hideWork({ attributes: { color, aRest, aTag } }) {
  const points = new Map(),
    corners = [],
    pointOf = new Uint32Array(aTag.count);
  for (let i = 0; i < pointOf.length; i++) {
    if (i % 4096 === 0) yield;
    const key = `${aRest.getX(i)},${aRest.getY(i)},${aRest.getZ(i)},${color.getX(i)},${color.getY(i)},${color.getZ(i)}`;
    let point = points.get(key);
    if (point === undefined) {
      points.set(key, (point = corners.length));
      corners.push(i);
    }
    pointOf[i] = point;
  }
  return { pointOf, corners, colours: new Float32Array(corners.length * 3) };
}

const _col = [0, 0, 0],
  _place = [0, 0, 0, 0],
  _patch = [0, 0, 0];
/**
 * Paints a hide's points in one horse's coat; what is not hair keeps its colour.
 * @param {{ corners: number[], colours: Float32Array }} hide `hideWork`'s; its colours are written over, linear.
 * @param {THREE.BufferGeometry} geo The skin it is of.
 * @param {object} coat `coatBySeed`'s (geometry/animals/coat-breeds.js).
 */
function paintHide({ corners, colours }, { attributes: { color, aRest, aTag } }, coat) {
  const unit = unitOf(color),
    shares = color.array,
    rest = aRest.array;
  for (let point = 0; point < corners.length; point++) {
    const corner = corners[point],
      c = corner * color.itemSize,
      from = corner * 4;
    for (let k = 0; k < 3; k++) _col[k] = shares[c + k] * unit;
    if (isHair(aTag.array[corner])) {
      for (let k = 0; k < 4; k++) _place[k] = rest[from + k] * REST_UNIT;
      const inside = paintCoat(_col, coat, _place, _patch),
        white = sstep(-PATCH_EDGE, PATCH_EDGE, inside);
      for (let k = 0; k < 3; k++) _col[k] += (_patch[k] - _col[k]) * white;
    }
    colours.set(_col, point * 3);
  }
}

/**
 * What chance settles of a still horse: which coat or pose of those there are is its own, the side a fallen one does not lie on, its own habits and
 * the second it is caught at. Every way of drawing one draws the same numbers of `random`, so a place's other things stay where they are.
 * @param {() => number} random
 * @param {number[]} col Its coat, linear [r, g, b].
 * @param {boolean} fallen
 * @returns {{ which: number, above: number, seed: number, clock: number }} `which` from 0 to 1; `above` 1 or -1, 0 for one that stands; the seconds of
 *   its `clock`.
 */
function drawStill(random, col, fallen) {
  const which = random(),
    max = Math.max(...col) * COAT_GAIN;
  // a brown one draws a number more, which once chose the chestnuts: without it the things put down after a horse would all move
  if (max - Math.min(...col) * COAT_GAIN >= 0.08 * (max + 0.05) + 0.012) random();
  return {
    which,
    above: fallen ? (random() < 0.5 ? 1 : -1) : 0,
    seed: random() * 100,
    clock: random() * 60,
  };
}

/**
 * Where a still horse is: on its hooves at (x, y, z), or lying there rolled over about its spine.
 * @param {THREE.Matrix4} into
 * @param {[number, number, number]} at [x, y, z], metres.
 * @param {number} yaw Radians.
 * @param {number} above The side a fallen one does not lie on, 1 or -1; 0 for one that stands.
 * @returns {THREE.Matrix4} `into`.
 */
function placeStill(into, [x, y, z], yaw, above) {
  into.makeTranslation(x, y, z).multiply(_r.makeRotationY(yaw));
  if (above)
    into
      .multiply(_r.makeTranslation(0, HALF_BARREL, 0))
      .multiply(_r.makeRotationZ(above * LIE_ROLL))
      .multiply(_r.makeTranslation(0, -SPINE_UP, 0));
  return into;
}

/**
 * Casts a horse of the model at (x, y, z), facing yaw, into a builder, or into a kit's builders: its hide into the kit's hides (its cloth, if it
 * has none), told smooth from hair by its tags where the builder keeps tags, and its eyes into the glass's, which is dark and wet and catches the sky. The position is in the builder's frame, as every other caster's is: a
 * builder with a frame (`M`, a kit's pushed place) carries the horse with it. A kit's builders share one frame; the hide's is
 * the one the horse is placed by.
 * @param {object} horse The model, on its bones.
 * @param {object} hide `hideWork`'s of its skin.
 * @param {object} into A `GeometryBuilder`, or { hide, cloth, glass } builders.
 * @param {number} x Metres.
 * @param {number} y Metres.
 * @param {number} z Metres.
 * @param {number} yaw Radians.
 * @param {number[]} col Its coat's colour, linear [r, g, b]; its markings are its own.
 * @param {() => number} random A random source for which markings it has and how it stands.
 * @param {boolean} graze Its head down.
 * @param {boolean} fallen Lying dead on a side (HALF_BARREL, SPINE_UP and LIE_ROLL say how it lies).
 */
function castHorse(horse, hide, into, x, y, z, yaw, col, random, graze, fallen) {
  const builder = into.hide ?? into.cloth ?? into,
    wet = into.glass ?? into,
    own = drawStill(random, col, fallen),
    rig = horse.rig,
    mesh = horse.mesh,
    geo = horse.near,
    { pointOf, colours } = hide,
    builderFrame = builder.M,
    wetFrame = wet.M;
  paintHide(
    hide,
    geo,
    coatBySeed(
      COATS.horse,
      Math.floor(own.which * 1e6),
      col.map(v => v * COAT_GAIN),
    ),
  );
  // a few moments of standing, from a moment of its own, settle the legs, the ears and the tail
  horse.graze = graze ? 1 : 0;
  horse.down = fallen ? 1 : 0;
  horse.above = own.above;
  rig.seed = own.seed;
  rig.px = null;
  mesh.updateMatrixWorld(true);
  for (let i = 0, t = own.clock; i < 40; i++) horsePose(horse, 0.1, (t += 0.1), 0);
  placeStill(_m, [x, y, z], yaw, own.above);
  if (builderFrame) _m.premultiply(builderFrame); // the builder's frame, written into the vertices here as the builder would, since its own is cleared below
  const tags = geo.attributes.aTag.array;
  builder.M = wet.M = null;
  visitSkinnedVertices(
    mesh,
    geo,
    (i, px, py, pz, nx, ny, nz) => {
      const k = pointOf[i] * 3;
      const eye = tags[i] === EYE_TAG;
      if (builder.tg) builder.tv = isCoat(tags[i]) ? COAT_FAR : tags[i]; // its hairs would lie by the way it was built, not by the way it stands
      (eye ? wet : builder).raw(
        px,
        py,
        pz,
        nx,
        ny,
        nz,
        eye ? 0 : colours[k], // a black pane: no lamplight behind it
        eye ? 0 : colours[k + 1],
        eye ? 0 : colours[k + 2],
      );
    },
    _m,
  );
  builder.M = builderFrame;
  wet.M = wetFrame;
}

export { HALF_BARREL, LIE_ROLL, SPINE_UP, drawStill, placeStill, stillHorses, stillHorsesWork };
