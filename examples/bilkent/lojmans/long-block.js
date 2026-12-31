/**
 * The long house of 12. and 13. Lojman, which nobody goes into, from its data.
 * @module
 */
import { houseBody } from 'roamwright/geometry/premises/house-body.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { LONG_BLOCK, LONG_BLOCK_LOOKS } from '../data/long-block.js';

const { walls, roof, ...told } = LONG_BLOCK,
  POINTS = readMapLine(walls.map(({ from }) => from).join(' '));

/**
 * @param {number[][]} doors Where its two stairs have their doors, `[x, z]`.
 * @param {(x: number, z: number) => number} groundAt The land as it was made round it: a window that it would bury is none.
 * @returns {object} Its plan, as `closedSquares` takes it.
 */
export const longBlock = (doors, groundAt) =>
  houseBody(
    {
      ...{ ...told, doors, points: POINTS },
      fronts: walls.map((wall, i) => ({ ...wall, from: POINTS[i], to: POINTS[(i + 1) % POINTS.length] })),
      roof: { ...roof, parts: roof.parts.map(readMapLine), chimneys: readMapLine(roof.chimneys) },
    },
    { looks: LONG_BLOCK_LOOKS, groundAt },
  );
