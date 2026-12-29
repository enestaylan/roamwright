/**
 * Floors of timber on piles, and a track of logs over soft ground.
 *
 * ```js
 * buildTimberDeck(into, { width: 3, length: 8, top: 0.6, bottom: -1.5 }, mulberry32(4));
 * ```
 *
 * @level part
 * @need a landing stage on piles, or a track of logs over a bog
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { C, TRS, createUnitShapes, stick } from '../builder/primitives.js';

/**
 * Adds a timber deck, flush at `top`, supported by round piles or logs.
 * @param {object} wood Geometry builder.
 * @param {{width: number, length: number, top: number, bottom: number, floats?: boolean, oak?: number}} options Dimensions in metres, and the colour of its timber, sRGB hex.
 *   `bottom` is the level from which piles or floats support the deck.
 * @param {() => number} random Seeded variation in the timber.
 * @param {object} [shapes] Shared unit shapes, with `cyl6`.
 */
export function buildTimberDeck(
  wood,
  { width, length, top, bottom, floats = false, oak: color = 0x6c5236 },
  random,
  shapes = createUnitShapes(),
) {
  const oak = () => C(color, 0.15, random),
    slats = Math.ceil(length / 0.28),
    plank = length / slats;
  for (let i = 0; i < slats; i++) {
    const z = (i + 0.5) * plank - length / 2;
    wood.box((random() - 0.5) * 0.055, top - 0.075, z, width, 0.075, plank - 0.012, oak());
  }
  if (floats) {
    const count = Math.ceil(width / 0.52);
    for (let i = 0; i < count; i++) {
      const x = ((i + 0.5) / count - 0.5) * width;
      wood.add(shapes.cyl6, oak(), TRS(x, bottom + 0.25, -length / 2 - 0.1, 0.52, length + 0.25 + random() * 0.18, 0.52, 0, Math.PI / 2));
    }
  } else {
    for (const side of [-1, 1]) {
      const x = side * width * 0.41;
      wood.box(x, top - 0.25, 0, 0.18, 0.18, length, oak());
      for (const end of [-1, 1]) {
        const z = end * length * 0.38;
        wood.add(shapes.cyl6, oak(), TRS(x, bottom, z, 0.18, top - bottom, 0.18));
        stick(wood, [x, bottom + 0.25, z], [x, top - 0.2, z - end * Math.min(1.15, length * 0.27)], 0.11, oak());
      }
    }
  }
}

/**
 * A raised track of crossed logs packed with earth, supported on braced bents.
 * Points are successive [x, topY, z] in metres. Each straight span follows the
 * grade between the two points. Returns walkable decks in deckTop format.
 *
 * @param {import('../builder/builder.js').GB} kit The builder it goes into.
 * @param {object} o
 * @param {number} [o.width=3.6] Metres across.
 * @param {(x: number, z: number) => number} o.ground The ground's height.
 * @param {() => number} o.random A number from 0 to 1.
 * @param {object} [shapes] The unit shapes it is built of.
 */
export function buildLogTrack(kit, { points, width = 3.6, ground, random, earth = C(0x655b43) }, shapes = createUnitShapes()) {
  const decks = [],
    oak = () => C(0x685643, 0.16, random);
  for (let i = 1; i < points.length; i++) {
    const [ax, ay, az] = points[i - 1],
      [bx, by, bz] = points[i],
      dx = bx - ax,
      dz = bz - az,
      length = Math.hypot(dx, dz);
    if (!length) continue;
    const sin = dx / length,
      cos = dz / length,
      k = (by - ay) / length,
      at = (along, side, drop = 0) => [ax + sin * along + cos * side, ay + k * along - drop, az + cos * along - sin * side],
      boards = Math.ceil(length / 0.31),
      bents = Math.ceil(length / 3.8);
    for (let j = 0; j < boards; j++) {
      const along = ((j + 0.5) * length) / boards,
        w = width / 2 + 0.04 + random() * 0.14;
      stick(kit.wood, at(along, -w, 0.16), at(along, w, 0.16), length / boards + 0.025, oak(), shapes.cyl);
    }
    for (const side of [-width * 0.34, width * 0.34]) {
      stick(kit.wood, at(0, side, 0.34), at(length, side, 0.34), 0.31, oak());
      for (let j = 0; j <= bents; j++) {
        if (i > 1 && j === 0) continue;
        const a = (j * length) / bents,
          head = at(a, side, 0.27),
          foot = [head[0], ground(head[0], head[2]) - 0.24, head[2]];
        if (head[1] <= foot[1]) continue;
        stick(kit.wood, foot, head, 0.32, oak());
        if (j > 0) stick(kit.wood, foot, at(a - length / bents, side, 0.39), 0.19, oak());
      }
    }
    // Earth stays between the exposed log ends. Small changes in its margins expose the transverse joints.
    sampleSurface(
      kit.rubble,
      4,
      boards,
      (u, v) => at(v * length, (u - 0.5) * (width - 0.3 + 0.15 * Math.cos(v * length * 1.1)), -0.025 * Math.sin(u * Math.PI)),
      (u, v) => dim(earth, 0.87 + 0.13 * Math.sin(v * length * 3 + u * 4)),
      { blend: true },
    );
    decks.push({ x: (ax + bx) / 2, z: (az + bz) / 2, y: (ay + by) / 2 + 0.03, c: cos, s: sin, k, hx: width / 2, hz: length / 2 + 0.04 });
  }
  return decks;
}
