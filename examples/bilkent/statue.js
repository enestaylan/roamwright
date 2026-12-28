/** The founder in bronze, as `createStatue` takes him: an elderly man in a suit who looks north over the square, his right hand on the books beside him. @module */
import { todaysGarments } from 'roamwright/geometry/people/wardrobe-today.js';
import { STATUE } from './square.js';

const HAND = [0.42, 0.95, 0.13]; // where his right one lies, metres of a man as tall as he was

export const founder = {
  person: {
    ...{ seed: 5, age: 74, size: 0.97, build: 1.22, hairStyle: 'short' },
    wears: [
      { cut: 'shoes' },
      { cut: 'trousers', wide: 1.14, folds: 0.6 },
      { cut: 'buttoned shirt', open: false },
      { cut: 'tie' },
      { cut: 'blazer', folds: 0.35 },
    ],
  },
  people: { kinds: todaysGarments() },
  move: ['reach', { to: HAND, hand: 'right' }],
  glasses: { lens: [0.05, 0.043], square: 0.2, rim: 0.0034, heavy: 1.3 },
  // the pillar at his right side, and the books on it, one over the front edge
  beside: [
    { thing: 'stonePillar', at: [-0.43, 0, 0.1], wide: 0.27, high: 0.8 },
    { thing: 'book', at: [-0.43, 0.8, 0.14], wide: 0.24, long: 0.33, thick: 0.05, turn: 0.1 },
    { thing: 'book', at: [-0.42, 0.85, 0.12], wide: 0.21, long: 0.3, thick: 0.04, turn: -0.12 },
  ],
  touched: [
    { at: [-0.33, 0.1, 0.24], r: 0.1 },
    { at: [0.1, 0.05, 0.2], r: 0.1 },
  ],
  ...{ stuff: 'bronze', tall: 3, age: 0.55, seed: 4 },
  baseColour: 0x6b4f49,
  base: {
    foot: { wide: 1.5, top: 1.1, high: 0.65, ledge: 0.55 },
    shaft: { wide: 1.1, high: 0.85, neck: 0.1 },
    slab: { wide: 0.95, high: 0.15 },
    name: { text: 'İHSAN DOĞRAMACI', high: 0.075, fit: 0.9 },
    words: {
      text: 'AZERBAYCAN CUMHURBAŞKANI\nHAYDAR ALİYEV TARAFINDAN\nBİLKENT ÜNİVERSİTESİNE ARMAĞAN EDİLMİŞTİR.\n26 HAZİRAN 2002',
      ...{ high: 0.036, fit: 1.3 },
    },
    sideWords: {
      text: '"BU HEYKEL BİR MİLLET, İKİ BAĞIMSIZ DEVLETİN\nKARDEŞLİĞİNİ PEKİŞTİRMİŞTİR."\nAZERBAYCAN CUMHURBAŞKANI HAYDAR ALİYEV',
      ...{ high: 0.036, fit: 1.3 },
    },
  },
  ...{ x: STATUE.x, y: STATUE.y, z: STATUE.z, yaw: Math.PI },
};
