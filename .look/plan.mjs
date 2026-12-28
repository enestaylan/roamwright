import * as THREE from 'three';
import { writeFileSync } from 'node:fs';
import { raiseTown } from '../examples/istanbul-1580/town.js';
import { heightAt, shoreAt } from '../examples/istanbul-1580/ground.js';
import * as P from '../examples/istanbul-1580/place.js';
const group = new THREE.Group(),
  mats = new Proxy({}, { get: () => new THREE.MeshBasicMaterial() });
import { PLOTS as plots } from '../examples/istanbul-1580/plots.js';
const shore = [],
  height = [];
for (let z = -200; z <= 480; z += 4)
  for (let x = -400; x <= 400; x += 4) {
    shore.push(shoreAt(x, z) > 0 ? 1 : 0);
    height.push(Math.round(heightAt(x, z)));
  }
writeFileSync(
  process.argv[2],
  JSON.stringify({
    plots,
    shore,
    height,
    sea: P.SEA_WALL.line,
    lanes: P.LANES,
    wall: P.WALL.line,
    views: P.VIEWS,
    halls: P.HALLS,
    about: P.ABOUT,
  }),
);
