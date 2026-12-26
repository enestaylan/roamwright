/**
 * Static shadow-caster layer markers and per-renderer point-shadow cache revision tracking.
 *
 * ```js
 * const table = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
 * stillCastersFor(renderer).markStill(table); // a cached lamp's shadow keeps it
 * ```
 *
 * @level matter
 * @need a lamp's shadow of what never moves, drawn once
 * @module
 */

import { STILL_LAYER } from '../../geometry/meshes/still-mark.js';

/**
 * Hash a 4x4 matrix's translation, rotation and scale into a scalar signature for caster invalidation.
 * @param {ArrayLike<number>} elements - 16-element column-major world matrix.
 * @returns {number}
 */
function placeOf(elements) {
  return (
    elements[12] * 1.37 +
    elements[13] * 2.11 +
    elements[14] * 0.59 +
    elements[0] * 5.3 +
    elements[1] * 3.3 +
    elements[2] * 4.1 +
    elements[5] * 1.9 +
    elements[6] * 2.7
  );
}

/**
 * Create an isolated static-caster tracker with its own revision state and configurable layer number.
 * @param {object} [options]
 * @param {number} [options.layer=RENDER_LAYERS.stillCasters] - Three.js layer number marking static casters.
 */
function createStillCasters({ layer = STILL_LAYER } = {}) {
  const bit = 1 << layer;
  const still = { kept: false, sum: 0, round: 0 }; // round: which capture of the cached shadow this is
  const markStill = object => object.layers.enable(layer);
  const isStill = object => (object.layers.mask & bit) !== 0;

  // Record a caster during cache generation. On subsequent draws, skip it only
  // when its cached revision still matches the caller-supplied transform or batch revision.
  function keptAway(object, as) {
    if (!still.kept) {
      object.keptIn = still.round;
      object.keptAs = as;
      still.sum += object.id;
      return false;
    }
    if (object.keptIn !== still.round || object.keptAs !== as) {
      still.sum = NaN; // not in the cached shadow as it stands: draw now and recapture next pass
      return false;
    }
    still.sum += object.id;
    return true;
  }

  return { layer, still, markStill, isStill, keptAway, placeOf };
}

const byRenderer = new WeakMap();

/**
 * Return the per-renderer static-caster tracker, creating one on first lookup so
 * `installShadowDepth`, `createStaticPointShadow`, and `createPieceBatch` share state
 * per renderer without module-level cross-talk.
 * @param {object} renderer - Three.js WebGLRenderer (or mock renderer object).
 * @param {object} [options]
 * @param {number} [options.layer=RENDER_LAYERS.stillCasters] - Layer number used if creating a new tracker.
 */
function stillCastersFor(renderer, options) {
  let tracker = byRenderer.get(renderer);
  if (!tracker) {
    tracker = createStillCasters(options);
    byRenderer.set(renderer, tracker);
  }
  return tracker;
}

const defaultCasters = createStillCasters();
/**
 * The tracker of a page with one renderer. `still`: its cached shadow (`kept` once it is captured, `round` the capture it is, `sum`
 * the casters it holds); `isStill(object)` tells whether an object is among them (`markStill` of geometry/meshes/still-mark.js puts it there), and
 * `keptAway(object, as)` whether the cached shadow already holds it as it stands (`as`: its {@link placeOf} or a batch's revision).
 */
const { still, isStill, keptAway } = defaultCasters;

export { STILL_LAYER, createStillCasters, isStill, keptAway, placeOf, still, stillCastersFor };
