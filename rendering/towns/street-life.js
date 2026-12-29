/**
 * All who are about on foot and on bicycles in a town of today, as one call: people who walk, alone and with a friend, shop, wait, cross, sit and
 * talk, the riders of what is ridden, and the dogs some go out with. The town gives its plan, its traffic and whose city it is.
 *
 * ```js
 * const { plan, heightAt, fittings } = planQuarter({ seed: 7 }),
 *   signals = createSignals(plan),
 *   traffic = createStreetTraffic({ net: streetLanes(plan), signals, count: 4, seed: 7 });
 * // `await dressStreetLife(pool, { city: 'turkish', season: 'warm' })` first, as early as may be
 * const life = createStreetLife({
 *   ...{ plan, heightAt, items: fittings.items, signals, traffic, poseOf: () => null, count: 40, seed: 7 }, // `poseOf` as `createStreetTrafficView` gives it
 *   ...{ city: 'turkish', season: 'warm', headDistance: 10, pool, uniforms: cityUniforms(), group: scene, scene, renderer, camera, sun },
 * });
 * life.update(dt, seconds, false); // each frame, after the traffic's; false by day
 * ```
 *
 * @level world
 * @need the people of a town of today: they walk, shop, wait, cross, sit and talk
 * @module
 */

import * as THREE from 'three';
import { TODAY_TONES, wardrobeOf } from '../../geometry/people/peoples-today.js';
import { createDogsOnLeads } from '../../motion/towns/dogs-on-leads.js';
import { createStreetRiders } from '../../motion/towns/street-riders.js';
import { createStreetWalkers } from '../../motion/towns/street-walkers.js';
import { createSpaces } from '../../motion/solids/spaces.js';
import { createHash, mulberry32 } from '../../math/numbers/random.js';
import { overFrames } from '../../runtime/frames/in-steps.js';
import { createStreetPeople, paintStreetPeople, sendForStreetPeople } from './street-people.js';
import { createFirstDraws } from '../loading/unseen-draws.js';

const EARLY = 0.25; // the part of a crowd in which all who stay in one place are, first to be shown
const WARMED = 300, // steps the walkers have gone before anyone sees them, of
  STEP = 0.1, // seconds
  TALL = 2.6; // metres over the ground up to which the eye is somebody's who stands there

// What people each of a list is, drawn by its number from how many there are of each beside the others.
function drawnBy(shares, hash) {
  const kinds = Object.entries(shares).filter(([, share]) => share > 0),
    all = kinds.reduce((sum, [, share]) => sum + share, 0);
  if (!kinds.length)
    throw new Error('people: say whom, by name, and how many of them there are beside the others: { city: 5, weavers: 1 }');
  return i => {
    let left = hash(i, 71) * all;
    return (kinds.find(([, share]) => (left -= share) < 0) ?? kinds.at(-1))[0];
  };
}

/**
 * Has workers begin on those who will be about, as early as the page knows who they are: what they wear is painted, and their bodies are sent for.
 *
 * @param {ReturnType<typeof import('../../runtime/workers/pool.js').createPool>} pool The workers, those {@link createStreetLife} is given later.
 * @param {object} [who] Whose city it is, as `createStreetLife` is told: `city`, `season`, `quarter`, `ages`, `umbrellas`, `characters`, `kinds`; the rest is not read.
 * @returns {Promise<void>} Kept when their clothes are painted: `createStreetLife` may then be called.
 */
export function dressStreetLife(pool, { city, season, quarter, ages, umbrellas, characters, kinds } = {}) {
  const painted = paintStreetPeople(pool);
  sendForStreetPeople(pool, { looks: wardrobeOf({ city, season, quarter, ages, umbrellas }), characters, city, kinds });
  return painted;
}

// Those who stay lie in the first `EARLY` of the ranks, the others in all of them: the first half of a crowd has all who stay while they are not too many, and some who walk.
function placedFirst(numbers, stays) {
  const ranked = [true, false].flatMap(still => {
    const alike = numbers.filter(i => stays(i) === still);
    return alike.map((i, k) => [i, (k / alike.length) * (still ? EARLY : 1)]);
  });
  return ranked.sort(([, one], [, other]) => one - other).map(([i]) => i);
}

