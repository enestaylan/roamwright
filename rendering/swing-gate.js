import { Group } from 'three';
import { GB } from '../geometry/builder.js';
import { C } from '../geometry/primitives.js';

/**
 * Builds a pair of iron-bound leaves. The portal's centre is the origin,
 * the passage faces -z, and the leaves swing into +z.
 * @param {object} options
 * @param {number} options.width Width between the hinges in metres.
 * @param {number} options.height Height of each leaf in metres.
 * @param {import('three').Material} options.wood Timber material.
 * @param {import('three').Material} options.iron Strap and bolt material.
 * @param {() => number} options.random Seeded weathering variation.
 * @returns {{group: Group, open: (share: number) => void}}
 */
export function createSwingGate({ width, height, wood, iron, random }) {
  const group = new Group(),
    leaves = [new Group(), new Group()],
    half = width / 2,
    planks = Math.ceil(half / 0.28),
    plank = half / planks;
  for (let i = 0; i < leaves.length; i++) {
    const leaf = leaves[i],
      side = i === 0 ? -1 : 1,
      boards = new GB(),
      straps = new GB();
    leaf.position.x = side * half;
    for (let p = 0; p < planks; p++) {
      const x = -side * (p + 0.5) * plank;
      boards.box(x, 0.025, 0, plank - 0.012, height - random() * 0.045, 0.22, C(0x514032, 0.2, random));
    }
    for (const row of [0.16, 0.46, 0.83]) {
      const y = row * height;
      straps.box((-side * half) / 2, y, -0.13, half - 0.12, 0.13, 0.045, C(0x414346));
      boards.box((-side * half) / 2, y - 0.05, 0.16, half - 0.08, 0.23, 0.16, C(0x46362b, 0.13, random));
      for (let x = 0.16; x < half - 0.12; x += 0.26) straps.box(-side * x, y + 0.045, -0.159, 0.044, 0.043, 0.035, C(0x27292a));
    }
    boards.mesh(wood, leaf);
    straps.mesh(iron, leaf);
    group.add(leaf);
  }
  function open(share) {
    const angle = share * 1.48;
    leaves[0].rotation.y = -angle;
    leaves[1].rotation.y = angle;
  }
  return { group, open };
}
