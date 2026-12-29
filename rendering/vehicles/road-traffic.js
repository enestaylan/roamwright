/**
 * Road convoy rendering and lifecycle controller paired with `createRoadTraffic`: registers convoy travellers
 * into a world's crowd system, lazily raises instanced horses, oxen, carts and wagons when the viewer approaches,
 * warms vehicle shaders before first draw, and updates every convoy member per frame with zero allocations.
 *
 * ```js
 * const traffic = createRoadTrafficRenderer({
 *   ...{ entries: [['lane', 'caravan']], specs: { caravan: { pace: 0.9, members: [['walker', 0, 0.8], ['walker', 2.6, 1.9]] } } },
 *   ...{ roads: [{ id: 'lane', pts: [[-140, 0], [140, 0]] }], ground: groundAt, group: worldGroup, camera, random: mulberry32(7) },
 *   addCrowd: list => ({ list }), // `createCrowdLifecycle`'s in a page
 * });
 * traffic.tick(dt); // each frame
 * ```
 *
 * @level place
 * @need carts, riders and walkers who travel the roads between towns
 * @module
 */

import * as THREE from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { ROAD_TRAFFIC, createRoadTraffic } from '../../motion/towns/road-traffic.js';
import { isInReach } from '../../math/numbers/kept-in-reach.js';

/**
 * Default ox coat colours (sRGB hex) assigned randomly to draught teams pulling carts and wagons.
 */
export const DEFAULT_TRAFFIC_OXEN = Object.freeze([0x8a6a4a, 0x6a5040, 0xb0a090, 0x5a4232, 0x9a8a70]);

const BEASTS_MOST = 16; // the beasts of one vehicle, for a number of its own for each

/**
 * Builds a road-traffic convoy renderer and per-frame updater for one land or space.
 *
 * Each entry `[roadId, convoyKind]` places a convoy from `specs[convoyKind]` along `roads`, registers its walkers and
 * riders with `addCrowd`, and lazily invokes `loadAssets()` once the camera comes within `raise` metres of any convoy.
 * Vehicle groups are warmed through `warmShaders` on the first frame one is seen; each has as many oxen as its yoke or shafts ask for.
 *
 * @param {object} options
 * @param {Array<[string, string]>} options.entries Pairs `[roadId, convoyKind]` to populate on the land's roads.
 * @param {Record<string, { pace: number, body?: string, members: Array<[string, number, number]> }>} options.specs Convoy templates keyed by `convoyKind`: each member is `'walker'`, `'rider'` or a kind of vehicle (`'oxCart'`, `'oxWagon'`, a world's own), the metres it goes before the convoy's mark, and those to the side.
 * @param {Array<{ id: string, pts: Array<[number, number]> }>} options.roads Road polylines with ids matching `entries`.
 * @param {(x: number, z: number) => number} options.ground Surface elevation sampler in metres.
 * @param {THREE.Group} options.group Parent group receiving the lazily raised convoy mounts, herd and vehicles group.
 * @param {THREE.Camera} options.camera Viewer camera whose position controls lazy raise and draw distance.
 * @param {(people: object[], told: import('../people/crowd-lifecycle.js').CrowdTold) => object} options.addCrowd Crowd registration callback that converts traveller specs into live crowd figures in place.
 * @param {() => Promise<{ makeHerd?: Function, makeMounts?: Function, orderBeasts?: Function, makeVehicles?: Function }> | { makeHerd?: Function, makeMounts?: Function, orderBeasts?: Function, makeVehicles?: Function }} [options.loadAssets=() => ({})] Lazy loader returning the beast and vehicle instancing builders; a vehicle or beast with no builder is not drawn.
 * @param {string} [options.spaceId='world'] Space identifier forwarded to `addCrowd`.
 * @param {() => number} [options.random] Repeatable PRNG stream for convoy spacing, traveller variation and coat picks.
 * @param {number[]} [options.tones] Garment palette (sRGB hex) forwarded to `addCrowd`.
 * @param {((crowd: object, bodyId: string) => void) | null} [options.nameBody=null] Optional nameplate binder for convoys whose spec sets `body`.
 * @param {(rank: number) => boolean} [options.isTravelling] Daily schedule predicate receiving convoy `rank` in `[0, 1)`.
 * @param {(x: number, y: number, z: number, radius: number, shadow: boolean, exact: boolean) => boolean} [options.inView] Frustum/visibility test for individual convoy members.
 * @param {(group: THREE.Group) => Promise<void>} [options.warmShaders] Async shader warm-up hook called before vehicle meshes enter the scene.
 * @param {Array<number | THREE.Color>} [options.oxCoats=DEFAULT_TRAFFIC_OXEN] Draught ox coat colours.
 * @param {number} [options.drawn=ROAD_TRAFFIC.drawn] Distance in metres from `camera` within which beasts and vehicles draw.
 * @param {number} [options.raise=ROAD_TRAFFIC.raise] Distance in metres from `camera` that triggers `loadAssets()`.
 * @param {number} [options.minSpan=30] Minimum usable road length (after trimming both ends) in metres.
 * @param {object} [options.trafficOptions] Optional parameters forwarded to `createRoadTraffic`.
 * @returns {{ tick: (dt: number) => void, convoys: object[], dispose: () => void } | null}
 */
