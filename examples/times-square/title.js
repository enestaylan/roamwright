/** The title of New York today: the walls of light between the towers of Times Square, at dusk. @module */

const SIGNS_LEFT = [
    [0.035, 0.05, 0.085, 0.12],
    [0.03, 0.2, 0.06, 0.09],
    [0.105, 0.03, 0.05, 0.075],
    [0.108, 0.125, 0.04, 0.13],
    [0.168, 0.028, 0.045, 0.05],
    [0.17, 0.1, 0.03, 0.09],
    [0.228, 0.022, 0.03, 0.06],
    [0.272, 0.018, 0.02, 0.035],
  ],
  SIGNS = [...SIGNS_LEFT, ...SIGNS_LEFT.map(([x, up, wide, high], i) => [1 - x + 0.004, up * 0.9 + 0.012 * (i % 3), wide, high * 1.08])],
  NEAR = { walls: ['#1f2339', '#262a43', '#2b2c46'], glass: 'rgba(120, 140, 190, 0.1)', lamps: ['#ffdf9e', '#ffc873', '#cfe4ff'] };

/** Lit signs on the near towers, the avenue open between them: for `openTitle`, which draws `backdrop` behind the words. */
export const TITLE = {
  name: 'New York today',
  icon: 'skyline',
  over: 'Times Square at dusk',
  sub: 'Two avenues cross between walls of light',
  light: 'night',
  theme: { accent: '#ffb84d', display: "'Helvetica Neue', 'Avenir Next', 'Segoe UI', system-ui, sans-serif" },
  look: { '--tt-size': 'clamp(36px, 8cqw, 68px)' },
  backdrop: {
    seed: 42,
    layers: [
      {
        kind: 'sky',
        stops: [[0, '#141a3a'], [0.3, '#33356b'], [0.52, '#7a4d85'], [0.68, '#c9688a'], [0.8, '#f29a78'], [1, '#f6b27e']], // prettier-ignore
        sun: { x: 0.5, y: 0.86, radius: 0.5, stops: [[0, 'rgba(255,226,170,0.9)'], [0.2, 'rgba(255,176,120,0.45)'], [1, 'rgba(255,150,120,0)']] }, // prettier-ignore
      },
      {
        kind: 'clouds',
        ...{ depth: 1, opacity: 0.42, count: 6, size: [0.26, 0.3], band: [0.05, 0.42] },
        look: {
          aspect: 0.14,
          puffStops: [[0, 'rgba(232,150,170,0.42)'], [0.6, 'rgba(170,110,160,0.3)'], [1, 'rgba(90,70,130,0)']], // prettier-ignore
          underStops: [[0, 'rgba(50,40,96,0)'], [1, 'rgba(50,40,96,0.5)']], // prettier-ignore
        },
      },
      {
        kind: 'skyline',
        ...{ depth: 2, base: 0.88, deep: 0.12, tall: 0.6 },
        light: { lit: 'rgba(255, 190, 170, 0.16)', shade: 'rgba(30, 24, 70, 0.3)' },
        of: [
          { form: 'highOnes', from: 0.1, to: 0.9, count: 24, wide: [0.03, 0.055], high: [0.1, 0.27], spires: 0.34, lit: 0.26, walls: ['#6d5688', '#7a5d8c', '#645185'], glass: null, lamps: ['#ffd9a0', '#ffe9c4'] }, // prettier-ignore
        ],
        haze: ['rgba(250, 164, 130, 0.62)', 0.36],
      },
      {
        kind: 'skyline',
        ...{ depth: 3, base: 0.9, deep: 0.1, tall: 0.66 },
        light: { lit: 'rgba(255, 180, 160, 0.12)', shade: 'rgba(18, 18, 50, 0.4)' },
        of: [
          { form: 'highOnes', at: [[0.2, 0.08, 0.36], [0.27, 0.06, 0.25], [0.325, 0.045, 0.17], [0.8, 0.075, 0.33], [0.735, 0.06, 0.27], [0.68, 0.045, 0.15]], spires: 0.6, lit: 0.42, walls: ['#3c3a63', '#45406c', '#373760'], glass: null }, // prettier-ignore
        ],
        haze: ['rgba(214, 120, 130, 0.4)', 0.3],
      },
      {
        kind: 'skyline',
        ...{ depth: 4, base: 0.93, deep: 0.08, tall: 0.72 },
        light: { lit: 'rgba(255, 150, 190, 0.1)', shade: 'rgba(8, 9, 30, 0.45)' },
        of: [
          { form: 'highOnes', at: [[0.02, 0.17, 0.5], [0.12, 0.09, 0.4], [0.185, 0.07, 0.24], [0.24, 0.05, 0.14], [0.98, 0.17, 0.46], [0.88, 0.09, 0.42], [0.815, 0.07, 0.22], [0.76, 0.05, 0.13]], tiers: 1, spires: 0, lit: 0.34, window: [0.0078, 0.0112], ...NEAR }, // prettier-ignore
          { form: 'blocks', at: [[0.5, 0.012, 1]], storey: 0.002, foot: 0 }, // prettier-ignore
        ],
      },
      { kind: 'signs', depth: 5, base: 0.93, at: SIGNS },
      // the wet street that shows it all again
      {
        kind: 'water',
        ...{ depth: 6, top: 0.925, colours: ['#3d2f55', '#17182c'], glint: '#ffb7cf', glints: 90, path: 0.5, spread: 0.3 },
        shine: 'rgba(255, 150, 130, 0.42)',
      },
    ],
  },
};
