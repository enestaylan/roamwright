/**
 * One great fish near the visitor, on a skeleton; a shoal of small ones is `rendering/animals/fish-shoal.js`.
 *
 * ```js
 * import { fishKind } from 'roamwright/geometry/animals/fish-kinds.js';
 * import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
 * import { createFishFigure } from 'roamwright/rendering/animals/fish-figure.js';
 *
 * scene.add(createFishFigure({ ...fishKind('shark'), long: 6 }, creatureMaterial(true)).group);
 * ```
 *
 * @level whole
 * @need one great fish close up, or one of a film's cast with somebody on its back
 * @module
 */

import * as THREE from 'three';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { fishAtOnce, fishJoints } from '../../geometry/animals/fish-body.js';
import { swimmerRig } from '../../motion/animals/fish-swim.js';
import { createJointedFigure } from '../bodies/jointed-figure.js';
import { addSocket } from '../bodies/sockets.js';

/**
 * A great fish on its skeleton: its near skin and its far one on the same bones, and the rig `swimFish` moves.
 *
 * @param {{ form: object, long: number, colours?: object }} fish What `fishKind` (geometry/animals/fish-kinds.js) gives: its form, its length in metres and
 *   what colours of its own it has.
 * @param {THREE.Material} material A bare hide (`surfaceMaterial({ skin: true, hide: true })`).
 * @param {[object, object]} [prepared] Its two skins as a worker made them (`fishWork`).
 * @returns {object} The jointed figure with its near mesh `hi`, its far one `lo` (hidden), and `rig`, which `swimFish` moves.
 */
export function createFishFigure({ form, long, colours }, material, prepared = fishAtOnce(form, colours)) {
  const low = new THREE.SkinnedMesh(geometryOf(prepared[0]), material),
    figure = createJointedFigure({ joints: fishJoints(form), geometry: geometryOf(prepared[1]), material, scale: long, others: [low] });
  low.visible = false;
  return { ...figure, hi: figure.mesh, lo: low, rig: swimmerRig(form, figure.bones, long) };
}

/**
 * A great fish for a film's cast (motion/acting/swimmer-acting.js moves it), with places on it that carry somebody.
 *
 * @param {object} fish As for `createFishFigure`, with its `height` in metres.
 * @param {object} options
 * @param {THREE.Material} options.material A bare hide.
 * @param {[object, object]} [options.prepared] Its two skins.
 * @param {number} [options.size=1] Its size against its kind's.
 * @param {string} [options.kind='fish'] What the cast calls it.
 * @param {Object<string, { at: [number, number, number], turn?: [number, number, number] }>} [options.sockets] Places on it by name (rendering/bodies/sockets.js), measured from
 *   the middle of its body, its nose to +z, in its own lengths: `backSeat` for one astride it, `carrySocket` for one in its jaws.
 * @returns {object} The figure: its `group`, `hi` and `lo`, its `height` and `kind`, its `rig`, and each of the places by its name.
 */
export function createFishActor(fish, { material, prepared, size = 1, kind = 'fish', sockets = {} }) {
  const { group: body, hi: near, lo: far, rig } = createFishFigure(fish, material, prepared ?? undefined),
    group = new THREE.Group(),
    [nose] = fish.form.spine,
    places = Object.entries(sockets).map(
      ([
        name,
        {
          at: [x, y, z],
          ...more
        },
      ]) => [name, addSocket(rig.spine[0], { at: [x, y, z - nose / 2], ...more })],
    );
  group.scale.setScalar(size);
  group.add(body);
  rig.pitch = 0;
  rig.heading = null;
  rig.length = fish.long * size;
  return { group, kind, height: fish.height * size, hi: near, lo: far, rig, ...Object.fromEntries(places) };
}
