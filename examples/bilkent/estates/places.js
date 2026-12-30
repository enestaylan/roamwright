/**
 * The names of the estates and what lies in them, for the map, the search and whoever taps them: each at a spot one can stand on.
 * @module
 */
/** Rows as `places` of `place.js` has them. */
export const estatePlaces = [
  {
    ...{ name: 'Çamlık Sitesi', x: 121, z: -1364, reach: 150, kind: 'district' },
    desc: 'The first of the two estates, its streets named after birds: towers, long blocks over a row of shops, and rows of houses among pines.',
  },
  {
    ...{ name: 'Bilkent Park Sitesi', x: 868, z: -1236, reach: 150, kind: 'district' },
    desc: 'The second estate, of 1996: chains of stepped blocks bent round a wood of black pines, towers over car decks, and villas in the west.',
  },
  { name: 'BİL & ÇAM MARKET', x: 66, z: -1370, reach: 8, kind: 'landmark', far: 130, desc: 'The grocer among the shops of Eldem Sokak.' },
  {
    name: 'Bilkent Göleti',
    x: 720,
    z: -979,
    reach: 90,
    kind: 'landmark',
    desc: 'The pond below the estates, behind its dam, with a deck out on the water.',
  },
  {
    ...{ name: 'Sports International', x: 1134, z: -1545, reach: 70, kind: 'landmark' },
    desc: 'The sports club: tennis courts under white halls, pools, and cars parked under roofs of solar panels.',
  },
];
