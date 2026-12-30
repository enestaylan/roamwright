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
 * A place may have people `with` them, who stand about them there and talk with them (company.js). Those of the first place come with them; those of the others are built once
 * that is done, a place at a time, the nearest to the visitor first, and nobody sees any of them come or go. Until then they are not met at such a place: nobody finds them there alone.
 *
 * @level world
 * @need somebody of my own making who stands in a place of my world and turns to whoever comes near
 * @module
 */
import * as THREE from 'three';
import { runWithKit } from '../../geometry/people/crowd-today-jobs.js';
import { TAU } from '../../math/numbers/scalar.js';
import { createAttention } from '../../motion/people/person-attention.js';
import { addHouses } from '../../motion/solids/house-solids.js';
import { lampsBeside } from '../light/lamps-beside.js';
import { createPreShow } from '../loading/pre-show.js';
import { gather, giveHands } from './company.js';
import { paintPersonTexturesBy, personTexturesPainted } from '../materials/person-textures.js';
import { nextFrame } from '../../runtime/frames/frame-yield.js';

const CORNERS = 8, // of the post nobody walks through
  UNSEEN = 50, // metres from which nobody notices that they come or go
  ASKED = 0.4, // seconds between two looks at where they are to be
  A_JUMP = 25, // metres between two such looks that no visitor walks or flies: they were set down elsewhere
  ABOUT = 1.5; // metres about them that count as they

