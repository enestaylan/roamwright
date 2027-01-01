/** 75. Yurt, rooms for one, with a wing to the east. Its plan is in `../dorms/inside/`, beside those of the other dormitories. @module */
export { yurt75 as default } from '../dorms/inside/singles.js';

/** Where `building.html` stands for a picture, in the plan's own metres. */
export const views = [
  { name: 'front', eye: [23, 1.7, -46], look: [23, 2.5, -29] },
  { name: 'hall', eye: [23, 1.65, -27.2], look: [22.8, 1.3, -16] },
  { name: 'common', eye: [30, 1.65, -16], look: [37, 1, -26] },
  { name: 'wing', eye: [27, 5.05, -4.8], look: [50, 4.6, -4.8] },
];
