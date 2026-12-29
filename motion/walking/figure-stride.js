/**
 * The numbers of a person's walk and run.
 *
 * ```js
 * const { foot, pace } = FIGURE_STRIDE;
 * ```
 *
 * @level matter
 * @need the length and height of a person's steps, walking and running
 * @module
 */

/**
 * The pace and the feet of a person's walk and run, as biped-stride.js takes them (its `foot` and `pace`): the engine's own,
 * which a world may pass changed (createFigureLocomotion's `stride`).
 * @type {{foot: object, pace: object}}
 */
const FIGURE_STRIDE = {
  foot: {
    reverseRoll: 0.5,
    response: 26,
    toeReleaseHeight: 0.05,
    sampleAhead: 0.17,
    toes: 0.2, // from the ankle to the tips of the toes: an estimate
    edgeSlope: 0.6,
    maxSlopeAngle: 0.5,
    groundResponse: [30, 13],
    edgePace: [5.5, 4], // metres a second a body goes down over an edge, and up one
    stairSlope: 0.25,
    treadRange: [0.22, 0.5],
    stairMemory: 0.8,
    stairResponse: 3,
    stepClearance: [0.55, 0.16],
    settleSpeed: 1.5,
    settleLift: 0.05,
  },
  pace: {
    baseStep: 0.42, // a step's length by the pace: 0.7 m at 1.35 m/s, 115 steps a minute (an estimate: some 0.0065 m for each step a minute)
    stepGain: 0.22,
    runGain: 0.03, // and more in a run: 1.16 m at 3.2 m/s (Fukuchi and others 2017, PeerJ 5, e3298: strides of 1.86 m at 2.5 m/s and 2.46 m at 3.5)
    maxStep: 1.75,
    runFrom: 2.15, // metres a second for one of full size: people break into a run at about 2 m/s, a smaller body sooner, by the root of its size
    runFull: 2.8,
    hipResponse: [45, 60], // how quickly the hips follow the legs that carry them, at a walk and a run
    idleRate: 1.4,
    runLean: 0.13, // the whole body tipped forward from the ankles at a full run
    hipTurn: [0.075, 0.13],
    hipDrop: 0.05,
    hipDropAt: 0.2, // the share of the stride at which the swinging leg's side hangs lowest: soon after its toes leave
    // radians the hips of someone standing with all their weight on one leg drop on the side of the other: an estimate. Asked
    // only to stand, people's hips are 2 degrees out of level, some near 6 (PMC10229507, 2023)
    standList: 0.12,
    standTurn: 0.06, // and how far that side's hip comes forward: an estimate
    armLag: 0.04, // the shares of a stride by which the arms, and the elbows after them, follow the legs
    elbowLag: 0.1,
    armReach: [0.262, 0.5], // radians an arm swings each way, walking and running (27 to 30 degrees in all at a walk: Applied Sciences 15, 6593, 2025, table 1)
  },
};

export { FIGURE_STRIDE };