/**
 * Adds one list of figures to a crowd whose people are of several kinds. A crowd is of one kind and puts its own records in the places of its list:
 * they are put back in the list that was given too, for whoever moves the figures moves those.
 *
 * @param {(list: object[], told: object) => object} addCrowd The crowd's own (`createCrowdSystem`).
 * @param {object[]} figures Everybody, whose places the crowd's records take.
 * @param {(i: number) => string} kindOf What people one is of, by the number in the list.
 * @param {object} told What `addCrowd` is told of them all, but for their `kind`.
 * @param {(i: number) => boolean} [stays] Who has a place of their own: at a stall, at a table, in a queue. A slower level of quality shows only the first part of a
 *   crowd, and these are among the first, so that it leaves out who walks by before it empties the tables.
 */
export function addPeoples(addCrowd, figures, kindOf, told, stays = () => false) {
  const byKind = new Map();
  figures.forEach((_figure, i) => {
    const kind = kindOf(i);
    byKind.set(kind, [...(byKind.get(kind) ?? []), i]);
  });
  for (const [kind, all] of byKind) {
    const numbers = placedFirst(all, stays),
      theirs = numbers.map(i => figures[i]);
    addCrowd(theirs, { ...told, kind });
    numbers.forEach((i, k) => (figures[i] = theirs[k]));
  }
}

/**
 * Fills a town's pavements.
 *
 * @param {object} o
 * @param {ReturnType<typeof import('../../geometry/towns/street-plan.js').planStreets>} [o.plan] The streets.
 * @param {ReturnType<typeof import('../../motion/towns/open-walkers.js').createOpenWalkers>} [o.walkers] Or who walks, already set on their ways: in lanes and
 *   squares without cars, where there is no plan, no lights and no traffic to give.
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres.
 * @param {object[]} [o.items] What stands on the pavements: people sit on its benches.
 * @param {object} [o.signals] The traffic lights (motion/towns/signal-phases.js).
 * @param {object} [o.traffic] What drives (motion/towns/street-traffic.js).
 * @param {(id: number) => object} [o.poseOf] Where a vehicle was drawn last (rendering/vehicles/street-traffic-view.js).
 * @param {number} [o.count] How many walk.
 * @param {number} [o.seed=0] The same seed gives the same people.
 * @param {'american'|'turkish'} [o.city] In which big city they live, in which `season`, in what `quarter` of it, and of what `ages` they are: who
 *   they are and what they wear (`wardrobeOf`, geometry/people/peoples-today.js).
 * @param {'warm'|'cool'|'cold'|'wet'} [o.season]
 * @param {'office'|'shops'|'homes'} [o.quarter]
 * @param {Partial<Record<'children'|'young'|'grown'|'old', number>>} [o.ages]
 * @param {readonly import('../../geometry/people/looks-today.js').TodayLook[]} [o.characters] Looks of the world's own besides, each for a role that only some play: a costume
 *   for who has the role `beckon` and waves to whoever goes by, a uniform.
 * @param {string | Record<string, number>} [o.people='city'] What people they are: one of `PEOPLES` (motion/crowds/crowd-kinds.js), or of the world's own
 *   (`defineKind('people', ...)`); or several, each with how many of them there are beside the others: `{ city: 5, weavers: 1 }`. They go in the clothes
 *   of the town, with their own bodies, skins, walk and ways.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [o.kinds] The world's own list of kinds, where a page has more than one world.
 * @param {() => ?{ x: number, z: number, speed: number, gust: number }} [o.getWind] The wind in the streets, which their hanging hair answers (motion/weather/wind.js).
 * @param {() => number} [o.getRain] How hard it rains, 0 to 1: who has an umbrella puts it up. If not said they are up.
 * @param {number} [o.umbrellas] The share of them that has one with them, 0 to 1.
 * @param {{ kind: string, spots: number[][] }[]} [o.beasts=[]] Cats, dogs and hens of the street itself: a kind of `STREET_BEAST_KINDS` (motion/herds/crowd-beasts.js) or
 *   of the world's own, and `[x, z, how many, metres they stray]` for each place where some are at home.
 * @param {number} [o.headDistance=7] Metres within which the nearest get individual faces, locks of hair and jointed hands at the usual lens.
 * @param {number} [o.heads=8] How many of the nearest have a head of their own, and everybody near by on the level that holds nothing back (`createCrowdHeads`); 0 for none.
 * @param {number} [o.range=1200] Metres from the middle of the town within which its people are moved and drawn.
 * @param {number} [o.casts=70] Metres within which they throw shadows, times the `detail` of the level.
 * @param {number} [o.away=0.45] The share of them that is at home by night.
 * @param {() => boolean} [o.isMet] Whether the eye is somebody in the street, whom people look at and walk round; if not said, whenever it is no higher than a head.
 * @param {ReturnType<typeof import('../../runtime/workers/pool.js').createPool>} o.pool Workers that make their bodies and heads (`createStreetPeople`).
 * @param {object} o.uniforms What the town's surfaces share (rendering/towns/city-material.js).
 * @param {THREE.Object3D} o.group Where they are added.
 * @param {THREE.Scene} o.scene The scene that is drawn, by which `renderer` and through whose `camera`, and the `sun` they stand in.
 * @param {THREE.WebGLRenderer} o.renderer
 * @param {THREE.Camera} o.camera
 * @param {THREE.DirectionalLight} o.sun
 * @returns {{ folk: THREE.Group, crowd: object, walkers: object, update: (dt: number, seconds: number, night: boolean) => boolean, raised: () => { all: number, inSight: number },
 *   follow: (level: { crowd?: number, detail?: number }) => void }} `walkers.on`
 *   tells the traffic who is on a crossing. `update`, once a frame after the traffic's, moves and draws them, and is true once every one of
 *   their bodies is made and the card is ready for their heads and their dogs.
 *   `raised()`: how much of it `all` stands, from 0 to 1, and how much of whoever is `inSight`, for `world.tellRaised`.
 */
