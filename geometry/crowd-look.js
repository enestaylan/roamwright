/**
 * Builds a crowd look as pure typed arrays (worker-safe): its far body for skeleton assembly
 * and its three welded instanced figures (near, medium, and light) with accessories attached.
 * @module
 */

import { crowdAccessoryParts } from './crowd-dress.js';
import { crowdArrays } from './crowd-weld.js';

/**
 * Builds a crowd look's far body and its three welded detail levels (near, medium, light).
 * The far body (lod 1) is built first so its proportions match skeleton assembly.
 *
 * @param {(look: object, seed: number, lod: number) => { parts: object, sx: number }} buildBody Figure body builder (`createFigureBuilder().buildBody`).
 * @param {object} look Figure look specification dyed with the crowd marker hues.
 * @param {number} seed Deterministic seed for body variation.
 * @param {string} kind Crowd accessory kind name (passed to `crowdAccessoryParts`).
 * @param {object} [options] Forwarded to `crowdAccessoryParts` (such as `{ hash, dyeColor, hasFirewood }`), plus optional `accessories(kind, sx, low)` override.
 * @returns {{ far: object, figures: ReturnType<typeof crowdArrays>[] }}
 */
export function buildCrowdLook(buildBody, look, seed, kind, options = {}) {
  const accessories = options.accessories ?? ((k, sx, low) => crowdAccessoryParts(k, sx, low, options));
  const far = buildBody(look, seed, 1),
    bodies = [buildBody(look, seed, 0), far, buildBody(look, seed, 2)];
  return { far, figures: bodies.map((body, level) => crowdArrays(body.parts, accessories(kind, far.sx, Math.min(level, 1)))) };
}

/**
 * Creates a reusable crowd-look builder bound to a world's figure body builder and hash function.
 *
 * @param {object} config
 * @param {(look: object, seed: number, lod: number) => { parts: object, sx: number }} config.buildBody Figure body builder.
 * @param {(x: number, y: number, salt?: number) => number} [config.hash] Seeded 2D hash for accessory details.
 * @param {number} [config.dyeColor] Optional tunic marker hex colour.
 * @param {(kind: string) => boolean} [config.hasFirewood] Optional predicate for firewood-carrying kinds.
 * @param {(kind: string, sx: number, low: number) => object|null} [config.accessories] Optional custom accessory builder.
 * @returns {(look: object, seed: number, kind: string) => { far: object, figures: ReturnType<typeof crowdArrays>[] }}
 */
export function createCrowdLookBuilder({ buildBody, hash, dyeColor, hasFirewood, accessories } = {}) {
  const options = { hash, dyeColor, hasFirewood, accessories };
  return (look, seed, kind) => buildCrowdLook(buildBody, look, seed, kind, options);
}
