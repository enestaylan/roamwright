/**
 * The ball of a game (`createCourtGame`), drawn: it is where the players have it, turns as it flies, and is put away while nobody plays.
 *
 * ```js
 * import { MeshStandardMaterial } from 'three';
 * import { createCourtGame } from 'roamwright/motion/towns/court-game.js';
 * import { createGameBall } from 'roamwright/rendering/people/game-ball.js';
 *
 * const game = createCourtGame({ court: { x: 0, z: 0 } }), // one of the `movers` of a world's people
 *   ball = createGameBall(scene, new MeshStandardMaterial({ vertexColors: true })); // in a house its kit's `inside.cloth`
 * onFrame(seconds => ball.follow([game], seconds));
 * ```
 *
 * @level place
 * @need the ball of a match somebody watches
 * @module
 */
import { Mesh } from 'three';
import { GeometryBuilder } from '../../geometry/builder/builder.js';
import { buildThing } from '../../geometry/props/thing-kinds.js';

const hasBall = mover => mover.ball;
const TURNS = 5; // radians a second

/**
 * @param {import('three').Object3D} parent What it is drawn in.
 * @param {import('three').Material} material One that reads colours by the corner, as a premises kit's `inside.cloth`.
 * @param {object} [words] Of the thing `playBall`: its size and colours.
 * @returns {{ mesh: Mesh, follow: (movers: object[] | undefined, seconds: number) => void, dispose: () => void }}
 */
export function createGameBall(parent, material, words = {}) {
  const leather = new GeometryBuilder();
  buildThing(leather, 'playBall', words);
  const mesh = new Mesh(leather.build().center(), material);
  mesh.castShadow = true;
  mesh.visible = false;
  parent.add(mesh);
  return {
    mesh,
    follow(movers, seconds) {
      const ball = movers?.find(hasBall)?.ball;
      mesh.visible = Boolean(ball?.on);
      if (!mesh.visible) return;
      mesh.position.set(ball.x, ball.y, ball.z);
      mesh.rotation.x += seconds * TURNS;
    },
    dispose() {
      mesh.removeFromParent();
      mesh.geometry.dispose();
    },
  };
}
