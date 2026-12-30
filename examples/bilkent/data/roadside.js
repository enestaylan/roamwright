/**
 * What stands by the divided road past the gate, and where, read off the photographs and Street View: metres, colours in sRGB.
 * @module
 */

/** The middle of the main gate, `[x, z]`, and the place on the way in beside which its hump is warned of. */
export const GATE = [484, -1302],
  WARNING = [595.6, -1360.4];

/** The masts of the two medians: straight arms on the west road, swept ones on the east boulevard. */
export const STRAIGHT_LAMP = { kind: 'lamp', twin: true, coat: 0xc2c4c6, up: 9.65, arm: 2.9, armRise: 0.5 },
  SWEPT_LAMP = { kind: 'lamp', twin: true, coat: 0xd6d8d9, up: 10.5, arm: 2.6, bow: 0.65 };

/** The mast on the splitter by the shopping centre; the small board at the park gives the choice of two ways. */
export const ISLANDS = [
  { kind: 'lightMast', x: 745, z: -1443.3, up: 18, coat: 0xc0bdb6, heads: 6, ax: 1, az: 0 },
  { kind: 'islandSign', x: 735.3, z: -1410.1, ax: 0.44, az: 0.898, fork: true },
  { kind: 'islandSign', x: 748.2, z: -1437.7, ax: 0.85, az: -0.527 },
  { kind: 'islandSign', x: 762.1, z: -1433.6, ax: -0.45, az: -0.893 },
  { kind: 'islandSign', x: 1024, z: -1656, ax: 0.77, az: 0.638 },
  { kind: 'islandSign', x: 1050, z: -1690, ax: 0.8, az: -0.6 },
];
/** A head of the lights, as the city has them. */
export const HEAD = { kind: 'signal', coat: 0x4c7158, housing: 0xe38651, button: 0xf4bc4c, figures: true, up: 3.5, end: 0 };
