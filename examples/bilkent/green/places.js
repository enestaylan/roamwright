/**
 * What has a name between the library, the rectorate and Marmara, for the search, the labels and the addresses. The university gives most of these no name of their own that a photograph
 * shows: they are called what they are.
 * @module
 */

const NEARBY = 130; // metres from which the smaller ones are read

/** Rows of `places` (place.js). */
export const GREEN_PLACES = [
  {
    ...{ name: 'Kütüphane Meydanı', called: 'Library Plaza', kind: 'district', x: 62, z: -71, reach: 14 },
    desc: 'The plaza south of the library: granite planks, beds of lavender, three sunk lawns with benches.',
  },
  {
    ...{ name: 'Kütüphane Çimi', called: 'Library Green', kind: 'district', x: 86, z: -92, reach: 12 },
    desc: 'The lawn east of the library, with its walk between petunias.',
  },
  {
    ...{ name: 'Rektörlük Meydanı', called: 'Rectorate Square', kind: 'district', x: 94, z: -190, reach: 13 },
    desc: 'The place between the rectorate, the library and Marmara, a pale eye in its middle.',
  },
  {
    ...{ name: 'Meydan Kafe', called: 'Square Café', kind: 'landmark', x: 86, z: -174, reach: 7, far: NEARBY },
    desc: 'Tables under green parasols between the lawns of the place.',
  },
  {
    ...{ name: 'Marmara Terası', called: 'Marmara Terrace', kind: 'landmark', x: 141, z: -147, reach: 9, far: NEARBY },
    desc: 'The terrace of the refectory, over the valley.',
  },
];

/** The views of the green in the campus guide. */
export const GREEN_VIEWS = [
  { name: 'library-plaza', place: 'Kütüphane Meydanı', eye: [87.3, 2.4, -63.8], look: [38, 1.35, -78], hour: 10 },
  { name: 'library-green', place: 'Kütüphane Çimi', eye: [71.5, 1.7, -79.5], look: [55, 2, -92], hour: 10 },
  { name: 'rectorate-square', place: 'Rektörlük Meydanı', eye: [109, 18, -136], look: [77, 1, -174], hour: 11, fly: true },
  { name: 'square-cafe', place: 'Meydan Kafe', eye: [87.8, 1.7, -186.8], look: [86, 1.45, -174], hour: 12 },
  // Both heights are from the hillside below. The deck is level at -7.4 m.
  { name: 'marmara-terrace', place: 'Marmara Terası', eye: [140.75, 5.09, -139.5], look: [141.6, 5.65, -152], fly: true, hour: 12.5 },
];
