/** The title of Istanbul today: the tower over apartment houses on a warm evening, the bridge, ferries and gulls, mosques across the water. @module */

const PALE = { wall: '#8d7689', roof: '#7a6a86', glass: '#c79a83' }; // against the evening sky across the water

/** Evening over the tower, the bridge and the ferries: for `openTitle`, which draws `backdrop` behind the words. */
export const TITLE = {
  name: 'Istanbul today',
  icon: 'tower',
  over: 'An evening in Galata',
  sub: 'The tower, its square and the steep streets to the water',
  light: 'night',
  theme: { accent: '#ffc978', display: "'Avenir Next', 'Segoe UI', system-ui, sans-serif" },
  backdrop: {
    seed: 34,
    layers: [
      {
        kind: 'sky',
        stops: [[0, '#3f4a78'], [0.28, '#7d6391'], [0.48, '#d07f79'], [0.62, '#f4a765'], [0.72, '#fbc983'], [1, '#e7a06c']], // prettier-ignore
        sun: {
          ...{ x: 0.7, y: 0.65, radius: 0.5 },
          stops: [[0, 'rgba(255,246,214,1)'], [0.03, 'rgba(255,232,176,0.95)'], [0.1, 'rgba(255,196,120,0.5)'], [0.4, 'rgba(255,160,100,0.18)'], [1, 'rgba(255,160,100,0)']], // prettier-ignore
        },
      },
      {
        kind: 'clouds',
        ...{ depth: 1, opacity: 0.6, count: 7, size: [0.24, 0.34], band: [0.02, 0.36] },
        look: {
          aspect: 0.17,
          puffStops: [[0, 'rgba(255,206,170,0.42)'], [0.6, 'rgba(236,160,148,0.28)'], [1, 'rgba(200,130,150,0)']], // prettier-ignore
          underStops: [[0, 'rgba(110,80,130,0)'], [1, 'rgba(110,80,130,0.5)']], // prettier-ignore
        },
      },
      {
        kind: 'skyline',
        ...{ depth: 3, base: 0.72, deep: 0.02, mirror: 0.32 },
        climb: [[0, 0.03], [0.14, 0.05], [0.33, 0.08], [0.5, 0.045], [0.66, 0.075], [0.84, 0.05], [1, 0.02]], // prettier-ignore
        of: [
          { form: 'domes', x: 0.35, wide: 0.15, foot: 0.004, minarets: [-1.14, -0.8, 0.8, 1.14], ...PALE },
          { form: 'domes', x: 0.6, wide: 0.12, foot: 0.004, minarets: [-1.1, 1.1], minaretHigh: 0.7, ...PALE },
          { form: 'domes', x: 0.88, wide: 0.08, foot: 0, minarets: [-1.2, 1.2], ...PALE },
          'ground',
          {
            ...{
              form: 'houses',
              rows: 4,
              drop: 0.013,
              wide: [0.01, 0.02],
              high: [0.012, 0.022],
              roof: 'flat',
              lit: 0.12,
              foot: 0.003,
              grow: 0.08,
            },
            ...{ walls: ['#9a7d88', '#8c7285', '#a98a8a'], roofs: ['#8a6c7c', '#7d6478'], glass: null, window: [0.006, 0.0075] },
          },
        ],
        ground: ['#8a7084', '#a57d80'],
        haze: ['rgba(244, 172, 120, 0.4)', 0.12],
      },
      {
        kind: 'water',
        ...{ depth: 2, top: 0.715, colours: ['#d99a7c', '#4f5679'], glint: '#ffe2ae', glints: 190, path: 0.7, spread: 0.12 },
        shine: 'rgba(255, 210, 142, 0.7)',
      },
      // the bridge at the mouth of the Horn
      {
        kind: 'skyline',
        ...{ depth: 4, base: 0.772, deep: 0.01, mirror: 0.35 },
        of: [
          {
            ...{ form: 'bridge', from: 0.28, to: 1.02, high: 0.013, thick: 0.007, piers: 19, lamps: 15, foot: 0.004 },
            ...{ deck: '#5b4f68', pier: '#4a4159', lamp: '#ffe0a0' },
          },
        ],
      },
      { kind: 'boats', depth: 5, forms: ['ferry'], count: 3, size: [0.07, 0.095], x: [0.35, 0.95], y: 0.825, apart: 0.034, grow: 0.25, pace: 0.0035, hulls: ['#3b3a50', '#d8c9b4'], decks: '#efdcc2', glass: '#6d6072' }, // prettier-ignore
      { kind: 'gulls', count: 13, span: [0.014, 0.032], band: [0.42, 0.34], colour: '#fbe9d2' },
      {
        kind: 'skyline',
        ...{ depth: 6, base: 0.99, deep: 0.02, tall: 0.72 },
        climb: [[0, 0.15], [0.13, 0.17], [0.27, 0.11], [0.42, 0.03], [0.56, -0.015], [0.72, -0.02], [0.88, 0.035], [1, 0.07]], // prettier-ignore
        light: { lit: 'rgba(255, 214, 170, 0.12)', shade: 'rgba(30, 24, 56, 0.4)' },
        of: [
          {
            ...{ form: 'tower', x: 0.135, high: 0.235, wide: 0.088, foot: 0.05, wall: '#9b8078', glass: '#4a3b4c', lamp: '#ffd796' },
            profile: [[0, 1], [0.74, 0.95], [0.755, 1.12], [0.79, 1.12], [0.79, 0.93], [0.88, 0.93], [0.885, 1.0], [0.9, 1.0], [0.9, 0.8], [1, 0.8]], // prettier-ignore
            bands: [[0.36, 0.372, '#7c5a55'], [0.755, 0.79, '#7a6464']], // prettier-ignore
            openings: [{ up: 0.4, count: 3, tall: 0.05, wide: 0.1 }, { up: 0.58, count: 3, tall: 0.05, wide: 0.1 }, { up: 0.8, count: 7, tall: 0.06, wide: 0.13, spread: 0.86, lit: true }, { up: 0.91, count: 6, tall: 0.05, wide: 0.12, spread: 0.84, lit: true }], // prettier-ignore
            roof: { high: 0.1, over: 1.16, knob: 0.016, colour: '#515468' },
          },
          'ground',
          {
            ...{
              form: 'houses',
              to: 0.62,
              rows: 6,
              below: 0.012,
              drop: 0.042,
              grow: 0.08,
              wide: [0.03, 0.05],
              high: [0.044, 0.07],
              roof: 'flat',
              lit: 0.3,
            },
            ...{ walls: ['#8f6f6c', '#a5807a', '#7a6270', '#b08d80', '#947a86'], roofs: ['#6b5566', '#775c66'], glass: '#4b3f55' },
          },
          {
            ...{
              form: 'houses',
              from: 0.68,
              rows: 5,
              drop: 0.042,
              grow: 0.08,
              wide: [0.03, 0.05],
              high: [0.04, 0.064],
              roof: 'flat',
              lit: 0.3,
            },
            ...{ walls: ['#8f6f6c', '#7a6270', '#b08d80', '#947a86'], roofs: ['#6b5566', '#775c66'], glass: '#4b3f55' },
          },
          { form: 'trees', from: 0.02, to: 0.98, count: 9, high: [0.03, 0.055], drop: 0.12, leaves: [['#4c4a50', '#62605c'], ['#45464e', '#5b5b5c']] }, // prettier-ignore
        ],
        ground: ['#6a5866', '#4c4258'],
      },
    ],
  },
};
