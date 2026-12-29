/**
 * Which hand is a person's own, and what a look marks on one side of the face, as the body is built: a right-handed one is built the
 * other way round (motion/bodies/body-side.js says why).
 *
 * ```js
 * const isRight = isRightHanded({ hand: 'left' });
 * ```
 *
 * @level part
 * @need somebody who is left-handed, or a scar on the right side of a face
 * @module
 */

/** The share of people whose own hand is the left (Papadatou-Pastou and others 2020, Psychological Bulletin 146, 481: 10.6 %). */
export const LEFT_HANDED = 0.106;

/**
 * Whether a person is right-handed: as their look says (`hand: 'left'` or `'right'`), else by the seed of their face
 * (`look.faceSeed`: one person in every guise) or of their figure.
 * @param {{hand?: string, faceSeed?: number}} look
 * @param {number} [seed] - The figure's; without either, right-handed.
 * @returns {boolean}
 */
export function isRightHanded(look, seed) {
  if (look.hand) return look.hand !== 'left';
  const own = look.faceSeed ?? seed;
  if (own === undefined) return true;
  // a multiplicative hash (Knuth, The Art of Computer Programming 3, 6.4), so that seeds one after another draw apart
  return (Math.imul(Math.floor(own * 1024) ^ 0x5bd1e995, 0x9e3779b1) >>> 0) / 4294967296 >= LEFT_HANDED;
}

const SCAR = [47, 30, 56, -42], // a scar where the look does not say where: from over the left brow down the cheek, outside the eye
  across = ([x0, y0, x1, y1, ...rest]) => [-x0, y0, -x1, y1, ...rest];
/**
 * A look as its body is built. What is marked on one side of a face (a look's `scar` and `wound`, a known person's `scars`) is
 * written as it is seen on the person, +x their left in millimetres, whichever their hand is; so for a right-handed one, who is
 * built the other way round, it goes across, and a `pendant` that `looks` to a side looks to the other.
 * @param {object} look - Not changed.
 * @param {number} [seed] - The figure's (isRightHanded).
 * @returns {object} The look, or a changed copy of it.
 */
export function builtLook(look, seed) {
  const { scar, wound, person, pendant } = look;
  if (!scar && !wound && !person?.scars && !pendant) return look;
  const own = { ...look, ...(scar ? { scar: Array.isArray(scar) ? scar : SCAR } : {}) };
  if (!isRightHanded(look, seed)) return own;
  if (scar) own.scar = across(own.scar);
  if (wound) own.wound = across(wound);
  if (pendant) own.pendant = { ...pendant, looks: pendant.looks === 'left' ? 'right' : 'left' };
  if (person?.scars) own.person = { ...person, scars: person.scars.map(across) };
  return own;
}
