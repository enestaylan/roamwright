/**
 * A dog in a film, for the scenes page: it comes across the yard, sits down and watches the duel. Where it is follows from the scene's own time, so the film may be
 * played again from any moment. Its breed is one of the small world's own (small-world-creatures.js).
 * @module
 */
import { createCreature } from 'roamwright/rendering/animals/creature-figure.js';
import './small-world-creatures.js';

const FROM = [-7.4, 4.2],
  TO = [-2.5, 2.2],
  COMES = 0.6, // seconds into the scene
  SPEED = 1.4, // metres a second
  DUEL = { x: 0, y: 1.2, z: 0.5 };

/**
 * Puts the dog in the yard.
 * @param {{ parent: import('three').Object3D, groundAt: (x: number, z: number) => number }} options
 * @returns {{ update: (dt: number, sceneTime: number) => void }}
 */
export function addHound({ parent, groundAt }) {
  let hound = null; // until its body is made
  createCreature('moorhound').then(made => parent.add((hound = made).group));
  const way = [TO[0] - FROM[0], TO[1] - FROM[1]],
    long = Math.hypot(...way);
  return {
    update(dt, sceneTime) {
      if (!hound) return;
      const { group, move } = hound,
        share = Math.min(1, (Math.max(0, sceneTime - COMES) * SPEED) / long),
        [x, z] = FROM.map((v, i) => v + way[i] * share);
      group.position.set(x, groundAt(x, z), z);
      group.rotation.y = Math.atan2(way[0], way[1]);
      move(dt, share < 1 ? {} : { sit: true, watch: DUEL }, groundAt);
    },
  };
}
