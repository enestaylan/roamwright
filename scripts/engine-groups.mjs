/**
 * The engine files a world's page, workers and lands load together.
 * @module
 */
import { basename } from 'node:path';

// Convoys and nearby set dressing can load together during arrival. Give their
// builders one request even when they are also used by scenes or interiors.
const ARRIVAL_BUILDERS = new Set([
  'animal-bearing.js',
  'camp-layout.js',
  'cavern-rock.js',
  'flier-company.js',
  'ground-drape.js',
  'host-muster.js',
  'lathed-vessel.js',
  'planked-floor.js',
  'rock-sheets.js',
  'ruins-fittings.js',
  'ruins-masonry.js',
  'ruins-walls.js',
  'scatter-instances.js',
  'still-pool.js',
  'troop-director.js',
  'troop-mounts.js',
  'troop-standards.js',
  'vehicle-train.js',
  'wagon-camp.js',
]);

// The small animals: bodies, how each moves, and the crowds of them.
const SMALL_ANIMALS =
  /^(hide-(tags|builder|colours)|fish-(sculpt|breeds|body|swim|figure|shoal)|shoal-swim|arthropod-parts|spider-body|crab-body|insect-(body|flight|swarm)|winged-insects|flier-rows|scale-winged|skin-flier|scorpion(-gait|-figure)?|serpent-(body|path|crowd)|toad-(body|pose|figure)|lizard-body|wall-lizards|seal-body|speck-body|crawler-(legs|pack)|crowd-motion|(moving|walker|resting)-crowd|thrown-water)\.js$/;

// What a title opens over no land. What they share is a file of their own: with the rest, it would bring the scenes' builders along.
const TITLE_GROUPS = ['optional-lazy-graph', 'optional-lazy-map', 'optional-lazy-pages'];

