import { plans } from './examples/bilkent/buildings.js';
import { readBuilding } from './geometry/premises/building-plan.js';
import { buildOutside } from './geometry/premises/building-outside.js';
import { campusGround } from './examples/bilkent/ground.js';
const p = plans.find(p => /EE\)/.test(p.name));
const b = readBuilding(p);
buildOutside(b);
for (const f of b.fronts)
  if (f.holes?.length || f.isGlass)
    console.log(f.from, f.to, 'st', f.storeys?.join(), f.holes.length, [...new Set(f.holes.map(h => h.kind + h.storey))].join(' '));
console.log(b.walls.length, b.doors.filter(d => d.isOuter ?? true).length);
campusGround(plans);
console.log('ground ok');
import { heldHeights, workedHeights } from './geometry/ground/ground-heights.js';
const { heightAt, grades, cell } = campusGround(plans),
  g = heldHeights(workedHeights({ heightAt, grades, cell }), cell);
for (const [x, z] of [
  [131.8, -326],
  [140, -336],
  [128.4, -337.8],
  [140, -326],
  [140, -310],
  [186, -331],
  [175, -331],
  [182, -331],
  [179.2, -331],
  [150, -306],
  [140, -325],
])
  console.log(x, z, g(x, z).toFixed(2));
