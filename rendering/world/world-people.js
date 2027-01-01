/**
 * The people of a small world in one call: who is about, some told one by one (`planPeople`) and as many more as are asked for
 * (`planRoadWalkers`), drawn and moved by the engine's crowds, their bodies made by workers so that the page goes on meanwhile.
 *
 * ```js
 * const people = standWorldPeople({ parent: worldGroup, camera, renderer, spaces, groundAt, roads, homes, count: 20, workers });
 * await people.ready; // their bodies have come from the workers
 * people.update(1 / 60, sky.env.lightDir); // each frame
 * ```
 *
 * @level place
 * @need people about a place, without planning each
 * @module
 */
import * as THREE from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { sstep } from '../../math/numbers/scalar.js';
import { createDogsOnLeads } from '../../motion/towns/dogs-on-leads.js';
import { planPeople } from '../../motion/towns/people-rows.js';
import { planRoadWalkers } from '../../motion/towns/road-walkers.js';
import { inBreaths } from '../../runtime/frames/in-steps.js';
import { createBodyOrders } from '../../runtime/workers/figure-orders.js';
import { walkerAsked } from '../people/crowd-batches.js';
import { crowdRoomLight } from '../people/crowd-room-light.js';
import { createHerdSkins } from '../animals/crowd-herd.js';
import { createCrowdSystem } from '../people/crowd-system.js';

/** The colours people's clothes are dyed in unless a world has its own. */
export const WORLD_CLOTHES = Object.freeze([0x8c4b3a, 0x4c6c7c, 0x7b6b4b, 0xa88b5a, 0x5c5b6c, 0x6b7a52, 0x9a8f7c]);

const NIGHT = { from: 19, late: 23, early: 4.5, until: 7, away: 0.85 }; // hours, and the share that is indoors from late to early
/** The share that has gone in by an hour of the day, 0 to 1. */
function awayAt(hour) {
  const { from, late, early, until, away } = NIGHT;
  return away * Math.max(sstep(from, late, hour), 1 - sstep(early, until, hour));
}
const TURNED = 0.5; // hours in a second, past which the day does not pass but is turned: nobody is then waited for to be out of sight
const LONGEST = 0.25; // seconds a step of theirs is at most: after a stall nobody is thrown forward
const AHEAD = 20; // metres before people are drawn at which they are moved
const BEASTS_SEEN = 90; // metres past the outermost cat or dog
const SEEN_FIRST = { before: 90, about: 25 }; // metres before the camera, and all about it, within which whoever stands is made first
const SEEN_WITHIN = 300, // metres past the outermost of them
  RAINS = 0.12; // how hard it rains, 0 to 1, for nobody to stay sitting in the open

// The middle of so many places, and how far the outermost is from it.
function aboutAll(places) {
  const [xs, zs] = [places.map(({ x }) => x), places.map(({ z }) => z)],
    middle = { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 };
  return { middle, reach: Math.max(...places.map(({ x, z }) => Math.hypot(x - middle.x, z - middle.z))) };
}

/**
 * Sends for the body that all are drawn as from afar, which a world waits for before it opens, ahead of the rest of the workers' work.
 * `standWorldPeople` of the same people takes it up.
 *
 * @param {object | null} workers The pool; nothing is sent without workers.
 * @param {object} [people] The `crowds` and `createCrowds` that `standWorldPeople` will be given, and the `kinds`.
 */
export function sendAheadForPeople(workers, { crowds = {}, createCrowds, kinds } = {}) {
  if (!workers?.pooled() || crowds.orderCrowdLook) return;
  if (createCrowds) createCrowds.sendAhead?.(workers, kinds);
  else createBodyOrders(workers).orderAhead(...walkerAsked(crowds.looks, kinds));
}

const rainsIn = weather => () => weather.rain > RAINS;

