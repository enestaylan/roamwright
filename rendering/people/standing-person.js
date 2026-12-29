/**
 * Somebody of one's own who stands in their place in a world: a guide at a gate, a keeper beside a door, a man by a statue. A worker builds them, their shapes go to
 * the card a part in each frame, nobody walks through them, and they heed what goes on about them. Who they are, where they stand and what they look at is told.
 *
 * ```js
 * import { createPerson } from 'roamwright/rendering/people/person.js';
 * import { standPerson } from 'roamwright/rendering/people/standing-person.js';
 *
 * // `keeper` is one of the people of the worker's `personJobs`; `build` is the `build` of `createWorld`, given the world
 * const build = world => {
 *   const keeper = standPerson(world, {
 *     name: 'keeper',
 *     make: bodies => createPerson({ seed: 3, age: 55 }, { bodies }),
 *     at: { x: 4, z: -7, yaw: Math.PI },
 *     heeds: { near: 3, sights: [{ x: 0, y: 2, z: -30 }] },
 *   });
 *   return seconds => keeper.update(seconds); // once a frame
 * };
 * ```
 *
 * @level world
 * @need somebody of my own making who stands in a place of my world and turns to whoever comes near
 * @module
 */
import * as THREE from 'three';
import { TAU } from '../../math/numbers/scalar.js';
import { createAttention } from '../../motion/people/person-attention.js';
import { addHouses } from '../../motion/solids/house-solids.js';
import { lampsBeside } from '../light/lamps-beside.js';
import { createPreShow } from '../loading/pre-show.js';
import { paintPersonTexturesBy, personTexturesPainted } from '../materials/person-textures.js';
import { nextFrame } from '../../runtime/frames/frame-yield.js';

const CORNERS = 8, // of the post nobody walks through
  UNSEEN = 50, // metres from which nobody notices that they come or go
  ASKED = 0.4, // seconds between two looks at where they are to be
  A_JUMP = 25, // metres between two such looks that no visitor walks or flies: they were set down elsewhere
  ABOUT = 1.5; // metres about them that count as they

/**
 * Stands somebody in their place as soon as a worker has built them.
 *
 * @param {object} world The world of `createWorld`.
 * @param {import('three').Object3D} world.worldGroup What they are put into.
 * @param {import('three').WebGLRenderer} world.renderer What draws them.
 * @param {import('three').Scene} world.scene The scene they join.
 * @param {{ run: (job: string, words: object | string) => Promise<object> }} world.workers The world's workers, whose jobs (person-jobs.js) build them and paint their skin.
 * @param {object} world.spaces What nobody walks through.
 * @param {import('three').Camera} world.camera The visitor's eyes.
 * @param {{ groundAt: (x: number, z: number) => number }} world.land The land they stand on.
 * @param {object} options
 * @param {string} options.name Their name among the people of that job.
 * @param {(bodies: { near: object, far: object }) => import('./person.js').Person} options.make Makes them of those bodies, in the movement they stand in.
 * @param {{ x: number, z: number, yaw?: number, heeds?: object } | { x: number, z: number, yaw?: number, heeds?: object }[]} options.at Where they stand, and which way
 *   they face, radians from south towards east. With several places they are at the one the visitor comes to, and change it only while neither is before
 *   the visitor's eyes, or as the visitor is set down elsewhere; what a place's own `heeds` says goes before the rest.
 * @param {object} [options.heeds] What they heed: the options of `createAttention`.
 * @param {{ uniforms: object, beside?: object[] }} [options.lamps] What lights them by night: the `uniforms` of the town (`cityUniforms`: its hour and the map of its
 *   lamps), and the lamps close `beside` them, as `lampsBeside` (lamps-beside.js) takes them. Their materials are then their own.
 * @param {number} [options.room=0.32] How far round them nobody walks, metres; 0 lets everybody through.
 * @param {number} [options.high=1.9] How high that reaches, metres.
 * @param {number} [options.seen=90] Metres from the eye within which they move.
 * @returns {{ ready: Promise<import('./person.js').Person>, update: (seconds: number, others?: object[]) => void }} `ready` is kept with them once they stand.
 *   `update` goes once a frame: the seconds since the last, and the bodies of whoever moves about.
 */
export function standPerson(
  { worldGroup, renderer, scene, workers, spaces, camera, land },
  { name, make, at, heeds = {}, lamps, room = 0.32, high = 1.9, seen = 90 },
) {
  const about = { visitor: camera.position, others: [] },
    places = [at].flat().map(place => {
      const y = land.groundAt(place.x, place.z);
      return { yaw: 0, ...place, y, ball: new THREE.Sphere(new THREE.Vector3(place.x, y + high / 2, place.z), ABOUT) };
    }),
    view = new THREE.Frustum(),
    through = new THREE.Matrix4(),
    was = camera.position.clone(), // where the visitor was at the last look
    isUnseen = ({ ball }) => ball.center.distanceTo(camera.position) > UNSEEN || !view.intersectsSphere(ball),
    farOff = ({ ball }) => ball.center.distanceToSquared(camera.position);
  let person = null,
    attention = null,
    stands = null, // the place they are at
    clock = 0,
    asked = 0,
    hasCome = false;

  function goTo(place) {
    const { group, figure } = person;
    stands = place;
    group.position.set(place.x, place.y, place.z);
    group.rotation.y = place.yaw;
    group.updateMatrixWorld(true);
    attention = createAttention(figure, { ...heeds, ...place.heeds });
  }
  const nearest = () => places.reduce((best, place) => (farOff(place) < farOff(best) ? place : best));
  // Where the visitor comes to, once nobody can see them go or come.
  function follow() {
    if (places.length < 2 || clock < asked) return;
    asked = clock + ASKED;
    const next = nearest(),
      hasJumped = was.distanceTo(camera.position) > A_JUMP;
    was.copy(camera.position);
    if (next === stands) return;
    if (hasJumped) return goTo(next);
    camera.updateMatrixWorld();
    view.setFromProjectionMatrix(through.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    if (isUnseen(stands) && isUnseen(next)) goTo(next);
  }

  async function stand() {
    // what everybody's skin is drawn with takes the page a third of a second, if a crowd has not had it painted yet
    paintPersonTexturesBy(what => workers.run('person skin', what));
    const bodies = await workers.run('person bodies', { name });
    await nextFrame(); // what came with it from the workers has had this one
    const made = (person = make(bodies));
    made.group.name = name; // by which a picture of the world can leave them out
    goTo(nearest());
    if (lamps) lampsBeside(lamps.beside ?? [], lamps.uniforms).shineOn(made.group);
    await personTexturesPainted();
    // some tens of megabytes of shapes: sent all together they would hold the first picture they are in
    const ahead = createPreShow({ renderer, scene, camera });
    await ahead.prepare(made.group, { warmPipelines: false });
    ahead.dispose();
    worldGroup.add(made.group);
    for (const { x, y, z } of room > 0 ? places : []) {
      const points = Array.from({ length: CORNERS }, (_, i) => [
        x + Math.cos((i * TAU) / CORNERS) * room,
        z + Math.sin((i * TAU) / CORNERS) * room,
      ]);
      addHouses(spaces, [{ points, y0: y, y1: y + high }], { room: 0.2 });
    }
    hasCome = true;
    return made;
  }

  return {
    ready: stand(),
    update(seconds, others = []) {
      if (!hasCome) return;
      clock += seconds;
      follow();
      if (camera.position.distanceTo(person.group.position) > seen) return;
      about.others = others;
      person.update(clock, camera.position);
      attention.update(clock, about);
    },
  };
}
