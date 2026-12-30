/**
 * Where the guide and the visitors stand. The ordinary groups on the square leave room for them even before the tour arrives.
 * @module
 */
import { beforeGuide } from 'roamwright/motion/towns/place-spots.js';

/** The campus tour, as for createGuidedGroup. */
export const TOUR = {
  stops: [
    { x: -39.25, z: 25.5, yaw: 4.45 }, // west of the bench, the crossing clear to the north
    { x: -34, z: 128.1, yaw: 2.62 }, // the fountain
  ],
  ...{ guide: 'steward', count: 7, hours: [[9.4, 0], [9.5, 1], [16.4, 1], [16.5, 0]], seed: 4 },
}; // prettier-ignore

/** The guide followed by the listeners, at each stop. */
export const TOUR_STOPS = TOUR.stops.map(stop => beforeGuide({ ...stop, count: TOUR.count }).spots);
