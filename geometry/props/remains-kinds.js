/**
 * The recipes of what is left of the dead: skulls and bones by themselves, strewn or heaped, a skeleton as it lies, a beast's carcass, a grave.
 *
 * @level whole
 * @module
 */
import { beastSkull, skull } from './bone-parts.js';
import { hipBones, limbBones, longBone, ribcage } from './skeleton-parts.js';
import { graveMound } from './grave-parts.js';
import { sward } from './ground-parts.js';
import { ROCK } from './rock-kinds.js';
import { stone } from './rock-parts.js';
import { spread } from './spread.js';
import { standingBones } from './standing-bones.js';

const SKULL = { title: 'Skull', recipe: { skull: { part: skull } } },
  BONE = { title: 'Bone', recipe: { bone: { part: longBone } } },
  RIBS = {
    title: 'Ribs',
    usual: { wide: 0.34, long: 0.42 },
    recipe: { ribs: { part: ribcage, spine: 0, ribs: 8, missing: 0.3, snapped: 0.5, rolled: 1.1 } },
  };

/**
 * What is left of people and beasts, by name.
 * @type {Object<string, { title: string, usual?: object, recipe: object, bars?: boolean }>}
 */
export const REMAINS = {
  skull: SKULL,
  bone: BONE,
  ribs: RIBS,
  beastSkull: { title: 'Skull of a beast', recipe: { skull: { part: beastSkull } } },
  // on its back, the head to +x
  skeleton: {
    title: 'Skeleton',
    recipe: {
      ribs: { part: ribcage, long: 0.4, wide: 0.28, high: 0.2 },
      skull: { part: skull, on: 'ribs.neck', tipped: 1.1 },
      hips: { part: hipBones, on: 'ribs.hips' },
      arms: { part: limbBones, on: 'ribs.shoulders', long: 0.56, bent: 0.5 },
      legs: { part: limbBones, on: 'hips.legs', long: 0.84, bent: 0.25, hand: 0.2 },
    },
    bars: false,
  },
  // a great beast on two legs, stood up again as it walked
  standingSkeleton: { title: 'Skeleton of a great beast', recipe: { bones: { part: standingBones } } },
  // an ox or a horse, fallen on its side
  carcass: {
    title: "Beast's carcass",
    recipe: {
      ribs: { part: ribcage, long: 0.95, wide: 0.6, high: 0.72, ribs: 13, spine: 0.32, rolled: 1.35 },
      skull: { part: beastSkull, on: 'ribs.neck' },
      forelegs: { part: limbBones, on: 'ribs.shoulders', long: 0.9, thick: 0.045, bent: 0.9, toes: 1, hand: 0.2 },
      hips: { part: hipBones, on: 'ribs.hips', wide: 0.46, swung: 0.9 },
      hindlegs: { part: limbBones, on: 'hips.legs', long: 1, thick: 0.05, bent: 0.7, toes: 1, hand: 0.22 },
    },
    bars: false,
  },
  strewnBones: {
    title: 'Bones strewn about',
    usual: { wide: 2.4, deep: 1.8 },
    recipe: {
      bones: {
        part: spread,
        things: [BONE, BONE, RIBS, BONE, SKULL],
        lay: 'strewn',
        count: 14,
        turned: 6.2,
        mixed: true,
        told: { detail: 1 },
      },
    },
    bars: false,
  },
  boneHeap: {
    title: 'Heap of bones',
    usual: { wide: 1.6, deep: 1.3 },
    recipe: {
      bones: { part: spread, things: [BONE, BONE, SKULL, BONE], lay: 'heaped', count: 60, turned: 2.6, mixed: true, told: { detail: 1 } },
    },
  },
  // a mound of earth over the dead with stones laid on it, one set up at the head; `marker: null` for one that is not marked
  grave: {
    title: 'Grave',
    recipe: {
      mound: { part: graveMound },
      cairn: {
        part: spread,
        on: 'mound.back',
        things: [ROCK.rock],
        lay: 'strewn',
        count: 16,
        turned: 6.2,
        told: { wide: 0.2, made: 'field', sunk: 0.5, detail: 1 },
      },
      marker: { part: stone, on: 'mound.head', wide: 0.42, high: 0.8, deep: 0.16, made: 'slab' },
    },
  },
  // one that was left to itself: sunk, and grown over with what grows there
  grassyGrave: {
    title: 'Grave grown over',
    usual: { long: 2.2, wide: 1.1, high: 0.36, earth: 0x7c7a4a },
    recipe: { mound: { part: graveMound }, growth: { part: sward, on: 'mound.back', wide: null, high: 0.2, flowers: 0.35 } },
    bars: false,
  },
};
