import * as THREE from 'three';
import { raiseTown } from '../examples/istanbul-1580/town.js';
import { heightAt } from '../examples/istanbul-1580/ground.js';
const group = new THREE.Group();
const t = performance.now();
const mats = new Proxy({}, { get: () => new THREE.MeshBasicMaterial() });
const world = { ground: heightAt, worldGroup: group, stuffs: { materials: mats }, spaces: { worldSpace: {}, addSolids() {} } };
import { PLOTS as plots } from '../examples/istanbul-1580/plots.js';
import { raiseFarCity } from '../examples/istanbul-1580/far-city.js';
import { landAt } from '../examples/istanbul-1580/ground.js';
const { solids } = raiseTown(world);
console.log('town', performance.now() - t);
raiseFarCity(world, landAt);
let tri = 0;
group.traverse(m => {
  if (m.geometry) tri += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3;
});
const near = plots.filter(p => Math.hypot(p.x - 3.6, p.z + 0.5) < 105).length;
console.log({ ms: performance.now() - t, plots: plots.length, near, solids: solids.length, tri, meshes: group.children.length });
