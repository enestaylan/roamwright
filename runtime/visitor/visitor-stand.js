/**
 * How a visitor is stood somewhere in the world: out of any wall, facing what they came to see, on foot or in flight, at the height the
 * view asks for. Travel, the way back, a search and the first arrival all end here, so that each stands them the same way.
 *
 * ```js
 * const player = { x: 0, y: 1.7, z: 0, yaw: 0, pitch: 0 },
 *   page = { fly: false },
 *   level = { ground: () => 0 };
 * const { face } = createVisitorStand({
 *   page,
 *   body: { at: player, place: (x, z, yaw) => Object.assign(player, { x, z, yaw }), look() {} },
 *   current: () => level,
 *   collide: () => null, // no wall is near
 *   setFly: on => (page.fly = on),
 * });
 * face({ x: 12, z: 40, lookX: 0, lookZ: 0 });
 * ```
 *
 * Worker-safe: imports nothing of Three.js or the DOM.
 * @level world
 * @need setting the visitor down before a place, out of walls and facing it
 * @module
 */
import { placeSetDown } from './place-set-down.js';

/**
 * @param {object} options
 * @param {{ fly: boolean }} options.page The page's own state.
 * @param {{ at: { x: number, y: number, z: number, yaw: number, pitch: number }, place: (x: number, z: number, yaw?: number) => void,
 *   look: () => void }} options.body The visitor: where they are, what stands them at a point on the ground (or over it, in flight), and
 *   what puts the camera at their eyes.
 * @param {() => { ground: (x: number, z: number) => number, water?: boolean, waterLevel?: number }} options.current The space they are in.
 * @param {(x: number, z: number, room: number) => ({ x: number, z: number } | null)} options.collide The point moved clear of a wall
 *   nearer than `room`, or null where none is.
 * @param {(on: boolean) => void} options.setFly Has them fly or walk.
 * @param {number} [options.eye=1.7] The eye's height on foot, metres.
 * @param {number} [options.arrivalHeight=0] How far over that a flyer is set down, where nothing else is said.
 * @param {number} [options.room=0.7] Metres kept from a wall.
 * @param {(place: object, space: object, down: object, view: { flying: boolean }) => (object | null)} [options.frame] Seeks a better view of
 *   a place than the plain rule: `{ changed, x, y, z, yaw, pitch, flying, marker: { x, z } }`, or null.
 * @returns {{ stand: Function, face: Function, spotOf: Function, eyeAt: Function }}
 *   - `stand({ x, z, yaw, y, pitch, fly })`: at a spot, as it says. `y` is the eye's own height, `fly` left out keeps how they go.
 *   - `face({ x, z, lookX, lookZ, up })`: clear of walls and turned to a point. `up`, for a flyer: metres higher, looking down at the point;
 *     or `{ y, pitch }`, the eye's own.
 *   - `spotOf(space, place, { flying, clear })`: where they stand before a place `off` from a space's origin, for `stand`; with `lookX`,
 *     `lookZ` where `frame` chose it. The place may say where to stand (`arrive`, from the origin), how high it is (`h`), whether one
 *     stands in it (`kind: 'district'`) and whether one comes flying (`fly`).
 *   - `eyeAt(space, x, z, { fly, up })`: where the eyes will be there, for whoever makes the view ready first.
 */
export function createVisitorStand({ page, body, current, collide, setFly, eye = 1.7, arrivalHeight = 0, room = 0.7, frame = () => null }) {
  const { at, place, look } = body;
  const surface = (space, x, z) => Math.max(space.ground(x, z), space.water ? space.waterLevel : -Infinity);

  function stand({ x, z, yaw, y, pitch, fly }) {
    if (fly !== undefined && fly !== page.fly) setFly(fly);
    place(x, z, yaw);
    if (Number.isFinite(y)) at.y = y;
    if (Number.isFinite(pitch)) at.pitch = pitch;
    look();
  }

  function face({ x, z, lookX, lookZ, up }) {
    const clear = collide(x, z, room);
    if (clear) ({ x, z } = clear);
    place(x, z, Math.atan2(-(lookX - x), -(lookZ - z)));
    if (up && typeof up === 'object') {
      if (page.fly && Number.isFinite(up.y)) at.y = Math.max(surface(current(), x, z) + eye, up.y);
      if (Number.isFinite(up.pitch)) at.pitch = up.pitch;
    } else if (up && page.fly) {
      at.y += up;
      at.pitch = -Math.atan2(up * 0.8, Math.hypot(lookX - x, lookZ - z)); // the place a little over the middle of the view
    }
  }

  function spotOf(space, target, { flying = false, clear = false } = {}) {
    const { origin, spawn, flyable } = space,
      from = ([x, z]) => ({ x: origin.x + x, z: origin.z + z }),
      flies = !!(flyable && flying);
    const down = placeSetDown({
      place: from(target.off),
      arrive: target.arrive ? from(target.arrive) : null,
      from: spawn,
      height: target.h ?? 0,
      stoodIn: target.kind === 'district',
      flying: flies,
      clear: clear ? (x, z) => collide(x, z, room) : null,
    });
    const framed = frame(target, space, down, { flying: !!(flyable && (flying || target.fly)) });
    const isOnFoot = framed?.changed ? !framed.flying : down.walk,
      way = isOnFoot ? !target.fly && { fly: false } : flyable && { fly: true }; // else they go on as they came
    if (!framed?.changed) return { x: down.x, z: down.z, yaw: down.yaw, pitch: down.pitch, ...way };
    const { x, y, z, yaw, pitch, marker } = framed;
    return { x, y, z, yaw, pitch, lookX: marker.x, lookZ: marker.z, ...way };
  }

  function eyeAt(space, x, z, { fly, up = 0 }) {
    if (!fly) return { x, y: space.ground(x, z) + eye, z };
    const floor = surface(space, x, z) + eye;
    return { x, y: Number.isFinite(up?.y) ? Math.max(floor, up.y) : floor + arrivalHeight + (typeof up === 'number' ? up : 0), z };
  }

  return { stand, face, spotOf, eyeAt };
}
