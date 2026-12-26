/**
 * Daylight that falls through a rift, a skylight or a hole in a roof into a dim place below: the bright opening itself, and the shaft of lit air
 * under it, wider towards the floor. It lights nothing by itself; a world sets its own light where it falls.
 *
 * ```js
 * import { Group } from 'three';
 * import { createLightShaft } from 'roamwright/rendering/rooms/light-shaft.js';
 *
 * const cavern = new Group();
 * const shaft = createLightShaft({ parent: cavern, at: { x: 4, y: 0, z: -2 }, high: 11, opening: 1.5, spread: 3.4 });
 * shaft.air.material.opacity = 0.02; // as the day outside goes
 * ```
 *
 * @level part
 * @need daylight falling through a hole in a roof, seen in the air
 * @module
 */
import { AdditiveBlending, CircleGeometry, CylinderGeometry, DoubleSide, Mesh, MeshBasicMaterial } from 'three';

/** Default size and look of a shaft of light. */
export const LIGHT_SHAFT_DEFAULTS = Object.freeze({
  high: 10, // metres, from the floor to the opening
  opening: 1, // the opening's radius, metres
  spread: 2.4, // the radius of the lit air at the floor, metres
  color: 0xfff0c8, // of the lit air
  sky: 0xfff6dc, // of the opening
  opacity: 0.03, // how much of the lit air is added to the picture
});

/**
 * @param {object} options
 * @param {import('three').Object3D | null} [options.parent=null] What both meshes join.
 * @param {{ x: number, y: number, z: number }} [options.at] The middle of the floor it falls on, metres.
 * @param {number} [options.high=10] Metres from there to the opening.
 * @param {number} [options.opening=1] The opening's radius, metres.
 * @param {number} [options.spread=2.4] The radius of the lit air at the floor, metres.
 * @param {number} [options.color=0xfff0c8] The lit air's colour.
 * @param {number} [options.sky=0xfff6dc] The opening's.
 * @param {number} [options.opacity=0.03] How much of the lit air is added to the picture.
 * @param {boolean} [options.fogFades=false] It fades in the world's own haze: its material carries `FOG_FADES`, as `createCalmDome`'s does.
 * @returns {{ air: Mesh, opening: Mesh, dispose: () => void }}
 */
export function createLightShaft({ parent = null, at = { x: 0, y: 0, z: 0 }, fogFades = false, ...told } = {}) {
  const { high, opening, spread, color, sky, opacity } = { ...LIGHT_SHAFT_DEFAULTS, ...told },
    air = new Mesh(
      new CylinderGeometry(opening, spread, high, 20, 1, true),
      new MeshBasicMaterial({ color, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }),
    ),
    hole = new Mesh(new CircleGeometry(opening, 16).rotateX(Math.PI / 2), new MeshBasicMaterial({ color: sky }));
  if (fogFades) air.material.defines = { FOG_FADES: '' };
  air.position.set(at.x, at.y + high / 2, at.z);
  hole.position.set(at.x, at.y + high, at.z);
  parent?.add(air, hole);
  return {
    air,
    opening: hole,
    dispose() {
      for (const mesh of [air, hole]) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
