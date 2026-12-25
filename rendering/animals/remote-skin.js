/**
 * A third, lightest skin for a great beast, worn while it is a small thing in the picture.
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
