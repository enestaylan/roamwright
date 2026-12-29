/**
 * Kinds of bird as rows of measurements of the living animal, in metres and kilograms. Everything a bird is drawn and flown by comes of its row: the
 * frame (bird-frame.js), the skin and feathers (bird-body.js), the poses (motion/animals/bird-pose.js) and the beat of its wings.
 *
 * Mass, whole length, span, wing (wrist to the tip of the folded wing), tail, bill (culmen) and tarsus are the middle of the ranges given for each
 * species in Cramp & Simmons, The Birds of the Western Palearctic, and in Ferguson-Lees & Christie, Raptors of the World (condor and
 * vulture); the hen's are a laying hen's of about two kilograms. How the trunk, neck and head share what is left, the toes and the shapes of bill and
 * wing are estimates made beside photographs.
 *
 * ```js
 * const beats = wingbeat({ mass: 1.1, span: 1.2, area: 0.23 }); // to the second, of kilograms and metres
 * ```
 *
 * @level part
 * @need a kind of bird the engine does not have, from what a bird book says of its size
 * @module
 */

const GRAVITY = 9.81; // metres a second a second

/**
 * @typedef {object} BirdKind
 * @property {number} mass Kilograms.
 * @property {number} length From the tip of the bill to the end of the tail, the neck held out.
 * @property {number} span
 * @property {number} wing From the wrist to the tip of the folded wing.
 * @property {number} chord Across the open arm of the wing, front to back.
 * @property {number} area Of both wings and the back between them, square metres.
 * @property {'pointed' | 'round' | 'slotted'} hand The outline of the open wing beyond the wrist.
 * @property {number} fingers How many of the outer primaries stand apart as fingers.
 * @property {number} secondaries How many flight feathers the forearm bears.
 * @property {number} tail How far the tail reaches beyond the rump.
 * @property {number} fork How much longer its outer feathers are than its middle ones, a share (less than 0: a wedge).
 * @property {number} tailWide Half the width of the shut tail.
 * @property {{ length: number, depth: number, width: number, hook: number, gonys: number, horn?: number, flat?: number }} bill `hook` how far its tip turns down over the
 *   lower jaw, `gonys` how far the lower jaw swells before its tip, both shares of its depth; `flat` 0 to 1, how flat and broad to its end, as a duck's.
 * @property {number[]} head Its length without the bill, half its width, half its depth.
 * @property {number} trunk The length of the trunk.
 * @property {number} stout How much stouter its feathers leave it than the bare body of its mass.
 * @property {number} neckWide Half the width of the neck in its feathers, a share of the trunk's.
 * @property {number} tarsus
 * @property {number} toe The middle toe with its claw.
 * @property {number} claw A claw's share of its toe.
 * @property {boolean} [webbed]
 * @property {number} shank How much of the leg above the heel shows.
 * @property {number} stand How steeply it holds its trunk as it stands, radians.
 * @property {number} carry How high it carries its head there, in lengths of its neck above the shoulders.
 * @property {number} [brow] How far a ridge stands out over each eye, 0 to 1: the frown of a bird of prey.
 * @property {number} [nape] How long and narrow the feathers of its nape are, 0 to 1: the hackles of an eagle.
 * @property {boolean} [booted] Its legs are feathered down to the toes.
 * @property {number} [roof] How far a tail is pitched like a roof, its outer feathers hanging below the middle ones, radians.
 * @property {number} dihedral How far its wings are raised as it glides, radians; `droop` how far the hands turn down again.
 * @property {number} droop
 * @property {number} air Metres a second at which it flies along: an estimate from the ranges of Alerstam et al., PLoS Biology 5 (2007).
 * @property {'wheel' | 'soar' | 'flock' | 'row'} habit How it goes about in the air.
 * @property {'walk' | 'hop'} gait `hop`: it goes in bounds, both feet together, however slowly.
 * @property {object} plumage See bird-plumage.js.
 */

const RAVEN = {
  mass: 1.2,
  length: 0.64,
  span: 1.25,
  wing: 0.42,
  chord: 0.215,
  area: 0.247,
  hand: 'slotted',
  fingers: 5,
  secondaries: 10,
  tail: 0.235,
  fork: -0.24,
  tailWide: 0.034,
  bill: { length: 0.074, depth: 0.029, width: 0.021, hook: 0.3, gonys: 0.1 },
  head: [0.066, 0.0345, 0.037],
  trunk: 0.2,
  stout: 1.24,
  neckWide: 0.92,
  tarsus: 0.066,
  toe: 0.062,
  claw: 0.32,
  shank: 0.075,
  stand: 0.45,
  carry: 0.62,
  dihedral: 0.05,
  droop: 0.02,
  air: 13,
  habit: 'row',
  gait: 'walk',
  bristles: true,
  hackles: 1,
  plumage: { base: 0x15161b, gloss: [0.1, 0.12, 0.42], shine: 1, edge: 0.35, horn: 0x17171a, leg: 0x1b1a1b, iris: 0x2a1a10 },
};

