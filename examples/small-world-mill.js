/**
 * The small world's own kind of house: a tower mill, from the engine's walls, roof and sails. A street takes it by its name.
 * @module
 */
import { coneRoof, drumWall } from 'roamwright/geometry/towns/house-parts.js';
import { millSail, windTurned } from 'roamwright/geometry/towns/mill-parts.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('house', 'windmill', {
  title: 'Windmill',
  also: ['mill'],
  recipe: {
    walls: { part: drumWall, high: 9.5, wide: 7, narrows: 0.72, storeys: 3, band: 0, wall: 0xd9d0bb },
    roof: { part: coneRoof, on: 'walls.eaves', rise: 3, over: 0.35, roof: 0x5b4a3c },
    sails: { part: millSail, on: 'roof.axle', long: 6.2 },
  },
  moves: { sails: windTurned() },
});
