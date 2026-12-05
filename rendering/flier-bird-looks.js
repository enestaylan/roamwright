import { SHOULDER, WRIST } from './flocks.js';

// ════════════════════════════════════════════════════════════════════════
//  Looks of common birds for a flock (`createFlock`'s `look`): a crow, a gull and a vulture.
// ════════════════════════════════════════════════════════════════════════

/**
 * Looks of a flock's birds. A wing's rows run across it from the leading edge to the trailing one [x, y, z of the front, x, y, z
 * of the back], the arm out to the wrist and the hand out to the tip; its fingers are the outer primaries' tips, notched apart
 * [x, z where one leaves the wing, and how far its tip lies out and forward of there]; tail: how far back its middle reaches and
 * how wide its end is. colours (linear) of the body, the head, the arm, the hand and the wingtips (beyond `tips` out), or none for
 * a bird of the flock's one colour; under: the arm's and the hand's colours on the wing's under face, where they differ from the
 * upper (the tips are the same on both). beat: its wingbeats a second; gloss: its plumage's roughness, where it differs from the
 * flock's. soar: a bird that rides the air on held wings and seldom beats them; silent: one that does not call.
 */
export const BIRD_LOOKS = {
  crow: {
    arm: [
      [SHOULDER, 0.02, 0.28, SHOULDER, 0.02, -0.22],
      [0.48, 0.05, 0.32, 0.48, 0.03, -0.36],
      [WRIST, 0.04, 0.3, WRIST, 0.02, -0.34],
    ],
    hand: [
      [WRIST, 0.04, 0.3, WRIST, 0.02, -0.34],
      [1.15, 0.03, 0.2, 1.1, 0.01, -0.36],
      [1.45, 0.02, 0.06, 1.38, 0, -0.24],
      [1.62, 0, -0.08, 1.62, 0, -0.08],
    ],
    fingers: [
      [1.32, -0.2, 0.02, -0.22],
      [1.44, -0.14, 0.02, -0.2],
      [1.54, -0.1, 0.02, -0.16],
    ],
    tail: [1.08, 0.2],
    beat: 3.4, // wingbeats a second
    gloss: 0.45, // roughness: a crow's black is glossy, and the sky and the sun shine on it
  },
  // long, narrow, pointed wings of a pale grey above and near white beneath, black tipped; a white body and a short square tail
  gull: {
    arm: [
      [SHOULDER, 0.02, 0.24, SHOULDER, 0.02, -0.16],
      [0.48, 0.05, 0.26, 0.48, 0.03, -0.22],
      [WRIST, 0.04, 0.24, WRIST, 0.02, -0.2],
    ],
    hand: [
      [WRIST, 0.04, 0.24, WRIST, 0.02, -0.2],
      [1.2, 0.03, 0.13, 1.16, 0.01, -0.17],
      [1.55, 0.01, 0.0, 1.5, 0, -0.11],
      [1.86, 0, -0.14, 1.86, 0, -0.14],
    ],
    fingers: [],
    tail: [0.84, 0.17],
    beat: 2.8,
    colours: {
      body: [0.86, 0.86, 0.84],
      head: [0.9, 0.9, 0.88],
      arm: [0.5, 0.53, 0.57],
      hand: [0.5, 0.53, 0.57],
      tip: [0.03, 0.03, 0.035],
    },
    under: { arm: [0.92, 0.92, 0.91], hand: [0.85, 0.86, 0.87] },
    tips: 1.42,
  },
  // broad, deep wings, the hand spread into long fingers; a short tail; dark brown, the bare head and neck pale; it soars
  vulture: {
    arm: [
      [SHOULDER, 0.02, 0.3, SHOULDER, 0.02, -0.34],
      [0.48, 0.05, 0.34, 0.48, 0.03, -0.5],
      [WRIST, 0.04, 0.32, WRIST, 0.02, -0.48],
    ],
    hand: [
      [WRIST, 0.04, 0.32, WRIST, 0.02, -0.48],
      [1.12, 0.03, 0.26, 1.1, 0.01, -0.46],
      [1.3, 0.02, 0.2, 1.3, 0, -0.38],
    ],
    fingers: [
      [1.27, 0.16, 0.38, -0.05],
      [1.3, 0.06, 0.4, -0.12],
      [1.3, -0.05, 0.38, -0.18],
      [1.3, -0.16, 0.31, -0.22],
      [1.28, -0.27, 0.22, -0.23],
      [1.24, -0.35, 0.14, -0.22],
    ],
    tail: [0.86, 0.26],
    beat: 2,
    colours: {
      body: [0.075, 0.055, 0.04],
      head: [0.42, 0.3, 0.26],
      arm: [0.1, 0.075, 0.055],
      hand: [0.04, 0.032, 0.026],
      tip: [0.03, 0.025, 0.02],
    },
    tips: 9,
    soar: true,
    silent: true,
  },
};
