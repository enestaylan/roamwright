import * as THREE from 'three';
import { C, TRS, plainUnitShapes } from '../geometry/primitives.js';
import { GB } from '../geometry/builder.js';
import { sweepTube } from '../geometry/swept-tube.js';

const U = plainUnitShapes(),
  BASE_HEIGHT = 0.15;

function limb(body, points, colour) {
  sweepTube(body, points, {
    sides: 6,
    color: colour,
    spline: { rings: 2, radii: points.map((_, i) => [0.009, 0.008, 0.005, 0.0035][Math.min(i, 3)]), caps: [0, 1], bone: 0 },
  });
}

function toadParts(look) {
  const body = new GB(),
    back = C(look.c1 ?? 0x676347),
    belly = C(look.c2 ?? 0x9a8f68),
    dark = C(0x2c3023),
    gold = C(0xb19a4d);
  body.tv = 1.12;
  sweepTube(
    body,
    [
      [0, 0.065, -0.105],
      [0, 0.08, -0.05],
      [0, 0.085, 0.015],
      [0, 0.078, 0.065],
    ],
    {
      sides: 10,
      color: back,
      spline: { rings: 3, radii: [0.025, 0.065, 0.06, 0.038], flat: 0.68, bone: 0, color2: belly, mix: (u, a) => 0.45 * (1 - Math.sin(a)) },
    },
  );
  body.add(U.sph, back, TRS(0, 0.082, 0.075, 0.068, 0.042, 0.055));
  body.add(U.sph, belly, TRS(0, 0.055, 0.075, 0.048, 0.022, 0.048));
  for (const side of [-1, 1]) {
    body.add(U.sph, back, TRS(side * 0.035, 0.116, 0.095, 0.016, 0.018, 0.014));
    body.tv = 2;
    body.add(U.sph, gold, TRS(side * 0.035, 0.12, 0.104, 0.01, 0.011, 0.007));
    body.add(U.sph, dark, TRS(side * 0.035, 0.121, 0.109, 0.004, 0.008, 0.003));
    body.tv = 1.12;
    limb(
      body,
      [
        [side * 0.047, 0.065, -0.06],
        [side * 0.105, 0.045, -0.1],
        [side * 0.1, 0.018, -0.025],
        [side * 0.08, 0.012, 0.025],
      ],
      back,
    );
    limb(
      body,
      [
        [side * 0.045, 0.068, 0.052],
        [side * 0.069, 0.035, 0.09],
        [side * 0.052, 0.012, 0.145],
      ],
      back,
    );
    for (let toe = -1; toe <= 1; toe++) {
      limb(
        body,
        [
          [side * 0.08, 0.012, 0.022],
          [side * (0.08 + toe * 0.014), 0.008, 0.052 + Math.abs(toe) * 0.008],
        ],
        back,
      );
      limb(
        body,
        [
          [side * 0.052, 0.012, 0.14],
          [side * (0.052 + toe * 0.01), 0.007, 0.172],
        ],
        back,
      );
    }
  }
  return body.build(true);
}

/**
 * A small toad as a figure: a low mottled body, raised eyes and four folded limbs with spread toes, on the shared figure material.
 * @param {{ c1?: number, c2?: number, h?: number }} look Back and belly colours (sRGB hex) and height in metres.
 * @param {THREE.Material} material Material reading vertex colours and surface tags.
 * @returns {{group: THREE.Group, armL: null, armR: null, height: number, kind: string}}
 */
export function createToadFigure(look, material) {
  const group = new THREE.Group(),
    mesh = new THREE.Mesh(toadParts(look), material);
  mesh.castShadow = true;
  group.add(mesh);
  group.scale.setScalar((look.h ?? BASE_HEIGHT) / BASE_HEIGHT);
  return { group, armL: null, armR: null, height: look.h ?? BASE_HEIGHT, kind: 'toad' };
}
