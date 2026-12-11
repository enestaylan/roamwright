/**
 * Which of a crowd's looks each person wears: the uniformed looks of a kind of crowd, its bearers, and the civilian pools by
 * the part a person plays, as tables a world extends with its own (crowd-batches.js `createCrowdBatches` picks with them).
 * @module
 */

/** Default bearer look indices by crowd kind. */
export const DEFAULT_BEARERS = Object.freeze({ raider: 12, mob: 12, plain: 13 });
/** Default soldier bearer look index. */
export const DEFAULT_SOLDIER_BEARER = 11;
/** Default uniformed look index lists by crowd kind. */
export const DEFAULT_UNIFORMS = Object.freeze({ trooper: [9], raider: [10] });
/** Default civilian look index pools by crowd member role. */
export const DEFAULT_BY_ROLE = Object.freeze({
  well: [1, 2, 3, 5],
  sell: [1, 1, 1, 5],
  buy: [3, 3, 1, 2],
  talk: [0, 2, 3, 5],
  wait: [0, 2, 5],
  carry: [4],
});

/**
 * Creates a crowd look picker from generic or world-extended uniform, bearer, and role tables.
 *
 * @param {object} [options]
 * @param {Record<string, number[]>} [options.uniforms=DEFAULT_UNIFORMS] Uniformed look index lists keyed by crowd kind, or by the uniform a crowd wears (`registerCrowd`).
 * @param {Record<string, number>} [options.bearers=DEFAULT_BEARERS] Bearer look indices keyed by crowd kind.
 * @param {number} [options.soldierBearer=DEFAULT_SOLDIER_BEARER] Fallback bearer look index for kinds absent from `bearers`.
 * @param {Record<string, number[]>} [options.byRole=DEFAULT_BY_ROLE] Civilian look index pools keyed by member role.
 * @returns {(group: object, member: object, index: number, pick: Function) => number}
 */
export function createLookPicker({
  uniforms = DEFAULT_UNIFORMS,
  bearers = DEFAULT_BEARERS,
  soldierBearer = DEFAULT_SOLDIER_BEARER,
  byRole = DEFAULT_BY_ROLE,
} = {}) {
  return function pickLook(group, member, index, pick) {
    const choices =
      uniforms[group.uniform ?? group.kind] ||
      (group.kind === 'camp' || group.kind === 'guard'
        ? [6]
        : group.kind === 'sappers'
          ? [14]
          : group.kind === 'plain'
            ? [7]
            : group.festival
              ? [8, 8, 0, 5]
              : group.kind === 'mob'
                ? [0, 1, 2, 3, 4, 5]
                : byRole[member.role] || [0, 2, 3, 5]);
    return member.held ? (bearers[group.kind] ?? soldierBearer) : pick(index, 38, choices);
  };
}
