/**
 * The two tennis courts of the staff's quarter side by side: dusty red floors in a surround of pale green, a mesh fence about both, masts with floodlights at the corners
 * and the sides.
 * @module
 */
import { buildPlayCourt, playCourt } from 'roamwright/geometry/towns/play-court.js';

const TENNIS = playCourt({
  ...{ game: 'tennis', at: [145, -642.1], turn: 1.626, count: 2, between: 6, ends: 4.5, sides: 3.5 },
  ...{ floor: 0xab6455, surround: 0x909a7c, wear: 0.75 },
  fence: { high: 3.6, colour: 0x3f5449, gates: [{ at: 1.2, width: 1.15, open: 0.95 }] },
  masts: 6,
  mast: 11,
});

/** @param {(x: number, z: number) => number} heightAt The bare land. @returns {number} Metres: how high they lie. */
const levelAt = heightAt => heightAt(...TENNIS.at);

/**
 * What they ask of the land and lay on it.
 * @param {(x: number, z: number) => number} heightAt The bare land, metres.
 * @returns {{ grades: object[], areas: object[] }}
 */
export const courtGround = heightAt => ({ grades: [{ ...TENNIS.grade, y: levelAt(heightAt) }], areas: TENNIS.areas });

/**
 * Builds what stands on them.
 * @param {import('roamwright/geometry/builder/city-surface.js').CityFaces} faces What it is added to. @param {(x: number, z: number) => number} groundAt Metres.
 * @returns {ReturnType<typeof buildPlayCourt>}
 */
export const buildCourts = (faces, groundAt) => buildPlayCourt(faces, TENNIS, { y: groundAt(...TENNIS.at) });

/** @param {number[]} point @returns {boolean} Whether a pitch of the map is one of these. */
export const isTennis = ([x, z]) => Math.hypot(x - TENNIS.at[0], z - TENNIS.at[1]) < 30;
