import { Matrix4 } from 'three';
import { C, TRS, plainUnitShapes, stick } from './primitives.js';
import { part } from './figure-gear.js';
import { TAU } from '../math/scalar.js';

const U = plainUnitShapes(),
  wood = C(0x654e38),
  iron = C(0x454540),
  edge = C(0x8b8982),
  cord = C(0x685942),
  leather = C(0x473127);

// The kit sizes stock by radius and the unit cylinder takes a diameter.
function segment(builder, color, radius, from, to) {
  stick(builder, from, to, radius * 2, color);
}

function grapnel(builder) {
  for (let loop = 0; loop < 4; loop++) {
    const radius = 0.075 + loop * 0.006;
    let last = [0, 0, loop * 0.008];
    for (let i = 1; i <= 16; i++) {
      const angle = (i / 16) * TAU,
        next = [radius * Math.sin(angle), -radius * (1 - Math.cos(angle)), loop * 0.008 + i * 0.0005];
      segment(builder, cord, 0.006, last, next);
      last = next;
    }
  }
  segment(builder, cord, 0.006, [0, 0, 0], [0.039, -0.17, 0.027]);
  segment(builder, iron, 0.008, [0.039, -0.17, 0.027], [0.039, -0.27, 0.027]);
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * TAU,
      base = [0.039, -0.27, 0.027],
      elbow = [base[0] + Math.cos(angle) * 0.04, -0.25, base[2] + Math.sin(angle) * 0.04],
      tip = [base[0] + Math.cos(angle) * 0.052, -0.218, base[2] + Math.sin(angle) * 0.052];
    segment(builder, iron, 0.007, base, elbow);
    segment(builder, edge, 0.004, elbow, tip);
  }
}

function star(builder) {
  for (let i = 0; i < 5; i++) {
    const frame = new Matrix4().makeRotationY((i * TAU) / 5);
    part(builder, 0, frame).rod(
      [
        [0, 0.004, 0.025, iron],
        [0.025, 0.004, 0.016, iron],
        [0.057, 0.001, 0.001, edge],
      ],
      4,
    );
  }
}

function hatchet(builder) {
  const grip = part(builder, 0, new Matrix4());
  grip.rod([
    [-0.11, 0.01, 0.015, wood],
    [0, 0.014, 0.017, wood],
    [0.29, 0.01, 0.013, wood],
  ]);
  const head = part(builder, 0, new Matrix4().makeRotationY(Math.PI / 2).setPosition(-0.026, 0, 0.245));
  head.rod(
    [
      [0, 0.011, 0.018, iron],
      [0.064, 0.01, 0.031, iron],
      [0.125, 0.003, 0.048, edge],
    ],
    4,
  );
}

function mallet(builder) {
  const grip = part(builder, 0, new Matrix4());
  grip.rod([
    [-0.13, 0.01, 0.013, wood],
    [0, 0.017, 0.019, wood],
    [0.34, 0.013, 0.015, wood],
  ]);
  const head = part(builder, 0, new Matrix4().makeRotationY(Math.PI / 2).setPosition(-0.08, 0, 0.29));
  head.rod(
    [
      [0, 0.043, 0.044, wood],
      [0.012, 0.052, 0.053, iron],
      [0.147, 0.052, 0.053, wood],
      [0.168, 0.044, 0.044, iron],
    ],
    10,
  );
}

// A smith's cross-peen hammer: an ash haft swelling to the hand, and an iron head across its end with a round striking face, bright
// from the anvil, on one side and a wedge-shaped peen on the other, its edge square to the haft.
function hammer(builder) {
  const grip = part(builder, 0, new Matrix4());
  grip.rod([
    [-0.1, 0.011, 0.014, wood],
    [0, 0.013, 0.016, wood],
    [0.2, 0.011, 0.012, wood],
    [0.315, 0.012, 0.014, wood],
  ]);
  const head = part(builder, 0, new Matrix4().makeRotationY(Math.PI / 2).setPosition(-0.058, 0, 0.29));
  head.rod(
    [
      [0, 0.018, 0.018, edge],
      [0.005, 0.021, 0.021, iron],
      [0.046, 0.02, 0.02, iron],
      [0.07, 0.018, 0.017, iron],
      [0.112, 0.019, 0.005, iron],
      [0.124, 0.017, 0.002, edge],
    ],
    8,
  );
}

