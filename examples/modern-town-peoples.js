/**
 * The town-of-today page's own people, told once: they have four arms and go among the others in the clothes of the town (`?meet=weavers`).
 * @module
 */

import { defineKind } from '../runtime/kinds/kinds.js';

defineKind('people', 'weavers', {
  title: 'Weavers',
  also: ['four arms'],
  look: { size: 1.06, skin: 0x8f969b, hair: 0x1d2430, hands: { joints: [0.052, 0.034, 0.026] } }, // a little tall, long in the finger
  shoulders: [1.43, 1.24], // a pair of arms at each
  face: { man: { eyes: [0xc9a227], long: 1.06 }, woman: { eyes: [0xc9a227] } },
  gait: 'loping',
  apart: 0.9, // metres they keep from whoever they step round
  wind: 1.4, // their hair is light
});

/**
 * Who is met in the streets, for `createStreetLife`.
 * @param {?string} name A people to put among the city's own, one of five; null for none.
 * @returns {Record<string, number>}
 */
export const metWith = name => ({ city: 4, ...(name && { [name]: 1 }) });
