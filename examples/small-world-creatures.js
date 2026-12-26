/**
 * Five kinds of creature of the small world's own (docs/make-a-new-creature.md): a six-legged beast put together from parts, which walks its pasture in a herd, a
 * new breed of dog, one of horse, one of gull, which flies over the bay in a flock, and a wyvern that circles above
 * them.
 * @module
 */
import { CANINE_EARS } from 'roamwright/geometry/animals/canine-ears.js';
import { head, leg, neck, trunk } from 'roamwright/geometry/animals/creature-parts.js';
import { tail } from 'roamwright/geometry/animals/creature-tail.js';
import { coat, ears, horns, mane } from 'roamwright/geometry/animals/creature-wear.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('creature', 'moorox', {
  title: 'moor ox',
  recipe: {
    trunk: { part: trunk, high: 1.5, pairs: 3, build: 1.15, hump: 0.14, tuck: 0.15 },
    neck: { part: neck, on: 'trunk.neck', up: 0.3 },
    head: { part: head, on: 'neck.poll', long: 0.54, wide: 1.12, deep: 1.1 },
    hindLegs: { part: leg, on: 'trunk.hips', foot: 'cloven', brawn: 1.15 },
    middleLegs: { part: leg, on: 'trunk.middle', foot: 'cloven', brawn: 1.1 },
    foreLegs: { part: leg, on: 'trunk.shoulders', foot: 'cloven', brawn: 1.2 },
    tail: { part: tail, on: 'trunk.dock', long: 0.9, brush: 0.2 },
    ears: { part: ears, on: 'head.brow', lift: -0.3, long: 0.8 },
    horns: { part: horns, on: 'head.brow', long: 0.9, thick: 0.11, out: 1.2, back: 0.3, curl: -1.4, inward: 1.3 },
    mane: { part: mane, long: 0.3, beard: 0.8, back: 0.5 },
    coat: { part: coat, color: 0x6b4a32, back: 0x35261c, belly: 0x8d6e50, long: 0.07 },
  },
});

defineKind('creature', 'moorhound', {
  title: 'moor hound',
  breed: { like: 'hound', leg: 0.57, long: 1.05, girth: 0.92, ear: CANINE_EARS.streetDog, tail: [1.25, 0.3, 1.1], fur: 0.8, ruff: 0.7 },
  high: 0.72,
  coat: { color: 0x6f6a66, back: 0x37393d, belly: 0xb9b3a8 },
});

defineKind('creature', 'moor pony', {
  title: 'moor pony',
  breed: { like: 'horse', girth: 1.1, bone: 1.12, neck: [0.92, 1.12, 0.44], head: 1.14, mane: 1.5, tail: 1.15, feather: 0.4 },
  high: 1.25,
  coat: { color: 0x8a6a48 },
});

defineKind('creature', 'moor tern', {
  title: 'moor tern',
  breed: { like: 'gull', size: 0.72, fork: 0.5, bill: { length: 0.045, hook: 0.1 } },
  coat: { color: 0xe4e6e6, back: 0x7f8a92, wing: 0x7f8a92, flight: 0x3a4046, head: 0x1f2226, horn: 0xa8352a, leg: 0xa8352a },
});

defineKind('creature', 'bay wyvern', {
  title: 'bay wyvern',
  like: 'wyvern',
  told: {
    wings: { span: 14, broad: 0.85 },
    neck: { long: 1.5 },
    end: { shape: 'blade' },
    hide: { back: 0x3c4a55, belly: 0xb9b49c, mark: 0x1a2228 },
  },
});
