/**
 * A beast that hangs bound to a frame of timber, a cross or a rack, and still breathes (motion/acting/stirring.js moves it): one figure for a film's cast.
 *
 * ```js
 * import { SAURIAN_MANNERS, THEROPOD } from 'roamwright/geometry/animals/saurian-builds.js';
 * import { createBoundFigure } from 'roamwright/rendering/animals/bound-figure.js';
 * import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
 * import { createSaurianFigure } from 'roamwright/rendering/animals/saurian-figure.js';
 *
 * const beast = createSaurianFigure({ build: THEROPOD, manner: SAURIAN_MANNERS.theropod, material: creatureMaterial(true) }),
 *   captive = createBoundFigure(beast, { frame: geometry, lean: -0.3, lift: 4, height: 12, ribs: 'chest', gives: ['neck', 'head'], stiff: 1, kind: 'captive' });
 * scene.add(captive.group);
 * ```
 *
 * @level whole
 * @need a beast bound to a cross or a rack, alive
 * @module
 */
import * as THREE from 'three';
import { breatheBound } from '../../motion/acting/stirring.js';

let timber = null; // what a frame is drawn in where a world gives nothing

/**
 * Puts a beast on its frame.
 *
 * @param {object} beast The figure as it hangs (`stillLimbed`): its `group`, near and far mesh `hi` and `lo`, and its `bones` by name.
 * @param {object} options
 * @param {THREE.BufferGeometry} options.frame The timbers, spikes and chains, in the beast's own frame.
 * @param {number} options.height Metres to the top of it, at size 1.
 * @param {string} options.kind What the cast calls it.
 * @param {string} options.ribs The name of the bone its breath widens.
 * @param {string[]} [options.gives] The names of those that give with it, from the first to the last a little later.
 * @param {number} [options.stiff=0] How many of the first of them are held, and turn half as far.
 * @param {number} [options.lean=0] How far frame and beast lean about x, radians.
 * @param {number} [options.lift=0] How high the beast's middle is over the ground, metres.
 * @param {number} [options.size=1] How large the whole is.
 * @param {THREE.Material} [options.material] The timber's and the iron's; a dull one in the frame's own colours if not given.
 * @returns {object} The figure: its `group`, `hi` and `lo`, its `height` and `kind`.
 */
export function createBoundFigure(beast, options) {
  const { frame, height, kind, ribs, gives = [], stiff = 0, lean = 0, lift = 0, size = 1, material } = options,
    { bones } = beast,
    // vertex colours alone, as a pocket's own signs are drawn: a page that opens on one links no other program for it
    cross = new THREE.Mesh(frame, material ?? (timber ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }))),
    tilt = new THREE.Group(),
    group = new THREE.Group();
  tilt.rotation.x = lean;
  tilt.position.y = lift;
  cross.castShadow = cross.receiveShadow = true;
  tilt.add(cross, beast.group);
  group.add(tilt);
  group.scale.setScalar(size);
  breatheBound(group, { ribs: bones[ribs], gives: gives.map(name => bones[name]), stiff });
  return { group, height: height * size, kind, armL: null, armR: null, hi: beast.hi, lo: beast.lo };
}
