/**
 * The floor of a house on a sheet: its rooms, its walls and its stairs, for whoever stands in it.
 *
 * @level page
 * @module
 */

const WALL = 0.28, // metres a wall is broad on the sheet
  LEAST_WALL = 1.1; // CSS pixels, however far off

function trace(context, points, { X, Z }) {
  points.forEach(([x, z], i) => (i ? context.lineTo(X(x), Z(z)) : context.moveTo(X(x), Z(z))));
}

/**
 * Paints it over the land.
 *
 * @param {CanvasRenderingContext2D} context
 * @param {{ rooms: number[][][], walls: number[][][], stairs?: number[][][] }} floor As `sketchFloor` gives it: outlines and lines of `[x, z]` in metres.
 * @param {{ k: number, u: number, X: (x: number) => number, Z: (z: number) => number }} sheet The sheet's scale.
 * @param {{ floor: string, wall: string, stair: string }} colours
 */
export function paintFloor(context, { rooms, walls, stairs = [] }, sheet, colours) {
  context.save();
  context.lineJoin = 'round';
  for (const [areas, colour] of [
    [rooms, colours.floor],
    [stairs, colours.stair],
  ]) {
    context.beginPath();
    for (const area of areas) {
      trace(context, area, sheet);
      context.closePath();
    }
    context.fillStyle = context.strokeStyle = colour;
    context.lineWidth = sheet.u * 0.5; // or the land would show in the seams between two rooms
    context.fill();
    context.stroke();
  }
  context.beginPath();
  for (const wall of walls) trace(context, wall, sheet);
  context.lineCap = 'square';
  context.lineWidth = Math.max(LEAST_WALL * sheet.u, WALL * sheet.k);
  context.strokeStyle = colours.wall;
  context.stroke();
  context.restore();
}
