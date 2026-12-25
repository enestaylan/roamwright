/**
 * A whole swarm as one actor of a film's cast (motion/acting/swarm-acting.js moves it): it goes where the actor is sent, and shows from the moment its small bodies are made.
 *
 * ```js
 * import * as THREE from 'three';
 * import { createSwarmActor } from 'roamwright/rendering/animals/swarm-actor.js';
 *
 * const mesh = new THREE.Mesh(geometry, material); // stands for createInsectSwarm of rendering/animals/insect-swarm.js, which gives the same two
 * const swarm = { mesh, update: (seconds, settled) => mesh.position.setY(settled ? 0 : Math.sin(seconds)) };
 * const wasps = createSwarmActor(() => swarm, { kind: 'wasps', height: 0.5, settled: 0.93 });
 * scene.add(wasps.group);
 * ```
 *
 * @level whole
 * @need a swarm of butterflies or wasps among the cast of a film
 * @module
 */
import * as THREE from 'three';

/**
 * Makes one.
 *
 * @param {() => object | Promise<object>} swarm Gives the swarm (`createInsectSwarm`), now or when what it is made of has come.
 * @param {{ kind: string, height: number, settled?: number }} options What the cast calls it, how high it stands in metres, and how many of it sit as it begins, 0 to 1.
 * @returns {{ group: THREE.Group, kind: string, height: number, rig: { update: Function, settled: number } }} The figure.
 */
export function createSwarmActor(swarm, { kind, height, settled = 0 }) {
  const group = new THREE.Group(),
    rig = { update() {}, settled },
    show = ({ mesh, update }) => {
      group.add(mesh);
      update(0, rig.settled);
      rig.update = update;
    },
    made = swarm();
  if (made.then) made.then(show);
  else show(made);
  return { group, kind, height, rig };
}
