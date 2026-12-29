/** The title of the town: old streets under their tower, on both sides of the river with its footbridge, on a mild afternoon. @module */

const OLD = {
    walls: ['#e2cfa9', '#d8b48f', '#e9ddc6', '#cfa98a', '#c9c3ae', '#e0c0a0'],
    roofs: ['#a65a43', '#b3664a', '#96503f'],
    glass: '#6c6a6b',
  },
  LEAVES = [['#6b8450', '#8aa264'], ['#5f7b4c', '#7c9a5e'], ['#7a8d50', '#9aab66']]; // prettier-ignore

/** Both banks of the river with the footbridge between: for `openTitle`, which draws `backdrop` behind the words. */
export const TITLE = {
  name: 'A town',
  icon: 'houses',
  over: 'A walk through',
  sub: 'Old streets, a river and an afternoon that turns to evening',
  theme: { accent: '#9a4a32' },
  backdrop: {
    seed: 11,
    layers: [
      {
        kind: 'sky',
        stops: [[0, '#7fb0d2'], [0.36, '#acd0e0'], [0.6, '#e4e6d8'], [0.74, '#f6e7c8'], [1, '#f3e0bd']], // prettier-ignore
        sun: { x: 0.76, y: 0.5, radius: 0.55, stops: [[0, 'rgba(255,250,232,0.9)'], [0.06, 'rgba(255,242,210,0.6)'], [0.35, 'rgba(255,236,196,0.2)'], [1, 'rgba(255,236,196,0)']] }, // prettier-ignore
      },
      { kind: 'clouds', depth: 1, opacity: 0.9, count: 7, size: [0.2, 0.32], band: [0.02, 0.34], look: { aspect: 0.26 } },
      { kind: 'hills', depth: 2, height: 0.26, top: 0.5, colours: ['#a3b8b4', '#ccd6c8'], bends: 4 },
      { kind: 'hills', depth: 2, height: 0.2, top: 0.58, colours: ['#97ad8d', '#bccaa4'], bends: 4 },
      {
        kind: 'skyline',
        ...{ depth: 4, base: 0.78, deep: 0.02, mirror: 0.34 },
        climb: [[0, 0.03], [0.2, 0.05], [0.42, 0.035], [0.62, 0.02], [0.8, 0.05], [1, 0.035]], // prettier-ignore
        of: [
          { form: 'trees', count: 34, high: [0.04, 0.066], drop: 0.01, leaves: LEAVES },
          {
            ...{ form: 'tower', x: 0.215, high: 0.17, wide: 0.046, isRound: false, wall: '#d6bf98', glass: '#5f5a58' },
            profile: [[0, 1], [0.7, 1], [0.71, 1.12], [0.75, 1.12], [0.75, 0.92], [1, 0.92]], // prettier-ignore
            bands: [[0.35, 0.36, '#b09a78'], [0.7, 0.72, '#b09a78'], [0.96, 0.985, '#b09a78']], // prettier-ignore
            openings: [{ up: 0.2, count: 1, tall: 0.07, wide: 0.24 }, { up: 0.48, count: 1, tall: 0.07, wide: 0.24 }, { up: 0.8, count: 3, tall: 0.09, wide: 0.24, spread: 0.72 }], // prettier-ignore
            roof: { high: 0.075, over: 1.16, knob: 0.01, colour: '#8d5143' },
          },
          {
            ...{ form: 'tower', x: 0.83, high: 0.12, wide: 0.034, isRound: false, wall: '#e4d8c0', glass: '#6b6866' },
            openings: [{ up: 0.7, count: 2, tall: 0.12, wide: 0.24, spread: 0.6 }],
            roof: { high: 0.066, over: 1.1, knob: 0.014, colour: '#6f8a86' },
          },
          'ground',
          { form: 'houses', rows: 3, below: -0.004, drop: 0.018, grow: 0.12, wide: [0.026, 0.042], high: [0.036, 0.056], roof: 'gable', pitch: 0.42, lit: 0.03, ...OLD }, // prettier-ignore
          { form: 'trees', count: 24, high: [0.024, 0.042], foot: 0.052, drop: 0.012, leaves: LEAVES },
        ],
        ground: ['#a8b283', '#b9ad8b'],
        haze: ['rgba(246, 234, 206, 0.2)', 0.1],
      },
      {
        kind: 'water',
        depth: 3,
        top: 0.775,
        colours: ['#b9cfcf', '#6b959f'],
        path: 0.72,
        spread: 0.13,
        shine: 'rgba(255, 244, 214, 0.55)',
      },
      {
        kind: 'skyline',
        ...{ depth: 5, base: 0.835, deep: 0.01, mirror: 0.3 },
        of: [{ form: 'bridge', kind: 'arch', from: 0.36, to: 0.72, high: 0.014, bow: 0.036, thick: 0.007, piers: 0, lamps: 7, deck: '#8a5b43', pier: '#6f4a39', lamp: '#fff0c4' }], // prettier-ignore
      },
      { kind: 'boats', depth: 6, forms: ['ferry', 'row', 'row'], count: 3, size: [0.05, 0.062], x: [0.3, 0.9], y: 0.875, apart: 0.02, pace: 0.002, decks: '#f4efe2', hulls: ['#48626b', '#e9d9b8'], funnel: ['#b3664a', '#f4efe2'] }, // prettier-ignore
      { kind: 'gulls', count: 7, band: [0.3, 0.3], colour: '#6f7f86' },
      // the near bank, with its gardens
      {
        kind: 'skyline',
        ...{ depth: 7, base: 0.99, deep: 0.02 },
        climb: [[0, 0.075], [0.16, 0.06], [0.34, 0.012], [0.5, -0.01], [0.68, 0.004], [0.86, 0.06], [1, 0.08]], // prettier-ignore
        of: [
          'ground',
          { form: 'houses', to: 0.25, rows: 3, below: 0.004, drop: 0.036, wide: [0.044, 0.066], high: [0.05, 0.072], roof: 'gable', pitch: 0.42, lit: 0.05, ...OLD }, // prettier-ignore
          { form: 'houses', from: 0.8, rows: 3, below: 0.004, drop: 0.036, wide: [0.044, 0.066], high: [0.05, 0.07], roof: 'gable', pitch: 0.42, lit: 0.05, ...OLD }, // prettier-ignore
          { form: 'trees', from: 0.2, to: 0.82, count: 15, high: [0.05, 0.095], foot: 0.02, drop: 0.03, leaves: LEAVES },
        ],
        ground: ['#9aaa6c', '#7f9358'],
      },
    ],
  },
};
