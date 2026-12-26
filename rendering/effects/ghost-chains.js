/**
 * Great chains drawn in the air by a power, translucent and without weight: across a valley, over a whole land, round somebody who is bound. Each runs in a
 * high arc from its one end to its other, link by link, all in one draw. A chain of iron is `linkedChain` (geometry/shapes/chain-links.js).
 *
 * ```js
 * import { createGhostChains } from 'roamwright/rendering/effects/ghost-chains.js';
 *
 * const chains = createGhostChains([{ from: [0, 1, 2], to: [0, 3, 70], arch: 4.5 }], { color: [0.22, 0.32, 0.38] });
 * scene.add(chains);
 * chains.visible = true; // while the spell is worked
 * ```
 *
 * @level part
 * @need a chain of light or of a spell, thrown over a land or round somebody
 * @module
 */
import { Color, InstancedMesh, MeshBasicMaterial, Vector3 } from 'three';
import { chainAlong, linkShape } from '../../geometry/shapes/chain-links.js';

/** How they look: metres from one link to the next, half a link's breadth, and its bar as a share of that; the colour is linear RGB. */
export const GHOST_CHAINS = Object.freeze({
  pitch: 0.7,
  wide: 0.13,
  bar: 0.13,
  color: Object.freeze([0.22, 0.32, 0.38]),
  opacity: 0.48,
  bends: 24,
  renderOrder: 7,
});

/**
 * @param {{ from: number[], to: number[], arch?: number }[]} chains Metres: its ends, and how far its middle stands over the straight line between them.
 * @param {Partial<typeof GHOST_CHAINS> & { fogFades?: boolean }} [look] `fogFades` gives the material a `FOG_FADES` define, for a world whose haze reads it.
 * @returns {InstancedMesh} All of them.
 */
export function createGhostChains(chains, look = {}) {
  const { pitch, wide, bar, color, opacity, bends, renderOrder, fogFades } = { ...GHOST_CHAINS, ...look },
    lineOf = ({ from, to, arch = 0 }) => {
      const [a, b] = [new Vector3(...from), new Vector3(...to)];
      return Array.from({ length: bends + 1 }, (_, i) => {
        const at = new Vector3().lerpVectors(a, b, i / bends);
        return [at.x, at.y + Math.sin((i / bends) * Math.PI) * arch, at.z];
      });
    },
    places = chains.flatMap(chain => chainAlong(lineOf(chain), { pitch, wide, thick: wide })),
    material = new MeshBasicMaterial({ color: new Color(...color), transparent: true, opacity, depthWrite: false }),
    mesh = new InstancedMesh(linkShape(bar), material, places.length);
  if (fogFades) material.defines = { FOG_FADES: '' };
  places.forEach((place, i) => mesh.setMatrixAt(i, place));
  mesh.renderOrder = renderOrder;
  mesh.computeBoundingSphere();
  return mesh;
}
