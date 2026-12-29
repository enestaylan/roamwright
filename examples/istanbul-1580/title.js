/** The title of Istanbul in 1580: the tower over the town wall and its timber houses at dawn, sails on the Golden Horn, the old city beyond. @module */

const PALE = { wall: '#c7b6b2', roof: '#a9a3b2', glass: '#a89aa2' }; // what stands far off across the water, in the dawn's haze
const LEAVES = [['#4a5a40', '#66774f'], ['#42523c', '#5c6e4a']]; // prettier-ignore

/** Dawn over the tower, the walled town and the Golden Horn: for `openTitle`, which draws `backdrop` behind the words. */
export const TITLE = {
  name: 'Istanbul 1580',
  icon: 'houses',
  over: 'Galata in the days of the galleys',
  sub: 'The tower, the walled town and the Golden Horn',
  theme: { accent: '#8a4524', display: "'Hoefler Text', 'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif" },
  backdrop: {
    seed: 1580,
    layers: [
      {
        kind: 'sky',
        stops: [[0, '#8fa9c0'], [0.3, '#bfc3cb'], [0.52, '#ecd2bd'], [0.66, '#f8d7a8'], [1, '#f3cfa2']], // prettier-ignore
        sun: {
          ...{ x: 0.44, y: 0.63, radius: 0.5 },
          stops: [[0, 'rgba(255,250,228,1)'], [0.035, 'rgba(255,240,200,0.9)'], [0.1, 'rgba(255,222,166,0.5)'], [0.4, 'rgba(255,208,150,0.16)'], [1, 'rgba(255,208,150,0)']], // prettier-ignore
        },
      },
      {
        kind: 'clouds',
        ...{ depth: 1, opacity: 0.75, count: 6, size: [0.22, 0.3], band: [0.03, 0.3] },
        look: { aspect: 0.2, underStops: [[0, 'rgba(196,142,134,0)'], [1, 'rgba(196,142,134,0.42)']] }, // prettier-ignore
      },
      // the old city on its hills
      {
        kind: 'skyline',
        ...{ depth: 3, base: 0.72, deep: 0.02, mirror: 0.3 },
        climb: [[0, 0.02], [0.1, 0.05], [0.28, 0.075], [0.42, 0.045], [0.6, 0.085], [0.78, 0.05], [0.92, 0.06], [1, 0.03]], // prettier-ignore
        of: [
          { form: 'domes', x: 0.29, wide: 0.13, foot: 0.004, minarets: [-1.14, -0.8, 0.8, 1.14], ...PALE },
          { form: 'domes', x: 0.61, wide: 0.15, foot: 0.004, minarets: [-1.1, 1.1], minaretHigh: 0.66, ...PALE },
          { form: 'domes', x: 0.8, wide: 0.075, foot: 0, minarets: [1.2], ...PALE },
          'ground',
          {
            ...{ form: 'houses', rows: 4, drop: 0.013, wide: [0.009, 0.017], high: [0.009, 0.016], lit: 0, full: 0.86, grow: 0.08 },
            ...{ walls: ['#cdbab0', '#c4afa8', '#d6c4b6'], roofs: ['#b58f86', '#ac8a86', '#bb978a'], glass: null, foot: 0.003 },
          },
          { form: 'trees', count: 46, kinds: ['cypress'], high: [0.013, 0.026], drop: 0.04, leaves: [['#8f9797', '#a3a8a2']] }, // prettier-ignore
        ],
        ground: ['#c0aca4', '#cdb5a6'],
        haze: ['rgba(244, 214, 184, 0.55)', 0.12],
      },
      {
        kind: 'water',
        ...{ depth: 2, top: 0.715, colours: ['#dcc4b0', '#7f93a0'], glint: '#fff3d2', glints: 170, path: 0.44, spread: 0.13 },
        shine: 'rgba(255, 226, 172, 0.62)',
      },
      { kind: 'boats', depth: 4, forms: ['lateen', 'galley', 'lateen'], count: 5, size: [0.035, 0.05], x: [0.18, 0.72], y: 0.765, apart: 0.02, grow: 0.2, pace: 0.0016 }, // prettier-ignore
      { kind: 'gulls', count: 8, band: [0.3, 0.34], colour: '#6b5f63' },
      // Galata on its slope: houses, the wall, and the tower at its head
      {
        kind: 'skyline',
        ...{ depth: 6, base: 0.99, deep: 0.02, tall: 0.72 },
        climb: [[0, 0.17], [0.13, 0.19], [0.26, 0.12], [0.42, 0.03], [0.55, 0], [0.7, -0.01], [0.86, 0.05], [1, 0.09]], // prettier-ignore
        of: [
          {
            ...{ form: 'tower', x: 0.135, high: 0.23, wide: 0.088, foot: 0.03, wall: '#ab9a84' },
            profile: [[0, 1], [0.8, 0.95], [0.82, 1.07], [0.98, 1.07], [0.98, 0.9], [1, 0.9]], // prettier-ignore
            bands: [[0.36, 0.375, '#8a5a45'], [0.8, 0.815, '#857661'], [0.975, 0.985, '#857661']], // prettier-ignore
            openings: [{ up: 0.45, count: 3, tall: 0.05, wide: 0.1 }, { up: 0.63, count: 3, tall: 0.05, wide: 0.1 }, { up: 0.865, count: 7, tall: 0.06, wide: 0.12, spread: 0.86 }], // prettier-ignore
            roof: { high: 0.115, over: 1.12, knob: 0.014, colour: '#5f666b' },
          },
          'ground',
          { form: 'wall', from: 0, to: 0.36, high: 0.032, towers: [0.03, 0.235, 0.33], wall: '#a2937c' },
          {
            form: 'trees',
            from: 0,
            to: 0.42,
            count: 9,
            kinds: ['cypress', 'broad', 'cypress'],
            high: [0.035, 0.07],
            drop: 0.03,
            leaves: LEAVES,
          },
          {
            ...{
              form: 'houses',
              to: 0.6,
              rows: 9,
              below: 0.03,
              drop: 0.03,
              grow: 0.07,
              wide: [0.026, 0.044],
              high: [0.024, 0.038],
              jetty: 0.07,
              lit: 0.08,
              full: 0.95,
            },
            ...{
              walls: ['#9a7458', '#b39a7b', '#8a6a55', '#c0a98a', '#a5846a'],
              roofs: ['#8e5745', '#9b6049', '#7f5145'],
              glass: '#4b3f39',
            },
          },
          {
            ...{
              form: 'houses',
              from: 0.66,
              rows: 6,
              drop: 0.03,
              grow: 0.07,
              wide: [0.026, 0.044],
              high: [0.024, 0.038],
              jetty: 0.07,
              lit: 0.08,
            },
            ...{ walls: ['#a5846a', '#b39a7b', '#8a6a55', '#c0a98a'], roofs: ['#8e5745', '#9b6049', '#7f5145'], glass: '#4b3f39' },
          },
          {
            form: 'trees',
            from: 0.62,
            to: 1,
            count: 9,
            kinds: ['cypress', 'broad', 'oval'],
            high: [0.04, 0.08],
            drop: 0.05,
            leaves: LEAVES,
          },
        ],
        ground: ['#8d8160', '#6d6450'],
      },
    ],
  },
};
