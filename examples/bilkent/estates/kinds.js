/**
 * How each kind of house of the estates round Ankuva and Bilkent Center is built: the engine's estate houses (`CITY_STYLES`) in the colours of photographs taken from their streets
 * and from the air. `storeys` is what the photographs and the shadows show, for the map often knows no better than four.
 * @module
 */
const WHITE = [0xefebe0, 0xe9e5d9],
  BROWN = [0x4a3a30, 0x53413a],
  STAIR = { balconies: 1, oriels: 1, glazedStair: 1, coolers: 0.45 },
  ROUND = { at: 'columns', every: 2, kinds: 'curved', depth: 1.4, afar: true, things: { plants: 0.2, cooler: 0.2 } },
  // a strip of another colour that stands on the ground and ends in a gable over the eaves
  FIELD = { windows: [1], depth: 0.43, at: 'every', apart: 2, foot: 'ground', gable: true },
  VILLA = { like: 'estateHouse', trim: ['render', WHITE], frames: [0xe9e6dc], shutters: [0xe8e2d2, 0xdfd8c6] };

/** Each kind: the style its houses are built by, how many storeys they have and about how old they are. */
export const KINDS = {
  // Bilkent Park: the long chains, one sage and yellow, the other rose and white, their fields ending in small gables, round balconies glazed in or with white rails
  green: {
    storeys: 8,
    age: 26,
    style: {
      like: 'estateSlab',
      walls: [['render', [0x868a6d, 0x81866a]]],
      trim: ['render', [0xe6dfc2]],
      frames: BROWN,
      bays: { ...FIELD, walls: [['render', [0xdccfa6, 0xd6c89d]]] },
    },
  },
  rose: {
    storeys: 8,
    age: 26,
    style: {
      like: 'estateSlab',
      walls: [['render', [0xcdae9c, 0xc8a896]]],
      trim: ['render', WHITE],
      frames: BROWN,
      bays: { ...FIELD, walls: [['render', [0xe9e3d8, 0xb7a498]]] },
    },
  },
  // the white block over a passage in the middle of the rose one, its stair behind glass
  link: { storeys: 5, age: 26, style: { like: 'estateLink', walls: [['render', [0xece7da]]], trim: ['render', WHITE] } },
  // the bent arcades of shops between a chain and its tower, pale bands one over the other, a walk on top
  arcade: {
    ...{ storeys: 2, age: 26 },
    style: {
      ...{
        like: 'estateLink',
        walls: [['render', [0xd9ceb6]]],
        trim: ['render', [0xdfd6c2]],
        grounds: [['lobby', 1]],
        ground: 4,
        bays: null,
        balconies: null,
        glazedStair: null,
      },
      ...{ roofs: [['concrete', [0xa39c90]]], extras: { coolers: 0.4 } },
    },
  },
  // the yellow towers where two arcades meet, flat and grey on top
  hinge: {
    ...{ storeys: 13, age: 26 },
    style: {
      ...{
        like: 'estatePoint',
        roof: 'flat',
        roofs: [['concrete', [0x9d968b]]],
        walls: [['render', [0xe6dcbd, 0xe2d7b6]]],
        trim: ['render', [0xefe7d0]],
        frames: BROWN,
      },
      ...{ balconies: ROUND, bays: { ...FIELD, walls: [['render', [0xdab877]]], at: 'middle', gable: false } },
    },
  },
  // and those that stand alone in the wood: white, with stripes of ochre up to their gables
  point: {
    ...{ storeys: 14, age: 26 },
    style: {
      ...{ like: 'estatePoint', walls: [['render', [0xe9e5da, 0xe4dfd2]]], trim: ['render', WHITE], frames: BROWN, balconies: ROUND },
      bays: { ...FIELD, walls: [['render', [0xd9ab66, 0xd4a55f]]], at: 'middle' },
    },
  },
  // the villas over their walls of rubble: brick red with cream shutters, grey-green with white ones, yellow
  redVilla: { storeys: 2, age: 24, style: { ...VILLA, walls: [['render', [0xa6533f, 0xa04e3b]]] } },
  greyVilla: { storeys: 2, age: 24, style: { ...VILLA, walls: [['render', [0x7f9086, 0x86968a]]] } },
  yellowVilla: { storeys: 3, age: 24, style: { ...VILLA, walls: [['render', [0xe2cf96, 0xddca90]]] } },
  creamVilla: { storeys: 2, age: 24, style: { ...VILLA, walls: [['render', [0xe4dac0, 0xddd2b8]]] } },
  // Serçe looks across the pines towards the higher towers behind the car deck.
  serce: {
    storeys: 11,
    age: 32,
    style: {
      like: 'estatePoint',
      walls: [['render', [0xe3d5b4]]],
      trim: ['render', [0xa9a8ab]],
      frames: WHITE,
      bays: { ...FIELD, walls: [['render', [0xd08c67]]] },
      balconies: { at: 'columns', every: 3, kinds: 'closed', other: 0.4, depth: 1.4, afar: true },
    },
  },
  // The twin gables above the car deck.
  olive: {
    storeys: 17,
    age: 32,
    style: {
      like: 'estatePoint',
      walls: [['render', [0xb8ae82]]],
      trim: ['render', [0x797c61]],
      frames: WHITE,
      bays: { ...FIELD, walls: [['render', [0x777a5c]]], at: 'ends' },
      extras: STAIR,
    },
  },
  // Bilkent 1, Albatros: cream towers with olive fields and white rails
  albatros: {
    ...{ storeys: 16, age: 32 },
    style: {
      ...{ like: 'estatePoint', walls: [['render', [0xe3d5b4, 0xded6b5]]], trim: ['render', [0xe6e0c8]], frames: [0xe9e6da, 0xdedacb] },
      bays: { windows: [1], depth: 0.35, at: 'middle', foot: 'ground', gable: true, walls: [['render', [0x848a65, 0x7c825f]]] },
    },
  },
  // Eldem: peach walls, cream fields, salmon balconies
  eldem: {
    ...{ storeys: 16, age: 34 },
    style: {
      ...{
        like: 'estatePoint',
        walls: [['render', [0xcf916c, 0xc98a64]]],
        trim: ['render', [0xad5644, 0xa34f40]],
        frames: BROWN,
        stair: 'lattice',
        extras: STAIR,
      },
      bays: { windows: [2], depth: 0.35, at: 'middle', foot: 'ground', walls: [['render', [0xe4dcc0]]] },
    },
  },
  shops: {
    ...{ storeys: 10, age: 34 },
    style: {
      ...{ like: 'estateSlab', walls: [['render', [0xe0d6ba]]], trim: ['render', [0xcf9c88, 0xc99481]], grounds: [['shop', 1]], ground: 4 },
      ...{ hipped: { eaves: 0.3, slope: 0.3, more: 0.02, most: 1.8, stacks: 6 }, stair: 'lattice', extras: STAIR },
      balconies: { at: 'columns', every: 2, kinds: [['curved', 2], ['closed', 1]], other: 0.35, depth: 1.3, afar: true, things: { cooler: 0.2 } }, // prettier-ignore
      bays: { windows: [1], depth: 0.4, at: 'every', apart: 2, foot: 'brackets', walls: [['render', [0xc9907e, 0xd8ae86]]] },
    },
  },
  // the long blocks up the hill, peach and cream by turns up to a row of gables, their balconies glazed in
  slab: {
    ...{ storeys: 10, age: 33 },
    style: {
      ...{ like: 'estateSlab', walls: [['render', [0xe4e0cc, 0xdedbca]]], trim: ['render', [0xe3e0d6]], frames: BROWN },
      balconies: { at: 'columns', every: 3, kinds: 'closed', other: 0.4, depth: 1.4, afar: true },
      bays: { windows: [1], depth: 0.35, at: 'every', apart: 2, foot: 'ground', gable: true, walls: [['render', [0xdba37d, 0xd69d77]]] },
    },
  },
  // the low blocks by Anka and Kumru: white ends that stand up past a tiled roof of two slopes
  low: {
    ...{ storeys: 5, age: 33 },
    style: {
      ...{
        like: 'estateSlab',
        walls: [['render', [0xe9e5da, 0xe4dfd0]]],
        hipped: { eaves: 0.35, slope: 0.36, more: 0.03, most: 3.2, gabled: 14, stacks: 8 },
      },
      bays: { windows: [1], depth: 0.33, at: 'every', apart: 2, foot: 'ground', walls: [['render', [0x9db0bd, 0xe0b18f]]] },
    },
  },
  // two storeys in a row behind red garden gates, brown shutters: ochre along Bülbül, yellow and white along Kuğu, green and white along Turna
  row: {
    ...{ storeys: 2, age: 33 },
    style: {
      ...{ like: 'estateHouse', walls: [['render', [0xe0c79c, 0xdcc196, 0xe5d2ae]]], frames: BROWN, shutters: [0x4d2f22, 0x5a3a2a] },
      balconies: { at: 'columns', every: 2, kinds: 'solid', depth: 1.5, afar: true, things: { plants: 0.4 } },
    },
  },
  // two houses under one roof of many slopes: white, with tan panels
  pair: {
    ...{ storeys: 2, age: 33 },
    style: {
      ...{
        like: 'estateHouse',
        walls: [['render', [0xece8de]]],
        frames: BROWN,
        hipped: { eaves: 0.9, slope: 0.42, more: 0.04, most: 4, stacks: 4 },
      },
      extras: { balconies: 0.6, coolers: 0.5, oriels: 1 },
      bays: { windows: [1], depth: 0.4, at: 'ends', foot: 'ground', walls: [['render', [0xd2b994, 0xcdb28c]]] },
    },
  },
  club: { storeys: 3, age: 30, style: { like: 'estateHouse', hipped: { eaves: 0.8, slope: 0.4, more: 0.02, most: 6.5, stacks: 12 } } },
  pavilion: { storeys: 1, age: 20, style: { like: 'estateHouse', slates: [0x6d7885, 0x757e88], extras: { coolers: 0.5 } } },
  lodge: { storeys: 1, age: 25, style: { like: 'estateHouse', extras: { coolers: 1 } } },
};
