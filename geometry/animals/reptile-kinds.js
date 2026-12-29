/**
 * Dragons, snakes and other reptiles as creatures of parts (creature-kinds.js): recipes of the same trunk, neck, head, legs and tail as a beast with a coat, in
 * scales, with wings of skin where they have them.
 *
 * @level whole
 * @module
 */
import { head, leg, neck, trunk } from './creature-parts.js';
import { tail } from './creature-tail.js';
import { crest, hide, horns, tailEnd } from './creature-wear.js';
import { wings } from './creature-wings.js';
import { DRAKE_MANNER } from './drake-build.js';
import { SAURIAN_MANNERS, THEROPOD, WINGED_SAURIAN } from './saurian-builds.js';

// A great winged beast on four legs: each part may be told otherwise, left out or put in another's place.
const WINGED = {
  trunk: { part: trunk, high: 2.6, long: 3.5, deep: 1.28, wide: 1.24, falls: 0.05, tuck: 0.5, lean: 0.25 },
  neck: { part: neck, on: 'trunk.neck', long: 3, up: 0.75, arch: 0.18, narrows: 0.44 },
  head: { part: head, on: 'neck.poll', shape: 'dragon', long: 1.05, slope: 0.16 },
  hindLegs: { part: leg, on: 'trunk.hips', foot: 'claw', toes: 4, thick: 0.26, claw: 0.22 },
  foreLegs: { part: leg, on: 'trunk.shoulders', foot: 'claw', toes: 4, thick: 0.23, claw: 0.22 },
  tail: { part: tail, on: 'trunk.dock', long: 5.4, thick: 0.84, narrows: 0.09, up: -0.28, droop: -0.25 },
  wings: { part: wings, on: 'trunk.shoulders', span: 17 },
  horns: { part: horns, on: 'head.brow', long: 0.85, thick: 0.15, out: 0.42, back: 1.75, curl: -0.6, inward: 0.25, rings: 0.3 },
  cheeks: { part: horns, on: 'head.brow', long: 0.38, thick: 0.08, out: 1.15, back: 1.5, curl: -0.3, inward: 0.3, rings: 0 },
  crest: { part: crest, long: 0.2, count: 46, from: -0.95, to: 1.9, lean: 0.75 },
  end: { part: tailEnd, on: 'tail.tip', shape: 'blade', long: 0.8 },
  hide: { part: hide, back: 0x4a3a30, belly: 0x9a8560, mark: 0x211a16, eye: 0xd09020, wet: 0.2, wrinkled: 0.4, marked: 0.35 },
};

const RAISED = {
  stand: [-0.3, -0.2, -0.08, 0.1, 0.24, 0.26, 0.2],
  fly: [0.32, 0.12, 0, -0.05, -0.08, -0.1, -0.1],
  fight: [-0.55, -0.4, 0, 0.3, 0.4, 0.3, 0.2],
};

const GLIDES = { stroke: 0.55, glide: 0.12, soars: 0.45, mantle: 0.4, gather: 0.07 };

// One that lies on its belly, a neck and a tail along the ground.
const CRAWLER = {
  trunk: { part: trunk, pairs: 0, high: 0.085, long: 0.6 },
  neck: { part: neck, on: 'trunk.neck', long: 1.3, narrows: 0.62 },
  head: { part: head, on: 'neck.poll', shape: 'snake', long: 0.125 },
  tail: { part: tail, on: 'trunk.dock', long: 1.1, narrows: 0.16 },
  hide: {
    part: hide,
    back: 0x5d4c2c,
    belly: 0xb09a6a,
    mark: 0x241a10,
    eye: 0x9a7a2a,
    wet: 0.35,
    wrinkled: 0,
    dust: 0.1,
    marked: 0.8,
    raised: 0.6,
  },
};

// A long low body on short legs held out to the side.
const SPRAWLER = {
  trunk: { part: trunk, high: 0.25, long: 0.75, deep: 0.16, wide: 0.24, falls: 0, tuck: 0 },
  neck: { part: neck, on: 'trunk.neck', long: 0.34, up: 0.25, arch: 0, thick: 0.115, wide: 0.13, narrows: 0.58 },
  head: { part: head, on: 'neck.poll', shape: 'lizard', long: 0.2 },
  hindLegs: { part: leg, on: 'trunk.hips', foot: 'claw', toes: 5, thick: 0.045, out: 0.62, claw: 0.02 },
  foreLegs: { part: leg, on: 'trunk.shoulders', foot: 'claw', toes: 5, thick: 0.04, out: 0.62, claw: 0.02 },
  tail: { part: tail, on: 'trunk.dock', long: 1.2, thick: 0.105, narrows: 0.12, up: -0.16, droop: -0.14 },
  hide: { part: hide, back: 0x4d4a34, belly: 0x8f8560, mark: 0x26241a, eye: 0xb07a20, marked: 0.7, wet: 0.15 },
};

