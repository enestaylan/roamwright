/**
 * The worker of the map page: it lays the place out from the same data as the page has, and works its ground, houses and woods out.
 * It names its modules by path, for a page's import map does not reach into its workers; none of them needs three.
 * @module
 */

import { mapPlaceJobs } from '../geometry/maps/map-place-jobs.js';
import { attachWorker } from '../runtime/workers/worker.js';

attachWorker({ port: self, jobs: mapPlaceJobs() });
