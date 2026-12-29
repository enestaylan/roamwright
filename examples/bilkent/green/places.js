/**
 * What has a name between the library, the rectorate and Marmara, for the search, the labels and the addresses. The university gives most of these no name of their own that a photograph
 * shows: they are called what they are. `ax`, `az` is where one is set down, looking at the place; `aup` how high over the ground that is, where it is on a deck.
 * @module
 */

const NEARBY = 130; // metres from which the smaller ones are read

/** Rows of `places` (place.js). */
export const GREEN_PLACES = [
  {
    ...{ name: 'Kütüphane Meydanı', kind: 'district', x: 62, z: -71, reach: 14, ax: 22, az: -76 },
    desc: 'The plaza south of the library: granite planks, beds of lavender, three sunk lawns with benches.',
  },
  {
    ...{ name: 'Kütüphane Çimi', kind: 'district', x: 86, z: -92, reach: 12, ax: 101.5, az: -78 },
    desc: 'The lawn east of the library, with its walk between petunias.',
  },
  {
    ...{ name: 'Rektörlük Meydanı', kind: 'district', x: 94, z: -190, reach: 13, ax: 88.6, az: -210 },
    desc: 'The place between the rectorate, the library and Marmara, a pale eye in its middle.',
  },
  {
    ...{ name: 'Meydan Kafe', kind: 'landmark', x: 86, z: -174, reach: 7, ax: 89, az: -160, far: NEARBY },
    desc: 'Tables under green parasols between the lawns of the place.',
  },
  {
    ...{ name: 'Marmara Terası', kind: 'landmark', x: 141, z: -147, reach: 9, ax: 139.4, az: -133, aup: 4.6, far: NEARBY },
    desc: 'The terrace of the refectory, over the valley.',
  },
];
