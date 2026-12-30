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
 * With a surveyed junction, give `createSignals` the street ends that share each green. Build the same posts with `buildFitting` and light them here.
 *
 * ```js
 * import { createSignals } from 'roamwright/motion/towns/signal-phases.js';
 * import { createSignalLamps } from 'roamwright/rendering/light/signal-lamps.js';
 *
 * const signals = createSignals({ nodes: [{ x: 0, z: 0, phases: [
 *   { ends: [[0, 1], [1, 0]], green: 20 }, { ends: [[2, 1]], green: 12 },
 * ] }] });
 * const post = { kind: 'signal', leg: 0, end: 1, side: 1, x: 2, y: 0, z: 5, ax: 1, az: 0, pick: 0.5,
 *   up: 3.5, coat: 0x587257, housing: 0xcc733f, button: 0xe8af4b, figures: true };
 * const crossing = createSignalLamps({ items: [post], signals });
 * crossing.update(0);
 * crossing.dispose();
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

// A figure uses the very same disc as the round lamps. Stretch one along each stroke, in millimetres,
// and keep the number of instances unchanged as the figure goes from standing to striding.
function figure(walking) {
  const strokes = [
    [0, 59, 0, 59, 14],
    [0, 42, 0, -12, 16],
  ];
  for (const side of [-1, 1]) {
    const step = walking ? side * 38 : side * 10;
    strokes.push(
      [side * 11, 32, side * (walking ? 43 : 24), walking ? 7 : -7, 7],
      [side * 6, -6, step, -59, 10],
      [step, -59, step - (walking ? 12 : -side * 6), -60, 7],
    );
  }
  return strokes.map(([x, y, u, v, r]) =>
    new THREE.Matrix4()
      .makeRotationZ(Math.atan2(v - y, u - x))
      .scale(new THREE.Vector3((Math.hypot(x - u, y - v) / 2 + r) / (1000 * LENS_RADIUS), r / (1000 * LENS_RADIUS), 1))
      .setPosition((x + u) / 2000, (y + v) / 2000, 0),
  );
}
const figures = { [SIGNAL.stop]: figure(false), [SIGNAL.go]: figure(true) };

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
  let count = 0;
  const place = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    way = new THREE.Vector3(),
    heads = items
      .filter(({ kind }) => kind === 'signal')
      .flatMap(item =>
        signalLenses(item).map(({ who, lenses }) => {
          const person = who === 'walk' && item.figures,
            first = count;
          count += person ? figures[SIGNAL.stop].length : 1;
          return {
            first,
            item,
            who,
            shown: -1,
            places: Object.fromEntries(
              lenses.map(({ shows, x, y, z, nx, nz }) => {
                at.set(x, y, z);
                way.set(x + nx, y, z + nz);
                // a disc looks along +z
                place.lookAt(way, at, up).setPosition(at);
                return [shows, person ? figures[shows].map(stroke => place.clone().multiply(stroke)) : [place.clone()]];
              }),
            ),
          };
        }),
      ),
    colours = COLOURS.map(colour => new THREE.Color(colour).multiplyScalar(strength)),
    mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(LENS_RADIUS, 12), new THREE.MeshBasicMaterial(), count);
  mesh.name = 'signal-lamps';
  mesh.frustumCulled = false;
  return {
    mesh,
    update(seconds) {
      for (let i = 0; i < heads.length; i++) {
        const head = heads[i],
          { leg, end } = head.item,
          shows = head.who === 'drive' ? signals.at(leg, end, seconds) : signals.walk(leg, end, seconds) ? SIGNAL.go : SIGNAL.stop;
        if (shows === head.shown) continue;
        head.shown = shows;
        const places = head.places[shows];
        for (let j = 0; j < places.length; j++) {
          mesh.setMatrixAt(head.first + j, places[j]);
          mesh.setColorAt(head.first + j, colours[shows]);
        }
        mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
      }
    },
    dispose() {
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    },
  };
}