/**
 * `standWorldPeople` for a page that is still opening: whoever goes by hours of their own is set out a step at a time, so that what the workers bring meanwhile is heard.
 *
 * @param {object} options As `standWorldPeople` takes them.
 * @param {(given: object) => Generator<unknown, object[]>} [options.moversInSteps] What `movers` gives, a step at a time (`createPlaceLife` has both); without it `movers` is asked at once.
 * @param {() => Promise<unknown>} options.breathe Waited for between two steps (`createBreather`).
 * @returns {Promise<ReturnType<typeof standWorldPeople>>}
 */
export async function layWorldPeople({ moversInSteps, breathe, ...options }) {
  if (!moversInSteps) return standWorldPeople(options);
  const { groundAt, spaces, seed = 0, clearAt, free = null } = options,
    weather = { rain: 0 },
    movers = await inBreaths(moversInSteps({ groundAt, spaces, seed, clearAt, free, isRaining: rainsIn(weather) }), breathe);
  return standWorldPeople({ ...options, weather, movers: () => movers });
}

/**
 * @param {object} options
 * @param {import('three').Object3D} options.parent What they stand in.
 * @param {import('three').PerspectiveCamera} options.camera
 * @param {import('three').WebGLRenderer} options.renderer
 * @param {object} options.spaces A `createSpaces`: nobody walks through what is solid in it.
 * @param {(x: number, z: number) => number} options.groundAt
 * @param {object[]} [options.list=[]] People told one by one: rows of `PERSON_FIELDS`.
 * @param {number} [options.count] How many more, planned along the roads: 20, or none beside a list, unless given.
 * @param {{ line: number[][], width?: number }[]} [options.roads=[]] What they walk along.
 * @param {{ x: number, z: number, d: number, rot: number }[]} [options.homes=[]] Houses (`planHomes`) whose doors some go in at.
 * @param {(x: number, z: number) => boolean} [options.clearAt] Whether one may stand there.
 * @param {number[]} [options.clothes=WORLD_CLOTHES] Colours of their clothes.
 * @param {string} [options.kind='city'] What people they are, where a row does not say: one of `PEOPLES`, or of the world's own.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] The world's own list of kinds, where a page has more than one world.
 * @param {number} [options.seed=0] Decides what is left to chance; the world's own unless given.
 * @param {object | null} [options.workers=null] A pool (`createWorldWorkers`) that makes their bodies; else the page does.
 * @param {object} [options.crowds] More for `createCrowdSystem`: looks, skins, hair, materials ...
 * @param {() => object | null} [options.indoors] The buildings of `standWorldPremises`. Movers with `visibleFrom(eye, home, furnished)` use the occupied plan and the readiness of its rooms.
 * @param {() => ?{ x: number, y: number, z: number }} [options.flyer] Where the visitor flies as a bird, at whom those near look up; null while they do not.
 * @param {(options: object) => object} [options.createCrowds=createCrowdSystem] Another maker of crowds: `dressedPeople` (dressed-people.js), for people in clothes
 *   of the world's own. It is told all that `createCrowdSystem` is, and `workers`.
 * @param {?ReturnType<typeof import('../../motion/towns/kept-free.js').keepFree>} [options.free=null] A place kept free for a while, as a world's opening view gives it: who is planned along a road over it comes when that is over, and `movers` is given it.
 * @param {(given: { groundAt: (x: number, z: number) => number, spaces: object, seed: number, clearAt?: Function, free?: object, isRaining: () => boolean }) => { figures: object[], owners?: number[], dog?: string, middle: { x: number, z: number }, reach: number, without?: string[], seen?: number, update: (dt: number, hour: number) => void }[]} [options.movers]
 *   Gives people who go by their own hours, moved by whoever made them and drawn to `seen` metres past where they are: `createPlacePeople` (motion/towns/place-people.js). The `owners` among them, by number, have each a dog on a lead, of the kind `dog` (`'dog'`). Looks named in `without` nobody among them has by chance.
 * @param {{ rain: number }} [options.weather] How hard it rains, 0 to 1, where others ask it as well; `update` tells it.
 * @param {(given: object) => Generator<unknown, object[]>} [options.moversInSteps] What `movers` gives, a step at a time, for a page that is still opening (`layWorldPeople`, which `createWorld` calls); `createPlaceLife` gives both.
 * @param {() => boolean} [options.isOpening] Whether the page is not shown yet: until it is, only the bodies of those in its first view are made.
 * @param {(own: { people: object[], crowds: object }) => void} [options.bring] Brings in who else is drawn with them, beasts for one (`bringHerds`), before the crowds
 *   are raised: who comes later is not drawn.
 * @param {(given: { groundAt: (x: number, z: number) => number, seed: number }) => { kind: string, places: object[], size?: number, coat?: number }[]} [options.beasts] Gives the
 *   cats and dogs of the place, each with places of its own (`restingBeast`, motion/herds/crowd-beasts.js): asleep on a lawn, on a wall, or going from one to the next. A worker of the world's
 *   own that does `'herd poses'` (`herdWork`, rendering/animals/animal-herd-cast.js) makes them; else the page does.
 * @returns {{ elapsed: number, people: object[], movers: object[], crowds: object, ready: Promise<void>, whole: Promise<void>, update: (seconds: number, lightDir: object, hour?: number, wind?: object) => void, follow: (level: {
 *   crowd: number, detail: number }) => void, raised: () => { all: number, inSight: number } }} `raised`, how much of them stands, for the title of the world; `ready` is kept once they stand, those near only as their own
 *   bodies come from the workers, the nearest first, and `whole` once all have: until `ready` `update` does nothing; by its hour of the day most of
 *   those along the roads go in at night, and those of the list stay. `follow` takes a level of
 *   `createWorldQuality`: the share of the people shown, and how far out they keep their detail.
 * @throws {TypeError} In one line, where people are to walk and there is no road.
 */
