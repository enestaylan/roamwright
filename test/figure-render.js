import * as THREE from 'three';
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';
import { createFigureAssembler } from 'roamwright/rendering/people/figure-skeleton.js';
import { createBoneAtlas } from 'roamwright/rendering/bodies/bone-atlas.js';
import { createShields } from 'roamwright/rendering/people/figure-shield.js';

const SIZE = 96;
const LOOK = {
  h: 1,
  w: 1,
  skin: 0xd0a888,
  hair: 0x2a2018,
  hairStyle: 'short',
  garb: 'tunic',
  c1: 0xc02020,
  c2: 0x302010,
  item: 'sword',
  mask: 'plain',
  limbFolds: [0.075, 0.075, -0.085, -0.085],
  barefoot: true,
};

// A person put together from the bodies a figure builder made draws its near mesh and its far one, skinned to one skeleton,
// in the colours of its look, and a shield strapped to its hand draws with it.
export function run(canvas) {
  const { buildBody } = createFigureBuilder({ masks: { plain: { colour: 0xe3ded2 } } });
  const material = new THREE.MeshBasicMaterial({ vertexColors: true });
  const { assembleFigure } = createFigureAssembler({ material: () => material });
  const geo = body => ({ ...body, geo: geometryOf(body.parts) });
  const figure = assembleFigure(LOOK, 'human', geo(buildBody(LOOK, 7, 1)), geo(buildBody(LOOK, 7, 0)));
  if (figure.hi.material !== material || figure.lo.material !== material) throw new Error('The meshes are not in the material');
  if (!figure.hi.isSkinnedMesh || figure.hi.skeleton !== figure.lo.skeleton) throw new Error('The meshes do not share a skeleton');
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  camera.layers.enable(1);
  camera.position.set(0, 1.1, 4.2);
  camera.lookAt(0, 0.95, 0);
  scene.add(figure.group);
  const renderer = new THREE.WebGLRenderer({ canvas });
  renderer.setSize(SIZE, SIZE, false);
  const target = new THREE.WebGLRenderTarget(SIZE, SIZE);
  renderer.setRenderTarget(target);
  // How many pixels are drawn in the tunic's red, and how many in anything but the black behind.
  const count = () => {
    const pixels = new Uint8Array(SIZE * SIZE * 4);
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, pixels);
    let red = 0,
      blue = 0,
      drawn = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] + pixels[i + 1] + pixels[i + 2] > 0) drawn++;
      if (pixels[i] > 90 && pixels[i + 1] < 60 && pixels[i + 2] < 60) red++;
      if (pixels[i + 2] > 90 && pixels[i] < 60) blue++;
    }
    return { red, blue, drawn };
  };
  figure.lo.visible = false;
  const near = count();
  figure.hi.visible = false;
  figure.lo.visible = true;
  const far = count();
  for (const [name, seen] of [
    ['near', near],
    ['far', far],
  ])
    if (seen.red < 40 || seen.drawn < 300) throw new Error(`The ${name} body is not drawn: ${JSON.stringify(seen)}`);
  const { strapShield } = createShields({ material: () => material, radius: 0.36 });
  const bearer = { def: { look: { ...LOOK, shield: 0x2040c0 } }, handL: figure.handL };
  strapShield(bearer);
  if (!bearer.shield || bearer.shield.parent !== figure.handL) throw new Error('The shield is not on the left hand');
  figure.hi.visible = true; // the bones, and the shield on the hand, hang under the near mesh
  figure.lo.visible = false;
  // it hangs at the side, its face turned out: seen from either side
  const sides = [-1, 1].map(side => {
    camera.position.set(4.2 * side, 1.1, 0);
    camera.lookAt(0, 0.95, 0);
    return count();
  });
  const shielded = sides[0].blue > sides[1].blue ? sides[0] : sides[1];
  if (shielded.blue < 10) throw new Error(`The shield is not drawn: ${JSON.stringify(shielded)}`);
  const other = assembleFigure(LOOK, 'human', geo(buildBody(LOOK, 8, 1)), geo(buildBody(LOOK, 8, 0)));
  other.group.position.x = -0.55;
  figure.group.position.x = 0.55;
  other.armL.rotation.z = 1;
  scene.add(other.group);
  camera.position.set(0, 1.1, 4.2);
  camera.lookAt(0, 0.95, 0);
  let pose = 0;
  const pixels = () => {
    const bytes = new Uint8Array(SIZE * SIZE * 4);
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, bytes);
    return bytes;
  };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshLambertMaterial({ color: 0xd0d0d0 }));
  ground.rotation.x = -Math.PI / 2;
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.position.set(3, 5, 4);
  sun.castShadow = true;
  scene.add(ground, sun, new THREE.AmbientLight(0xffffff, 0.5));
  camera.position.set(0, 2.8, 4.2);
  camera.lookAt(0, 0.65, 0);
  renderer.shadowMap.enabled = true;
  const unshadowed = pixels();
  ground.receiveShadow = true;
  const reference = pixels();
  if (reference.every((value, i) => value === unshadowed[i])) throw new Error('The figures cast no shadows in the atlas comparison');

  const atlas = createBoneAtlas([figure.group, other.group], () => pose);
  const checkPixels = (actual, expected) => {
    if (actual.some((value, i) => value !== expected[i])) throw new Error('Atlas skin differs from its ordinary bone texture');
  };
  checkPixels(pixels(), reference);
  pose++;
  other.armL.rotation.z = -1;
  const moved = pixels();
  if (moved.every((value, i) => value === reference[i])) throw new Error('Second atlas skeleton did not move');
  atlas.dispose();
  checkPixels(pixels(), moved);
  return `PASS near ${near.drawn} px, far ${far.drawn} px, its shield ${shielded.blue} px`;
}
