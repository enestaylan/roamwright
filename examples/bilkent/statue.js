/** The founder in bronze, as `createStatue` takes him: an elderly man in a suit who looks north over the square, his right hand on the books beside him. @module */
import { todaysGarments } from 'roamwright/geometry/people/wardrobe-today.js';
import { STATUE } from './square.js';

const HAND = [0.315, 0.908, 0.14]; // where his right one lies, metres of a man as tall as he was

/** The founder's statue in the words of `createStatue`: who he is, what he wears, what stands beside him, and his plinth with its words. */
export const founder = {
  person: {
    ...{ seed: 5, age: 74, size: 0.97, build: 1.08, hairStyle: 'receding', hands: { hold: ['slack', 'flat'] } },
    // full cheeks and a heavy jaw, a high forehead, the corners of the mouth a little up
    person: {
      traits: {
        ...{ fat: 0.85, full: 0.5, hollow: -0.1, neckW: 1.3, jaw: 0.45, chin: 0.8, forehead: 0.5 },
        ...{ smile: 0.8, corners: 0.5, lips: 0.9, noseW: 1.1, brow: 0.45, browIn: 0.35, socket: 0.75 },
      },
    },
    wears: [
      { cut: 'shoes' },
      { cut: 'trousers', wide: 1.1, knee: 1.05, ankle: 1.02, folds: 0.35, taut: 0.75 },
      {
        // close to the body under a jacket that is to hang smooth over it
        ...{ cut: 'buttoned shirt', open: false, hem: 1, neck: { loose: -0.016, deep: -0.012 } },
        ...{ shape: 1, wide: 0.97, hips: 0.97, stiff: 0.8, deep: 0, folds: 0 },
        collar: { stand: 0.031, falls: 0.04, point: 0.066, spread: 0.45, open: 0.012, close: 0.008 },
      },
      { cut: 'tie', up: 0.028, within: 0.013 },
      // closed by one button, and falling open under it
      {
        ...{ cut: 'blazer', folds: 0.05, shape: 0.44, buttonsAt: [1.045], flaps: true, square: 0xdddddd },
        ...{ arms: 1.06, mouth: 1.08, flanks: 0.28, lean: 0.12, deep: 0, pressed: 0.3, neck: { loose: -0.012 } },
        collar: { stand: 0.026, falls: 0.044, close: 0.012 },
        open: [[1.47, 0.058], [1.06, 0.002], [1.03, 0.002], [0.9, 0.03], [0.76, 0.075]], // prettier-ignore
      },
    ],
  },
  people: { kinds: todaysGarments() },
  move: ['reach', { to: HAND, hand: 'right' }],
  lays: 'right',
  glasses: { lens: [0.045, 0.041], square: 0.05, rim: 0.0034, heavy: 1.3 },
  // the pillar at his right side, and the books on it, one over the front edge
  beside: [
    { thing: 'stonePillar', at: [-0.325, 0, 0.17], wide: 0.21, high: 0.8 },
    { thing: 'book', at: [-0.325, 0.8, 0.19], wide: 0.2, long: 0.28, thick: 0.05, turn: 0.1 },
    { thing: 'book', at: [-0.32, 0.85, 0.18], wide: 0.18, long: 0.25, thick: 0.04, turn: -0.12 },
  ],
  stuff: { colour: 0x989079, film: 0x8a9388, dirt: 0x2b2a24, bright: 0xa0966f, metal: 0.14, rough: 0.5, grain: 0.08 },
  ...{ tall: 2.8, offset: [0.12, 0], age: 0.45, seed: 4 },
  ...{ baseColour: 0x8a675d, baseAge: 0.12 }, // polished: the rain leaves little on it
  base: {
    foot: { wide: 1.65, top: 1.25, high: 0.65, ledge: 0.55 },
    shaft: { wide: 1.25, high: 0.85, neck: 0.1 },
    slab: { wide: 1.16, high: 0.15 },
    name: { text: 'İHSAN DOĞRAMACI', high: 0.09, stroke: 0.13, fit: 1.05 },
    words: {
      text: 'AZERBAYCAN CUMHURBAŞKANI\nHAYDAR ALİYEV TARAFINDAN\nBİLKENT ÜNİVERSİTESİNE ARMAĞAN EDİLMİŞTİR.\n26 HAZİRAN 2002',
      ...{ high: 0.04, stroke: 0.13, fit: 1.45 },
    },
    sideWords: {
      text: '"BU HEYKEL BİR MİLLET, İKİ BAĞIMSIZ DEVLETİN\nKARDEŞLİĞİNİ PEKİŞTİRMİŞTİR."\nAZERBAYCAN CUMHURBAŞKANI HAYDAR ALİYEV',
      ...{ high: 0.04, stroke: 0.13, fit: 1.45 },
    },
  },
  ...{ x: STATUE.x, y: STATUE.y, z: STATUE.z, yaw: Math.PI },
};