/** The birds the engine has measured, each whole; those told by how they differ from one of these are in bird-breeds.js. */
export const BIRD_KINDS = {
  raven: RAVEN,
  crow: {
    ...RAVEN,
    mass: 0.52,
    length: 0.49,
    span: 0.96,
    wing: 0.325,
    chord: 0.165,
    area: 0.15,
    tail: 0.182,
    fork: -0.07,
    tailWide: 0.027,
    bill: { length: 0.053, depth: 0.0185, width: 0.0145, hook: 0.18, gonys: 0.12 },
    head: [0.052, 0.0265, 0.029],
    trunk: 0.158,
    stout: 1.24,
    tarsus: 0.059,
    toe: 0.047,
    shank: 0.062,
    stand: 0.4,
    air: 12.5,
    hackles: 0.3,
  },
  gull: {
    mass: 1,
    length: 0.6,
    span: 1.4,
    wing: 0.43,
    chord: 0.165,
    area: 0.2,
    hand: 'pointed',
    fingers: 0,
    secondaries: 17,
    tail: 0.155,
    fork: 0,
    tailWide: 0.034,
    bill: { length: 0.054, depth: 0.0185, width: 0.0125, hook: 0.34, gonys: 0.24 },
    head: [0.068, 0.0305, 0.034],
    trunk: 0.225,
    stout: 1.27,
    neckWide: 0.72,
    tarsus: 0.064,
    toe: 0.06,
    claw: 0.12,
    webbed: true,
    shank: 0.05,
    stand: 0.16,
    carry: 0.72,
    dihedral: 0.13,
    droop: 0.2,
    air: 11.5,
    habit: 'wheel',
    gait: 'walk',
    plumage: {
      base: 0xeeede8,
      back: 0x9aa1a8,
      wing: 0x9aa1a8,
      flight: 0xa3a9ae,
      tips: { colour: 0x141416, from: 0.5, feathers: 6, mirror: 0xf2f1ec },
      trailing: 0xf2f1ec,
      under: 0xe3e4e2,
      tail: 0xf1f0ea,
      edge: 0.12,
      horn: 0xe0b43c,
      spot: 0xc4381e,
      leg: 0xd6a596,
      iris: 0xe9dc9a,
      ring: 0xd98a30,
    },
  },
  vulture: {
    mass: 7.8,
    length: 1.02,
    span: 2.6,
    wing: 0.72,
    chord: 0.5,
    area: 1,
    hand: 'slotted',
    fingers: 7,
    secondaries: 22,
    tail: 0.25,
    fork: -0.12,
    tailWide: 0.075,
    bill: { length: 0.07, depth: 0.037, width: 0.024, hook: 0.6, gonys: 0.05 },
    head: [0.098, 0.034, 0.038],
    trunk: 0.38,
    stout: 1.3,
    neckWide: 0.24,
    tarsus: 0.108,
    toe: 0.125,
    claw: 0.26,
    shank: 0.11,
    stand: 0.61,
    carry: 0.62,
    dihedral: 0.13,
    droop: 0.02,
    air: 12,
    habit: 'soar',
    gait: 'walk',
    bare: true,
    plumage: {
      base: 0x9b7d5b,
      back: 0x8f7050,
      wing: 0x94744f,
      flight: 0x2c241d,
      under: 0xa58a68,
      tail: 0x2b231c,
      neck: 0xd8cdbb,
      head: 0xcfc5b6,
      ruff: 0xe2d6c0,
      edge: 0.7,
      horn: 0x6d675c,
      leg: 0x6f6a62,
      iris: 0x7a5a24,
    },
  },
  condor: {
    mass: 11,
    length: 1.18,
    span: 3,
    wing: 0.81,
    chord: 0.52,
    area: 1.13,
    hand: 'slotted',
    fingers: 7,
    secondaries: 22,
    tail: 0.33,
    fork: -0.08,
    tailWide: 0.085,
    bill: { length: 0.055, depth: 0.034, width: 0.026, hook: 0.55, gonys: 0.05 },
    head: [0.112, 0.036, 0.042],
    trunk: 0.44,
    stout: 1.28,
    neckWide: 0.25,
    tarsus: 0.12,
    toe: 0.135,
    claw: 0.2,
    shank: 0.12,
    stand: 0.6,
    carry: 0.5,
    dihedral: 0.1,
    droop: 0,
    air: 13,
    habit: 'soar',
    gait: 'walk',
    bare: true,
    plumage: {
      base: 0x1b1a1b,
      flight: 0x1a191a,
      neck: 0x8d6a62,
      head: 0x866a63,
      ruff: 0xeae6dc,
      edge: 0.35,
      shine: 0.4,
      horn: 0xc6b999,
      leg: 0x57504b,
      iris: 0x7a5038,
    },
  },
  pigeon: {
    mass: 0.32,
    length: 0.325,
    span: 0.67,
    wing: 0.222,
    chord: 0.118,
    area: 0.063,
    hand: 'pointed',
    fingers: 0,
    secondaries: 11,
    tail: 0.105,
    fork: -0.03,
    tailWide: 0.026,
    bill: { length: 0.018, depth: 0.0062, width: 0.0058, hook: 0.2, gonys: 0.05 },
    head: [0.034, 0.0145, 0.0165],
    trunk: 0.128,
    stout: 1.3,
    neckWide: 0.6,
    tarsus: 0.031,
    toe: 0.034,
    claw: 0.2,
    shank: 0.03,
    stand: 0.4,
    carry: 0.9,
    dihedral: 0.3,
    droop: 0.12,
    air: 16,
    habit: 'flock',
    gait: 'walk',
    plumage: {
      base: 0x76808c,
      back: 0x9aa3ab,
      wing: 0x9aa3ab,
      flight: 0x59616b,
      belly: 0x88929c,
      rump: 0xe6e8e8,
      under: 0xdfe2e3,
      tail: 0x6c7681,
      tailBand: 0x24282d,
      bars: 0x25282d,
      throat: 0x3f5a50,
      collar: 0x5d4a5e,
      head: 0x505a66,
      gloss: [0.16, 0.42, 0.24],
      shine: 0.35,
      edge: 0.1,
      horn: 0x33322f,
      cere: 0xe4e0d8,
      leg: 0xa8423c,
      iris: 0xc4581e,
    },
  },
  starling: {
    mass: 0.082,
    length: 0.213,
    span: 0.395,
    wing: 0.13,
    chord: 0.071,
    area: 0.0192,
    hand: 'pointed',
    fingers: 0,
    secondaries: 9,
    tail: 0.059,
    fork: 0.05,
    tailWide: 0.013,
    bill: { length: 0.027, depth: 0.0066, width: 0.0062, hook: 0.02, gonys: 0 },
    head: [0.0262, 0.0117, 0.0125],
    trunk: 0.074,
    stout: 1.2,
    neckWide: 0.78,
    tarsus: 0.03,
    toe: 0.029,
    claw: 0.28,
    shank: 0.022,
    stand: 0.6,
    carry: 0.6,
    dihedral: 0.06,
    droop: 0.06,
    air: 15,
    habit: 'flock',
    gait: 'walk',
    plumage: {
      base: 0x17181a,
      wing: 0x2a2622,
      flight: 0x2b2723,
      fringe: 0x8c7654,
      gloss: [0.14, 0.4, 0.3],
      shine: 1,
      speckle: 0xb9a98a,
      edge: 0.4,
      horn: 0xb99a3e,
      leg: 0x9a5a44,
      iris: 0x2a1c14,
    },
  },
  hen: {
    mass: 2.1,
    length: 0.45,
    span: 0.74,
    wing: 0.215,
    chord: 0.16,
    area: 0.12,
    hand: 'round',
    fingers: 0,
    secondaries: 12,
    tail: 0.13,
    fork: 0,
    tailWide: 0.03,
    bill: { length: 0.018, depth: 0.0125, width: 0.011, hook: 0.4, gonys: 0.05 },
    head: [0.042, 0.0165, 0.019],
    trunk: 0.21,
    stout: 1.42,
    neckWide: 0.46,
    tarsus: 0.078,
    toe: 0.062,
    claw: 0.2,
    shank: 0.075,
    stand: 0.2,
    carry: 1.12,
    roof: 0.75,
    dihedral: 0.2,
    droop: 0.1,
    air: 7,
    habit: 'row',
    gait: 'walk',
    comb: 1,
    cocked: 0.95, // how far its tail stands up from the line of its back, radians
    plumage: {
      base: 0x9a5a32,
      back: 0x8f4f2a,
      wing: 0x8a4c29,
      flight: 0x6a3a22,
      belly: 0xb98456,
      neck: 0xb06a34,
      tail: 0x3a261c,
      fringe: 0xc08a55,
      edge: 0.5,
      horn: 0xb99a62,
      leg: 0xc7a04a,
      iris: 0xc0702a,
      comb: 0xb02a20,
    },
  },
};

/**
 * Wingbeats a second of a bird flapping along: Pennycuick's fit to birds watched in the open (J. Exp. Biol. 199, 1996), from its mass,
 * its span and the area of its wings in air of 1.23 kg to the cubic metre.
 *
 * @param {BirdKind} kind
 * @returns {number} Beats a second.
 */
export const wingbeat = ({ mass, span, area }) =>
  mass ** (3 / 8) * Math.sqrt(GRAVITY) * span ** (-23 / 24) * area ** (-1 / 3) * 1.23 ** (-3 / 8);

/** The bare body's greatest width, metres: from the frontal area Pennycuick gives a bird of a mass (Condor 90, 1988). */
export const bodyWidth = mass => 2 * Math.sqrt((0.00813 * mass ** 0.666) / Math.PI);
