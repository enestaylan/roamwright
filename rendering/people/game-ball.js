/**
 * The ball of each game (`createCourtGame` or `createBowlingGame`), drawn. It is where the players have it, turns as it flies, and is put away while nobody plays.
 *
 * ```js
 * import { MeshStandardMaterial } from 'three';
 * import { createCourtGame } from 'roamwright/motion/towns/court-game.js';
 * import { createGameBall } from 'roamwright/rendering/people/game-ball.js';
 *
 * const game = createCourtGame({ court: { x: 0, z: 0 } }), // one of the `movers` of a world's people
 *   ball = createGameBall(scene, new MeshStandardMaterial({ vertexColors: true })); // in a house its kit's `inside.cloth`
 * const movers = [game];
 * onFrame(seconds => ball.follow(movers, seconds));
 * ```
 *
 * @level place
 * @need the ball of a match somebody watches
 * @module
 */
import { Mesh } from 'three';
import { GeometryBuilder } from '../../geometry/builder/builder.js';
import { buildThing } from '../../geometry/props/thing-kinds.js';
import { bowlingPieces, pinGeometry } from './bowling-pieces.js';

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
  const courts = [mesh],
    lanes = [];
  let enamel, list;
  function clear() {
    for (const lane of lanes) lane.drawing?.dispose();
    lanes.length = 0;
    for (let i = 1; i < courts.length; i++) courts[i].removeFromParent();
    courts.length = 1;
    mesh.visible = false;
  }
  return {
    mesh,
    follow(movers, seconds) {
      if (list !== movers) {
        clear();
        list = movers;
        for (const game of movers ?? []) if (game.bowling) lanes.push({ game, drawing: null });
      }
      let n = 0;
      for (let i = 0; i < (movers?.length ?? 0); i++) {
        const { ball, bowling } = movers[i];
        if (!ball || bowling || !ball.on || (ball.shown && !ball.shown())) continue;
        if (!courts[n]) {
          courts.push(mesh.clone());
          parent.add(courts[n]);
        }
        const court = courts[n++];
        court.visible = true;
        court.position.copy(ball);
        court.rotation.x += seconds * TURNS;
      }
      while (n < courts.length) courts[n++].visible = false;
      for (let i = 0; i < lanes.length; i++) {
        const lane = lanes[i],
          visible = lane.game.ball.shown?.() ?? true;
        if (visible && !lane.drawing) lane.drawing = bowlingPieces(lane.game, parent, material, (enamel ??= pinGeometry()));
        lane.drawing?.follow(visible);
      }
    },
    dispose() {
      clear();
      enamel?.dispose();
      mesh.removeFromParent();
      mesh.geometry.dispose();
    },
  };
}
