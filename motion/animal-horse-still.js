import * as THREE from 'three';
import { EYE_TAG } from '../geometry/animal-skin.js';
import { NO_ANIMAL_OPTIONS, cachePerOptions } from '../geometry/animal-options.js';
import { rigHorse } from '../rendering/animal-horse-figure.js';
import { horsePose } from './animal-bearing.js';
import { visitSkinnedVertices } from './skin-vertices.js';

// ════════════════════════════════════════════════════════════════════════
//  A horse that does not move, written into a builder of plain geometry (a camp's, a battlefield's): the same horse a
//  rider sits, posed on its skeleton and cast. At a picket line it stands as horses stand: a hind leg rested, an ear
//  turned, its head up or down at its fodder; on a battlefield it lies on its side.
// ════════════════════════════════════════════════════════════════════════
const MODELS = 3, // horses to cast from, each with its own white markings
  POINTS = [0.03, 0.026, 0.024],
  COAT_GAIN = 1.5, // a coded coat's colour is lifted by this, to match a ridden horse's
  WHITE = [0.62, 0.6, 0.56],
  HALF_BARREL = 0.26, // metres from a lying horse's spine line to the ground under its flank
  SPINE_UP = 1.1, // and from a standing horse's hooves to its spine line, the line it rolls over about
  LIE_ROLL = 1.5, // radians a fallen horse lies over on its side
  modelsOf = cachePerOptions(),
  _m = new THREE.Matrix4(),
  _r = new THREE.Matrix4();
// what one step of a stored number is worth: a compact geometry keeps colours and bone weights as bytes (geometry/builder.js)
const unitOf = attribute => (attribute.normalized ? 1 / (attribute.array instanceof Uint8Array ? 255 : 65535) : 1);

// The models are made the first time a still horse is wanted, for each world's options: unsaddled, in a coded coat (codedCoat of
// geometry/animal-horse-coat.js), at the detail between near and far; only posed and cast, so they have no material.
function model(i, options) {
  return (modelsOf(options)[i] ??= rigHorse(null, null, 0, false, 'riding', i, [1, 1], null, options));
}
/**
 * Pre-builds the cached still-horse models for `options`, off the main thread when `buildSkin(marked)` supplies the
 * unindexed `horseParts` arrays for lod 1, or paced across frames via `breathe` otherwise, so calling `stillHorse`
 * during a lazy set raise never stalls a frame sculpting the base rigs.
 * @param {object} [params]
 * @param {import('../geometry/animal-options.js').AnimalKitOptions} [params.options=NO_ANIMAL_OPTIONS]
 * @param {((marked: number) => Promise<object>) | null} [params.buildSkin=null] Async worker builder returning raw `horseParts` arrays for `marked` (`0..2`).
 * @param {() => Promise<unknown>} [params.breathe] Optional frame-yield callback between models.
 */
async function readyStillHorses({ options = NO_ANIMAL_OPTIONS, buildSkin = null, breathe = async () => {} } = {}) {
  const models = modelsOf(options);
  const missing = [];
  for (let i = 0; i < MODELS; i++) if (!models[i]) missing.push(i);
  if (!missing.length) return;
  if (buildSkin) {
    const skins = await Promise.all(missing.map(i => buildSkin(i)));
    for (let k = 0; k < missing.length; k++) {
      const i = missing[k];
      if (!models[i]) {
        models[i] = rigHorse(null, null, 0, false, 'riding', i, [1, 1], [skins[k]], options);
        await breathe();
      }
    }
    return;
  }
  for (let k = 0; k < missing.length; k++) {
    const i = missing[k];
    if (!models[i]) {
      models[i] = rigHorse(null, null, 0, false, 'riding', i, [1, 1], null, options);
      await breathe();
    }
  }
}

/**
 * Lets the models go: each horse is posed from where the one before it on its model left the skeleton, so a place's builders
 * that must cast the same horses wherever and however often they run begin from new models.
 * @param {import('../geometry/animal-options.js').AnimalKitOptions} [options] The world whose models go.
 */
