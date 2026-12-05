import { C, TRS, createUnitShapes, stick } from './primitives.js';

/**
 * Adds a timber deck, flush at `top`, supported by round piles or logs.
 * @param {object} wood Geometry builder.
 * @param {{width: number, length: number, top: number, bottom: number, floats?: boolean}} options Dimensions in metres.
 *   `bottom` is the level from which piles or floats support the deck.
 * @param {() => number} random Seeded variation in the timber.
 * @param {object} [shapes] Shared unit shapes, with `cyl6`.
 */
export function buildTimberDeck(wood, { width, length, top, bottom, floats = false }, random, shapes = createUnitShapes()) {
  const oak = () => C(0x6c5236, 0.15, random),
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
