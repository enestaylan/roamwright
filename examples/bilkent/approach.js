/**
 * A building's own paving and planting, with the exposed steps guarded as on the walks of the campus.
 * @module
 */
import { guardFlight } from 'roamwright/geometry/ground/outdoor-flight.js';

/** @param {object} around The building's surroundings. @returns {object} The same for the campus and for a visit to that house alone. */
export const approach = around => (around?.flights ? { ...around, flights: around.flights.map(row => guardFlight(row)) } : around);

/** @param {object} plan A campus building, open or shut. @returns {object} Its plan with the campus guard rails. */
export const withApproach = plan => ({ ...plan, around: approach(plan.around) });
