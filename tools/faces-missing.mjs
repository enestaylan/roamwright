// Who of a world's films has no portrait, and whose portrait a guise may take: a rider, a child or a disguise of someone who is painted.
//
//   import { facesMissing } from 'roamwright/tools/faces-missing.mjs';
//   const { cast, missing, takes } = facesMissing({ films, listed, characters, faces: FACES, faceOf: FACE_OF });

/**
 * @param {object} world
 * @param {Array<{ id: string, who?: string[] }>} world.films The films, each with the ids it casts.
 * @param {string[]} [world.listed] Ids shown elsewhere, cast or not: those of a list of people, for one.
 * @param {Record<string, { name?: string }>} world.characters Everybody, by id. One of the same name as someone painted is looked at too, cast or not.
 * @param {Record<string, unknown>} world.faces The painted faces, by id.
 * @param {Record<string, string>} world.faceOf Who wears another's face, by id.
 * @returns {{ cast: number, missing: Map<string, string[]>, takes: Map<string, string> }} How many were looked at; those without a portrait, each with
 *   the films it plays in (or `listed`, `characters`); and, for a guise whose name or id is like a painted one's, whose face it may take. Read each
 *   before taking it: a servant, a child or a mare of someone is not that person.
 */
export function facesMissing({ films, listed = [], characters, faces, faceOf }) {
  const where = new Map(),
    painted = new Map(); // by the name shown, so that a guise of quite another id is met too
  for (const { id: film, who = [] } of films) for (const id of who) where.set(id, [...(where.get(id) ?? []), film]);
  for (const id of listed) if (!where.has(id)) where.set(id, ['listed']);
  for (const id of Object.keys(faces)) {
    const name = characters[id]?.name;
    if (name && !painted.has(name)) painted.set(name, id);
  }
  for (const [id, one] of Object.entries(characters)) if (!where.has(id) && painted.has(one?.name)) where.set(id, ['characters']);
  const missing = new Map([...where].filter(([id]) => !faces[faceOf[id] || id])),
    takes = new Map();
  for (const id of missing.keys()) {
    const parts = id.split('_'),
      like = [parts[0], parts.slice(0, 2).join('_'), parts.at(-1), parts.slice(1).join('_')].filter(part => part !== id),
      from = painted.get(characters[id]?.name) ?? like.map(part => (faces[part] ? part : faceOf[part])).find(Boolean);
    if (from) takes.set(id, from);
  }
  return { cast: where.size, missing, takes };
}
