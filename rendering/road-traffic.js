/**
 * Road convoy rendering and lifecycle controller paired with `createRoadTraffic`: registers convoy travellers
 * into a world's crowd system, lazily raises instanced horses, oxen, carts and wagons when the viewer approaches,
 * warms vehicle shaders before first draw, and updates every convoy member per frame with zero allocations.
 * @module
 */

import * as THREE from 'three';
import { mulberry32 } from '../math/random.js';
import { ROAD_TRAFFIC, createRoadTraffic } from '../motion/road-traffic.js';

/**
 * Default ox coat colours (sRGB hex) assigned randomly to draught teams pulling carts and wagons.
 */
export const DEFAULT_TRAFFIC_OXEN = Object.freeze([0x8a6a4a, 0x6a5040, 0xb0a090, 0x5a4232, 0x9a8a70]);

/**
 * Number of draught oxen harnessed to each vehicle kind.
 */
export const OXEN_DRAWING = Object.freeze({ cart: 1, wagon: 2 });

/**
 * Builds a road-traffic convoy renderer and per-frame updater for one land or space.
 *
 * Each entry `[roadId, convoyKind]` places a convoy from `specs[convoyKind]` along `roads`, registers its walkers and
 * riders with `addCrowd`, and lazily invokes `loadAssets()` once the camera comes within `raise` metres of any convoy.
 * Vehicle groups are warmed through `warmShaders` on the first frame a cart or wagon is seen.
 *
 * @param {object} options
 * @param {Array<[string, string]>} options.entries Pairs `[roadId, convoyKind]` to populate on the land's roads.
 * @param {Record<string, { pace: number, body?: string, members: Array<[string, number, number]> }>} options.specs Convoy templates keyed by `convoyKind`.
 * @param {Array<{ id: string, pts: Array<[number, number]> }>} options.roads Road polylines with ids matching `entries`.
 * @param {(x: number, z: number) => number} options.ground Surface elevation sampler in metres.
 * @param {THREE.Group} options.group Parent group receiving the lazily raised convoy mounts, herd and vehicles group.
 * @param {THREE.Camera} options.camera Viewer camera whose position controls lazy raise and draw distance.
 * @param {(people: object[], tones: number[], cx: number, cz: number, near: number, kind: string, beasts: unknown, spaceId: string) => object} options.addCrowd Crowd registration callback that converts traveller specs into live crowd figures in place.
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
    team = ROAD_TRAFFIC.team,
    shafts = ROAD_TRAFFIC.shafts,
    drawnSq = drawnRange * drawnRange,
    raiseSq = raiseRange * raiseRange,
    oxen = oxCoats.map(c => (c && c.isColor ? c : new THREE.Color(c))),
    byId = new Map(),
    onRoad = new Map(), // convoys per road so each sets out spaced along it
    convoys = [],
    folk = [], // travellers of every unnamed convoy share one crowd
    named = [], // each convoy with a spec `body` gets its own crowd for its nameplate
    counts = { cart: 0, wagon: 0, rider: 0, walker: 0, ox: 0 };

  for (let i = 0; i < entries.length; i++) {
    const id = entries[i][0];
    onRoad.set(id, (onRoad.get(id) ?? 0) + 1);
  }
  const placed = new Map();
  for (let i = 0; i < entries.length; i++) {
    const [id, kind] = entries[i],
      r = roads.find(q => q.id === id),
      k = placed.get(id) ?? 0;
    placed.set(id, k + 1);
    if (!r) continue;
    if (!byId.has(id)) byId.set(id, roadOf(r.pts, ground));
    const road = byId.get(id),
      spec = specs[kind],
      span = road.way.length - 2 * trim;
    if (!spec || span < minSpan) continue;
    const c = setOut(road, spec.pace, { order: k, count: onRoad.get(id), random });
    c.spec = spec;
    c.members = [];
    let front = -Infinity,
      back = Infinity;
    for (let j = 0; j < spec.members.length; j++) {
      const ahead = spec.members[j][1];
      if (ahead > front) front = ahead;
      if (ahead < back) back = ahead;
    }
    c.front = front;
    c.back = back;
    const people = spec.body ? [] : folk;
    if (spec.body) named.push({ people, body: spec.body });
    for (let j = 0; j < spec.members.length; j++) {
      const [what, ahead, side] = spec.members[j],
        m = { what, ahead, side, figure: null, people, at: 0, coat: (random() * 97) | 0, tint: oxen[(random() * oxen.length) | 0] };
      c.members.push(m);
      if (what === 'walker' || what === 'rider') {
        m.at = people.length;
        people.push((m.figure = travellerOf(what, spec.pace, random)));
      }
      counts[what] = (counts[what] ?? 0) + 1;
      counts.ox += OXEN_DRAWING[what] ?? 0;
    }
    convoys.push(c);
  }
  if (!convoys.length) return null;

  if (folk.length) addCrowd(folk, tones, 0, 0, Infinity, 'plain', null, spaceId);
  for (let i = 0; i < named.length; i++) {
    const crowd = addCrowd(named[i].people, tones, 0, 0, Infinity, 'plain', null, spaceId);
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
    disposed = false;

  const raise = async () => {
    const { makeHerd, makeMounts, orderBeasts, makeVehicles } = await loadAssets();
    if (disposed) return;
    const beasts = orderBeasts ? orderBeasts() : null,
      convoy = new THREE.Group(),
      vehicles = new THREE.Group(),
      carts = counts.cart && makeVehicles ? makeVehicles(vehicles, counts.cart, 'cart', random) : null,
      wagons = counts.wagon && makeVehicles ? makeVehicles(vehicles, counts.wagon, 'wagon', random) : null;
    await beasts;
    if (disposed) return;
    let preparing;
    drawn = {
      convoy,
      mounts: counts.rider && makeMounts ? makeMounts(convoy, counts.rider, 0) : null,
      herd: counts.ox && makeHerd ? makeHerd(convoy, counts.ox) : null,
      carts,
      wagons,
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
      const f = everyone[i];
      if (f.mounted) {
        f.home = undefined;
        f.out = -1;
      }
    }
    everyone.length = 0; // release the setup-only traveller list once riders are revealed
  };

  function drawVehicle(c, m, p) {
    if (!drawn.vehiclesReady) {
      drawn.prepareVehicles();
      return;
    }
    const { x, y, z, yaw } = p;
    // a builder a world left out draws nothing of its kind: the people still walk
    if (m.what === 'cart') {
      drawn.carts?.vehicle(x, y, z, yaw, c.travel);
      const ox = placeOn(c, m.ahead + shafts, m.side);
      drawn.herd?.beast(ox.x, ox.y, ox.z, ox.yaw, c.v, c.travel, m.tint, 1);
      return;
    }
    drawn.wagons?.vehicle(x, y, z, yaw, c.travel);
    for (let side = -1; side <= 1; side += 2) {
      const ox = placeOn(c, m.ahead + team.ahead, m.side + team.apart * side);
      drawn.herd?.beast(ox.x, ox.y, ox.z, ox.yaw, c.v, c.travel + side * 0.3, m.tint, 1);
    }
  }

  function moveMembers(c) {
    const show = drawn && c.near,
      members = c.members;
    for (let i = 0; i < members.length; i++) {
      const m = members[i],
        p = placeOn(c, m.ahead, m.side),
        seen = show && inView(p.x, p.y + 1, p.z, 3.4, false, true);
      if (m.figure) {
        const g = m.figure;
        g.ax = p.x;
        g.az = p.z;
        g.yaw = p.yaw;
        g.speed = c.v; // walking at the convoy's pace, or standing (0)
        g.travel = c.travel + g.ph;
        if (m.what === 'rider' && seen) drawn.mounts?.horse(p.x, p.y, p.z, p.yaw, c.v, c.travel + g.ph, m.coat, g.s, 0);
      } else if (seen) drawVehicle(c, m, p);
    }
  }

  function tick(dt) {
    if (disposed) return;
    const cx = camera.position.x,
      cz = camera.position.z;
    if (drawn) {
      drawn.mounts?.begin();
      drawn.herd?.begin();
      drawn.carts?.begin();
      drawn.wagons?.begin();
    }
    for (let i = 0; i < convoys.length; i++) {
      const c = convoys[i],
        head = placeOn(c, 0, 0),
        d2 = (head.x - cx) ** 2 + (head.z - cz) ** 2;
      if (!asked && d2 < raiseSq) {
        asked = true;
        raise();
      }
      c.near = d2 < drawnSq;
      goOn(c, dt, convoys, isTravelling(c.rank));
      moveMembers(c);
    }
    if (drawn) {
      drawn.mounts?.end();
      drawn.herd?.end();
      drawn.carts?.end();
      drawn.wagons?.end();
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
