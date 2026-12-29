/**
 * The graduate in his place beside the statue: he stands there at ease, looks over the square and after whoever passes, and turns to a visitor who comes up to him.
 * @module
 */
import { createAttention } from 'roamwright/motion/people/person-attention.js';
import { addHouses } from 'roamwright/motion/solids/house-solids.js';
import { createPreShow } from 'roamwright/rendering/loading/pre-show.js';
import { createGraduate } from './graduate.js';
import { spots } from './place.js';

const SEEN = 90, // metres from which he is worth a pose
  ROOM = 0.32, // how far round him nobody walks, metres
  // what he looks at while nobody is near: the stairs to the library, the ways that come in from either side, and the fronts over them
  SIGHTS = [
    [-28, 2.2, -8],
    [-47, 1.6, 12],
    [-14, 1.6, 15],
    [-30, 9, -30],
  ].map(([x, y, z]) => ({ x, y, z }));

/**
 * Stands him there as soon as a worker has made him.
 *
 * @param {object} world The world of `createWorld`.
 * @param {import('three').Group} world.worldGroup What he is put into.
 * @param {import('three').WebGLRenderer} world.renderer What draws him.
 * @param {import('three').Scene} world.scene The scene he joins.
 * @param {object} world.workers The world's workers, whose job `'person bodies'` makes him.
 * @param {object} world.spaces What nobody walks through.
 * @param {import('three').Camera} world.camera The visitor's eyes.
 * @param {object} world.land The land he stands on: its `groundAt`.
 * @returns {{ ready: Promise<void>, update: (seconds: number, others?: object[]) => void }} `update` once a frame: the seconds gone by, and the bodies of whoever moves about.
 */
export function standGraduate({ worldGroup, renderer, scene, workers, spaces, camera, land }) {
  const { x, z, yaw } = spots['statue-man'],
    y = land.groundAt(x, z),
    about = { visitor: camera.position, others: [] };
  let him = null,
    heeds = null,
    clock = 0;
  const ready = workers.run('person bodies', { name: 'graduate' }).then(async bodies => {
    const made = createGraduate({}, { bodies });
    made.group.position.set(x, y, z);
    made.group.rotation.y = yaw;
    made.group.updateMatrixWorld(true);
    heeds = createAttention(made.figure, { seed: 0.37, near: 4, sights: SIGHTS, smile: 0.6 });
    // his shapes, some tens of megabytes, go to the card a part in each frame: sent all together they would hold the first picture he is in
    const ahead = createPreShow({ renderer, scene, camera });
    await ahead.prepare(made.group, { warmPipelines: false });
    ahead.dispose();
    worldGroup.add(made.group);
    him = made;
    addHouses(
      spaces,
      [
        {
          points: Array.from({ length: 8 }, (_, i) => [x + Math.cos((i * Math.PI) / 4) * ROOM, z + Math.sin((i * Math.PI) / 4) * ROOM]),
          y0: y,
          y1: y + 1.95,
        },
      ],
      { room: 0.2 },
    );
  });
  return {
    ready,
    update(seconds, others) {
      if (!him) return;
      clock += seconds;
      if (camera.position.distanceTo(him.group.position) > SEEN) return;
      about.others = others ?? [];
      him.update(clock, camera.position);
      heeds.update(clock, about);
    },
  };
}
