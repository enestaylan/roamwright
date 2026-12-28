/** Things that stand about, hang, break or are left behind: what `roamwright` gives of them. @module */

export { remainsMeshes } from './remains.js';
export {
  DEFAULT_OX_COATS,
  DEFAULT_PLOUGHMAN_LOOK,
  PLOUGHMAN_SEEN_DISTANCE,
  PLOUGHMAN_STANCE,
  buildPloughman,
  createPloughTeam,
  posePloughman,
} from './farm-plough.js';
export { CAMP_PART_DEFAULTS, buildCampFarForms, createCampPart, keepCampEra, stakeInstances, standCampProps } from './camp-parts.js';
export { createDraggedLoads, undersideOf } from './dragged-loads.js';
export { HANGING_CHAIN_DEFAULTS, createHangingChain, defaultChainMaterial, defaultLinkGeometry } from './hanging-chain.js';
export { LASHING_CHAINS_DEFAULTS, createLashingChains, lashPhase, lashPoint } from './lashing-chains.js';
export { CRUMBLE, createCrumble } from './crumble.js';
export { layBodies, skylitEdges } from './fallen-bodies.js';
export { BREAKING, createBreakingThing } from './breaking-thing.js';
export { BREAKING_DUST, createDustyBreaking } from './breaking-dust.js';
export { createLoosePieces } from './loose-pieces.js';
export { WELL_GEAR, createWellGear } from './well-gear.js';
export { FALLEN_BEAST_DEFAULTS, placeFallenBeasts } from './camp-layout.js';
export { MARKET_HOURS_DEFAULTS, createMarketHours, stallDayRank } from './market-hours.js';
export { createVeilSheets } from './veil-sheets.js';
export { createPosedProp } from './posed-prop.js';
export { createStoodGroup } from './stood-group.js';