export function createStreetLife({
  plan,
  heightAt,
  items = [],
  signals,
  traffic = { vehicles: [] },
  poseOf = () => null,
  count,
  seed = 0,
  walkers = createStreetWalkers({ plan, heightAt, signals, traffic, items, count, seed }),
  city,
  season,
  quarter,
  ages,
  characters,
  people = 'city',
  kinds,
  getWind,
  getRain,
  umbrellas,
  beasts = [],
  heads = 8,
  headDistance,
  range = 1200,
  casts = 70,
  away = 0.45,
  isMet = () => camera.position.y - heightAt(camera.position.x, camera.position.z) < TALL,
  pool,
  uniforms,
  group,
  scene,
  renderer,
  camera,
  sun,
}) {
  const riders = createStreetRiders({ vehicles: traffic.vehicles, poseOf, seed }),
    owners = walkers.walkers.filter(({ habit }) => habit === 'dog').map(({ n }) => n),
    dogs = createDogsOnLeads({ people: walkers.figures, owners }),
    folk = new THREE.Group(),
    toSun = new THREE.Vector3();
  const first = createFirstDraws({ renderer, scene, camera, parent: folk });
  let variants = null, // the crowd's looks, once it stands
    dogsReady = !owners.length,
    clock = 0,
    frame = 0,
    dark = false,
    about = 1, // of the people, by the level of quality
    fineness = 1;
  folk.name = 'Street life';
  group.add(folk);

  const crowd = createStreetPeople({
    uniforms,
    pool,
    looks: wardrobeOf({ city, season, quarter, ages, umbrellas }),
    characters,
    city,
    kinds,
    nearHeads: heads ? { count: heads, within: headDistance, prepare: first.compiled } : null,
    warmHerds: async mesh => {
      await first.draw(mesh);
      dogsReady = true;
    },
    scene: folk,
    camera,
    renderer,
    groundAt: heightAt,
    spaceKit: createSpaces({ id: 'town', ground: heightAt }),
    getTime: () => clock,
    getFrame: () => frame,
    getLightDir: () => toSun,
    updaterOptions: {
      ...(getWind && { getWind }),
      ...(getRain && { getRain }),
      getCastWithin: () => casts * fineness,
      getCrowdQuality: () => about,
      getDetailScale: () => fineness,
      getAwayShare: () => (dark ? away : 0),
      isClockTurned: () => frame < 3,
      getVisitorSeen: isMet,
      getDepthFirst: () => false,
    },
  });
  const places = plan?.nodes ?? [walkers.middle],
    middle = places.reduce((sum, { x, z }) => [sum[0] + x / places.length, sum[1] + z / places.length], [0, 0]);
  const shares = typeof people === 'string' ? { [people]: 1 } : people,
    kindOf = drawnBy(shares, createHash(seed));
  const told = { tones: TODAY_TONES, x: middle[0], z: middle[1], range },
    onTheirWay = new Set(walkers.walkers.flatMap(({ n, friend }) => (friend ? [n, friend.n] : [n])));
  addPeoples(crowd.addCrowd, walkers.figures, kindOf, told, i => !onTheirWay.has(i));
  addPeoples(crowd.addCrowd, riders.figures, kindOf, told);
  crowd.beastsLed('dog', dogs.figures, middle[0], middle[1], range);
  const straying = mulberry32(seed + 8011);
  for (const { kind, spots } of beasts) crowd.beastsAbout(kind, spots, straying, middle[0], middle[1], range);
  // they have been about for a while, and the traffic with them
  function* goneAbout() {
    for (let i = 0; i < WARMED; i++) yield walkers.update(STEP, i * STEP);
  }
  // The body all are drawn as before their own is made is some tenths of a second's work: the crowd stands once a worker has made it.
  async function raise() {
    crowd.batches.orderWalker();
    await Promise.all([crowd.batches.walkerOrdered(), overFrames(goneAbout())]);
    crowd.build();
    variants = crowd.batches.batches.variants;
    // nobody is seen before the card has linked what they are drawn with: linked in the frame that first shows them it holds that one
    await first.compiled(folk).catch(() => {});
    folk.visible = true;
  }
  folk.visible = false;
  raise();
  // Whoever comes near before the camera asks for a body of their own; once all of those stand, the others have theirs made too.
  let areAllWanted = false;
  function wantTheOthers() {
    if (areAllWanted || !folk.visible || crowd.inSight() < 1) return;
    areAllWanted = true;
    for (const variant of variants) if (variant && !variant.lod) crowd.batches.wantLook(variant);
  }

  return {
    folk,
    crowd,
    walkers,
    follow({ crowd: share = 1, detail = 1 }) {
      [about, fineness] = [share, detail];
    },
    raised() {
      if (!variants) return { all: 0, inSight: 0 };
      const first = [folk.visible, dogsReady, crowd.heads?.ready ?? true],
        looks = variants.map(variant => !variant || !!variant.lod),
        share = parts => parts.reduce((sum, part) => sum + Number(part), 0) / parts.length;
      return { all: share([...first, ...looks]), inSight: share([...first, crowd.inSight()]) };
    },
    update(dt, seconds, night) {
      clock = seconds;
      frame++;
      dark = night;
      if (!variants) return false;
      walkers.update(dt, seconds);
      dogs.update(dt, seconds);
      riders.update();
      toSun.copy(sun.position).sub(sun.target.position).normalize();
      crowd.updateCrowds();
      wantTheOthers();
      const headsReady = crowd.heads?.ready ?? true;
      if (first.step() || !headsReady) renderer.shadowMap.needsUpdate = true;
      return folk.visible && dogsReady && headsReady && variants.every(variant => !variant || variant.lod);
    },
  };
}
