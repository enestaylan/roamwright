/**
 * The raised garden round the founder. Estimates from south-middle 22, 24, 97 and 109,
 * scaled to the plinth and the span between the two bowl lamps.
 * @module
 */
/** The granite cheek in metres from the centre line, then campus z. Its arc returns to the pool. */
export const CHEEK =
  '1.48,25.95 1.9,25.895 2.32,25.84 2.74,25.785 3.17,25.73 3.45,26.06 3.7,26.46 3.91,26.89 4.05,27.32 4.14,27.75 4.18,28.18 4.18,28.75';

/** Turf outlines in the same coordinates, leaving the pale radial ribs between them. */
export const LAWNS = [
  '1.11,27.58 1.19,26.69 1.81,26.54 1.81,26.2 3.03,26.07 3.22,26.31 3.45,26.69 3.55,26.91',
  '1.11,27.71 3.61,27.03 3.71,27.34 3.80,27.76 3.82,28.13 1.11,28.13',
  '1.11,28.26 3.19,28.26 3.19,29.33 3.03,29.33 1.11,28.48',
  '1.11,28.62 2.73,29.33 1.11,29.33',
];

/** Half widths and offsets south of the founder in metres, from the nosing back.
 * The landing draws in behind the third nosing to clear the floodlight feet. */
export const TREADS = [
  { step: 1, profile: '1.48,-2.38 1.48,-2.04' },
  { step: 2, profile: '1.48,-2.04 1.48,-1.7' },
  { step: 3, profile: '1.48,-1.7 1.15,-1.56' },
  { step: 3, profile: '1.15,-1.56 0.98,-0.92 0.98,1.05' },
];
