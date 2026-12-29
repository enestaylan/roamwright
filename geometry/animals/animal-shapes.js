/**
 * The unit shapes an animal's small parts are laid with, made once for every beast on the page.
 *
 * ```js
 * into.add(SHAPES.sph, [0.02, 0.015, 0.01], TRS(0, 0.4, 0.2, 0.04)); // an eye
 * ```
 *
 * @level matter
 * @need a ball, a cone or a rod for an eye, a hoof or a horn of a beast I build
 * @module
 */

import * as THREE from 'three';
import { box } from '../builder/primitives.js';

/**
 * The unit shapes the animal kit lays its small parts with (eyes, teeth, hooves, horn tips, buckles, a hen's comb), the same
 * geometries `createUnitShapes` makes for them, made once here so that the kit needs no noise to build them. Each is a metre
 * across (or tall) about its own origin; an animal's builder scales and places it with a matrix.
 * - `sph`: a ball 1 m across (80 faces); `head`: a finer ball 1 m across (320 faces).
 * - `cone`, `cone6`: a cone 1 m across its foot and 1 m tall, standing on y = 0, round in 10 and in 6 sides.
 * - `box`: a cube 1 m on a side, standing on y = 0.
 * - `cyl`, `cyl6`: a cylinder 1 m across and 1 m tall, standing on y = 0, round in 10 and in 6 sides.
 */
export const SHAPES = {
  sph: new THREE.IcosahedronGeometry(0.5, 1),
  head: new THREE.IcosahedronGeometry(0.5, 2),
  cone: new THREE.ConeGeometry(0.5, 1, 10).translate(0, 0.5, 0),
  cone6: new THREE.ConeGeometry(0.5, 1, 6).translate(0, 0.5, 0),
  box,
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10).translate(0, 0.5, 0),
  cyl6: new THREE.CylinderGeometry(0.5, 0.5, 1, 6).translate(0, 0.5, 0),
};
