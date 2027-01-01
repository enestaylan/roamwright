/**
 * Things that belong together, set down as one: chairs round a table, tables to study at, a corner to wait in, a porter's desk with all that is on it, what is
 * before an outer door, a coffee house. Each gives rows of data, as a room's `things` or as a use. Worker-safe.
 *
 * ```js
 * const things = [...porterDesk([2, 1.4, 0], { color: 0x8a5c38 }), ...lounge(0xd8702a, [6, 3]), ...studyTables(0x3b5a78, [6, 8], [9, 8])];
 * const desks = [[4, 12], [7, 12]];
 * things.push({ thing: 'tubeTable', wide: 1.6, deep: 1, places: desks }, { thing: 'chair', places: facingSeats(desks, [-0.4, 0.4], 0.75) });
 * const plan = { name: 'house', storeys: [{ height: 3.4, rooms: { name: 'hall', things, doors: [{ at: [4, 0], wide: 1.8 }] } }] };
 * ```
 *
 * @level part
 * @need an entrance hall, a foyer or a coffee house furnished with groups of things and not with single ones
 * @module
 */
const OAK = 0x9a6b3c,
  STEEL = 0x9ea3a6,
  DESK_TOP = 0.74, // metres: how high the worktop of a porter's desk is
  LOW = 0.45; // and the table of a lounge

/**
 * Sets chairs round the middle of a table, each facing it.
 *
 * @param {string} thing The kind of chair.
 * @param {number[]} middle `[x, z]`, metres.
 * @param {number} many How many chairs.
 * @param {number} far Metres from the middle to each.
 * @param {object} [more={}] The chairs' own words, as `color`.
 * @returns {object} A row for a room's `things`.
 */
export const seatedRound = (thing, [x, z], many, far, more = {}) => ({
  ...{ thing, ...more },
  places: Array.from({ length: many }, (_, i) => {
    const turn = ((i + 0.5) * 2 * Math.PI) / many;
    return [x + Math.sin(turn) * far, z + Math.cos(turn) * far, turn + Math.PI];
  }),
});

/**
 * Pairs of chairs facing each other across tables. The two chairs at each station come together in the list.
 *
 * @param {number[][]} middles Table centres `[x, z, yaw]` in metres and radians. Without a yaw the long edge runs along x.
 * @param {number[]} offsets Positions along that edge measured from the centre, in metres.
 * @param {number} reach From the centre line to each chair in metres, including the space beyond the edge.
 * @returns {number[][]} Places for a chair row, facing inwards.
 */
export const facingSeats = (middles, offsets, reach) =>
  middles.flatMap(([x, z, yaw = 0]) => {
    const [along, out] = [Math.cos(yaw), Math.sin(yaw)];
    return offsets.flatMap(dx => [
      [x + dx * along - reach * out, z - dx * out - reach * along, yaw],
      [x + dx * along + reach * out, z - dx * out + reach * along, yaw + Math.PI],
    ]);
  });

/**
 * Even places on an arc, for desks along a curved wall, seats in curved rows or bookcases that radiate from a middle.
 *
 * @param {object} arc
 * @param {number[]} arc.at Its middle `[x, z]`, metres.
 * @param {number} arc.radius Metres.
 * @param {number} arc.from Radians: 0 is +x, a quarter of a turn on is +z. @param {number} arc.to
 * @param {number} arc.many How many places, the first and the last on the ends of the arc.
 * @param {number} [turn=0] Radians. As it is, each place looks outwards with its broad side along the arc; `Math.PI` looks
 *   at the middle, `Math.PI / 2` sets the broad side along the radius.
 * @returns {number[][]} `[x, z, yaw]` for the `places` of a thing or the middles of `facingSeats`.
 */
export const placesOnArc = ({ at: [x, z], radius, from, to, many }, turn = 0) =>
  Array.from({ length: many }, (_, i) => {
    const angle = many > 1 ? from + ((to - from) * i) / (many - 1) : (from + to) / 2;
    return [x + Math.cos(angle) * radius, z + Math.sin(angle) * radius, Math.PI / 2 - angle + turn];
  });

/**
 * Furnishes a place to work between two lectures: round tables, each with four chairs.
 *
 * @param {number} color The chairs' colour.
 * @param {...number[]} middles The tables' `[x, z]`, metres.
 * @returns {object[]} Rows for a room's `things`.
 */
export const studyTables = (color, ...middles) => [
  { thing: 'roundTable', wide: 1.1, places: middles },
  ...middles.map(middle => seatedRound('shellChair', middle, 4, 0.86, { shell: color })),
];

/**
 * Furnishes a place to sit and wait: low round tables with a paper and a cup on each, and three tub chairs round it.
 *
 * @param {number} color The colour of the chairs' cloth.
 * @param {...number[]} middles The tables' `[x, z]`, metres.
 * @returns {object[]} Rows for a room's `things`.
 */
export const lounge = (color, ...middles) => [
  { thing: 'roundTable', wide: 0.7, high: LOW, places: middles },
  { thing: 'papers', y: LOW, places: middles.map(([x, z], i) => [x + 0.08, z - 0.06, i + 0.4]) },
  { thing: 'cup', y: LOW, places: middles.map(([x, z]) => [x - 0.16, z + 0.14]) },
  ...middles.map(middle => seatedRound('tubChair', middle, 3, 1.02, { cloth: color })),
];

/**
 * Sets tables out of doors before a coffee house, each under a parasol with chairs round it, cups on some of them.
 *
 * @param {number[][]} middles The tables' `[x, z]`, metres.
 * @param {object} [told]
 * @param {number} [told.y=0] How high the land is there.
 * @param {number} [told.color] The chairs' colour.
 * @param {number[]} [told.chairs] Seats per table in order. Unspecified tables take four, or three at every third table.
 * @param {number[]} [told.cloth] The parasols' colours, which go round by panels.
 * @param {number} [told.reach=1.5] From a parasol's pole to its rim, metres.
 * @returns {{ things: object[], parasols: object }} Rows for the `things` and for the `parasols` of what stands around a house.
 */
