/**
 * What is on the road before whoever drives there: people on foot, wherever they go over it, and vehicles that something else drives, a bus on its own round among cars. And for people on
 * foot, whether a vehicle is where they are about to step.
 *
 * ```js
 * const people = [{ ax: 9.4, ground: 0, az: 0.3, out: 1 }], // as `figures` of `createPlacePeople`
 *   watch = createRoadWatch({ onFoot: () => people, vehicles: () => [{ x: 30, y: 0, z: 0, yaw: Math.PI / 2, length: 12, width: 2.5 }] });
 * watch.look(); // once a frame
 * const ahead = (metres, out) => Object.assign(out, { x: metres, z: 0 }); // the way it takes
 * watch.room(ahead, { y: 0, half: 0.9, sight: 25 }); // 9 metres, to the one on foot
 * watch.isDriven(29, 0.5); // true: nobody steps there now
 * ```
 *
 * @level part
 * @need cars and buses that stop for whoever is on the road, and people who wait until a car has gone
 * @module
 */

const BESIDE = 0.35, // metres from the side of a vehicle to whoever it goes past, at least
  STEP = 1.5, // metres between two places ahead that are looked at
  HIGH = 1.5, // metres over or under the road from which on somebody is on another floor
  SOON = 1.3, // seconds before a vehicle at which nobody steps out any more
  ALIKE = 0.8, // the cosine of the angle within which another goes the same way, whom one only follows
  ROLLS = 1.2; // metres a second under which one that rolls up to a stop has let people go

/**
 * @typedef {object} OnRoad A vehicle by its middle.
 * @property {number} x @property {number} y @property {number} z @property {number} yaw The way it goes, 0 to +z. @property {number} length @property {number} width Metres.
 * @property {number} [pitch] Radians of climb.
 * @property {(metres: number, out: object) => object} [ahead] Fills the projected centre and yaw of a vehicle after that many metres, including overhang on bends.
 * @property {number} [v=0] Metres a second. @property {number} [open=0] How far its doors are open: one walks up to it then.
 */

/**
 * @param {object} [o]
 * @param {() => Iterable<{ ax: number, az: number, ground: number, out: number }>} [o.onFoot] Whoever is about; `out` 1 for those who are out.
 * @param {() => Iterable<OnRoad>} [o.vehicles] What drives or stands on the roads.
 * @param {number} [o.foresees=0] Seconds for which one reckons with where a vehicle that goes another way will be: one gives way to it instead of driving into its side.
 * @returns {{ look: () => void, room: (placeAhead: (metres: number, out: object) => object, o: { y: number, half: number, sight: number, self?: object, rise?: number, isSqueezed?: boolean }) => number, isDriven: (x: number, z: number) => boolean }}
 *   `look`, once a frame, sees where those on foot are. `room`: metres along a way, `placeAhead` telling where one is so far on, to the first person or vehicle on it, Infinity where it is free; `half` is half the breadth of what goes there and
 *   `rise` the height difference between its middle and either bumper on a slope. `self` itself among the vehicles; who `isSqueezed` has stood beside another long enough and goes past it. `isDriven`: whether a vehicle is at a place or will be within a second or so.
 */
