/** How a person walks and runs: strides, feet on uneven ground, manners of walking, and ways that curve: what `roamwright` gives of them. @module */

export { bipedCycleStride, createBipedCycle } from './biped-cycle.js';
export { createHumanStride, gaitSpeed, measuredGait } from './human-gait.js';
export { GAIT_STYLES, GAIT_VARIETY, PLAIN_GAIT, ROBED_GAIT, createGait, resolveGait } from './gait-styles.js';
export { CROWD_RUN, MARCH_PACE, crowdStride } from './crowd-stride.js';
export { createFigureLocomotion } from './figure-locomotion.js';
export { isFlier } from './walk-sums.js';
export { TOP_PACE, turnBetween } from './walk-sums.js';
export { horseByRider, stepRound, sideToMount, BY_SADDLE, fromHorse, goRoundHorse } from './figure-round-horse.js';
export { newFeet } from './biped-foot-path.js';
export { FIGURE_STRIDE } from './figure-stride.js';
export { solveBipedLeg } from './biped-leg.js';
export { createCrawlContacts } from './crawl-contacts.js';
