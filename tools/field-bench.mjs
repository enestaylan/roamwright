// An open field for looking at what grows, or at anything small, alone and in a world's own light: the page side of a lab page (lab-stills.cjs) that is
// driven by shots. It sets things down, frames them, and draws them under a shadow of its own, for a world's own shadow follows a visitor and here is
// none. It runs in the browser, on the world's renderer, sun and hours.
//
//   import { createFieldBench } from 'roamwright/tools/field-bench.mjs';
//   const bench = createFieldBench({ renderer, scene, camera, env, sun, updateEnvironment, setClock });
//   window.stand = ({ trees }) => bench.stand(trees, row => ({ geometry: treeOf(row.kind), material: bark }));
//   window.look = shot => bench.look(shot);
//   window.done = true;
import * as THREE from 'three';

const FIELD = 3000; // metres across

/**
 * @param {object} world
 * @param {THREE.WebGLRenderer} world.renderer
 * @param {THREE.Scene} world.scene
 * @param {THREE.PerspectiveCamera} world.camera
 * @param {{ time: number, flow: boolean, lightDir: THREE.Vector3 }} world.env The environment: the world's hour (`time`, 0 to 1), which stand still here, and the way to its light.
 * @param {THREE.DirectionalLight} world.sun
 * @param {(seconds: number) => void} world.updateEnvironment Brings the sky and the lights to the hour.
 * @param {(seconds: number, calm: boolean) => void} world.setClock Sets what sways and flows to a second of its movement, in a wind or without one.
 * @param {THREE.ColorRepresentation} [world.colour=0x5d6338] The field's.
 * @param {number} [world.reach=26] Metres about what is looked at that the shadow covers, at the least.
 * @returns {{ field: THREE.Mesh, stand: Function, look: Function }}
 */
export function createFieldBench({ renderer, scene, camera, env, sun, updateEnvironment, setClock, colour = 0x5d6338, reach: least = 26 }) {
  renderer.setPixelRatio(1);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.near = 0.05;
  env.flow = false;
  const field = new THREE.Mesh(new THREE.PlaneGeometry(FIELD, FIELD), new THREE.MeshStandardMaterial({ color: colour, roughness: 1 })),
    things = new THREE.Group();
  field.rotation.x = -Math.PI / 2;
  field.receiveShadow = true;
  scene.add(field, things);
  field.updateMatrix(); // the matrices of still things are left to whoever sets them down
  field.updateMatrixWorld(true);

  /**
   * Sets things down in place of those that stood there.
   *
   * @param {Array<{ kind: string, lod?: string, x?: number, z?: number, turn?: number, size?: number, tone?: number[] }>} rows
   * @param {(row: object) => { geometry: THREE.BufferGeometry, material: THREE.Material, told?: object }} formOf What a row is drawn with, and what else is
   *   told of it.
   * @returns {object[]} Of each: its kind and `lod`, its triangles, and the milliseconds it took to make.
   */
  function stand(rows, formOf) {
    things.clear();
    return rows.map(row => {
      const { kind, lod = 'near', x = 0, z = 0, turn = 0, size = 1, tone = [1, 1, 1] } = row,
        started = performance.now(),
        { geometry, material, told } = formOf({ ...row, lod }),
        mesh = new THREE.InstancedMesh(geometry, material, 1),
        turned = new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, turn);
      mesh.setMatrixAt(0, new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), turned, new THREE.Vector3(size, size, size)));
      mesh.setColorAt(0, new THREE.Color(...tone));
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      things.add(mesh);
      const triangles = (geometry.index ?? geometry.attributes.position).count / 3;
      return { kind, lod, ...told, triangles, ms: Math.round(performance.now() - started) };
    });
  }

  function shadeAbout(at, away) {
    const reach = Math.min(120, Math.max(least, away * 0.7));
    sun.target.position.set(at[0], 0, at[2]);
    sun.position.copy(sun.target.position).addScaledVector(env.lightDir, 200);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 500 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.target.updateMatrixWorld();
    sun.updateMatrixWorld();
  }

  /**
   * Draws a shot.
   *
   * @param {{ p: number[], at: number[], fov?: number, hour?: number, seconds?: number, calm?: boolean }} shot From where, at what, at which hour and
   *   second of the wind.
   * @param {() => void} [follow] Called once the camera stands: for what grows about it.
   * @returns {{ calls: number, triangles: number }} What was drawn.
   */
  function look({ p: eye, at, fov = 50, hour = 0.42, seconds = 40, calm = false }, follow) {
    env.time = hour;
    setClock(seconds, calm);
    camera.fov = fov;
    camera.position.set(...eye);
    camera.lookAt(...at);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    follow?.();
    for (let i = 0; i < 3; i++) updateEnvironment(0);
    shadeAbout(at, Math.hypot(eye[0] - at[0], eye[1] - at[1], eye[2] - at[2]));
    renderer.info.reset();
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);
    const { calls, triangles } = renderer.info.render;
    return { calls, triangles };
  }

  return { field, stand, look };
}