function lazyEngineGroup(id) {
  const name = basename(id);
  if (name === 'quay-masonry.js' || name === 'harbour-gangway.js') return 'optional-lazy-harbour';
  if (ARRIVAL_BUILDERS.has(name)) return 'optional-lazy-arrival';
  if (name.startsWith('room-') || name === 'interior-bake.js' || name === 'bedding.js') {
    return 'optional-lazy-interiors';
  }
  if (
    name.startsWith('flier-') ||
    SMALL_ANIMALS.test(name) ||
    name === 'plated-body.js' ||
    name === 'cliff-sheets.js' ||
    /^quadruped(-gaits|-legs|-rig)?\.js$/.test(name) ||
    name === 'plant-roots.js'
  ) {
    return 'optional-lazy-wildlife';
  }
  if (name === 'perf-probe.js' || name === 'part-costs.js') return 'optional-lazy-diagnostics';
  if (/^roamwright\/[^/]+\/maps\//.test(id)) return 'optional-lazy-map';
  if (/^(graph|ties)(-|\.js$)/.test(name)) return 'optional-lazy-graph';
  if (/^roamwright\/runtime\/(?:films\/film-list|graph\/|search\/|wiki\/)/.test(id)) return 'optional-lazy-pages';
  return 'optional-lazy-scenes';
}

/**
 * Assigns non-startup, non-worker engine subpaths into optional vendor groups:
 * - `optional-land-<i>`: imported statically by land `i` alone, even when another can fetch it later
 * - `optional`: statically imported by a land and shared across more than one land
 * - `optional-lazy-*`: dynamically reached features, grouped by subsystem (`-map`, `-graph` and `-pages`: what a title opens over no land)
 *
 * What a land and the jobs of a worker both build with becomes `optional-work`, or `optional-work-<job>` for a single job.
 *
 * @param {Iterable<string>} all All engine subpaths imported by the world.
 * @param {object} [options]
 * @param {Set<string>} [options.excluded] Engine subpaths already assigned to the `worker`, `jobs`, `work` or `engine` group.
 * @param {Array<Set<string>>} [options.lands=[]] Per-land static engine subpaths.
 * @returns {Map<string, string>} Map from engine subpath to optional vendor group name.
 */
export function partitionOptionalEngine(all, { excluded = new Set(), lands = [] } = {}) {
  const groups = new Map();
  for (const id of all) {
    if (excluded.has(id)) continue;
    let staticCount = 0;
    let firstStaticLand = -1;
    for (let i = 0; i < lands.length; i++) {
      if (lands[i].has(id)) {
        if (firstStaticLand < 0) firstStaticLand = i;
        staticCount++;
      }
    }
    if (staticCount === 1) groups.set(id, `optional-land-${firstStaticLand}`);
    else if (staticCount > 0) groups.set(id, 'optional');
    else groups.set(id, lazyEngineGroup(id));
  }
  return groups;
}

/**
 * The subpaths only one of a worker's jobs builds with, each with the file of that job (`work-<the job's script>`): who asks for one job
 * does not read what the others need.
 *
 * @param {Map<string, Set<string>>} jobs Engine subpaths of each job, by the path of its script.
 * @returns {Map<string, string>} From engine subpath to the name of its group; what two or more jobs use is not in it.
 */
export function partitionJobEngine(jobs) {
  const groups = new Map(),
    shared = new Set();
  for (const [script, ids] of jobs)
    for (const id of ids) {
      if (groups.has(id)) shared.add(id);
      groups.set(id, `work-${basename(script, '.js')}`);
    }
  for (const id of shared) groups.delete(id);
  return groups;
}

/**
 * The file of the engine a subpath goes to. What a worker's job names is `jobs` when the page starts with it too. When it does not, it is
 * the job's own file if one job alone has it, and `work` if more have: the page's first script then does without all that only the jobs
 * build with.
 *
 * @param {string} id Engine subpath.
 * @param {object} options What `buildRoamwright` is told of the same names.
 * @param {Set<string>} options.startup Engine subpaths required at page startup.
 * @param {Set<string>} options.workerStartup Engine subpaths required at worker startup.
 * @param {Set<string>} options.workerJobs Engine subpaths required by lazy worker jobs.
 * @param {Map<string, string> | null} [options.jobGroups=null] What only one job uses (`partitionJobEngine`).
 * @param {Map<string, string> | null} [options.optionalGroups=null] Optional group names for the rest.
 * @returns {string} The group's name.
 */
export function engineGroup(id, { startup, workerStartup, workerJobs, jobGroups = null, optionalGroups = null }) {
  if (workerStartup.has(id)) return 'worker';
  if (workerJobs.has(id)) return startup.has(id) ? 'jobs' : (jobGroups?.get(id) ?? 'work');
  return startup.has(id) ? 'engine' : (optionalGroups?.get(id) ?? 'optional');
}

/**
 * Assigns common dependencies once, with worker and page startup taking precedence. A land can load a job's public builders
 * without bringing along the rest of that job. Both entries count as the same job when deciding which other jobs use a part.
 * @param {Iterable<string>} ids Engine modules.
 * @param {string[]} groups Entry names.
 * @param {(name: string) => Set<string>} reachFrom An entry's static dependencies.
 * @returns {Map<string, string>} Modules needing a shared file, with the file's name.
 */
export function sharedChunks(ids, groups, reachFrom) {
  const chunks = new Map();
  const worker = reachFrom('worker'),
    jobs = reachFrom('jobs'),
    engine = reachFrom('engine');
  const later = groups.filter(name => !['worker', 'jobs', 'engine'].includes(name)).map(name => ({ name, has: reachFrom(name) }));
  for (const id of ids) {
    const entries = later.filter(entry => entry.has.has(id)).map(entry => entry.name);
    const work = new Set(entries.map(name => name.replace(/^optional-/, '')).filter(name => name === 'work' || name.startsWith('work-')));
    const optional = entries.filter(name => name.startsWith('optional'));
    if (worker.has(id)) {
      if (jobs.has(id) || engine.has(id) || entries.length) chunks.set(id, 'shared-worker');
    } else if (jobs.has(id)) {
      if (engine.has(id) || entries.length) chunks.set(id, 'shared-jobs');
    } else if (engine.has(id)) {
      if (work.size) chunks.set(id, 'shared-jobs');
      else if (optional.length) chunks.set(id, 'shared-engine');
    } else if (entries.length > 1) {
      const [first] = work;
      if (!work.size) chunks.set(id, optional.every(name => TITLE_GROUPS.includes(name)) ? 'shared-pages' : 'shared-optional');
      else if (!optional.length) chunks.set(id, 'common-work');
      else chunks.set(id, work.size === 1 && first !== 'work' ? `shared-${first}` : 'shared-work');
    }
  }
  return chunks;
}
