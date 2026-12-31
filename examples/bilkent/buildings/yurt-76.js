/** 76. Yurt, rooms for one over the canteen. Its plan is in `../dorms/inside/`, beside those of the other dormitories. @module */
export { yurt76 as default } from '../dorms/inside/yurt-76.js';

/** Where `building.html` stands for a picture, in the plan's own metres. */
export const views = [
  { name: 'front', eye: [23.6, 1.7, -46], look: [23.6, 2.5, -29] },
  { name: 'hall', eye: [23.4, 1.65, -27.2], look: [22.8, 1.3, -16] },
  { name: 'canteen', eye: [39.8, 1.65, -16.2], look: [30, 1.2, -26] },
  { name: 'study', eye: [17.2, 1.65, -17], look: [11, 0.9, -27] },
  { name: 'laundry', eye: [0.8, 1.65, -3.2], look: [6, 1, -0.6] },
  { name: 'room', eye: [11.3, 5.05, -3.4], look: [10.9, 4.3, 0] },
  { name: 'corridor', eye: [1, 5.05, -10.8], look: [28, 4.6, -10.8] },
  { name: 'kitchen', eye: [3.3, 5.05, -12.1], look: [0.8, 4.4, -15.3] },
  { name: 'eating', eye: [9.4, 5.05, -12.2], look: [5, 4.2, -15.2] },
];
