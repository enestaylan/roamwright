/**
 * Where the campus shuttle stops and where it comes about, `x,z` in metres, estimated from street view.
 * @module
 */
const TUNUS = '-64.4,-44.1';

/** The two stops up the avenue whose walk is narrower. */
export const ENGINEERING = '2.4,-223.6',
  LIBRARY = '-2.3,-153.9';

/** All of them, the long one first. */
export const STOPS_ON_RING = `${TUNUS} -128.2,-34.1 ${ENGINEERING} -17.7,-223.6 -186.6,-48.8 ${LIBRARY}`;

/** How it comes back at the south end, before the island there. */
export const TURNS = '-180.7,336.5 -177.6,341.2 -172.5,341.4 -168.6,338.8';
