/**
 * A man at the oars of a small boat: one posed figure that holds the grips of both looms and goes with them, stroke by stroke, with no bones to move.
 *
 * ```js
 * import { createRower } from 'roamwright/rendering/people/rower.js';
 *
 * // `boat.ports` are her two oars' (geometry/ships/ship-oars.js), `body` a figure posed as FIGURE_ATTITUDES.rowing
 * const row = createRower({ parent: boat.group, geometry: body, material, ports: boat.ports });
 * row(3.2 * seconds); // each frame: how far on the stroke is, radians
 * ```
 *
 * @level place
 * @need a boatman who rows his boat himself
 * @module
 */
import { stillMesh } from '../../geometry/meshes/still-mesh.js';
import { loomPoint, MIDSTROKE, oarPose } from '../../geometry/ships/ship-oars.js';
import { gripHoldingMatrix } from './posed-figure.js';

/**
 * Seats him in his boat.
 *
 * @param {object} options
 * @param {import('three').Object3D} options.parent The boat's group.
 * @param {import('three').BufferGeometry} options.geometry His body, as `posedFigure` leaves it, facing +z, the boat's stern.
 * @param {import('three').Material} options.material
 * @param {object[]} options.ports The ports of his two oars, as `oarPorts` gives them.
 * @param {number} [options.gripIn=0.1] How far in from a loom's end he holds it, metres.
 * @returns {(phase: number | null, orders?: object | null) => void} Moves him to where the stroke has come to, by the same phase and orders as the
 *   oars. It allocates three short lists a call.
 */
export function createRower({ parent, geometry, material, ports, gripIn = 0.1 }) {
  const rower = stillMesh(geometry, material),
    pose = {},
    held = (phase, orders) => {
      const [port, starboard] = ports.map(own => loomPoint(own, oarPose(own, phase, pose, orders), own.inboard - gripIn));
      return port.map((value, axis) => (value + starboard[axis]) / 2); // between his two hands' grips
    },
    middle = held(MIDSTROKE, null)[2];
  rower.matrixAutoUpdate = false;
  parent.add(rower);
  return (phase, orders = null) => {
    gripHoldingMatrix(geometry, held(phase, orders), middle, rower.matrix);
    rower.matrixWorldNeedsUpdate = true;
  };
}
