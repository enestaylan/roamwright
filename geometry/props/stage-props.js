/**
 * The props a scene brings with it: a thing built once each time it is asked for, a thing that changes by itself while it is on
 * stage, and a light that stands or is carried without a body of its own. Each is a group with what a stage reads of it in its
 * `userData`: `tick(dt)` called every frame it is seen, `light` the light it sheds, and whatever a hand wants to know of it.
 * @module
 */

import * as THREE from 'three';
import { GB } from '../builder/builder.js';

/**
 * Two leaves of a gate or a door that swing by themselves: each hangs on its own hinge, and `swing` turns them.
 *
 * ```js
 * const { group, swing } = hingedLeaves({ leaf: side => builtLeaf(side), apart: 4.4 });
 * swing(Math.PI / 2); // both flat against the walls behind; `swing(0.3, 0)` one of them ajar
 * ```
 *
 * @param {object} options
 * @param {(side: -1 | 1) => THREE.Object3D} options.leaf Gives the leaf of that side, its hinge at its origin, reaching towards the other's.
 * @param {number} options.apart Metres from hinge to hinge, along x.
 * @param {number} [options.up=0] How high they hang.
 * @returns {{ group: THREE.Group, swing: (left: number, right?: number) => void }} `swing` is told how far each stands open, radians, away from +z.
 */
export function hingedLeaves({ leaf, apart, up = 0 }) {
  const group = new THREE.Group(),
    hinges = [-1, 1].map(side => {
      const hinge = new THREE.Group();
      hinge.add(leaf(side));
      hinge.position.set((side * apart) / 2, up, 0);
      group.add(hinge);
      return hinge;
    });
  return {
    group,
    swing(left, right = left) {
      hinges[0].rotation.y = left;
      hinges[1].rotation.y = -right;
    },
  };
}

/**
 * Makes a stage's prop makers.
 *
 * @param {object} options
 * @param {() => THREE.Material} options.material What a solid prop is drawn with, asked for when the prop is built (a page's
 * materials may not be made yet when its modules load).
 * @param {number} [options.clear] How much of the light clear glass stops, 0 to 1. Without it glass is drawn as the rest is.
 * @param {(again: () => void) => void} [options.onEnd] Told of each prop that changes, with what starts it over: call `again`
 * when a scene ends, so that the next one finds the prop as new. Without it a prop runs on.
 * @param {boolean} [options.shadow=true] Whether solid props cast a shadow.
 * @param {boolean} [options.atOnce=true] Whether a prop that changes is set as at 0 seconds straight away and at each new start,
 * rather than first when it is ticked.
 * @returns {{ solid: Function, since: Function, shed: Function }}
 *
 * `solid(name, build, meta)`: a maker of a prop in one piece.
 *
 * `since(group, step)`: a prop that changes with the seconds it has been shown.
 *
 * `shed(name, light)`: a maker of a light with no body.
 */
export function createStageProps({ material, clear, onEnd = () => {}, shadow = true, atOnce = true }) {
  /**
   * A prop drawn in one piece.
   * @param {string} name What it is, for whoever inspects the scene.
   * @param {(builder: GB, stuffs: { wood: GB, cloth: GB, clear: GB }) => void} build Adds its shapes, in metres about the place it is held or stands. Give `stuffs`
   *   to the makers of things where a part of one is of clear glass.
   * @param {object} [meta] What goes into its `userData`, such as `grip`, the radius a hand closes on.
   * @returns {() => THREE.Group} Makes one.
   */
  function solid(name, build, meta) {
    return () => {
      const builder = new GB(),
        glass = clear ? new GB() : builder,
        group = new THREE.Group();
      build(builder, { wood: builder, cloth: builder, clear: glass });
      builder.mesh(material(), group, shadow);
      if (clear && glass.count)
        glass.mesh(
          new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: clear, depthWrite: false }),
          group,
          false,
        );
      group.name = name;
      Object.assign(group.userData, meta);
      return group;
    };
  }

  /**
   * Gives a prop its own seconds: they run while it is ticked and start over when the scene ends.
   * @param {THREE.Group} group The prop.
   * @param {(seconds: number, dt: number) => void} step Sets it as it is after so many seconds, `dt` of them in this frame.
   * @returns {THREE.Group} The same group.
   */
  function since(group, step) {
    let seconds = 0;
    const restart = () => {
      seconds = 0;
      if (atOnce) step(0, 0);
    };
    restart();
    group.userData.tick = dt => {
      seconds += dt;
      step(seconds, dt);
    };
    onEnd(restart);
    return group;
  }

  /**
   * A light with no body: the glow of something that is not drawn.
   * @param {string} name What sheds it.
   * @param {object} light As the stage reads it; its `offset` from the group is [0, 0, 0] unless given.
   * @returns {() => THREE.Group} Makes one.
   */
  function shed(name, light) {
    return () => {
      const group = new THREE.Group();
      group.name = name;
      group.userData.light = { offset: [0, 0, 0], ...light };
      return group;
    };
  }

  return { solid, since, shed };
}