function forgetStillHorses(options = NO_ANIMAL_OPTIONS) {
  const models = modelsOf(options);
  for (const i in models) delete models[i];
}

/**
 * Casts a horse at (x, y, z), facing yaw, into a builder, or into a kit's builders: its hide into the cloth's and its eyes into
 * the glass's, which is dark and wet and catches the sky. The position is in the builder's frame, as every other caster's is: a
 * builder with a frame (`M`, a kit's pushed place) carries the horse with it. A kit's builders share one frame; the cloth's is
 * the one the horse is placed by.
 * @param {object} into A `GeometryBuilder`, or { cloth, glass } builders.
 * @param {number} x Metres.
 * @param {number} y Metres.
 * @param {number} z Metres.
 * @param {number} yaw Radians.
 * @param {number[]} col Its coat, linear [r, g, b].
 * @param {() => number} R A random source for which horse it is and how it stands.
 * @param {boolean} [graze] Its head down.
 * @param {boolean} [fallen] Lying dead on a side (HALF_BARREL, SPINE_UP and LIE_ROLL say how it lies).
 * @param {import('../geometry/animal-options.js').AnimalKitOptions} [options]
 */
function stillHorse(into, x, y, z, yaw, col, R, graze = false, fallen = false, options = NO_ANIMAL_OPTIONS) {
  const gb = into.cloth ?? into,
    wet = into.glass ?? into;
  col = col.map(v => v * COAT_GAIN);
  const H = model(Math.floor(R() * MODELS) % MODELS, options),
    Q = H.rig,
    mesh = H.mesh,
    geo = H.near,
    C = geo.attributes.color,
    max = Math.max(...col),
    grey = max - Math.min(...col) < 0.08 * (max + 0.05) + 0.012,
    red = !grey && R() < 0.35, // a chestnut's mane and legs are its own colour
    points = grey ? col.map(v => v * 0.55) : red ? col.map(v => v * 0.85) : POINTS,
    M0 = gb.M,
    W0 = wet.M;
  // a few moments of standing, from a moment of its own, settle the legs, the ears and the tail
  H.graze = graze ? 1 : 0;
  H.down = fallen ? 1 : 0;
  Q.seed = R() * 100;
  Q.px = null;
  mesh.updateMatrixWorld(true);
  for (let i = 0, t = R() * 60; i < 40; i++) horsePose(H, 0.1, (t += 0.1), 0);
  _m.makeTranslation(x, y, z).multiply(_r.makeRotationY(yaw));
  if (fallen)
    _m.multiply(_r.makeTranslation(0, HALF_BARREL, 0))
      .multiply(_r.makeRotationZ((R() < 0.5 ? 1 : -1) * LIE_ROLL))
      .multiply(_r.makeTranslation(0, -SPINE_UP, 0));
  if (M0) _m.premultiply(M0); // the builder's frame, written into the vertices here as the builder would, since its own is cleared below
  const tags = geo.attributes.aTag.array;
  const colours = C.array;
  const colourUnit = unitOf(C);
  gb.M = wet.M = null;
  visitSkinnedVertices(
    mesh,
    geo,
    (i, px, py, pz, nx, ny, nz) => {
      const k = i * C.itemSize;
      const body = colours[k] * colourUnit;
      const dark = colours[k + 1] * colourUnit;
      const white = colours[k + 2] * colourUnit;
      const eye = tags[i] === EYE_TAG;
      (eye ? wet : gb).raw(
        px,
        py,
        pz,
        nx,
        ny,
        nz,
        eye ? 0 : col[0] * body + points[0] * dark + WHITE[0] * white, // a black pane: no lamplight behind it
        eye ? 0 : col[1] * body + points[1] * dark + WHITE[1] * white,
        eye ? 0 : col[2] * body + points[2] * dark + WHITE[2] * white,
      );
    },
    _m,
  );
  gb.M = M0;
  wet.M = W0;
}

export { HALF_BARREL, LIE_ROLL, SPINE_UP, forgetStillHorses, readyStillHorses, stillHorse };