export function createRoadTrafficRenderer({
  entries,
  specs,
  roads,
  ground,
  group,
  camera,
  addCrowd,
  loadAssets = () => ({}),
  spaceId = 'world',
  random = mulberry32(61),
  tones = [0x8a6a48, 0x6a5a44, 0x7a6a4a],
  nameBody = null,
  isTravelling = () => true,
  inView = () => true,
  warmShaders = () => Promise.resolve(),
  oxCoats = DEFAULT_TRAFFIC_OXEN,
  drawn: drawnRange = ROAD_TRAFFIC.drawn,
  raise: raiseRange = ROAD_TRAFFIC.raise,
  minSpan = 30,
  trafficOptions = {},
}) {
  if (!entries?.length) return null;

  const { road: roadOf, setOut, traveller: travellerOf, placeOn, goOn } = createRoadTraffic(trafficOptions),
    trim = trafficOptions.trim ?? ROAD_TRAFFIC.trim,
    raiseSq = raiseRange * raiseRange,
    coats = oxCoats.map(c => (c && c.isColor ? c : new THREE.Color(c))),
    byId = new Map(),
    onRoad = new Map(), // convoys per road so each sets out spaced along it
    convoys = [],
    folk = [], // travellers of every unnamed convoy share one crowd
    named = [], // each convoy with a spec `body` gets its own crowd for its nameplate
    counts = new Map(); // how many there are of each kind of vehicle
  let riders = 0;

  for (let i = 0; i < entries.length; i++) {
    const id = entries[i][0];
    onRoad.set(id, (onRoad.get(id) ?? 0) + 1);
  }
  const placed = new Map();
  for (let i = 0; i < entries.length; i++) {
    const [id, kind] = entries[i],
      entry = roads.find(q => q.id === id),
      k = placed.get(id) ?? 0;
    placed.set(id, k + 1);
    if (!entry) continue;
    if (!byId.has(id)) byId.set(id, roadOf(entry.pts, ground));
    const road = byId.get(id),
      spec = specs[kind],
      span = road.way.length - 2 * trim;
    if (!spec || span < minSpan) continue;
    const convoy = setOut(road, spec.pace, { order: k, count: onRoad.get(id), random });
    convoy.spec = spec;
    convoy.members = [];
    let front = -Infinity,
      back = Infinity;
    for (let j = 0; j < spec.members.length; j++) {
      const ahead = spec.members[j][1];
      if (ahead > front) front = ahead;
      if (ahead < back) back = ahead;
    }
    convoy.front = front;
    convoy.back = back;
    const people = spec.body ? [] : folk;
    if (spec.body) named.push({ people, body: spec.body });
    for (let j = 0; j < spec.members.length; j++) {
      const [what, ahead, side] = spec.members[j],
        member = { what, ahead, side, figure: null, people, at: 0, coat: (random() * 97) | 0, tint: coats[(random() * coats.length) | 0] };
      convoy.members.push(member);
      if (what === 'walker' || what === 'rider') {
        member.at = people.length;
        people.push((member.figure = travellerOf(what, spec.pace, random)));
        if (what === 'rider') riders++;
      } else counts.set(what, (counts.get(what) ?? 0) + 1);
    }
    convoys.push(convoy);
  }
  if (!convoys.length) return null;

  if (folk.length) addCrowd(folk, { tones, x: 0, z: 0, range: Infinity, kind: 'plain', space: spaceId });
  for (let i = 0; i < named.length; i++) {
    const crowd = addCrowd(named[i].people, { tones, x: 0, z: 0, range: Infinity, kind: 'plain', space: spaceId });
    if (nameBody) nameBody(crowd, named[i].body);
  }
  // Each crowd replaced its traveller entries with live crowd figures: keep direct references.
  for (let i = 0; i < convoys.length; i++) {
    const members = convoys[i].members;
    for (let j = 0; j < members.length; j++) if (members[j].figure) members[j].figure = members[j].people[members[j].at];
  }
  const everyone = folk.concat(...named.map(n => n.people));

  let drawn = null,
    asked = false,
    disposed = false,
    clock = 0; // seconds the convoys have been drawn, by which their beasts go from pose to pose

  const raise = async () => {
    const { makeHerd, makeMounts, orderBeasts, makeVehicles } = await loadAssets();
    if (disposed) return;
    const beasts = orderBeasts ? orderBeasts() : null,
      convoy = new THREE.Group(),
      vehicles = new THREE.Group(),
      trains = new Map(); // what draws each kind; without a builder of its own a world has none, and its people still walk
    let oxen = 0;
    if (makeVehicles)
      for (const [kind, count] of counts) {
        const train = makeVehicles(vehicles, count, kind, random);
        trains.set(kind, train);
        oxen += count * train.beasts.length;
      }
    await beasts;
    if (disposed) return;
    let preparing;
    drawn = {
      convoy,
      mounts: riders && makeMounts ? makeMounts(convoy, riders, 0) : null,
      herd: oxen && makeHerd ? makeHerd(convoy, oxen) : null,
      trains,
      trainList: [...trains.values()],
      vehiclesReady: false,
      prepareVehicles() {
        // A passing rider can raise the convoy while every cart is outside the view.
        preparing ??= warmShaders(vehicles).then(() => {
          if (disposed) return;
          convoy.add(vehicles);
          drawn.vehiclesReady = true;
        });
      },
    };
    group.add(convoy);
    // A rider is drawn from the frame there is a horse under them (`out: -1` lets the crowd show them at once).
    for (let i = 0; i < everyone.length; i++) {
      const figure = everyone[i];
      if (figure.mounted) {
        figure.home = undefined;
        figure.out = -1;
      }
    }
    everyone.length = 0; // release the setup-only traveller list once riders are revealed
  };

  // The way of the vehicle being drawn, as its place so many metres before its own middle.
  let going = null,
    driven = null;
  const ahead = metres => placeOn(going, driven.ahead + metres, driven.side);

  function drawVehicle(convoy, member, id) {
    if (!drawn.vehiclesReady) {
      drawn.prepareVehicles();
      return;
    }
    const train = drawn.trains.get(member.what);
    if (!train) return;
    going = convoy;
    driven = member;
    train.follow(ahead, convoy.travel);
    for (let i = 0; i < train.beasts.length; i++) {
      const { x, z } = train.beasts[i],
        ox = placeOn(convoy, member.ahead + z, member.side + x);
      drawn.herd?.beast(ox.x, ox.y, ox.z, ox.yaw, convoy.v, convoy.travel + x * 0.5, member.tint, 1, true, id * BEASTS_MOST + i);
    }
  }

  function moveMembers(convoy, convoyIndex) {
    const show = drawn && convoy.near,
      members = convoy.members;
    for (let i = 0; i < members.length; i++) {
      const member = members[i],
        id = convoyIndex * 1000 + i,
        place = placeOn(convoy, member.ahead, member.side),
        seen = show && inView(place.x, place.y + 1, place.z, 3.4, false, true);
      if (member.figure) {
        const figure = member.figure;
        figure.ax = place.x;
        figure.az = place.z;
        figure.yaw = place.yaw;
        figure.speed = convoy.v; // walking at the convoy's pace, or standing (0)
        figure.travel = convoy.travel + figure.ph;
        if (member.what === 'rider' && seen)
          drawn.mounts?.horse(
            place.x,
            place.y,
            place.z,
            place.yaw,
            convoy.v,
            convoy.travel + figure.ph,
            member.coat,
            figure.s,
            0,
            true,
            id,
          );
      } else if (seen) drawVehicle(convoy, member, id);
    }
  }

  function tick(dt) {
    if (disposed) return;
    const cx = camera.position.x,
      cz = camera.position.z;
    if (drawn) {
      clock += dt;
      drawn.mounts?.begin(clock);
      drawn.herd?.begin(clock);
      for (let i = 0; i < drawn.trainList.length; i++) drawn.trainList[i].begin();
    }
    for (let i = 0; i < convoys.length; i++) {
      const convoy = convoys[i],
        head = placeOn(convoy, 0, 0),
        squared = (head.x - cx) ** 2 + (head.z - cz) ** 2;
      if (!asked && squared < raiseSq) {
        asked = true;
        raise();
      }
      convoy.near = isInReach(convoy.near, Math.sqrt(squared), drawnRange);
      goOn(convoy, dt, convoys, isTravelling(convoy.rank));
      moveMembers(convoy, i);
    }
    if (drawn) {
      drawn.mounts?.end();
      drawn.herd?.end();
      for (let i = 0; i < drawn.trainList.length; i++) drawn.trainList[i].end();
    }
  }

  function dispose() {
    disposed = true;
    if (drawn?.convoy) group.remove(drawn.convoy);
    drawn = null;
    everyone.length = 0;
    convoys.length = 0;
  }

  return { tick, convoys, dispose };
}
