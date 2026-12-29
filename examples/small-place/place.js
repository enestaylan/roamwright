/** What this place is: change any of it and load the page again. Lengths are metres, north is -z. */

/** On its title page and over its map. */
export const name = 'The valley';
/** Decides all that is left to chance: another number, another valley. */
export const seed = 7;

/** The ways through it, each along the points of its line. */
export const roads = [
  {
    name: 'The street',
    line: [
      [-50, 0],
      [50, 0],
    ],
  },
];

/** Where each house stands. It may say more of itself: storeys, w, d, form, style, wall, roof ... */
export const houses = [-36, -18, 0, 18, 36].flatMap(x => [
  { x, z: -11 },
  { x, z: 11 },
]);

/** How many walk about. */
export const people = 20;

/** What else has a name, for the map and the search. */
export const places = [{ name: 'The western hill', x: -190, z: -30, kind: 'landmark', desc: 'From here the whole valley is seen.' }];

/** Where a visitor begins, and what they look at. One flies there, just over the ground; `up: 12` for higher, `fly: false` for on foot. */
export const start = { x: -58, z: 2, look: [0, 0] };
