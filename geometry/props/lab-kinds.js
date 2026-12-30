/**
 * Benches with cases, shelves, taps and basins, benches on legs with sockets in their aprons, fume cupboards, optical tables, microscopes, glassware and a safety shower.
 * Gas cylinders mount against a wall. Put an inspection station on a table and stand the process cabinet and wet bench on the floor.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
 *
 * buildThing(new GeometryBuilder(), 'gasBottle', { high: 1.5, reading: 0.8 });
 * buildThing(new GeometryBuilder(), 'processTool', { lines: 4 });
 * buildThing(new GeometryBuilder(), 'inspectionStation', { color: 0x984035 });
 * buildThing(new GeometryBuilder(), 'wetBench', { wide: 2 });
 * buildThing(new GeometryBuilder(), 'socketBench', { wide: 2.4, frame: { sockets: 3 } });
 * ```
 *
 * @level whole
 * @module
 */
import { FITTED } from './craft.js';
import { steelCase } from './desk-parts.js';
import { sinkTop } from './kitchen-parts.js';
import { instrumentCase } from './instrument-parts.js';
import { bottleBands, regulator, sightGlass, vacuumChamber } from './process-parts.js';
import { drawnCabinet, drenchShower, serviceShelf, serviceTaps, socketFrame, tubeRack } from './lab-parts.js';
import { holedSlab, microscopeBody, rodMount, stoutLegs } from './optics-parts.js';
import { sheetTop } from './tube-parts.js';
import { vessel } from './vessel-parts.js';
import { stopper } from './ware-parts.js';

const MOUNTS = [[-0.85, 0.3, Math.PI / 2], [-0.35, 0.3, Math.PI / 2], [0.1, 0.3, Math.PI / 2], [0.58, 0.3, (-Math.PI * 3) / 4], [0.58, -0.1], [0.58, -0.45]]; // prettier-ignore

const TOP = 0x3a3d40, // what acids do not eat
  BEECH = 0xb07a3c,
  taps = { part: serviceTaps, high: null, color: null }, // no larger for a larger bench, nor of its colour
  cases = { part: steelCase, rows: 1, across: 3, doors: 3, drawn: 0.22, plinth: 0.1 },
  top = { part: sheetTop, on: 'cases.top', ...FITTED, thick: 0.03, corner: 0.004, color: TOP },
  glass = { part: vessel, of: 'clear', color: 0xcfdcdc, thick: 0.002, wear: 0 },
  mount = { part: rodMount, wide: null, high: null, color: null }; // of its own size and colour on any table

/**
 * The recipes of a laboratory, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, recipe: object, bars?: boolean }>}
 */
