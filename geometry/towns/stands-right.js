/**
 * Three questions to whatever a world sets out along its ways, for its tests: which thing has a corner in the air, which sign stands where nobody passes, and what stands before the lens of
 * a view one is led to. A thing that is level where the
 * ground falls hangs over it at one corner, and a sign that was put "about there" ends up in the middle of a lawn; neither shows from the height a world is mostly looked at. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { standFitting } from 'roamwright/geometry/towns/feet-on-ground.js';
 * import { signsAstray, thingBefore, thingsInAir } from 'roamwright/geometry/towns/stands-right.js';
 *
 * const heightAt = x => x * 0.1,
 *   bench = { kind: 'bench', x: 4, z: 0, ax: 1, az: 0, pick: 0.4 };
 * thingsInAir(faces => standFitting(faces, bench, { heightAt }), { heightAt }); // []
 * signsAstray([{ kind: 'roadSign', x: 0, z: 9 }], { isWay: (x, z) => Math.abs(z) < 3 }); // [{ x: 0, z: 9, far: Infinity, row }]
 *
 * const faces = new CityFaces();
 * standFitting(faces, bench, { heightAt });
 * thingBefore(faces, { eye: [4, 2, 2], look: [4, 1, -5] }, { heightAt }); // { x, z, far: 1.8, high: 0.8 }, nearly
 * ```
 *
 * @level part
 * @need a check that nothing on a slope hangs in the air and that every road sign stands by a road
 * @need a check that nothing stands close before the lens of a view
 * @module
 */
import { CityFaces } from '../builder/city-surface.js';

const CELL = 0.2, // metres: the corners in such a square are asked for by their lowest
  SOLE = 0.04, // metres over the lowest corner of a thing up to which others are its feet as well
  BY = 0.3, // metres round a thing within which what is set next is a part of it: the basket of a bicycle, the sacks in a skip
  HUNG = 0.4; // metres: what has no corner lower than that over the ground hangs on something

/**
 * Which of the things a builder adds has a foot over the ground.
 *
 * A thing begins where the builder sets the frame anew (`faces.place`), as `buildFitting` does for each, away from the thing before. Its feet are its lowest corners.
 *
 * @param {(faces: CityFaces) => void} build Adds the things.
 * @param {object} o
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres.
 * @param {number} [o.within=0.05] Metres a foot may be off the ground.
 * @returns {{ x: number, z: number, off: number }[]} Where such a thing stands, and how far its highest foot is off the ground, metres.
 */
