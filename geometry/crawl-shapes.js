/**
 * Small ground-crawling creature geometries for instanced crawling swarms (`createSwarm({ manner: 'crawl', ... })`), facing +z
 * in metres and built from shared unit shapes.
 * @module
 */

import { GB } from './builder.js';
import { TRS, plainUnitShapes, stick } from './primitives.js';

/**
 * Default beetle linear colours: `shell` (wing cases, head, legs) and `sheen` (thorax gloss).
 */
export const BEETLE_LOOK = {
  shell: [0.02, 0.022, 0.03],
  sheen: [0.03, 0.06, 0.09],
};

/**
 * Default rat linear colours: `coat` (body and head), `dark` (haunch), and `bare` (ears, feet, tail).
 */
export const RAT_LOOK = {
  coat: [0.06, 0.05, 0.042],
  dark: [0.035, 0.03, 0.026],
  bare: [0.3, 0.2, 0.17],
};

/**
 * Default fire-ant linear colours: `body` (abdomen, thorax and head beads).
 */
export const ANT_LOOK = {
  body: [0.22, 0.05, 0.02],
};

/**
 * Default ground-snake linear colours: `scales` (segmented body and flat head).
 */
export const SNAKE_LOOK = {
  scales: [0.1, 0.08, 0.045],
};

/**
 * Default hand-sized spider linear colours: `abdomen`, `thorax` and `legs`.
 */
export const SPIDER_LOOK = {
  abdomen: [0.02, 0.018, 0.016],
  thorax: [0.05, 0.03, 0.02],
  legs: [0.02, 0.018, 0.016],
};

/**
 * A thumb-sized beetle facing +z: wing cases, thorax, head, and six legs.
 *
 * @param {object} [shapes=plainUnitShapes()] Unit shapes library providing `sph`.
 * @param {typeof BEETLE_LOOK} [look=BEETLE_LOOK] Linear vertex colours.
 * @returns {import('three').BufferGeometry}
 */
export function beetleGeometry(shapes = plainUnitShapes(), look = BEETLE_LOOK) {
  const b = new GB(),
    { shell, sheen } = look;
  b.add(shapes.sph, shell, TRS(0, 0.012, -0.012, 0.034, 0.024, 0.046));
  b.add(shapes.sph, sheen, TRS(0, 0.012, 0.016, 0.028, 0.02, 0.022));
  b.add(shapes.sph, shell, TRS(0, 0.01, 0.032, 0.016, 0.012, 0.014));
  for (const side of [-1, 1])
    for (let k = 0; k < 3; k++)
      b.box(side * 0.022, 0, 0.018 - k * 0.018, 0.022, 0.004, 0.004, shell, side * (0.5 - k * 0.5), 0, side * 0.5);
  return b.build();
}

/**
 * A ground rat facing +z: body, haunch, head with snout and ears, four feet, and a segmented bare tail.
 *
 * @param {object} [shapes=plainUnitShapes()] Unit shapes library providing `sph`, `cone6`, `cyl6`.
 * @param {typeof RAT_LOOK} [look=RAT_LOOK] Linear vertex colours.
 * @returns {import('three').BufferGeometry}
 */
export function ratGeometry(shapes = plainUnitShapes(), look = RAT_LOOK) {
  const b = new GB(),
    { coat, dark, bare } = look;
  b.add(shapes.sph, coat, TRS(0, 0.035, 0, 0.075, 0.07, 0.15));
  b.add(shapes.sph, dark, TRS(0, 0.035, -0.06, 0.085, 0.078, 0.11));
  b.add(shapes.sph, coat, TRS(0, 0.045, 0.085, 0.05, 0.048, 0.07));
  b.add(shapes.cone6, coat, TRS(0, 0.04, 0.105, 0.03, 0.05, 0.03, 0, Math.PI / 2));
  for (const side of [-1, 1]) {
    b.add(shapes.sph, bare, TRS(side * 0.022, 0.075, 0.075, 0.022, 0.024, 0.008));
    for (const fore of [-1, 1]) b.box(side * 0.035, 0, fore * 0.05, 0.014, 0.03, 0.02, bare);
  }
  for (let k = 0; k < 5; k++)
    b.add(
      shapes.cyl6,
      bare,
      TRS(Math.sin(k * 0.9) * 0.012, 0.022 - k * 0.003, -0.12 - k * 0.036, 0.012 - k * 0.0018, 0.04, 0.012 - k * 0.0018, 0, Math.PI / 2),
    );
  return b.build();
}

