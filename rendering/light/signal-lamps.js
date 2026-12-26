/**
 * The lit lenses of a town's traffic lights, all in one draw: of each head the lens that shows what its street may do now.
 *
 * ```js
 * const { plan, fittings } = planQuarter({ seed: 7 }),
 *   lamps = createSignalLamps({ items: fittings.items, signals: createSignals(plan) });
 * scene.add(lamps.mesh);
 * lamps.update(seconds); // each frame
 * ```
 *
 * @level place
 * @need the traffic lights of a town, lit
 * @module
 */

import * as THREE from 'three';
import { LENS_RADIUS, signalLenses } from '../../geometry/towns/street-fittings.js';
import { SIGNAL } from '../../motion/towns/signal-phases.js';

const COLOURS = [0xff2a16, 0xffa018, 0x1cff8a];
const up = new THREE.Vector3(0, 1, 0);

/**
 * Lights the traffic lights of a plan.
 *
 * @param {object} options
 * @param {import('../../geometry/towns/street-fittings.js').Fitting[]} options.items What stands on the pavements (`planFittings`); of it the signals are lit.
 * @param {ReturnType<typeof import('../../motion/towns/signal-phases.js').createSignals>} options.signals What they show.
 * @param {number} [options.strength=2.4] How bright a lens is.
 * @returns {{ mesh: THREE.InstancedMesh, update: (seconds: number) => void, dispose: () => void }} `update`, once a frame, changes the
 *   lenses that have to.
 */
export function createSignalLamps({ items, signals, strength = 2.4 }) {
  const place = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    way = new THREE.Vector3(),
    heads = items
      .filter(({ kind }) => kind === 'signal')
      .flatMap(item =>
        signalLenses(item).map(({ who, lenses }) => ({
          item,
          who,
          shown: -1,
          places: Object.fromEntries(
            lenses.map(({ shows, x, y, z, nx, nz }) => {
              at.set(x, y, z);
              way.set(x + nx, y, z + nz);
              // a disc looks along +z
              return [shows, place.lookAt(way, at, up).setPosition(at).clone()];
            }),
          ),
        })),
      ),
    colours = COLOURS.map(colour => new THREE.Color(colour).multiplyScalar(strength)),
    mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(LENS_RADIUS, 12), new THREE.MeshBasicMaterial(), heads.length);
  mesh.name = 'signal-lamps';
  mesh.frustumCulled = false;
  return {
    mesh,
    update(seconds) {
      heads.forEach((head, i) => {
        const { leg, end } = head.item,
          shows = head.who === 'drive' ? signals.at(leg, end, seconds) : signals.walk(leg, end, seconds) ? SIGNAL.go : SIGNAL.stop;
        if (shows === head.shown) return;
        head.shown = shows;
        mesh.setMatrixAt(i, head.places[shows]);
        mesh.setColorAt(i, colours[shows]);
        mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
      });
    },
    dispose() {
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    },
  };
}
