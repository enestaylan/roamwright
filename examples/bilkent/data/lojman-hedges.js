/**
 * The hedges, lilacs and junipers behind the pavements of the staff's quarter, after the photographs of its streets.
 * @module
 */
const HEDGE = { side: 1, loose: 0.03, isHedge: true },
  OVERGROWN = { ...HEDGE, kinds: ['wildHedge'], every: 2.7, needs: 1.1 },
  WILD = { side: 1, loose: 0.38, needs: 1, kinds: ['lilac', 'thicket', 'lilac', 'underwood'] };
/** What stands behind the pavements of the quarter's streets: each row right of its line, which is the middle of the street or the kerb of the car park. */
export const BEHIND_KERBS = [
  // the old hedge before 24. and the houses after it, higher than a man and long uncut (lojmans/27, 28, 29)
  { line: '116.1,-746.2 121.7,-757 124.6,-768.8 122.4,-781', plants: [{ ...OVERGROWN, back: 5.3, size: [1.35, 1.75] }, { ...WILD, every: 2.4, back: 6.9, deep: 1, chance: 0.7, size: [0.9, 1.35] }] },
  // junipers down to the pavement on its other side (lojmans/30)
  { line: '122.4,-781 124.6,-768.8 123.6,-763.5', plants: [{ kinds: ['spreadingJuniper'], side: 1, every: 1.5, back: 5, deep: 2.2, apart: 1.7, loose: 0.35, needs: 0.9, size: [1.05, 1.5] }] },
  // the clipped one under the pines of the playground (lojmans/20, 22, 23)
  { line: '77,-703.6 75.7,-702.2 65,-693.7 61,-687.3', plants: [{ ...HEDGE, kinds: ['privet'], every: 1.9, back: 5.4, needs: 0.8, size: [1.1, 1.3] }] },
  // and on round the bend below 39. (lojmans/20)
  { line: '57.4,-688 55.4,-685 52.6,-682.4 48,-680.2 43,-678.8', plants: [{ ...HEDGE, kinds: ['privet'], every: 1.9, back: 1, needs: 0.8, size: [1.1, 1.3] }] },
  // over the northern edge of the side car park, and beside the laths at its southern one (lojmans/31, 32, 33)
  { line: '191,-801.6 156,-801.6', plants: [{ ...WILD, every: 1.75, back: 2, deep: 1.6, apart: 1.5, size: [1, 1.6] }] },
  { line: '163.5,-786.6 175,-786.6', plants: [{ ...OVERGROWN, back: 1.4, size: [1.2, 1.5] }] },
]; // prettier-ignore