/**
 * A small ant about its feet, facing +z: three segmented body beads (abdomen, thorax, head).
 *
 * @param {object} [shapes=plainUnitShapes()] Unit shapes library providing `sph`.
 * @param {typeof ANT_LOOK} [look=ANT_LOOK] Linear vertex colours.
 * @param {object} [options]
 * @param {boolean} [options.tagged=true] Include a zeroed `aTag` attribute for figure-shader instancing.
 * @returns {import('three').BufferGeometry}
 */
export function antGeometry(shapes = plainUnitShapes(), look = ANT_LOOK, { tagged = true } = {}) {
  const b = tagged ? Object.assign(new GB(), { tg: [] }) : new GB(),
    { body } = look;
  b.add(shapes.sph, body, TRS(0, 0.012, -0.018, 0.011, 0.01, 0.016));
  b.add(shapes.sph, body, TRS(0, 0.012, 0, 0.007, 0.007, 0.009));
  b.add(shapes.sph, body, TRS(0, 0.013, 0.014, 0.008, 0.008, 0.008));
  return b.build(true);
}

/**
 * A ground snake about its middle, facing +z: a sinuous S-curved body tapering toward the tail and a flat head.
 *
 * @param {object} [shapes=plainUnitShapes()] Unit shapes library providing `sph`.
 * @param {typeof SNAKE_LOOK} [look=SNAKE_LOOK] Linear vertex colours.
 * @param {object} [options]
 * @param {boolean} [options.tagged=true] Include a zeroed `aTag` attribute for figure-shader instancing.
 * @returns {import('three').BufferGeometry}
 */
export function snakeGeometry(shapes = plainUnitShapes(), look = SNAKE_LOOK, { tagged = true } = {}) {
  const b = tagged ? Object.assign(new GB(), { tg: [] }) : new GB(),
    { scales } = look,
    bend = u => Math.sin(u * 7) * 0.12;
  for (let k = 0; k < 10; k++) {
    const u0 = k / 10,
      u1 = (k + 1) / 10;
    stick(b, [bend(u0), 0.03, -0.7 + u0 * 1.3], [bend(u1), 0.03, -0.7 + u1 * 1.3], 0.012 + 0.022 * u0, scales);
  }
  b.add(shapes.sph, scales, TRS(bend(1), 0.035, 0.63, 0.04, 0.025, 0.06));
  return b.build(true);
}

/**
 * A hand-sized spider about its middle, belly down and facing +z: two body lobes and eight bent legs.
 *
 * @param {object} [shapes=plainUnitShapes()] Unit shapes library providing `sph`.
 * @param {typeof SPIDER_LOOK} [look=SPIDER_LOOK] Linear vertex colours.
 * @returns {import('three').BufferGeometry}
 */
export function spiderGeometry(shapes = plainUnitShapes(), look = SPIDER_LOOK) {
  const b = new GB(),
    { abdomen, thorax, legs } = look;
  b.add(shapes.sph, abdomen, TRS(0, 0.01, -0.03, 0.05, 0.035, 0.07));
  b.add(shapes.sph, thorax, TRS(0, 0.012, 0.035, 0.04, 0.03, 0.045));
  for (let k = 0; k < 8; k++) {
    const sg = k < 4 ? 1 : -1,
      a = ((k % 4) - 1.5) * 0.55,
      knee = [sg * 0.06 * Math.cos(a), 0.05, 0.03 + 0.06 * Math.sin(a)];
    stick(b, [sg * 0.015, 0.02, 0.03], knee, 0.006, legs);
    stick(b, knee, [sg * 0.12 * Math.cos(a), 0, 0.03 + 0.12 * Math.sin(a)], 0.004, legs);
  }
  return b.build(true);
}