export const terrace = (middles, { y = 0, color = 0x6a5a48, chairs = [], cloth = [0xd9692a], reach = 1.5 } = {}) => ({
  things: [
    { thing: 'roundTable', wide: 0.9, y, places: middles },
    {
      thing: 'cup',
      y: y + DESK_TOP,
      places: middles.filter((_, i) => i % 3 !== 1).map(([x, z], i) => [x + (i % 2 ? 0.24 : -0.26), z + 0.16]),
    },
    ...middles.map((middle, i) => seatedRound('shellChair', middle, chairs[i] ?? (i % 3 === 2 ? 3 : 4), 0.84, { shell: color, y })),
  ],
  parasols: { places: middles, y, reach, sides: 8, height: 2.5, colours: cloth },
});

// A place told along and out from another, `[x, z, yaw]`, in the frame that one is told in.
const placedFrom =
  ([x, z, yaw]) =>
  (u, v, turn = 0) => [x + u * Math.cos(yaw) + v * Math.sin(yaw), z - u * Math.sin(yaw) + v * Math.cos(yaw), yaw + turn];

/**
 * Sets what is found before the outer door of a house: a mat, a lamp on the wall to either side, and the bins for sorting beside it.
 *
 * @param {number[]} place `[x, z, yaw]`: the middle of the door in the face of the wall, and the way out.
 * @param {object} [told]
 * @param {number} [told.wide=1.8] How broad the door is, metres.
 * @param {number} [told.y=0] The height of its sill.
 * @param {boolean} [told.lamps=true] Whether it has lamps: none under a canopy that has its own.
 * @param {number | null} [told.bins=null] How far to the side of the door's middle the bins stand, metres; none unless given, for the ground must be level there.
 * @returns {object[]} Rows as `things` around a house take them.
 */
export const atDoor = (place, { wide = 1.8, y = 0, lamps = true, bins = null } = {}) => {
  const at = placedFrom(place);
  return [
    { thing: 'doormat', wide: Math.max(1.2, wide), deep: 0.9, y, places: [at(0, 0.62)] },
    lamps && { thing: 'wallGlobe', y: y + 2.1, places: [at(-wide / 2 - 0.5, 0.02), at(wide / 2 + 0.5, 0.02)] },
    bins !== null && { thing: 'sortingBins', y, places: [at(bins, 0.36)] },
  ].filter(Boolean);
};

/**
 * Sets the porter's desk of an entrance hall with what is on it and behind it: a screen, a telephone, papers and a cup, a chair, a cabinet for the keys.
 *
 * @param {number[]} place `[x, z, yaw]`: its middle, and where who sits at it looks.
 * @param {object} [look={}] The desk's own words, as `color` and `wide`.
 * @returns {object[]} Rows for a room's `things`.
 */
export const porterDesk = (place, look = {}) => {
  const at = placedFrom(place);
  return [
    { thing: 'receptionDesk', ...look, places: [at(0, 0)] },
    { thing: 'monitor', y: DESK_TOP, places: [at(-0.45, 0.02, Math.PI - 0.2)] },
    { thing: 'keyboard', y: DESK_TOP, places: [at(-0.4, -0.24, Math.PI)] },
    { thing: 'deskPhone', y: DESK_TOP, places: [at(0.55, -0.1, Math.PI + 0.3)] },
    { thing: 'papers', y: DESK_TOP, places: [at(0.12, -0.18, 0.2)] },
    { thing: 'cup', y: DESK_TOP, places: [at(0.3, 0.05)] },
    { thing: 'swivelChair', places: [at(-0.1, -0.85, 0.35)] },
    { thing: 'filingCabinet', places: [at(0.95, -1.3)] },
  ];
};

/**
 * A counter with coffee and cake, and tables before it.
 *
 * @param {object} o
 * @param {number[]} o.chairs The colours of the chairs, by turns.
 * @param {number} [o.counter=0x9a6b3c] The colour of its counters.
 * @param {number} [o.top=0x9a6b3c] And of the tables' tops.
 * @param {number[]} [o.rows=[3, 3]] Tables, `[across, down]`.
 * @returns {object[]} A use, as a room and `furnishRoom` take it.
 */
export const coffeeHouse = ({ chairs, counter = OAK, top = OAK, rows: [across, down] = [3, 3] }) => [
  { thing: 'cakeCounter', against: 'back', along: 0.34, off: 1.1, told: { wide: 1.8, color: counter } },
  { thing: 'coffeeCounter', next: 0.02, told: { wide: 2, color: counter } },
  { thing: 'menuBoard', against: 'back', anyway: true, along: 0.5, off: 0, up: 1.9 },
  { thing: 'drinksCabinet', against: 'back', along: 0.1 },
  { thing: 'steelShelves', against: 'back', along: 0.92, told: { color: STEEL } },
  ...Array.from({ length: across * down }, (_, i) => ({
    ...{ thing: 'roundTable', told: { wide: 0.75, wood: top } },
    along: [((i % across) + 0.5) / across, 0.48 + (0.46 * (Math.floor(i / across) + 0.5)) / down],
    seats: ['shellChair', { shell: chairs[i % chairs.length] }],
    many: 1,
    bears: i % 2 ? [['cup', -0.3, 0.3]] : [['cup', 0.4, 0.2], ['plate', -0.3, -0.3]], // prettier-ignore
  })),
  { thing: 'sortingBins', against: 'front', along: 0.92 },
];