function tongs(builder) {
  builder.add(U.sph, edge, TRS(0, -0.19, 0, 0.025, 0.025, 0.025));
  for (const side of [-1, 1]) {
    segment(builder, iron, 0.008, [side * 0.022, 0.07, 0], [side * 0.017, -0.1, 0]);
    segment(builder, iron, 0.009, [side * 0.017, -0.1, 0], [-side * 0.014, -0.235, 0]);
    segment(builder, iron, 0.01, [-side * 0.014, -0.235, 0], [-side * 0.029, -0.295, 0]);
    segment(builder, edge, 0.009, [-side * 0.029, -0.295, 0], [-side * 0.015, -0.317, 0]);
  }
}

function bit(builder) {
  segment(builder, iron, 0.007, [-0.064, 0, 0], [0.064, 0, 0]);
  for (const side of [-1, 1]) {
    const ring = part(builder, 0, new Matrix4().makeRotationY(Math.PI / 2).setPosition(side * 0.068, -0.023, 0));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU,
        b = ((i + 1) / 12) * TAU;
      segment(
        builder,
        edge,
        0.004,
        [side * 0.068, -0.023 + Math.cos(a) * 0.025, Math.sin(a) * 0.025],
        [side * 0.068, -0.023 + Math.cos(b) * 0.025, Math.sin(b) * 0.025],
      );
    }
    ring.rod([
      [-0.004, 0.007, 0.007, iron],
      [0.004, 0.007, 0.007, iron],
    ]);
  }
}

function saddle(builder) {
  const seat = part(builder, 0, new Matrix4().makeTranslation(0, -0.19, 0));
  seat.rod(
    [
      [-0.27, 0.07, 0.19, leather],
      [-0.19, 0.08, 0.22, leather],
      [0, 0.04, 0.17, leather],
      [0.17, 0.07, 0.18, leather],
      [0.24, 0.057, 0.15, leather],
    ],
    12,
  );
  for (const side of [-1, 1]) {
    builder.add(U.sph, leather, TRS(side * 0.154, -0.25, 0, 0.09, 0.27, 0.3, 0, 0, side * 0.32));
    segment(builder, leather, 0.014, [side * 0.17, -0.24, 0], [side * 0.18, -0.47, 0]);
    segment(builder, iron, 0.009, [side * 0.18, -0.47, 0], [side * 0.18, -0.53, -0.05]);
    segment(builder, iron, 0.009, [side * 0.18, -0.53, -0.05], [side * 0.18, -0.53, 0.05]);
    segment(builder, iron, 0.009, [side * 0.18, -0.53, 0.05], [side * 0.18, -0.47, 0]);
  }
  segment(builder, leather, 0.018, [0, -0.115, -0.17], [0, 0, -0.15]);
  segment(builder, leather, 0.018, [0, 0, -0.15], [0, 0, -0.008]);
  segment(builder, leather, 0.018, [0, 0, -0.008], [0, -0.115, 0.07]);
}

function hand(builder, skin) {
  builder.add(U.sph, skin, TRS(0, -0.033, 0.035, 0.078, 0.033, 0.104));
  part(builder, 0, new Matrix4().makeTranslation(0, -0.036, 0)).rod([
    [-0.073, 0.023, 0.026, skin],
    [-0.045, 0.024, 0.026, skin],
    [0.005, 0.033, 0.035, skin],
  ]);
  builder.add(U.sph, C(0x71362e), TRS(0, -0.011, -0.068, 0.048, 0.019, 0.038));
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.021,
      reach = 0.112 - Math.abs(i - 1) * 0.012;
    builder.add(U.sph, skin, TRS(x, -0.032, 0.086, 0.021, 0.028, 0.064));
    builder.add(U.sph, skin, TRS(x, -0.045, reach, 0.02, 0.026, 0.037, 0, -0.25));
  }
  builder.add(U.sph, skin, TRS(-0.052, -0.045, 0.031, 0.026, 0.035, 0.065, -0.66, -0.3));
}

const builders = { grapnel, star, hatchet, mallet, hammer, tongs, bit, saddle, hand };

/**
 * Appends a loose prop in metres, with its grip at the origin, to a geometry builder.
 * @param {object} builder
 * @param {'grapnel'|'star'|'hatchet'|'mallet'|'hammer'|'tongs'|'bit'|'saddle'|'hand'} kind
 * @param {{ skin?: number }} [options] Skin in sRGB hex for a detached hand.
 */
export function buildHandProp(builder, kind, { skin = 0xa57a5b } = {}) {
  builders[kind](builder, C(skin));
}
