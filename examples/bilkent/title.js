/** The title of Bilkent's campus: the founder's statue on its square, the buildings on their hill, trees, and Ankara's dry hills on a clear morning. @module */

const LEAVES = [['#56704a', '#7b9260'], ['#4d6847', '#6d8858'], ['#667c4c', '#8a9d62']], // prettier-ignore
  STONE = ['#d9c8ae', '#cdb89b', '#e3d6c0', '#c7ab8c'];

/** The founder's statue on its square before the buildings on their hill: for `openTitle`, which draws `backdrop` behind the words. */
export const TITLE = {
  name: 'Bilkent University',
  icon: 'tree',
  over: 'The main campus, Ankara',
  sub: 'The founder’s square and the faculties on their hill',
  theme: { accent: '#1f5a86' },
  backdrop: {
    seed: 1984,
    layers: [
      {
        kind: 'sky',
        stops: [[0, '#5f9cce'], [0.36, '#93c1dd'], [0.58, '#d3e3e2'], [0.7, '#f2ead3'], [1, '#efe2c4']], // prettier-ignore
        sun: { x: 0.2, y: 0.5, radius: 0.55, stops: [[0, 'rgba(255,252,236,0.95)'], [0.06, 'rgba(255,246,218,0.6)'], [0.35, 'rgba(255,240,206,0.18)'], [1, 'rgba(255,240,206,0)']] }, // prettier-ignore
      },
      { kind: 'clouds', depth: 1, opacity: 0.85, count: 5, size: [0.18, 0.28], band: [0.03, 0.26], look: { aspect: 0.22 } },
      { kind: 'hills', depth: 2, height: 0.24, top: 0.49, colours: ['#bfb7a4', '#d8cfb6'], bends: 5 },
      { kind: 'hills', depth: 2, height: 0.22, top: 0.55, colours: ['#c7b48c', '#dccba2'], bends: 5 },
      {
        kind: 'skyline',
        ...{ depth: 4, base: 0.83, deep: 0.18 },
        climb: [[0, 0.03], [0.2, 0.075], [0.42, 0.1], [0.62, 0.09], [0.82, 0.06], [1, 0.03]], // prettier-ignore
        of: [
          { form: 'trees', count: 40, high: [0.03, 0.055], kinds: ['oval', 'pine', 'poplar', 'round'], leaves: LEAVES },
          { form: 'blocks', at: [[0.13, 0.13, 4], [0.29, 0.12, 5], [0.455, 0.15, 5], [0.63, 0.13, 6], [0.79, 0.14, 4], [0.95, 0.1, 5]], walls: STONE, foot: 0.05 }, // prettier-ignore
          'ground',
          { form: 'trees', count: 34, high: [0.026, 0.05], foot: 0.022, drop: 0.012, kinds: ['broad', 'oval', 'pine'], leaves: LEAVES },
          { form: 'blocks', at: [[0.06, 0.15, 3], [0.23, 0.12, 3], [0.37, 0.1, 4], [0.72, 0.15, 3], [0.9, 0.17, 4]], walls: STONE, foot: 0.04, storey: 0.0195 }, // prettier-ignore
          {
            form: 'trees',
            count: 26,
            high: [0.034, 0.06],
            foot: 0.052,
            drop: 0.016,
            kinds: ['oval', 'pine', 'broad', 'round'],
            leaves: LEAVES,
          },
        ],
        ground: ['#a9ac78', '#b7ac82'],
      },
      // the square before it
      {
        kind: 'skyline',
        ...{ depth: 6, base: 0.96, deep: 0.05 },
        climb: [[0, 0.03], [0.3, 0.02], [0.5, 0.016], [0.7, 0.02], [1, 0.034]], // prettier-ignore
        of: [
          'ground',
          { form: 'statue', x: 0.8, high: 0.2, foot: 0.012, pillar: 0.52 },
          {
            form: 'trees',
            from: -0.02,
            to: 0.26,
            count: 6,
            high: [0.09, 0.15],
            foot: 0.02,
            kinds: ['broad', 'pine', 'oval'],
            leaves: LEAVES,
          },
          { form: 'trees', from: 0.9, to: 1.03, count: 3, high: [0.09, 0.14], foot: 0.02, kinds: ['broad', 'pine'], leaves: LEAVES },
        ],
        ground: ['#d9cdb4', '#c4b596'],
      },
      { kind: 'gulls', count: 6, span: [0.009, 0.016], band: [0.24, 0.26], colour: '#5f6d74', beat: [1.6, 0.8] },
    ],
  },
};
