/**
 * A third, lightest skin for a great beast, worn while it is a small thing in the picture.
 *
 * ```js
 * import * as THREE from 'three';
 * import { saurianAtOnce } from 'roamwright/geometry/animals/saurian-body.js';
 * import { SAURIAN_MANNERS, THEROPOD } from 'roamwright/geometry/animals/saurian-builds.js';
 * import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
 * import { wearRemoteSkin } from 'roamwright/rendering/animals/remote-skin.js';
 * import { createSaurianFigure } from 'roamwright/rendering/animals/saurian-figure.js';
 *
 * const beast = createSaurianFigure({ build: THEROPOD, manner: SAURIAN_MANNERS.theropod, material: creatureMaterial(true) });
 * const wear = wearRemoteSkin(beast.lo, async () => saurianAtOnce(THEROPOD, { level: 0 })); // asked for once, when it is first that far
 * wear(camera.position.distanceTo(beast.group.position), beast.group.scale.y); // each frame
 * ```
 *
 * @level part
 * @need a dragon far off that costs next to nothing
 * @module
 */
import { withinDetailRange } from '../../runtime/frames/detail-range.js';

const EDGES = [118, 130];

/**
 * Lets a far skin's mesh wear a lighter geometry past some distance: ordered once, when it is first that far, and worn from when it has come.
 *
 * @param {import('three').Mesh} mesh The far skin. Its geometry and the lighter one are let go together, whichever is disposed of.
 * @param {() => Promise<import('three').BufferGeometry | null>} order Makes the lighter geometry on the same bones; one that fails is not asked again.
 * @param {[number, number]} [edges=[118, 130]] Metres through a lens of 1 at which the far skin is worn again, and at which the lighter one is.
 * @returns {(metres: number, lens: number) => void} Called each frame with how far the beast is and how much nearer the lens brings it.
 */
export function wearRemoteSkin(mesh, order, edges = EDGES) {
  const own = mesh.geometry;
  let light = null,
    ordered = false,
    gone = false;
  const letGo = () => {
    if (gone) return;
    gone = true;
    mesh.geometry = own;
    own.dispose();
    light?.dispose();
  };
  own.addEventListener('dispose', letGo);
  const come = geometry => {
    if (gone) geometry?.dispose();
    else light = geometry;
    light?.addEventListener('dispose', letGo);
  };
  return (metres, lens) => {
    const near = withinDetailRange(metres * metres, mesh.geometry === own, lens, edges);
    if (!near && !ordered && !gone) {
      ordered = true;
      order().then(come, () => {});
    }
    const worn = near || !light || gone ? own : light;
    if (mesh.geometry !== worn) mesh.geometry = worn;
  };
}

/**
 * The bearing of a kind of a film's cast (motion/acting/) whose far bodies wear such a skin: each orders its own when it is first that far.
 *
 * @param {{ bearing: Function }} acting How the kind bears itself, as `createFigurePose` takes it.
 * @param {(look: object) => Promise<import('three').BufferGeometry | null>} order Makes the lightest skin of an actor's look.
 * @param {() => number} [lens] How much nearer the view brings things.
 * @returns {object} The same, with the skins. One that is none of the cast (it has no `def`) is shown as it was built.
 */
export function withRemoteSkin(acting, order, lens = () => 1) {
  const worn = new WeakMap(); // each far mesh -> what changes its skin
  return {
    ...acting,
    bearing(a, w, dt, t, watch) {
      acting.bearing(a, w, dt, t, watch);
      if (!a.rig || !a.lo || !a.def) return;
      if (!worn.has(a.lo))
        worn.set(
          a.lo,
          wearRemoteSkin(a.lo, () => order(a.def.look)),
        );
      worn.get(a.lo)(a.dist, lens() * a.group.scale.y);
    },
  };
}
