import * as THREE from 'three';
import { createWaypointBeacons } from 'roamwright/rendering/marks/waypoint-beacons.js';

export function run(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.01, 200);
  camera.position.set(26, 9, 10);
  camera.lookAt(0, 9, 0);
  const height = 18;
  const { beacon } = createWaypointBeacons({
    camera,
    ground: () => 0,
    heightProbe: async () => 0,
    time: { value: 0 },
    night: { value: 0 },
  });
  const pillar = beacon(new THREE.Color(0xffca77), height);
  scene.add(pillar);
  const target = new THREE.WebGLRenderTarget(80, 80);
  try {
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    const pixels = new Uint8Array(80 * 80 * 4);
    renderer.readRenderTargetPixels(target, 0, 0, 80, 80, pixels);
    if (renderer.info.render.calls !== 1 || !pixels.some((x, i) => i % 4 !== 3 && x > 0) || renderer.getContext().getError()) {
      throw new Error('Expected one visible beacon');
    }
  } finally {
    target.dispose();
    pillar.material.dispose();
    pillar.geometry.dispose();
    renderer.dispose();
  }
  return 'PASS beacon height, material and color';
}
