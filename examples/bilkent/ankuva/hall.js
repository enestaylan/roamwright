/**
 * The high street through Ankuva, inside/42, 120 and 121. The gap between the two escalators
 * is a way through on the ground floor. Both land at the same bridge on the upper walk.
 * Span, bay count and position of the bridge along the street are estimates.
 * @module
 */

const BRIDGE = 98,
  PAINT = { surface: 'paint', colour: 0xe4e3df, wear: 0.06 },
  TILE = { surface: 'tile', colour: 0xc5bfb3, wear: 0.14 },
  spots = { size: 0.18, every: 2.4, power: 0.82, colour: 0xfff3dc };

/** Two flights with dark treads and glass sides. */
export const escalators = [32.25, 37.75].map(z => ({
  area: [BRIDGE - 8.5, z - 0.7, BRIDGE, z + 0.7],
  up: '+x',
  moving: { lanes: 1, step: 0x424344, stripe: 0x777775, color: 0xaba9a3, glass: 0xcdcccc, hand: 0x202023 },
}));

const lantern = {
  at: [65, 35],
  foot: 5.96,
  eye: 1.22,
  rise: 2.72,
  barrel: { long: 54, every: 6, bars: 3, glass: 0xcbddea },
  lining: PAINT,
  beams: { ...PAINT, colour: 0xf2f1ec, broad: 0.19 },
  steel: { colour: 0xadb2b7 },
  roof: { colour: 0xb6bec4 },
};

/** The hall below the light, with the ceiling under the gallery left in place. */
export const hall = { name: 'hall', floor: TILE, ceiling: PAINT, lamps: spots };

/** The void follows the ends of the flights so the automatic rail leaves just the two ways through. */
export const gallery = {
  inset: [
    [32, 29],
    [32, 41],
    [BRIDGE, 41],
    [BRIDGE, 29],
  ],
  parts: [
    { name: 'well', over: 'hall', lantern, ceiling: PAINT, lamps: null },
    { name: 'gallery', sides: { well: 'open' }, floor: TILE, ceiling: PAINT, lamps: spots },
  ],
};
