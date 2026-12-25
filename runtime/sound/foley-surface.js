/**
 * Zero-allocation underfoot surface classifier for stride foley, scuffs, and body-fall effects.
 * Distinguishes wood decks, shallow water, stone, ash, mud, sand, and earth from caller-provided
 * world probes without allocating per call.
 * @module
 */

/**
 * Creates a reusable surface classifier returning a shared `{ kind, audioKind, waterY }` record.
 * @param {object} options
 * @param {(x: number, y: number, z: number) => boolean} [options.isWood] Returns true on wooden decks or timber floors.
 * @param {(x: number, y: number, z: number, out: { waterY: number, nearBank: boolean }) => void} [options.waterAt] Populates water surface elevation (`-Infinity` if dry) and whether `(x, z)` lies on a wet bank.
 * @param {(x: number, z: number, y: number) => boolean} [options.isStone] Returns true on paved stone or rock, or on a floor laid over the ground at height `y`.
 * @param {(x: number, z: number) => boolean} [options.isAsh] Returns true on ash-covered ground.
 * @param {(x: number, z: number) => boolean} [options.isWet] Returns true when weather/moisture makes soil muddy.
 * @param {(x: number, z: number) => boolean} [options.isSand] Returns true on sandy/desert terrain.
 * @param {number} [options.waterMinDepth] Minimum water depth in metres classified as `'water'` (default `0.02`).
 * @param {number} [options.waterMaxDepth] Maximum shallow water depth in metres classified as `'water'` (default `1.15`).
 * @returns {(x: number, y: number, z: number) => { kind: string, audioKind: string, waterY: number }} Classifier writing into a single reused record.
 */
export function createSurfaceClassifier({
  isWood = () => false,
  waterAt = null,
  isStone = () => false,
  isAsh = () => false,
  isWet = () => false,
  isSand = () => false,
  waterMinDepth = 0.02,
  waterMaxDepth = 1.15,
} = {}) {
  const surface = { kind: 'earth', audioKind: 'earth', waterY: -Infinity };
  const waterProbe = { waterY: -Infinity, nearBank: false };

  return function classifySurface(x, y, z) {
    if (isWood(x, y, z)) {
      surface.kind = 'wood';
      surface.audioKind = 'wood';
      surface.waterY = -Infinity;
      return surface;
    }

    waterProbe.waterY = -Infinity;
    waterProbe.nearBank = false;
    if (waterAt) waterAt(x, y, z, waterProbe);

    const depth = waterProbe.waterY - y;
    if (depth > waterMinDepth && depth < waterMaxDepth) {
      surface.kind = 'water';
      surface.audioKind = 'earth';
      surface.waterY = waterProbe.waterY;
      return surface;
    }
    surface.waterY = -Infinity;

    if (isStone(x, z, y)) {
      surface.kind = 'stone';
      surface.audioKind = 'stone';
      return surface;
    }
    if (isAsh(x, z)) {
      surface.kind = 'ash';
      surface.audioKind = 'sand';
      return surface;
    }
    if (isWet(x, z) || waterProbe.nearBank) {
      surface.kind = 'mud';
      surface.audioKind = 'earth';
      return surface;
    }
    if (isSand(x, z)) {
      surface.kind = 'sand';
      surface.audioKind = 'sand';
      return surface;
    }
    surface.kind = 'earth';
    surface.audioKind = 'earth';
    return surface;
  };
}
