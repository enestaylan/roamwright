/**
 * What of the campus is built of its own words alone, by a worker or, where there is none, on the page: the graduate and his company, the founder and the herald in
 * bronze, the Odeon, and the country round about.
 * @module
 */
import { todaysGarments } from 'roamwright/geometry/people/wardrobe-today.js';
import { farCountryJobs } from 'roamwright/geometry/towns/far-country.js';
import { personJobs } from 'roamwright/rendering/people/person-jobs.js';
import { statueJobs } from 'roamwright/rendering/people/statue-shape.js';
import { aroundCampus } from './around/country.js';
import { HERALD } from './data/gate-circle.js';
import { company } from './graduate-company.js';
import * as graduate from './graduate.js';
import { odeonJobs } from './odeon/body.js';
import { founder } from './statue.js';

/** @returns {Record<string, Function>} The jobs by their names, for `attachWorker` and a pool's `doOnPage`. */
export const ownJobs = () => ({
  ...statueJobs({ founder, herald: { ...HERALD, people: { kinds: todaysGarments() } } }),
  ...personJobs({ graduate, ...company }),
  ...odeonJobs(),
  ...farCountryJobs(aroundCampus),
});