export function standWorldPeople({
  parent,
  camera,
  renderer,
  spaces,
  groundAt,
  list = [],
  movers,
  beasts,
  count = list.length || movers ? 0 : 20,
  roads = [],
  homes = [],
  clearAt,
  clothes = WORLD_CLOTHES,
  kind = 'city',
  kinds,
  seed = 0,
  workers = null,
  crowds: more = {},
  flyer = () => null,
  indoors = () => null,
  free = null,
  createCrowds = createCrowdSystem,
  bring,
  weather = { rain: 0 },
  isOpening = () => false,
}) {
  const doors = homes.map(({ x, z, d, rot }) => ({
      x: x + (Math.sin(rot) * d) / 2,
      z: z + (Math.cos(rot) * d) / 2,
      yaw: rot + Math.PI,
    })),
    walkers = planRoadWalkers({ count, roads, random: mulberry32(seed * 13 + 5), doors, clearAt }),
    own = planPeople({ rows: list, random: mulberry32(seed * 17 + 3), clothes, looks: more.looks ?? createCrowds.looks, kind, kinds }),
    moved = movers?.({ groundAt, spaces, seed, clearAt, free, isRaining: rainsIn(weather) }) ?? [],
    roomLight = moved.some(({ inRooms }) => inRooms) ? crowdRoomLight() : null, // nobody else's shaders know of it
    crowds = createCrowds({
      scene: parent,
      camera,
      renderer,
      groundAt,
      spaceKit: spaces,
      workers,
      ...(workers?.pooled() && { orderCrowdLook: createBodyOrders(workers).orderCrowdLook }),
      ...(roomLight && { roomLight }),
      // (some tenths of a second's work for each kind of beast)
      ...((beasts || moved.some(({ owners }) => owners?.length)) &&
        workers?.pooled() && { herdSkins: createHerdSkins({ run: (job, input) => workers.run(job, input) }) }),
      ...more,
      ...{ kinds: own.kinds, isOpening },
    });
  for (const { figures, middle, reach, inRooms, visibleFrom, seen = SEEN_WITHIN, without, ball } of moved) {
    if (inRooms) for (const figure of figures) figure.inRoom = true;
    const crowd = crowds.addCrowd(figures, { tones: clothes, x: middle.x, z: middle.z, range: reach + seen, kind, without });
    if (visibleFrom) crowd.visibleFrom = visibleFrom;
    if (ball) ball.shown = () => crowd.near; // game pieces follow the same distance and doorway as their players
  }
  const led = new Map(
    moved
      .filter(({ owners }) => owners?.length)
      .map(mover => {
        const { figures, owners, middle, reach, dog = 'dog' } = mover,
          dogs = createDogsOnLeads({ people: figures, owners });
        crowds.beastsLed(dog, dogs.figures, middle.x, middle.z, reach + BEASTS_SEEN);
        return [mover, dogs];
      }),
  );
  const beastsHere = beasts?.({ groundAt, seed }) ?? [];
  if (beastsHere.length) {
    const spots = beastsHere.flatMap(({ places }) => places),
      { middle, reach } = aboutAll(spots);
    crowds.beastsAtRest(beastsHere, mulberry32(seed * 19 + 11), middle.x, middle.z, reach + BEASTS_SEEN);
  }
  // whose way along a road leads over what is kept free is at home until it is over, and then comes out of sight of the visitor (crowd-update.js)
  let heldBack = walkers
    .filter(({ ax, az, bx, bz }) =>
      free?.meets([
        [ax, az],
        [bx, bz],
      ]),
    )
    .map(walker => [walker, walker.home]);
  for (const [walker] of heldBack) walker.home = -1;
  let blown = null,
    passed = 0,
    frame = 0,
    light = null,
    away = 0,
    hourWas = null,
    isTurned = false,
    everyoneCame;
  const whole = new Promise(resolve => (everyoneCame = resolve));
  for (const { list: person, x, z, reach, kind: theirs, uniform, clothes: dyes } of own.people)
    crowds.addCrowd(person, { tones: dyes, x, z, range: reach + SEEN_WITHIN, kind: theirs, uniform });
  if (walkers.length) {
    let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const { ax, az, bx, bz } of walkers) {
      [x0, x1] = [Math.min(x0, ax, bx), Math.max(x1, ax, bx)];
      [z0, z1] = [Math.min(z0, az, bz), Math.max(z1, az, bz)];
    }
    crowds.addCrowd(walkers, {
      tones: clothes,
      x: (x0 + x1) / 2,
      z: (z0 + z1) / 2,
      range: Math.hypot(x1 - x0, z1 - z0) / 2 + SEEN_WITHIN,
      kind,
    });
  }
  let share = 1,
    detail = 1,
    stand = false;
  const updater = crowds.createUpdater({
    getTime: () => passed,
    getWind: () => blown,
    getRain: () => weather.rain,
    getFrame: () => frame,
    getLightDir: () => light,
    getCrowdQuality: () => share,
    getDetailScale: () => detail,
    getStandIns: () => false, // nobody is seen changing into who they are
    getAwayShare: () => away,
    isClockTurned: () => isTurned,
    getVisitorSeen: flyer,
    isGateOpen(crowd) {
      if (!crowd.visibleFrom) return true;
      const houses = indoors();
      return crowd.visibleFrom(camera.position, houses?.home(), houses?.furnished);
    },
  });
  const everybody = () => [...own.people.flatMap(person => person.list), ...walkers, ...moved.flatMap(({ figures }) => figures)];
  /** How far off the nearest is who wears each look, metres squared, and which looks somebody has on who stands before the camera. */
  function nearestBy(lens) {
    lens.updateMatrixWorld();
    const { position: eye } = lens,
      away = new Map(),
      seen = new Set(),
      body = new THREE.Sphere(new THREE.Vector3(), 2),
      view = new THREE.Frustum().setFromProjectionMatrix(
        new THREE.Matrix4().multiplyMatrices(lens.projectionMatrix, new THREE.Matrix4().copy(lens.matrixWorld).invert()),
      );
    for (const { look, x, z, ax = x, az = z, y, inRoom } of everybody()) {
      const far = (ax - eye.x) ** 2 + (az - eye.z) ** 2;
      away.set(look, Math.min(away.get(look) ?? Infinity, far));
      body.center.set(ax, (y ?? groundAt(ax, az)) + 1, az);
      if (inRoom) continue;
      if (far < SEEN_FIRST.about ** 2 || (far < SEEN_FIRST.before ** 2 && view.intersectsSphere(body))) seen.add(look);
    }
    return { awayOf: ({ i }) => away.get(i) ?? Infinity, isSeen: ({ i }) => seen.has(i) };
  }
  let later = []; // the looks nobody in the first view wears: asked for once those have come and the page is open, which waits for much else
  function askFor(variants, awayOf) {
    for (const variant of variants.toSorted((a, b) => awayOf(a) - awayOf(b))) crowds.batches.wantLook(variant, awayOf(variant));
  }
  /** The body all are drawn as from afar comes first, and the world opens with it; then each one's own, those in view first and the nearest of them. */
  async function raise() {
    const { batches } = crowds;
    batches.orderWalker();
    await batches.walkerOrdered();
    crowds.build();
    const worn = batches.batches.variants.filter(variant => variant?.size);
    if (workers?.pooled()) {
      const { awayOf, isSeen } = nearestBy(camera);
      askFor(worn.filter(isSeen), awayOf);
      later = worn.filter(variant => !isSeen(variant));
      batches.raiseWantedLook(); // sends for them: they are raised one a frame, as they come
    } else {
      worn.forEach(variant => batches.wantLook(variant));
      await batches.raiseWantedLooks(); // the page makes them, before it opens
    }
    stand = true;
  }
  /** How much of `all` have a body of their own, and how much of whoever is near before the camera, 0 to 1. */
  function raised() {
    if (!stand || !frame) return { all: 0, inSight: 0 };
    const worn = crowds.batches.batches.variants.filter(variant => variant?.size),
      own = worn.filter(({ lod }) => lod).length;
    return { all: worn.length ? own / worn.length : 1, inSight: crowds.inSight?.() ?? 1 };
  }
  bring?.({ people: everybody(), crowds });
  return {
    raised,
    /** Seconds on the pose clock, including time spent out of sight of the crowd. */
    get elapsed() {
      return passed;
    },
    people: everybody(),
    movers: moved,
    crowds,
    ready: raise(),
    whole,
    /** Tells how bright the lamps of the rooms burn, for those of the movers who are `inRooms`. */
    lightRooms(colour) {
      roomLight?.value.copy(colour);
    },
    follow(level) {
      ({ crowd: share, detail } = level);
    },
    update(seconds, lightDir, hour = 12, wind = null, rain = 0) {
      if (!stand) return;
      if (heldBack.length && !free.isKept()) {
        for (const [walker, home] of heldBack) walker.home = home;
        heldBack = [];
      }
      passed += seconds;
      frame++;
      light = lightDir;
      blown = wind;
      weather.rain = rain;
      away = awayAt(hour);
      const gone = Math.abs(hour - (hourWas ?? hour));
      isTurned = Math.min(gone, 24 - gone) > TURNED * seconds;
      hourWas = hour;
      // (nobody is moved where nobody is drawn; once one comes near, they are as the hour has them)
      for (const mover of moved)
        if (
          Math.hypot(mover.middle.x - camera.position.x, mover.middle.z - camera.position.z) <
          mover.reach + (mover.seen ?? SEEN_WITHIN) + AHEAD
        ) {
          mover.update(Math.min(seconds, LONGEST), hour, camera.position);
          led.get(mover)?.update(Math.min(seconds, LONGEST), passed);
        }
      updater.updateCrowds();
      if (crowds.batches.looksWanted?.() || (later.length && isOpening())) return;
      if (later.length) askFor(later.splice(0), nearestBy(camera).awayOf);
      else if (everyoneCame) everyoneCame = everyoneCame();
    },
  };
}
