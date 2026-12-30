/**
 * Build a mapped neighbourhood in independent worker jobs. A distant view can order just the houses
 * and trees, leaving the walls and beds until the visitor comes closer.
 *
 * ```js
 * import { mappedQuarterJobs } from 'roamwright/geometry/towns/mapped-quarter-jobs.js';
 * const jobs = mappedQuarterJobs({
 *   plan: () => ({ houses: [{ outline: [[0,0],[18,0],[18,10],[0,10]] }] }),
 *   grounds: () => ({ wire: [{ line: [[0,12],[18,12]] }] }),
 * });
 * const { meshes } = jobs.walls();
 * ```
 *
 * @level place
 * @need worker jobs for houses, walls, garden beds and trees of a mapped quarter
 * @module
 */
import { CityFaces } from '../builder/city-surface.js';
import { buildMappedQuarter } from './mapped-quarter.js';
import { buildMeshFence } from './mesh-fence.js';

/**
 * Share a single set of posts and wire panels across fences and courts. Keep each stretch of
 * solid wall separate so it can change detail at its own distance.
 * @param {object} [options]
 * @param {{walls?:object[],solids?:object[],meshes?:{panels?:object[],nets?:object[]}}[]} [options.parts] Built grounds such as roadside fences or sports grounds, in drawing order.
 * @param {object[]} [options.wire] Rows for `buildMeshFence`.
 * @param {Function} [options.heightAt] Finished ground height in metres at (x,z) for the posts.
 * @param {(faces:CityFaces)=>object[]} [options.fittings] Add other metalwork to the posts and return its collision shapes.
 * @returns {{meshes:object,walls:object[],solids:object[]}} Posts, panels and nets for `quarterFenceMeshes`, wall stretches and collision shapes.
 */
export function buildQuarterGrounds({ parts = [], wire = [], heightAt = () => 0, fittings } = {}) {
  const posts = new CityFaces(),
    panels = parts.flatMap(part => part.meshes?.panels ?? []),
    nets = parts.flatMap(part => part.meshes?.nets ?? []),
    solids = parts.flatMap(part => part.solids ?? []);
  for (const row of wire) {
    const fence = buildMeshFence(posts, { heightAt, ...row });
    panels.push(...fence.panels);
    solids.push(...fence.solids);
  }
  if (fittings) solids.push(...fittings(posts));
  return { meshes: { posts: posts.parts(), panels, nets }, walls: parts.flatMap(part => part.walls ?? []), solids };
}

/**
 * Only the requested job evaluates its recipe. Trees travel without the temporary data needed to site them.
 * @param {object} options
 * @param {()=>object} options.plan Houses, streets, grade and fittings for `buildMappedQuarter`.
 * @param {object} [options.fronts] Facade and shop options for `buildMappedQuarter`.
 * @param {()=>object} [options.green] Garden beds as named rows.
 * @param {()=>object} [options.grounds] Options for `buildQuarterGrounds`.
 * @param {()=>object[]} [options.trees] Trees with kind, x, z and size.
 * @param {{houses?:string,green?:string,walls?:string,trees?:string}} [options.names] Job names for a shared worker. Each defaults to its key.
 * @returns {Record<string,Function>} Jobs for `attachWorker`, one for each supplied recipe.
 */
export function mappedQuarterJobs({ plan, fronts, green, grounds, trees, names = {} }) {
  const jobs = { [names.houses ?? 'houses']: () => buildMappedQuarter(plan(), fronts) };
  if (green) jobs[names.green ?? 'green'] = green;
  if (grounds) jobs[names.walls ?? 'walls'] = () => buildQuarterGrounds(grounds());
  if (trees) jobs[names.trees ?? 'trees'] = () => trees().map(({ kind, x, z, size }) => ({ kind, x, z, size }));
  return jobs;
}
