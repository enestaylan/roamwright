/** What has a name in Istanbul today: the best places to stand, by their keys, and what the map shows. @module */

/** Where one stands and what one looks at, `[x, metres over the ground there, z]`; the keys 1 to 9 lead there. The visit opens at the first. */
export const views = [
  { name: 'street', eye: [-42.6, 1.7, -52.6], look: [3.6, 27, -0.5], hour: 16.9 },
  { name: 'lane', eye: [20.5, 1.7, 21.4], look: [3.6, 30, -0.5], hour: 16.4 },
  { name: 'square', eye: [6, 1.7, -34.6], look: [-9, 9, -12], hour: 11 },
  { name: 'wall', eye: [24.5, 1.7, -27], look: [3.6, 26, -0.5], hour: 9.5 },
  { name: 'steps', eye: [47, 1.7, 8], look: [3.6, 24, -0.5], hour: 16.2 },
  { name: 'gallery', eye: [1.9, 42.6, 8.9], look: [-176, 10, 964], hour: 17.3, fly: true },
  { name: 'bridge', eye: [62, 8.4, 372], look: [20, 6, 440], hour: 17, fly: true },
  { name: 'quay', eye: [-60, 1.7, 412], look: [20, 6, 440], hour: 11 },
  { name: 'market', eye: [-20.4, 1.7, 418.4], look: [-60, 1, 408], hour: 10 },
];

/** What the map names and a tap or a long look tells of: the square and its streets, the bridge, the mosques across the water. */
export const places = [
  { name: 'Galata Kulesi', x: 3.6, z: -0.5, reach: 11, kind: 'landmark', desc: 'The tower the Genoese raised in 1348.' },
  { name: 'Galata Meydanı', x: 0, z: -26, reach: 14, kind: 'district', desc: 'The square round the tower.' },
  { name: 'Büyük Hendek Caddesi', x: -46, z: -53, kind: 'district', desc: 'Cafés on both sides, the tower at its end.' },
  { name: 'Camekan Sokağı', x: 31, z: 31, kind: 'district', desc: 'Stairs and small shops on the way down to the water.' },
  { name: 'Galata Köprüsü', h: 12, far: 1200, x: -83, z: 620, kind: 'landmark', desc: 'Anglers stand along it from dawn to night.' },
  { name: 'Süleymaniye Camii', h: 62, x: -869, z: 1043, kind: 'landmark', desc: 'Sinan built it from 1550 on the third hill.' },
  { name: 'Yeni Cami', h: 44, x: -176, z: 964, kind: 'landmark', desc: 'The mosque at the southern end of the bridge.' },
  { name: 'Ayasofya', h: 64, x: 489, z: 1901, kind: 'landmark', desc: 'The church of 537, a mosque since 1453.' },
];
