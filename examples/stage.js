import { createNoise, createRenderContext, createUnitShapes, mulberry32 } from 'roamwright';
import { createHash } from 'roamwright/math/random.js';

// Shared seed reading, example context bootstrap, and rolling ground helper for the example pages.

/**
 * Read the integer `?seed=` query parameter and sync the header `#seed` input.
 */
export function readSeed(fallback = 42) {
  const raw = new URL(location.href).searchParams.get('seed');
  const seed = raw !== null && raw !== '' && Number.isFinite(Number(raw)) ? Number(raw) | 0 : fallback;
  const input = document.querySelector('#seed');
  if (input) input.value = String(seed);
  return seed;
}

/**
 * Shared render context and seeded math helpers used by the showcase examples.
 */
export function initExample({ fallbackSeed = 42, fov = 42 } = {}) {
  const canvas = document.querySelector('canvas');
  const ctx = createRenderContext(canvas, { fov });
  const seed = readSeed(fallbackSeed);
  const random = mulberry32(seed);
  const noise = createNoise(seed);
  const hash = createHash(seed);
  const shapes = createUnitShapes(noise.fbm);
  return { canvas, ...ctx, seed, random, noise, hash, shapes };
}
