/**
 * Playing courts drawn separately on a map, on one level behind a shared fence. Plan once for both the earthwork and the worker that builds the nets.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { courtGroup, courtGround, buildCourtGroups } from 'roamwright/geometry/towns/court-group.js';
 *
 * const groups = [courtGroup({ outlines: [[[0, 0], [36, 0], [36, 18], [0, 18]]] })];
 * const ground = courtGround(groups, () => 2);
 * const { panels, nets, solids } = buildCourtGroups(new CityFaces(), groups, () => 2);
 * ```
 *
 * @level place
 * @need adjoining mapped courts at one height inside one fence
 * @module
 */
import { hullOf } from '../../math/plane/taut-line.js';
import { CityFaces } from '../builder/city-surface.js';
import { buildPoolTerrace } from './pool-terrace.js';
import { buildRoofs } from './roof-plans.js';
import { courtOnOutline } from './court-on-outline.js';
import { buildMeshFence } from './mesh-fence.js';
import { buildPlayCourt, playCourt } from './play-court.js';

/**
 * @param {object} options
 * @param {number[][][]} options.outlines One outline per playing surface, in metres.
 * @param {string | object} [options.game='tennis'] A game known to `courtOnOutline`.
 * @param {object} [options.look] Options of `playCourt` shared by the courts.
 * @param {object | null} [options.fence] Options of `buildMeshFence`, or null to leave the group open.
 * @returns {object} The courts and their enclosing line, with a common point at which to sample the ground.
 */
export function courtGroup({ outlines, game = 'tennis', look, fence = { gates: [{ at: 3, open: 1.1 }] } }) {
  if (!outlines.length) throw new RangeError('courtGroup needs at least one outline');
  const courts = outlines.map(points => playCourt({ ...courtOnOutline(points, game), ...look, fence: null })),
    line = hullOf(courts.flatMap(({ points }) => points)),
    at = [0, 1].map(axis => line.reduce((sum, point) => sum + point[axis] / line.length, 0));
  return { line, fence, at, courts };
}

/**
 * @param {object[]} groups Plans from {@link courtGroup}.
 * @param {(x: number, z: number) => number} [heightAt] Bare ground under the middle of each group.
 * @returns {{ grades: object[], areas: object[] }} The levelled ground, floors and markings.
 */
export const courtGround = (groups, heightAt = () => 0) => ({
  grades: groups.flatMap(group => group.courts.map(({ grade }) => ({ ...grade, y: heightAt(...group.at) }))),
  areas: groups.flatMap(({ courts }) => courts.flatMap(({ areas }) => areas)),
});

/**
 * @param {import('../builder/city-surface.js').CityFaces} faces Where the frames and fittings go.
 * @param {object[]} groups Plans from {@link courtGroup}.
 * @param {(x: number, z: number) => number} [heightAt] The same ground as for {@link courtGround}.
 * @returns {{ panels: object[], nets: object[], solids: object[] }} The two kinds of wire mesh and what stops a walker.
 */
export function buildCourtGroups(faces, groups, heightAt = () => 0) {
  const panels = [],
    nets = [],
    solids = [];
  for (const group of groups) {
    const y = heightAt(...group.at);
    if (group.fence) {
      const fence = buildMeshFence(faces, { ...group.fence, line: group.line, closed: true, heightAt: () => y });
      panels.push(...fence.panels);
      solids.push(...fence.solids);
    }
    for (const court of group.courts) {
      const stand = buildPlayCourt(faces, court, { y });
      nets.push(...stand.nets);
      solids.push(...stand.solids);
    }
  }
  return { panels, nets, solids };
}

/**
 * Group covered and open courts in one batch, keeping the smaller poolside furniture separate for distance changes.
 * @param {object} options
 * @param {object[]} [options.groups] Plans from {@link courtGroup}.
 * @param {object[]} [options.roofs] Halls and carports for `buildRoofs`.
 * @param {number[]} [options.at] Group centre [x,z] for distance tests. Defaults to the first court or roof.
 * @param {Function} [options.heightAt] Bare ground as for {@link courtGround}.
 * @param {object} [options.terrace] Optional `places` from `terracePlaces`, centre `at` and options of `buildPoolTerrace`.
 * @returns {{walls:object[],solids:object[],meshes:object}} Batched faces, obstacles and mesh panels for fences and nets.
 * @example
 * ```js
 * import { buildSportsGround, courtGroup } from 'roamwright/geometry/towns/court-group.js';
 * const ground = buildSportsGround({ groups: [courtGroup({ outlines: [[[0, 0], [32, 0], [32, 18], [0, 18]]] })] });
 * ```
 */
export function buildSportsGround({ groups = [], roofs = [], heightAt = () => 0, at, terrace }) {
  const faces = new CityFaces(),
    solids = buildRoofs(faces, roofs, heightAt),
    courts = buildCourtGroups(faces, groups, heightAt),
    walls = [];
  if (groups.length || roofs.length) {
    const hall = faces.parts(),
      [x, z] = at ?? groups[0]?.at ?? [roofs[0].x, roofs[0].z];
    walls.push({ near: hall, far: hall, x, z });
  }
  if (terrace?.places.length) {
    const { places, at: [x, z] = [places[0].x, places[0].z], ...options } = terrace;
    walls.push({ ...buildPoolTerrace(places, { heightAt, ...options }), x, z });
  }
  solids.push(...courts.solids);
  return { walls, solids, meshes: { panels: courts.panels, nets: courts.nets } };
}