export function createRoadWatch({ onFoot = () => [], vehicles = () => [], foresees = 0 } = {}) {
  const near = [], // x, z and reach of what is close enough to matter, three by three
    feet = [], // x, z and ground of all who are out
    there = {},
    here = {},
    next = {};
  let [afoot, dirX, dirZ] = [0, 0, 0]; // how many of these there are, and the way whoever looks goes
  function gather({ y, half, sight, self, isSqueezed, rise = 0 }) {
    let count = 0;
    const put = (x, z, reach) => {
      if ((x - here.x) ** 2 + (z - here.z) ** 2 > (sight + reach) ** 2) return;
      near[count++] = x;
      near[count++] = z;
      near[count++] = reach;
    };
    for (let i = 0; i < afoot; i += 3) if (Math.abs(feet[i + 2] - y) < HIGH) put(feet[i], feet[i + 1], half + BESIDE);
    for (const other of vehicles()) {
      // Heights are at the vehicle centres. On a hill the bumper of a long vehicle is on another level.
      if (other === self || Math.abs(other.y - y) > HIGH + rise + (Math.abs(Math.sin(other.pitch ?? 0)) * other.length) / 2) continue;
      const { x, z, yaw, length, width } = other,
        [sin, cos] = [Math.sin(yaw), Math.cos(yaw)],
        on = (x - here.x) * dirX + (z - here.z) * dirZ,
        isAlike = sin * dirX + cos * dirZ > ALIKE,
        // of two abreast the one that is behind lets the other in
        isCrossing = foresees > 0 && (!isAlike || on > 0);
      if (isSqueezed && !other.ahead && (!isAlike || on < length / 2)) continue;
      // At a crossing leave enough room for a bus to pull away even after it has come to rest.
      const future = isCrossing ? Math.max(other.ahead && !isAlike && !other.open ? length : 0, (other.v ?? 0) * foresees) : 0,
        reach = half + width / 2,
        limit = sight + length / 2 + future + reach;
      if (Math.abs(x - here.x) > limit || Math.abs(z - here.z) > limit) continue;
      const long = length + (other.ahead ? 0 : future),
        many = Math.ceil(long / 1.6);
      for (let i = 0; i <= many; i++) {
        const along = (i / many) * long - length / 2;
        put(x + sin * along, z + cos * along, reach);
      }
      if (other.ahead && future > 0) {
        // A long vehicle's tail can sweep over a neighbouring lane after its nose has cleared it.
        const steps = Math.ceil(future / 2);
        for (let k = 1; k <= steps; k++) {
          other.ahead((k * future) / steps, there);
          const sx = Math.sin(there.yaw),
            sz = Math.cos(there.yaw);
          for (let i = 0; i <= many; i++) {
            const along = (i / many - 0.5) * length;
            put(there.x + sx * along, there.z + sz * along, reach + 0.16);
          }
        }
      }
    }
    return count;
  }
  return {
    look() {
      afoot = 0;
      for (const { ax, az, ground, out } of onFoot()) {
        if (out !== 1) continue;
        feet[afoot++] = ax;
        feet[afoot++] = az;
        feet[afoot++] = ground;
      }
    },
    room(placeAhead, looks) {
      const { sight } = looks;
      placeAhead(0, here);
      placeAhead(1, next);
      dirX = next.x - here.x;
      dirZ = next.z - here.z;
      const count = gather(looks);
      if (!count) return Infinity;
      for (let gone = 0; gone < sight; gone += STEP) {
        placeAhead(gone, here);
        placeAhead(gone + STEP, next);
        const [dx, dz] = [next.x - here.x, next.z - here.z],
          long = Math.hypot(dx, dz) || 1;
        let least = Infinity;
        for (let i = 0; i < count; i += 3) {
          const [px, pz] = [near[i] - here.x, near[i + 1] - here.z],
            along = (px * dx + pz * dz) / long;
          if (along < 0 || along > STEP || Math.abs(px * dz - pz * dx) / long > near[i + 2]) continue;
          least = Math.min(least, along);
        }
        if (least < Infinity) return gone + least;
      }
      return Infinity;
    },
    isDriven(x, z) {
      for (const { x: mx, z: mz, yaw, length, width, v = 0, open = 0 } of vehicles()) {
        if (open) continue; // one gets into it
        const [dx, dz] = [x - mx, z - mz],
          [s, c] = [Math.sin(yaw), Math.cos(yaw)],
          along = dx * s + dz * c;
        if (
          Math.abs(dx * c - dz * s) < width / 2 + BESIDE &&
          along > -length / 2 - BESIDE &&
          along < length / 2 + BESIDE + (v > ROLLS ? v * SOON : 0)
        )
          return true;
      }
      return false;
    },
  };
}
