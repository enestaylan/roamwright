/**
 * The faces that a building adds to a kit which many things share, for whoever wants that one alone: to stop a flyer by what is drawn, to weigh it, to draw it again apart.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { domedHall } from 'roamwright/geometry/towns/domed-hall.js';
 * import { facesSince } from 'roamwright/geometry/builder/faces-since.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() }),
 *   kit = houses.kitNew(),
 *   since = facesSince(kit);
 * domedHall(houses.site(kit), { wide: 9 });
 * since().length; // a list of corners for each stuff the hall is made of
 * ```
 *
 * @level matter
 * @need the faces of one building out of a kit that holds a whole street
 * @module
 */

/** What a house is closed with and what bears a weight: its panes, cloths, marks and mouldings are left out. */
export const BODY_KINDS = Object.freeze(['wall', 'stone', 'wood', 'roof', 'rubble', 'metal', 'brick', 'timber']);

/**
 * Remembers how much a kit holds.
 *
 * @param {object} kit Its builders by the names of their stuffs, as `kitNew` of a house kit gives them.
 * @param {readonly string[]} [kinds=BODY_KINDS] Which of them count.
 * @returns {() => { position: Float32Array }[]} Asked later, a copy of the corners put in since, three numbers each and three to a face, for each stuff that has any: what `bakeSolidShell`
 *   (motion/solids/solid-shell.js) takes. Faces that share their corners (`triangles` of a builder) are left out.
 */
export function facesSince(kit, kinds = BODY_KINDS) {
  const marks = kinds.map(kind => kit[kind]?.count ?? 0);
  return () =>
    kinds.flatMap((kind, i) => {
      const builder = kit[kind];
      if (!builder || builder.count === marks[i]) return [];
      const shared = (builder.indexed ?? []).filter(({ end }) => end * 3 > marks[i]).map(({ first, end }) => [first * 3, end * 3]),
        ends = [...shared.map(([from]) => from), builder.count],
        begins = [marks[i], ...shared.map(([, to]) => to)];
      return begins.flatMap((from, k) => (ends[k] > from ? [{ position: builder.p.slice(from, ends[k]) }] : []));
    });
}