export const LABORATORY = {
  labBench: {
    title: 'Laboratory bench',
    takesRoom: ({ wide, deep, high }) => ({ wide, deep, high: high + 0.7 }), // with the shelf along its back
    usual: { wide: 1.8, deep: 0.75, high: 0.87, color: 0xdfe2e0 },
    recipe: {
      cases,
      top: { ...top, places: [[0.55, 0.05]] },
      shelf: { part: serviceShelf, on: 'top.back', deep: 0.24, off: 0.13, high: 0.62, sockets: 3, color: null },
      taps: { ...taps, on: 'top.places.0' },
    },
  },
  labIsland: {
    title: 'Laboratory bench for both sides',
    usual: { wide: 3, deep: 1.5, high: 0.87, color: 0xdfe2e0 },
    recipe: {
      cases: { ...cases, across: 5, doors: 5, both: true },
      top: { ...top, places: [[-0.9, 0.42], [0.9, 0.42], [-0.9, -0.42, Math.PI], [0.9, -0.42, Math.PI]] }, // prettier-ignore
      shelf: { part: serviceShelf, on: 'top.top', deep: 0.34, high: 0.72, color: null },
      taps: { ...taps, on: 'top.places' },
    },
  },
  socketBench: {
    title: 'Bench for experiments with sockets in its apron',
    usual: { wide: 1.8, deep: 0.75, high: 0.9 },
    recipe: {
      frame: { part: socketFrame, panel: BEECH },
      top: { part: sheetTop, on: 'frame.top', ...FITTED, thick: 0.03, corner: 0.004, color: 0xe6e2d6, edge: BEECH },
    },
  },
  labSink: {
    title: 'Bench with a basin',
    usual: { wide: 1.2, deep: 0.75, high: 0.86, color: 0xdfe2e0 },
    recipe: {
      cases: { ...cases, rows: 0, across: 1, doors: 2, under: 0.04 },
      sink: { part: sinkTop, on: 'cases.top', ...FITTED, basins: 1, drain: 0.35, color: TOP },
    },
  },
  fumeCupboard: {
    title: 'Cabinet with its air drawn off',
    takesRoom: ({ wide, deep }) => ({ wide, deep, high: 2.83 }),
    usual: { wide: 1.5, deep: 0.85, color: 0xdfe2e0 },
    recipe: {
      cases: { ...cases, rows: 0, across: 1, doors: 2, high: 0.88 },
      cabinet: { part: drawnCabinet, on: 'cases.top', ...FITTED, high: 1.45 },
    },
  },
  gasBottle: {
    title: 'Gas cylinder with gauge and wall brackets',
    usual: { wide: 0.25, high: 1.42, color: 0x415865, gap: 0.035 },
    takesRoom: ({ wide, high, gap }) => ({
      wide: Math.max(wide + 0.012, 0.23),
      deep: wide + gap + 0.006,
      back: wide / 2 + gap,
      high: high + 0.176,
    }),
    recipe: {
      body: {
        part: vessel,
        closed: true,
        of: 'iron',
        wear: 0,
        outline: [
          [0.93, 0],
          [1, 0.008],
          [1, 0.08], // keep the side straight as the foot and shoulder round off
          [1, 0.82],
          [1, 0.895],
          [0.98, 0.92],
          [0.85, 0.944],
          [0.62, 0.963],
          [0.29, 0.98],
          [0.29, 1],
        ],
      },
      straps: { part: bottleBands, on: 'body.wall' },
      head: { part: regulator, on: 'body.rim' },
    },
  },
  processTool: {
    title: 'Vacuum process cabinet',
    usual: { wide: 0.88, deep: 0.74, color: 0xe7e7e1 },
    takesRoom: ({ wide, deep }) => ({ wide, deep: deep + 0.03, back: deep / 2, high: 1.81 }),
    recipe: {
      base: { ...cases, high: 0.86, doors: 2, across: 2, labels: true },
      chamber: { part: vacuumChamber, on: 'base.top', ...FITTED, high: 0.68 },
      window: { part: sightGlass, on: 'chamber.port', wide: 0.26 },
      panel: { part: instrumentCase, on: 'chamber.top', wide: 0.56, deep: 0.36, high: 0.25, shows: 'figures', handle: false, screen: 0.62 },
    },
  },
  wetBench: {
    title: 'Enclosed wet bench with service taps',
    usual: { wide: 1.8, deep: 0.85, color: 0xeaece7 },
    takesRoom: ({ wide, deep }) => ({ wide, deep: deep + 0.03, back: deep / 2, high: 2.26 }),
    recipe: {
      base: { ...cases, high: 0.86, rows: 0 },
      hood: { part: drawnCabinet, on: 'base.top', ...FITTED, high: 1.4, duct: 0, open: 0.64, floor: 0xb7c2c4 },
      taps: { ...taps, on: 'hood.floor', jets: [0x4576a1, 0x589170] },
    },
  },
  inspectionStation: {
    title: 'Optical inspection station',
    usual: { wide: 0.82, deep: 0.51, color: 0x984035 },
    takesRoom: ({ wide, deep }) => ({ wide, deep, high: 0.505 }),
    recipe: {
      base: {
        part: sheetTop,
        thick: 0.045,
        places: [
          [-0.19, 0],
          [0.18, -0.04],
        ],
      },
      scope: { part: microscopeBody, on: 'base.places.0', high: 0.46, color: 0xe3e3dd },
      controls: {
        part: instrumentCase,
        on: 'base.places.1',
        wide: 0.36,
        deep: 0.31,
        high: 0.32,
        shows: 'bars',
        screen: 0.45,
        handle: false,
        color: 0xe0dfd4,
      },
    },
  },
  opticalTable: {
    title: 'Table for optics',
    usual: { wide: 2.4, deep: 1.2, high: 0.7 },
    recipe: {
      legs: { part: stoutLegs },
      slab: { part: holedSlab, on: 'legs.top', color: null, places: MOUNTS },
      laser: { ...mount, on: 'slab.places.0', holds: 'laser', beam: 1.27 },
      lens: { ...mount, on: 'slab.places.1' },
      wideLens: { ...mount, on: 'slab.places.2', wide: 0.075 },
      mirror: { ...mount, on: 'slab.places.3', holds: 'mirror', wide: 0.06 },
      stage: { ...mount, on: 'slab.places.4', holds: 'stage', wide: 0.09 },
      screen: { ...mount, on: 'slab.places.5', holds: 'mirror', wide: 0.09 },
    },
  },
  opticMount: { title: 'Lens on its rod', recipe: { mount: { part: rodMount } } },
  microscope: {
    takesRoom: ({ high = 0.38 }) => ({ wide: high * 0.48, deep: high * 0.62, high }),
    title: 'Microscope',
    recipe: { body: { part: microscopeBody } },
  },
  tubeRack: { title: 'Rack of test tubes', recipe: { rack: { part: tubeRack } } },
  drenchShower: {
    title: 'Shower for whoever spilt something',
    takesRoom: ({ high = 2.25, reach = 0.55 }) => ({ wide: 0.5, deep: reach * 2 + 0.3, high }), // whoever stands under it has room
    recipe: { shower: { part: drenchShower } },
  },
  conicalFlask: {
    title: 'Conical flask',
    usual: { wide: 0.1, high: 0.17, full: 0.3, drink: 0x2f7fb0 },
    recipe: { body: { ...glass, outline: [[0.94, 0], [1, 0.03], [0.98, 0.08], [0.36, 0.7], [0.34, 0.95], [0.42, 1]] } }, // prettier-ignore
  },
  roundFlask: {
    title: 'Round flask in a ring',
    usual: { high: 0.2, full: 0.35, drink: 0xc2572e },
    recipe: {
      ring: { part: vessel, wide: 0.075, high: 0.03, full: 0, outline: [[1, 0], [1, 0.5], [0.94, 1]], of: 'cloth', color: 0x6e4e34, thick: 0.01 }, // prettier-ignore
      body: { ...glass, on: 'ring.wall', wide: 0.12, outline: [[0.12, 0.02], [0.62, 0.1], [0.96, 0.26], [1, 0.34], [0.9, 0.48], [0.5, 0.62], [0.24, 0.68], [0.22, 0.97], [0.28, 1]] }, // prettier-ignore
    },
  },
  beaker: {
    title: 'Beaker',
    usual: { wide: 0.085, high: 0.115, full: 0.5, drink: 0x9fb7bd },
    recipe: { body: { ...glass, lip: 0.18, outline: [[0.92, 0], [0.98, 0.04], [0.98, 0.95], [1, 1]] } }, // prettier-ignore
  },
  measuringGlass: {
    title: 'Measuring glass',
    usual: { high: 0.27, full: 0.6, drink: 0x7a3f8f },
    recipe: {
      foot: { part: vessel, wide: 0.075, high: 0.01, full: 0, closed: true, outline: [[1, 0], [1, 0.5], [0.6, 1]], of: 'clear', color: 0xcfdcdc, wear: 0 }, // prettier-ignore
      body: { ...glass, on: 'foot.wall', wide: 0.036, lip: 0.3, outline: [[1, 0], [1, 0.97], [1.08, 1]] }, // prettier-ignore
    },
  },
  reagentBottle: {
    title: 'Reagent bottle',
    usual: { wide: 0.085, high: 0.17, full: 0.7, color: 0x9a5a22, drink: 0x5a3413 },
    recipe: {
      body: { ...glass, color: undefined, outline: [[0.95, 0], [1, 0.03], [1, 0.62], [0.85, 0.74], [0.44, 0.82], [0.42, 0.96], [0.5, 1]] }, // prettier-ignore
      cap: { part: stopper, on: 'body.rim', wide: 0.036, high: 0.026, sunk: 0.05, color: 0x1f4f9a },
    },
  },
};
