/**
 * The recipes of the small services of a house of today: blinds, what hangs under a ceiling, a duct for wires, an air conditioner indoors, a card reader, a bin.
 *
 * @level whole
 * @module
 */
import { drawnSheet } from './drawn-sheet.js';
import { roundSpeaker } from './electric-parts.js';
import { projectorBody } from './screen-parts.js';
import { airGrille, airUnit, ceilingHead, ceilingTruss, wasteBin, wireDuct } from './service-parts.js';
import { onWall } from './spread.js';
import { wallBox } from './wall-fittings.js';
import { spaceFrame } from './space-frame.js';
import { windowBlind } from './window-blind.js';

const underCeiling = ({ wide = 0.12, deep = wide, drop = 0.06 }) => ({ wide, deep, high: drop });

/**
 * The recipes of the small services of a house of today, by name, as `buildThing` takes them; what hangs under a ceiling has its joint there.
 * @type {Object<string, { title: string, usual?: object, recipe: object, bars?: boolean }>}
 */
export const SERVICES = {
  windowBlind: {
    title: 'Blind',
    bars: false,
    shades: false,
    takesRoom: ({ wide = 1.2, high = 1.5 }) => ({ wide, deep: 0.1, high, back: 0 }),
    recipe: { blind: { part: windowBlind } },
  },
  ceilingTruss: {
    title: 'Four-chord truss under a ceiling',
    bars: false,
    hangs: true,
    takesRoom: ({ long = 6, wide = 0.4 }) => ({ wide: long, deep: wide, high: wide }),
    recipe: { frame: { part: ceilingTruss } },
  },
  smokeDetector: {
    title: 'Smoke detector',
    bars: false,
    takesRoom: underCeiling,
    usual: { light: 0xd8362a },
    recipe: { head: { part: ceilingHead } },
  },
  roundSpeaker: {
    title: 'Round loudspeaker at a wall',
    bars: false,
    hangs: true,
    takesRoom: onWall(0.34, 0.36, 0.34),
    recipe: { speaker: { part: roundSpeaker } },
  },
  domeCamera: {
    title: 'Dome camera',
    bars: false,
    takesRoom: ({ onWall, wide, drop, dome }) =>
      onWall ? { wide, deep: drop + dome, high: wide, back: 0 } : { wide, deep: wide, high: drop + dome },
    usual: { wide: 0.13, drop: 0.045, dome: 0.045 },
    recipe: { head: { part: ceilingHead } },
  },
  radioPoint: {
    title: 'Network’s radio under a ceiling',
    bars: false,
    takesRoom: underCeiling,
    usual: { wide: 0.2, drop: 0.035, light: 0x4aa3ff },
    recipe: { head: { part: ceilingHead } },
  },
  ceilingGrille: {
    title: 'Air grille',
    bars: false,
    takesRoom: ({ wide = 0.6, deep = 0.6 }) => ({ wide, deep, high: 0.03 }),
    recipe: { grille: { part: airGrille } },
  },
  spaceFrame: {
    title: 'Space frame under a roof',
    bars: false,
    takesRoom: ({ long = 12, wide = 8, high = 1 }) => ({ wide: long, deep: wide, high }),
    recipe: { frame: { part: spaceFrame } },
  },
  wallGrille: {
    title: 'Air grille in a wall',
    bars: false,
    usual: { wide: 0.9, deep: 0.35 },
    takesRoom: ({ wide = 0.9, deep = 0.35 }) => ({ wide, deep: 0.03, high: deep }),
    recipe: { grille: { part: airGrille, onWall: true } },
  },
  wireDuct: { title: 'Duct with sockets', bars: false, takesRoom: onWall(2.4, 0.06, 0.1), recipe: { duct: { part: wireDuct } } },
  airUnit: { title: 'Air conditioner', bars: false, takesRoom: onWall(0.86, 0.22, 0.29), recipe: { unit: { part: airUnit } } },
  cardReader: {
    title: 'Card reader',
    bars: false,
    usual: { color: 0x26292c },
    takesRoom: onWall(0.08, 0.03, 0.12),
    recipe: { box: { part: wallBox, front: 'reader', wide: 0.08, high: 0.12, thick: 0.025 } },
  },
  hungProjector: {
    title: 'Projector under a ceiling',
    bars: false,
    usual: { wide: 0.34, drop: 0.35 },
    takesRoom: ({ wide = 0.34, drop = 0.35 }) => ({ wide, deep: wide * 0.8, high: drop + wide * 0.32 }),
    recipe: { body: { part: projectorBody, hung: true } },
  },
  wasteBin: { title: 'Waste bin', usual: { wide: 0.26, high: 0.32 }, recipe: { bin: { part: wasteBin } } },
  wallSheet: {
    title: 'Poster',
    bars: false,
    usual: { wide: 0.594, high: 0.841, shows: 'poster' },
    takesRoom: onWall(0.594, 0.01, 0.841),
    recipe: { sheet: { part: drawnSheet } },
  },
};
