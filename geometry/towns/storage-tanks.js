/**
 * Tanks of works and boiler houses: the round one of welded plates that stands on its ring of concrete, with a rail round its low roof and a ladder up its side, and the long one that lies on two
 * saddles, for gas or fuel. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildStorageTanks } from 'roamwright/geometry/towns/storage-tanks.js';
 *
 * const faces = new CityFaces();
 * const solids = buildStorageTanks(faces, [
 *   { x: 0, z: 0, radius: 6.5, high: 8 },
 *   { x: 14, z: 0, radius: 1.2, long: 9, turn: 0.3 },
 * ]);
 * ```
 *
 * @level part
 * @need a storage tank: a round oil or water tank with a ladder, or a lying gas tank on saddles
 * @module
 */
import { roundOutline } from '../ground/basin.js';
import { OPEN_SKY, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { rectangleCorners } from '../../math/plane/rectangles.js';

const RING = { wide: 0.35, up: 0.3, sunk: 1.2, colour: 0xa9a59b },
  PLATE = 1.9, // metres from one weld round the shell to the next
  SEAM = { deep: 0.035, high: 0.07 },
  ROOF = { slope: 0.09, over: 0.06 },
  RAIL = { up: 1.05, half: 0.022, every: 1.6, inset: 0.12 },
  LADDER = { wide: 0.46, rung: 0.32, off: 0.22, half: 0.02 },
  SADDLE = { wide: 0.3, from: 0.27, clear: 0.45 }, // how far from its middle each stands, as a share of its length, and how high the belly lies over the ground
  ENDS = [[1, 0], [0.92, 0.2], [0.7, 0.38], [0.36, 0.48], [0.02, 0.5]]; // prettier-ignore
// how a lying tank's dished end closes: shares of its radius, across and out

const sidesOf = radius => Math.max(16, Math.min(40, Math.round(radius * 5)));

function ladder(faces, radius, high) {
  const out = radius + LADDER.off;
  for (const u of [-LADDER.wide / 2, LADDER.wide / 2]) faces.bar([u, 0.2, out], [u, high + RAIL.up, out], LADDER.half);
  for (let v = 0.5; v < high; v += LADDER.rung) faces.bar([-LADDER.wide / 2, v, out], [LADDER.wide / 2, v, out], LADDER.half * 0.7);
  for (let v = 1; v < high; v += 2.4)
    for (const u of [-LADDER.wide / 2, LADDER.wide / 2]) faces.bar([u, v, radius - 0.05], [u, v, out], LADDER.half * 0.8);
}

function rail(faces, radius, y) {
  const count = Math.max(8, Math.round((2 * Math.PI * radius) / RAIL.every)),
    posts = Array.from({ length: count + 1 }, (_, i) => {
      const angle = (i / count) * Math.PI * 2;
      return [Math.sin(angle) * (radius - RAIL.inset), y, Math.cos(angle) * (radius - RAIL.inset)];
    }),
    raised = ([u, v, out], by) => [u, v + by, out];
  posts.slice(1).forEach((post, i) => {
    faces.bar(post, raised(post, RAIL.up), RAIL.half);
    for (const up of [RAIL.up, RAIL.up * 0.52]) faces.bar(raised(posts[i], up), raised(post, up), RAIL.half * 0.8);
  });
}

function standing(faces, { radius, high, colour, roofColour, pick }) {
  const sides = sidesOf(radius),
    crown = radius * ROOF.slope;
  faces.use(SURFACE.concrete, C(RING.colour), 0.5, pick & 7);
  faces.drum([0, -RING.sunk, 0], RING.sunk + RING.up, [radius + RING.wide, radius + RING.wide], { sides });
  faces.use(SURFACE.paint, C(colour), 0.45, pick & 7);
  faces.drum([0, RING.up, 0], high - RING.up, [radius, radius], { sides, capped: false });
  for (let v = RING.up + PLATE; v < high - 0.5; v += PLATE)
    faces.turned([0, v, 0], [[radius, 0], [radius + SEAM.deep, SEAM.high / 2], [radius, SEAM.high]], { sides }); // prettier-ignore
  faces.use(SURFACE.paint, C(roofColour), 0.6, pick & 7);
  faces.turned([0, high, 0], [[radius, -0.12], [radius + ROOF.over, -0.06], [radius + ROOF.over, 0], [radius * 0.5, crown * 0.6], [0.01, crown]], { sides }); // prettier-ignore
  faces.use(SURFACE.metal, C(0x8d9192), 0.4, pick & 7);
  faces.drum([0, high + crown * 0.8, 0], 0.7, [0.16, 0.16], { sides: 10 });
  rail(faces, radius, high);
  ladder(faces, radius, high);
}

function lying(faces, { radius, long, colour, pick }) {
  const sides = 20,
    middle = SADDLE.clear + radius,
    straight = long / 2 - radius * ENDS.at(-1)[1],
    // the tank as rings along it, from the one dished end to the other
    rings = [...ENDS.map(([across, out]) => [-straight - out * radius, across * radius]).reverse(), ...ENDS.map(([across, out]) => [straight + out * radius, across * radius])], // prettier-ignore
    at = ([u, r], angle) => [u, middle + Math.cos(angle) * r, Math.sin(angle) * r];
  faces.use(SURFACE.concrete, C(RING.colour), 0.5, pick & 7);
  for (const side of [-1, 1]) {
    const u = side * long * SADDLE.from;
    faces.slab([u - SADDLE.wide / 2, u + SADDLE.wide / 2], [-0.6, middle - radius * 0.55], [-radius * 0.86, radius * 0.86]);
  }
  faces.use(SURFACE.paint, C(colour), 0.35, pick & 7);
  for (let i = 1; i < rings.length; i++) {
    const [here, next] = [rings[i - 1], rings[i]],
      lean = (here[1] - next[1]) / (Math.hypot(next[0] - here[0], next[1] - here[1]) || 1);
    for (let k = 0; k < sides; k++) {
      const [from, to] = [k, k + 1].map(step => (step / sides) * Math.PI * 2),
        look = angle => [lean, Math.cos(angle), Math.sin(angle)];
      faces.face([at(here, to), at(next, to), at(here, from), at(next, from)], null, [look(to), look(to), look(from), look(from)]);
    }
  }
  faces.use(SURFACE.metal, C(0x8d9192), 0.4, pick & 7);
  faces.drum([0, middle + radius - 0.04, 0], 0.32, [0.3, 0.3], { sides: 12 });
}

/**
 * @param {import('../builder/city-surface.js').CityFaces} faces What they are added to.
 * @param {{ x: number, z: number, radius: number, high?: number, long?: number, turn?: number, colour?: number, roofColour?: number }[]} tanks Metres and 0xrrggbb. One with `high` stands, its ladder
 *   on the side `turn` looks to (radians from south towards east); one with `long` lies along the direction `turn` turns east to (towards north).
 * @param {(x: number, z: number) => number} [heightAt] The ground: each stands at the height of its middle.
 * @returns {{ points: number[][], y0: number, y1: number }[]} What bars the way.
 */
export function buildStorageTanks(faces, tanks, heightAt = () => 0) {
  return tanks.map((tank, i) => {
    const { x, z, radius, high, long, turn = 0, colour = 0xd9d6cd, roofColour = 0xc3bfb4 } = tank,
      y = heightAt(x, z),
      [cos, sin] = [Math.cos(turn), Math.sin(turn)],
      row = { radius, high, long, colour, roofColour, pick: i * 3 + 1 };
    faces.place({ x, y, z, ax: cos, az: -sin, nx: sin, nz: cos }, OPEN_SKY);
    if (long) {
      lying(faces, row);
      const points = rectangleCorners(x, z, long, 2 * radius, turn);
      return { points, y0: y - 0.6, y1: y + SADDLE.clear + 2 * radius };
    }
    standing(faces, row);
    return { points: roundOutline(x, z, radius + RING.wide), y0: y - RING.sunk, y1: y + high };
  });
}