export function thingsInAir(build, { heightAt, within = 0.05 }) {
  const faces = new CityFaces(),
    starts = [],
    { place } = faces;
  faces.place = function (frame, ...rest) {
    starts.push({ from: this.faces, x: frame.x, z: frame.z });
    return place.call(this, frame, ...rest);
  };
  build(faces);
  const { position } = faces,
    things = [];
  starts.forEach(({ from, x, z }, i) => {
    const last = things.at(-1),
      isPart = last && x > last.x0 - BY && x < last.x1 + BY && z > last.z0 - BY && z < last.z1 + BY,
      thing = isPart ? last : { x, z, cells: new Map(), x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
    if (!isPart) things.push(thing);
    for (let at = from * 12; at < (starts[i + 1]?.from ?? faces.faces) * 12; at += 3) {
      const [px, py, pz] = position.slice(at, at + 3),
        key = `${Math.round(px / CELL)},${Math.round(pz / CELL)}`;
      if (!(thing.cells.get(key)?.py <= py)) thing.cells.set(key, { px, py, pz });
      Object.assign(thing, {
        x0: Math.min(thing.x0, px),
        x1: Math.max(thing.x1, px),
        z0: Math.min(thing.z0, pz),
        z1: Math.max(thing.z1, pz),
      });
    }
  });
  return things.flatMap(({ x, z, cells }) => {
    const feet = [...cells.values()],
      sole = Math.min(...feet.map(({ py }) => py)) + SOLE,
      offs = feet.filter(({ py }) => py <= sole).map(({ px, py, pz }) => py - heightAt(px, pz)),
      off = Math.max(...offs);
    return offs.length && off > within && Math.min(...offs) < HUNG ? [{ x, z, off }] : [];
  });
}

/**
 * How far a place is from the edge of the nearest way.
 *
 * @param {number[]} place `[x, z]`, metres. @param {(x: number, z: number) => boolean} isWay Whether a place is driven or walked on. @param {number} [reach=6] How far one is looked for, metres.
 * @returns {number} Metres to within a quarter of one; `Infinity` where there is none.
 */
export function farFromWay([x, z], isWay, reach = 6) {
  for (let far = 0; far <= reach; far += 0.25)
    for (let k = 0; k < 24; k++) if (isWay(x + Math.cos((k * Math.PI) / 12) * far, z + Math.sin((k * Math.PI) / 12) * far)) return far;
  return Infinity;
}

/**
 * Which road signs stand where nobody passes.
 *
 * @param {object[]} rows What stands out of doors, as `buildFitting` takes it; signs are told by their kind.
 * @param {object} o
 * @param {(x: number, z: number) => boolean} o.isWay Whether a place is road, car park or walk.
 * @param {number} [o.within=1.5] Metres one may stand behind the edge of a way.
 * @param {string[]} [o.kinds] The kinds that are signs.
 * @returns {{ x: number, z: number, far: number, row: object }[]} Those farther off, and by how far.
 */
export function signsAstray(rows, { isWay, within = 1.5, kinds = ['roadSign', 'crossingSign', 'streetPlate', 'humpSign'] }) {
  return rows
    .filter(({ kind }) => kinds.includes(kind))
    .map(row => ({ x: row.x, z: row.z, far: farFromWay([row.x, row.z], isWay), row }))
    .filter(({ far }) => far > within);
}

/**
 * What stands close before the lens of a view: a barrier, a sign or a bush that was set there later fills the picture.
 *
 * @param {CityFaces} faces The things as they are drawn, without the ground.
 * @param {{ eye: number[], look: number[] }} view `[x, y, z]` in metres; the heights do not matter.
 * @param {object} o
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres.
 * @param {number} [o.within=3] Metres before the lens that must be free.
 * @param {number} [o.over=0.2] Metres a thing may be high: a kerb, a step.
 * @param {number} [o.half=0.7] Half of what the lens takes in from side to side, radians.
 * @returns {{ x: number, z: number, far: number, high: number } | null} The nearest place of such a thing, how far it is and how high over the ground, metres.
 */
export function thingBefore({ position, faces }, { eye, look }, { heightAt, within = 3, over = 0.2, half = 0.7 }) {
  const [x, , z] = eye,
    long = Math.hypot(look[0] - x, look[2] - z),
    [ux, uz] = [(look[0] - x) / long, (look[2] - z) / long],
    FINE = 0.1; // metres between two looks at a face
  let found = null;
  for (let at = 0; at < faces * 12; at += 12) {
    const [a, b, c, d] = [0, 3, 6, 9].map(i => position.slice(at + i, at + i + 3)),
      isBeyond = [a, b, c, d].every(([px, , pz]) => (px - x) * ux + (pz - z) * uz < 0),
      reach = Math.max(...[b, c, d].map(p => Math.hypot(p[0] - a[0], p[2] - a[2])));
    if (isBeyond || Math.hypot(a[0] - x, a[2] - z) > within + reach) continue;
    const [m, n] = [b, c].map(p => Math.min(80, Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]) / FINE)) || 1);
    for (let i = 0; i <= m; i++)
      for (let k = 0; k <= n; k++) {
        const [s, t] = [i / m, k / n],
          [px, py, pz] = a.map((from, j) => (from * (1 - s) + b[j] * s) * (1 - t) + (c[j] * (1 - s) + d[j] * s) * t),
          far = Math.hypot(px - x, pz - z);
        if (far > within || far >= (found?.far ?? Infinity) || (px - x) * ux + (pz - z) * uz < far * Math.cos(half)) continue;
        const high = py - heightAt(px, pz);
        if (high > over) found = { x: px, z: pz, far, high };
      }
  }
  return found;
}