/**
 * The reptiles the engine has, the winged and the legless among them.
 * @type {Object<string, import('./creature-kinds.js').CreatureRow>}
 */
export const REPTILES = {
  theropod: { title: 'great hunter on two legs', build: THEROPOD, moves: SAURIAN_MANNERS.theropod },
  wingedHunter: { title: 'winged hunter', build: WINGED_SAURIAN, moves: SAURIAN_MANNERS.winged },
  drake: { title: 'drake', breed: {}, moves: DRAKE_MANNER },
  dragon: {
    title: 'dragon',
    recipe: WINGED,
    moves: { stride: 0.8, sway: 0.05, weave: 0.05, rear: 0.3, blow: 1.2, arms: ['fore'], neck: RAISED, wing: GLIDES },
  },
  wyvern: {
    title: 'wyvern',
    recipe: {
      ...WINGED,
      trunk: { part: trunk, pairs: 1, high: 2, long: 2, deep: 0.86, wide: 0.78, falls: -0.18, tuck: 0.6, lean: 0.35 },
      neck: { part: neck, on: 'trunk.neck', long: 1.9, up: 0.85, arch: 0.2, narrows: 0.46 },
      head: { part: head, on: 'neck.poll', shape: 'dragon', long: 0.72, snout: 1.1, deep: 0.9 },
      hindLegs: { part: leg, on: 'trunk.hips', foot: 'claw', toes: 3, thick: 0.2, brawn: 1.4, claw: 0.2 },
      foreLegs: null,
      tail: { part: tail, on: 'trunk.dock', long: 3.6, thick: 0.5, narrows: 0.1, up: -0.05, droop: -0.15 },
      wings: { part: wings, on: 'trunk.shoulders', span: 11, fingers: 3, scallop: 0.2 },
      end: { part: tailEnd, on: 'tail.tip', shape: 'sting', long: 0.55 },
      hide: { part: hide, back: 0x39463a, belly: 0x8a8a62, mark: 0x181d18, eye: 0xd8b020, wet: 0.3, marked: 0.5 },
    },
    moves: { stride: 0.8, sway: 0.05, weave: 0.06, rear: 0.12, neck: RAISED, wing: { ...GLIDES, stroke: 0.65, soars: 0.35 } },
  },
  fourWinged: {
    title: 'four-winged drake',
    recipe: {
      ...WINGED,
      trunk: { part: trunk, high: 1.5, long: 2.5, deep: 0.62, wide: 0.6, falls: 0, tuck: 0.4 },
      neck: { part: neck, on: 'trunk.neck', long: 1.5, up: 0.6, arch: 0.2, narrows: 0.5 },
      head: { part: head, on: 'neck.poll', shape: 'reptile', long: 0.55 },
      hindLegs: { part: leg, on: 'trunk.hips', foot: 'claw', thick: 0.13 },
      foreLegs: { part: leg, on: 'trunk.shoulders', foot: 'claw', thick: 0.12 },
      tail: { part: tail, on: 'trunk.dock', long: 3.4, thick: 0.4, narrows: 0.1, up: -0.2, droop: -0.2 },
      wings: { part: wings, on: 'trunk.shoulders', span: 9.5, broad: 0.72, sweep: -0.12 },
      hindWings: { part: wings, on: 'trunk.hips', span: 7.5, broad: 0.8, sweep: 0.12 },
      horns: null,
      cheeks: null,
      crest: { part: crest, long: 0.1, count: 40 },
      end: { part: tailEnd, on: 'tail.tip', shape: 'blade', long: 0.5 },
      hide: { part: hide, back: 0x2f4650, belly: 0x9a9a80, mark: 0x141c20, eye: 0xe0a030, wet: 0.35, marked: 0.6 },
    },
    moves: { stride: 0.8, sway: 0.06, neck: RAISED, wing: { ...GLIDES, stroke: 0.6, soars: 0.25, after: 0.3 } },
  },
  wingedSerpent: {
    title: 'winged serpent',
    recipe: {
      trunk: { part: trunk, pairs: 0, high: 0.5, long: 2.6 },
      neck: { part: neck, on: 'trunk.neck', long: 2.6, narrows: 0.6 },
      head: { part: head, on: 'neck.poll', shape: 'dragon', long: 0.6 },
      tail: { part: tail, on: 'trunk.dock', long: 3.8, narrows: 0.12 },
      wings: { part: wings, on: 'trunk.shoulders', span: 7.5 },
      crest: { part: crest, long: 0.13, count: 60, from: -0.95, to: 1.9 },
      end: { part: tailEnd, on: 'tail.tip', shape: 'blade', long: 0.5 },
      hide: { part: hide, back: 0x2c4a3e, belly: 0xb0a070, mark: 0x12241c, eye: 0xe0b030, wet: 0.35, wrinkled: 0, marked: 0.5 },
    },
    moves: {
      neck: {
        stand: [-0.4, -0.35, -0.2, 0, 0.35, 0.4, 0.25],
        fight: [-0.6, -0.55, -0.2, 0.3, 0.55, 0.5, 0.1],
        fly: [0, 0, 0, 0, 0, 0, 0.05],
      },
      wing: GLIDES,
    },
  },
  snake: {
    title: 'snake',
    recipe: CRAWLER,
    moves: {
      neck: {
        stand: [0, -0.06, -0.14, -0.1, 0.1, 0.14, 0.1],
        fight: [-0.2, -0.5, -0.5, 0.3, 0.6, 0.4, 0],
        fly: [0, 0, -0.03, -0.04, 0.02, 0.04, 0.03],
      },
    },
  },
  cobra: {
    title: 'cobra',
    recipe: {
      ...CRAWLER,
      trunk: { part: trunk, pairs: 0, high: 0.05, long: 0.42 },
      neck: { part: neck, on: 'trunk.neck', long: 0.86, narrows: 0.72, hood: 0.085 },
      head: { part: head, on: 'neck.poll', shape: 'snake', long: 0.08 },
      tail: { part: tail, on: 'trunk.dock', long: 0.7, narrows: 0.16 },
      hide: {
        part: hide,
        back: 0x2b2519,
        belly: 0xa88f5c,
        mark: 0x0f0c08,
        eye: 0x503818,
        wet: 0.45,
        wrinkled: 0,
        dust: 0.05,
        marked: 0.3,
        raised: 0.5,
      },
    },
    moves: {
      neck: {
        stand: [-0.1, -0.5, -0.62, -0.3, 0.1, 0.35, 1.0],
        fight: [-0.3, -0.6, -0.65, -0.1, 0.45, 0.5, 0.65],
        fly: [0, 0, -0.04, -0.04, 0.02, 0.03, 0.03],
      },
    },
  },
  lizard: {
    title: 'great lizard',
    recipe: SPRAWLER,
    moves: { sway: 0.2, stride: 0.75, lift: 0.1, rear: 0.1, weave: 0.02 },
  },
  crocodile: {
    title: 'crocodile',
    recipe: {
      ...SPRAWLER,
      trunk: { part: trunk, high: 0.54, long: 1.7, deep: 0.42, wide: 0.66, falls: 0, tuck: 0 },
      neck: { part: neck, on: 'trunk.neck', long: 0.42, up: 0, arch: 0, thick: 0.34, wide: 0.46, narrows: 0.62 },
      head: { part: head, on: 'neck.poll', shape: 'crocodile', long: 0.72 },
      hindLegs: { part: leg, on: 'trunk.hips', foot: 'claw', toes: 4, thick: 0.13, out: 0.6, claw: 0.04 },
      foreLegs: { part: leg, on: 'trunk.shoulders', foot: 'claw', toes: 5, thick: 0.11, out: 0.6, claw: 0.04 },
      tail: { part: tail, on: 'trunk.dock', long: 2.1, thick: 0.4, narrows: 0.12, up: -0.16, droop: -0.14 },
      crest: { part: crest, long: 0.075, count: 44, from: -0.9, to: 1, lean: 0.9, thick: 0.9 },
      hide: { part: hide, back: 0x3a3a2a, belly: 0x8c8460, mark: 0x1c1c14, eye: 0xa08020, size: 2.4, raised: 1.7, wet: 0.45, marked: 0.4 },
    },
    moves: { sway: 0.12, stride: 0.6, lift: 0.07, rear: 0.06, weave: 0.01 },
  },
  raptor: {
    title: 'running hunter',
    recipe: {
      trunk: { part: trunk, pairs: 1, high: 1.5, long: 1.15, deep: 0.5, wide: 0.42, falls: -0.1, tuck: 0.5, lean: 0.2 },
      neck: { part: neck, on: 'trunk.neck', long: 0.62, up: 0.95, arch: 0.25, narrows: 0.5 },
      head: { part: head, on: 'neck.poll', shape: 'reptile', long: 0.5, wide: 0.8 },
      legs: { part: leg, on: 'trunk.hips', foot: 'claw', toes: 3, thick: 0.12, brawn: 1.7, claw: 0.09 },
      arms: { part: leg, on: 'trunk.shoulders', foot: 'hand', long: 0.55, thick: 0.055, toes: 3, claw: 0.06, hangs: true },
      tail: { part: tail, on: 'trunk.dock', long: 1.9, thick: 0.3, narrows: 0.12, up: 0.02, droop: 0.1 },
      hide: { part: hide, back: 0x5a4a30, belly: 0xa8946a, mark: 0x2a2016, eye: 0xd0a020, marked: 0.8, wet: 0.1 },
    },
    moves: { stride: 1, sway: 0.04, rear: 0.12, blow: 0.8 },
  },
};
