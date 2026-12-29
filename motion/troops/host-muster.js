/**
 * A host called together: every troop of a set mustered where it stands, with what the whole of it needs counted: riders, lancers, cattle,
 * wagons and a world's own beasts.
 *
 * ```js
 * const troops = { spears: { n: 28, wide: 7, gap: [1.1, 1.3], kind: 'raider', body: 'south', at: [0, 8] } };
 * const host = musterHost({ id: 'world' }, 'siege', [{ originX: 0, originZ: 0, troops }], {
 *   ...{ seed: 4, standardOf: () => null, rangedPattern: /archer/, beastKinds: {} },
 * });
 * ```
 *
 * @level place
 * @need an army of several troops, and how many riders and wagons it has
 * @module
 */

import { mulberry32 } from '../../math/numbers/random.js';
import { musterTroop } from './troop-director.js';

/**
 * The state of one host as it is raised.
 *
 * @param {{ id: string }} space The space it stands in.
 * @param {string} setId The set it belongs to: with the seed it settles how the host stands.
 * @param {{ originX: number, originZ: number, troops: Record<string, object> }[]} entries The set's scenes, each with where it lies and its
 *   troops by name.
 * @param {object} options
 * @param {number} options.seed The world's seed.
 * @param {(bodyId: string | undefined, troop: object) => [number, number] | null | undefined} options.standardOf The colours of a troop's
 *   standard, if it carries one.
 * @param {RegExp} options.rangedPattern Which troops shoot, by their names.
 * @param {Record<string, Function>} options.beastKinds The world's own beasts by name.
 * @returns {{ rng: () => number, volleyRng: () => number, host: object, troops: object[], bodies: Set<string>, cx: number, cz: number,
 *   riders: number, lancers: number, cattle: number, wagons: number, own: Record<string, number> }} The host with its troops, the kinds of
 *   body in it, its middle, and how many of each it needs.
 */
export function musterHost(space, setId, entries, { seed, standardOf, rangedPattern, beastKinds }) {
  const rng = mulberry32(seed * 131 + setId.length * 17 + setId.charCodeAt(0)),
    volleyRng = mulberry32(seed * 197 + setId.length * 31 + setId.charCodeAt(0)),
    host = { troops: {}, opponentsDirty: true, spaceId: space.id },
    troops = [],
    bodies = new Set();
  let cx = 0,
    cz = 0,
    riders = 0,
    lancers = 0,
    cattle = 0,
    wagons = 0;
  const own = {}; // how many of each of the world's own beast kinds the host holds

  for (let ei = 0; ei < entries.length; ei++) {
    const entry = entries[ei];
    const ox = entry.originX,
      oz = entry.originZ;
    cx = ox;
    cz = oz;
    for (const name in entry.troops) {
      const spec = entry.troops[name],
        face = spec.face || [spec.at[0], spec.at[1] + 1],
        hasStandard = !spec.beast && !!standardOf(spec.body, { spec }),
        mustered = musterTroop(spec, rng, { hasStandard }),
        troop = {
          name,
          spec,
          list: mustered.list,
          wide: mustered.wide,
          loose: mustered.loose,
          halfWidth: mustered.halfWidth,
          ranks: mustered.ranks,
          files: mustered.files,
          rankNorms: mustered.rankNorms,
          edgeNorms: mustered.edgeNorms,
          ranged: rangedPattern.test(name),
          at: { x: ox + spec.at[0], z: oz + spec.at[1] },
          yaw: Math.atan2(face[0] - spec.at[0], face[1] - spec.at[1]),
          facing: 0,
          cx: 0,
          cz: 0,
          busy: false,
          fighting: false,
          visible: !spec.hide,
          engageDepth: 0,
          volleyTarget: null,
          nextVolleyAt: 0,
          nextDustAt: 0,
          dustCursor: 0,
          phase: rng() * 6.28,
        };
      host.troops[name] = troop;
      troops.push(troop);
      if (!spec.beast && spec.body) bodies.add(spec.body);
      if (spec.mounted || spec.beast === 'horse') riders += spec.n;
      if (spec.lance) lancers += spec.n;
      if (spec.beast === 'cattle') cattle += spec.n;
      if (beastKinds[spec.beast]) own[spec.beast] = (own[spec.beast] || 0) + spec.n;
      if (spec.beast === 'wagon') {
        wagons += spec.n;
        cattle += spec.n * 2;
      }
    }
  }
  return { rng, volleyRng, host, troops, bodies, cx, cz, riders, lancers, cattle, wagons, own };
}
