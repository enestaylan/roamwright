/** Galata's waterfront: the stages before the gates of the harbour wall, and who is at work on them. */
import { aboutLandings, planLandings } from 'roamwright/geometry/towns/landing-plan.js';
import { heightAt, OUT_ON_THE_HORN, shoreAt } from './ground.js';
import { AT_A_STAGE, HARBOUR, SEA_WALL } from './place.js';

/** Where each lies. */
export const STAGES = planLandings({ stages: HARBOUR.stages, shoreAt, heightAt, out: OUT_ON_THE_HORN, isNorth: true });
/** Who is on the quay, as rows for the world's people. */
export const ON_THE_QUAY = aboutLandings(STAGES, { gates: SEA_WALL.gates, porter: 'porter', about: AT_A_STAGE });
