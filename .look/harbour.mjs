import * as THREE from 'three';
import { raiseHarbour } from '../examples/istanbul-1580/harbour.js';
const m = new THREE.MeshStandardMaterial(),
  g = new THREE.Group(),
  camera = new THREE.PerspectiveCamera();
const sail = await raiseHarbour({ stuffs: { materials: { cloth: m, glass: m } }, worldGroup: g, camera });
sail(1);
let tri = 0;
g.traverse(o => {
  if (o.isMesh) tri += ((o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3) * (o.count ?? 1);
});
console.log('ships', g.children.length, Math.round(tri));
