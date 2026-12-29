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
  { name: 'Neve Şalom Sinagogu', h: 14, x: -143, z: -119, kind: 'landmark', desc: 'The largest synagogue of the city, opened in 1951.' },
  {
    name: 'Galata Mevlevihanesi',
    h: 14,
    x: 79,
    z: -264,
    kind: 'landmark',
    desc: 'The lodge of the whirling dervishes, founded in 1491; a museum now.',
  },
  { name: 'Kırım Kilisesi', h: 16, x: 244, z: -220, kind: 'landmark', desc: 'The Crimean Memorial Church, finished in 1868.' },
  {
    name: 'Sen Piyer Kilisesi',
    h: 12,
    x: -103,
    z: 88,
    kind: 'landmark',
    desc: 'The church of Saints Peter and Paul, whose back wall is a piece of the Genoese wall.',
  },
  {
    name: 'Kamondo Merdivenleri',
    h: 6,
    x: -33,
    z: 184,
    kind: 'landmark',
    desc: 'Two curving flights that a family of bankers gave the street in the 1870s.',
  },
  {
    name: 'SALT Galata',
    h: 20,
    x: -59,
    z: 195,
    kind: 'landmark',
    desc: 'The Ottoman Bank of 1892; a library and halls for exhibitions today.',
  },
  {
    name: 'Ceneviz Sarayı',
    h: 14,
    x: -106,
    z: 131,
    kind: 'landmark',
    desc: 'What is left of the palace of the Genoese governor, from 1314.',
  },
  {
    name: 'Arap Camii',
    h: 24,
    x: -260,
    z: 143,
    kind: 'landmark',
    desc: 'A friars’ church of the 1320s with its square bell tower, a mosque since the 1470s.',
  },
  {
    name: 'Aşkenaz Sinagogu',
    h: 14,
    x: 76,
    z: 125,
    kind: 'landmark',
    desc: 'The synagogue of those who came from Austria, opened in 1900.',
  },
  { name: 'Surp Pırgiç Kilisesi', h: 12, x: 155, z: 125, kind: 'landmark', desc: 'The church of the Armenian Catholics, from 1834.' },
  { name: 'Avusturya Lisesi', h: 18, x: -53, z: 144, kind: 'landmark', desc: 'The Austrian school of Saint George, founded in 1882.' },
  { name: 'Saint Benoît Lisesi', h: 18, x: 182, z: 39, kind: 'landmark', desc: 'The French school, on this hill since 1783.' },
  { name: 'Alman Lisesi', h: 18, x: 116, z: -221, kind: 'landmark', desc: 'The German school, founded in 1868.' },
  { name: 'Kemankeş Karamustafa Paşa Camii', h: 12, x: 213, z: 322, kind: 'landmark', desc: 'The mosque of Karaköy, from 1642.' },
  { name: 'Yeraltı Camii', h: 9, x: 209, z: 363, kind: 'landmark', desc: 'The mosque under the ground, in the cellar of an old sea fort.' },
  { name: 'Rüstem Paşa Camii', h: 34, x: -458, z: 883, kind: 'landmark', desc: 'Sinan built it about 1561 over the shops of the market.' },
  { name: 'Topkapı Sarayı', h: 44, x: 830, z: 1475, kind: 'landmark', desc: 'The palace of the sultans, from 1459 to the 1850s.' },
  { name: 'Sultanahmet Camii', h: 66, x: 221, z: 2247, kind: 'landmark', desc: 'The mosque with six minarets, finished in 1617.' },
  {
    name: 'Beyazıt Kulesi',
    h: 88,
    x: -863,
    z: 1469,
    kind: 'landmark',
    desc: 'The watch tower against fires, 85 metres of stone, from 1828.',
  },
];

/** Which streets have their names written along them: the wide ones, and the lanes and stairs one comes by from the square. */
export const NAMED = /Caddesi$|^(Camekan|Galata Kulesi|Şahkapısı|Fırçacı|Bereketzade Camii|Bereketzade Medresesi|Horoz|Şahkulu) Sokağı$/;
