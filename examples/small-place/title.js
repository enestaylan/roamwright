/** Its title, which stands on the page before the rest is there. @module */

/** The words, and the picture behind them. Sizes are shares of the screen. */
export const TITLE = {
  name: 'The valley',
  icon: 'houses',
  sub: 'A street of ten houses between the hills',
  backdrop: {
    layers: [
      { kind: 'sky' },
      { kind: 'clouds' },
      { kind: 'hills', height: 0.3, top: 0.44, colours: ['#9fb4b8', '#c3cfc4'] },
      { kind: 'hills', height: 0.24, top: 0.58, colours: ['#a3b48c', '#bcc79a'] },
      {
        kind: 'skyline',
        base: 0.92,
        climb: [[0, 0.09], [0.4, 0.02], [1, 0.1]], // prettier-ignore
        ground: ['#a7b27a', '#7f9058'],
        of: [
          'ground',
          { form: 'trees', count: 26, high: [0.045, 0.085] },
          {
            form: 'houses',
            from: 0.2,
            to: 0.84,
            below: 0.02,
            wide: [0.05, 0.066],
            high: [0.036, 0.046],
            roof: 'gable',
            window: [0.015, 0.018],
            full: 0.6,
          },
          { form: 'trees', count: 9, high: [0.06, 0.1], foot: 0.09 },
        ],
      },
    ],
  },
};