/**
 * One place to stand in.
 * @typedef {object} StandsAt
 * @property {number} x Metres to the east.
 * @property {number} z Metres to the south.
 * @property {number} [yaw=0] Which way they face, radians from south towards east.
 * @property {object} [heeds] What they heed there.
 * @property {({ name: string, make: (bodies: object) => import('./person.js').Person, at: [number, number] } & object)[]} [with] Who stands about them there: their `name` among the people of
 *   the workers' job, how they are made of their bodies, and the rest as `gather` (company.js) takes it.
 * @property {object} [talk] How those talk: options of `createTalk` (people-talking.js).
 */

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
 * @param {ReturnType<import('../../motion/visitor/world-comers.js').createWorldComers>} [world.comers] Who has made what is near: the company of a place is then there only while the visitor is by it.
 * @param {object} options
 * @param {string} options.name Their name among the people of that job.
 * @param {(bodies: { near: object, far: object }) => import('./person.js').Person} options.make Makes them of those bodies, in the movement they stand in.
 * @param {StandsAt | StandsAt[]} options.at Where they stand, and which way
 *   they face, radians from south towards east. With several places they are at the one the visitor comes to, and change it only while neither is before
 *   the visitor's eyes, or as the visitor is set down elsewhere; what a place's own `heeds` says goes before the rest.
 * @param {object} [options.as] What they do as they talk with who is `with` them: a `Talker` (people-talking.js), with what each hand `holds` as `giveHands` (company.js) takes it.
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
  { worldGroup, renderer, scene, workers, spaces, camera, land, comers = null },
  { name, make, at, as, heeds = {}, lamps, room = 0.32, high = 1.9, seen = 90 },
) {
  const about = { visitor: camera.position, others: [] },
    places = [at].flat().map(place => {
      const y = land.groundAt(place.x, place.z);
      return {
        ...{ yaw: 0, ...place, y, how: place.talk, company: null, met: null, talk: null }, // (the company while it is there, who is of it once they were, and the talk once they are among them)
        ball: new THREE.Sphere(new THREE.Vector3(place.x, y + high / 2, place.z), place.with ? ABOUT + 1 : ABOUT),
      };
    }),
    view = new THREE.Frustum(),
    through = new THREE.Matrix4(),
    was = camera.position.clone(), // where the visitor was at the last look
    isUnseen = ({ ball }) => ball.center.distanceTo(camera.position) > UNSEEN || !view.intersectsSphere(ball),
    farOff = ({ ball }) => ball.center.distanceToSquared(camera.position);
  let person = null,
    attention = null,
    held = null, // what they have in their hands
    stands = null, // the place they are at
    clock = 0,
    asked = 0,
    hasCome = false;

  // What they hold is held by the talk: alone they have nothing in their hands.
  function showHeld(isShown) {
    for (const { object } of Object.values(held)) if (object) object.visible = isShown;
  }
  // Those who are with them at a place come to them there.
  function join(place) {
    const { company } = place;
    showHeld(!!company);
    if (!company) return;
    const own = { ...as, holds: held, heeds: { ...heeds, ...place.heeds } };
    if (place.talk) place.talk.begin();
    else place.talk = gather(person, company, { ...place.how, as: own, groundAt: land.groundAt });
    for (const { person: one } of company) one.group.visible = true;
  }
  function goTo(place) {
    const { group, figure } = person;
    for (const { person: one } of stands?.company ?? []) one.group.visible = false;
    stands = place;
    group.position.set(place.x, place.y, place.z);
    group.rotation.y = place.yaw;
    group.updateMatrixWorld(true);
    attention = createAttention(figure, { ...heeds, ...place.heeds });
    join(place);
  }
  const nearest = (among = places) => among.reduce((best, place) => (farOff(place) < farOff(best) ? place : best));
  // A place with a company is theirs once that is built.
  const isMetAt = place => !place.with || !!place.company;
  // Where the visitor comes to, once nobody can see them go or come.
  function follow() {
    if (places.length < 2 || clock < asked) return;
    asked = clock + ASKED;
    const next = nearest(),
      hasJumped = was.distanceTo(camera.position) > A_JUMP;
    was.copy(camera.position);
    if (next === stands || !isMetAt(next)) return;
    if (hasJumped) return goTo(next);
    camera.updateMatrixWorld();
    view.setFromProjectionMatrix(through.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    if (isUnseen(stands) && isUnseen(next)) goTo(next);
  }

  // Somebody of the bodies a worker makes, with what they hold in their hands, lit by the lamps.
  async function bring(making, { make: makes, holds }) {
    const bodies = await making;
    await nextFrame(); // what came with it from the workers has had this one
    const made = makes(bodies),
      hands = giveHands(made, holds);
    if (lamps) lampsBeside(lamps.beside ?? [], lamps.uniforms).shineOn(made.group);
    return { made, hands };
  }
  // some tens of megabytes of shapes: sent all together they would hold the first picture they are in
  async function send(made) {
    const ahead = createPreShow({ renderer, scene, camera });
    await ahead.prepare(made.group, { warmPipelines: false });
    ahead.dispose();
  }
  const bodiesOf = one => runWithKit(workers, 'person bodies', { name: one.name });
  // The company of a place, their shapes on the card but not shown. Once made they keep their bones and their stuffs, and are only given their bodies again.
  async function assemble(place, making = place.with.map(bodiesOf)) {
    place.met ??= [];
    for (const [i, one] of place.with.entries()) {
      const again = place.met[i];
      if (again) again.person.takeBodies(await making[i]);
      else {
        const { made, hands } = await bring(making[i], one);
        await personTexturesPainted();
        made.forgetPoints?.();
        place.met.push({ ...one, person: made, holds: hands });
      }
      const { group } = place.met[i].person;
      await send(place.met[i].person);
      group.visible = false;
      worldGroup.add(group);
    }
    place.company = place.met;
  }
  // Nobody is near: they go, and whoever stands there is alone.
  function dismiss(place) {
    for (const { person: one } of place.company) {
      one.group.removeFromParent();
      one.letGoBodies();
    }
    place.company = null;
    if (stands === place) showHeld(false);
  }
  const companyOf = place => ({
    ...{ x: place.x, y: place.y, z: place.z, radius: place.ball.radius, reach: () => seen },
    make: async () => {
      if (!place.company) await assemble(place);
      return place;
    },
    stand() {
      if (stands === place) join(place);
      return { show() {}, letGo: () => dismiss(place) };
    },
  });

  async function stand() {
    // what everybody's skin is drawn with takes the page a third of a second, if a crowd has not had it painted yet
    paintPersonTexturesBy(what => workers.run('person skin', what));
    const first = nearest(),
      making = bodiesOf({ name }), // (they and their company at once, each by a worker)
      isBy = !comers || Math.sqrt(farOff(first)) < seen * 1.5, // (a company nobody can see waits until somebody comes)
      others = isBy ? first.with?.map(bodiesOf) : null,
      { made, hands } = await bring(making, { make, holds: as?.holds });
    person = made;
    made.group.name = name; // by which a picture of the world can leave them out
    held = hands;
    if (others) await assemble(first, others);
    made.forgetPoints?.();
    goTo(isMetAt(nearest()) ? nearest() : first); // (the visitor may have gone on meanwhile)
    await personTexturesPainted();
    await send(made);
    worldGroup.add(made.group);
    for (const { x, y, z } of room > 0 ? places.flatMap(standers) : []) {
      const points = Array.from({ length: CORNERS }, (_, i) => [
        x + Math.cos((i * TAU) / CORNERS) * room,
        z + Math.sin((i * TAU) / CORNERS) * room,
      ]);
      addHouses(spaces, [{ points, y0: y, y1: y + high }], { room: 0.2 });
    }
    hasCome = true;
    return made;
  }
  // Where everybody of a place stands.
  function standers({ x, y, z, yaw, with: others = [] }) {
    const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
    return [{ x, y, z }, ...others.map(({ at: [aside, on] }) => ({ x: x + aside * cos + on * sin, y, z: z - aside * sin + on * cos }))];
  }

  const ready = stand();
  // the company of the other places as the visitor comes near them, or one after the other while they look about at the first
  ready.then(async () => {
    if (comers) return void comers.add(places.filter(place => place.with).map(companyOf));
    const left = () => places.filter(place => place.with && !place.company);
    while (left().length) await assemble(nearest(left()));
  });

  return {
    ready,
    update(seconds, others = []) {
      if (!hasCome) return;
      clock += seconds;
      follow();
      // hidden for a picture, they take their company along
      if (stands.company) for (const { person: one } of stands.company) one.group.visible = person.group.visible;
      if (camera.position.distanceTo(person.group.position) > seen) return;
      about.others = others;
      if (stands.talk && stands.company) return stands.talk.update(clock, about);
      person.update(clock, camera.position);
      attention.update(clock, about);
    },
  };
}
