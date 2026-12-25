import * as THREE from 'three';
import { terrainBedsGLSL, terrainReliefGLSL, terrainRockGLSL } from 'roamwright/rendering/land/terrain-rock.js';
import { talusGLSL } from 'roamwright/rendering/land/talus.js';

export function run(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas });
  const target = new THREE.WebGLRenderTarget(32, 32);
  const pixels = new Uint8Array(32 * 32 * 4);
  let state = 5;
  for (let i = 0; i < pixels.length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    pixels[i] = 150 + (state >>> 24) * 0.27; // about the middle a ground's grain has (ROCK_GRAIN_MEAN)
  }
  const grain = new THREE.DataTexture(pixels, 32, 32);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.needsUpdate = true;
  const material = new THREE.ShaderMaterial({
    uniforms: {
      grain: { value: grain },
      faceNormal: { value: new THREE.Vector3() },
      faceMetres: { value: 6 },
      debrisMetres: { value: 0.5 },
    },
    vertexShader: `varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `uniform sampler2D grain; uniform vec3 faceNormal; uniform float faceMetres, debrisMetres; varying vec2 vUv;
      ${terrainRockGLSL}
      ${terrainBedsGLSL}
      ${terrainReliefGLSL}
      ${talusGLSL}
      void main() {
        vec3 p = vec3(21003., 41., -17907.) + (vUv.x - 0.5) * faceMetres * vec3(-faceNormal.z, 0., faceNormal.x) + vec3(0., vUv.y * faceMetres, 0.);
        vec4 rock = terrainRock(grain, p, faceNormal, vec3(0.3), vec3(0.6), vec3(0.4), vec3(0.7));
        vec3 n = terrainReliefNormal(vec3(vUv - 0.5, 1.), vec3(0., 0., 1.), rock.a, 2., vec2(8., 46.));
        vec2 metres = vUv * debrisMetres;
        vec2 dx = dFdx(metres), dy = dFdy(metres);
        float debris = 0.;
        if (vUv.x > 0.25) debris = talusFragment(metres, dx, dy, 0.5, 0.14).y;
        gl_FragColor = vec4(rock.r, debris, length(n.xy) * 20., 1.); // the relief's tilt, enlarged
      }`,
  });
  const geometry = new THREE.PlaneGeometry(2, 2);
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(geometry, material));
  renderer.setRenderTarget(target);
  try {
    for (const [nx, nz] of [
      [1, 0],
      [0, 1],
      [1, 1],
      [-1, 1],
    ]) {
      material.uniforms.faceNormal.value.set(nx, 0, nz).normalize();
      renderer.render(scene, new THREE.Camera());
      renderer.readRenderTargetPixels(target, 0, 0, 32, 32, pixels);
      // A collapsed projection leaves the several metres across the middle of a face nearly one colour.
      if (!pixels.some((v, i) => i % 4 === 1 && v > 50)) throw Error('No talus fragments');
      // Five centimetres to a pixel leave a stone three to six pixels: its relief would be a dash.
      material.uniforms.debrisMetres.value = 1.6;
      renderer.render(scene, new THREE.Camera());
      renderer.readRenderTargetPixels(target, 0, 0, 32, 32, pixels);
      material.uniforms.debrisMetres.value = 0.5;
      if (pixels.some((v, i) => i % 4 === 1 && v > 2)) throw Error('Talus relief finer than its pixels');
      const row = Array.from({ length: 32 }, (_, x) => pixels[(16 * 32 + x) * 4]);
      if (Math.max(...row) - Math.min(...row) < 15) throw Error('Unresolved rock at face ' + [nx, nz]);
      // Nearly a fifth of a metre to a pixel is wider than the grain: relief there would be a stipple of single pixels.
      const steepest = () => pixels.reduce((most, v, i) => (i % 4 === 2 ? Math.max(most, v) : most), 0);
      if (steepest() > 2) throw Error('Relief finer than a pixel at face ' + [nx, nz] + ': ' + steepest());
      // Two centimetres to a pixel show it.
      material.uniforms.faceMetres.value = 0.6;
      renderer.render(scene, new THREE.Camera());
      renderer.readRenderTargetPixels(target, 0, 0, 32, 32, pixels);
      material.uniforms.faceMetres.value = 6;
      if (steepest() < 20) throw Error('No relief close by at face ' + [nx, nz] + ': ' + steepest());
    }
    // Beds up a wall 160 m high, a quarter of a metre to a pixel: they show, they lie level where nothing has heaved them, and no
    // two are of one thickness, so that the tones up the wall never agree with themselves moved up by any distance.
    const HIGH = 640,
      wall = new THREE.WebGLRenderTarget(32, HIGH),
      read = new Uint8Array(32 * HIGH * 4);
    material.fragmentShader = material.fragmentShader.replace(
      /void main\(\) \{[\s\S]*\}$/,
      `uniform float heaved;
      void main() {
        vec3 p = vec3(21003., 41., -17907.) + (vUv.x - 0.5) * 8. * vec3(-faceNormal.z, 0., faceNormal.x) + vec3(0., vUv.y * 160., 0.);
        vec4 rock = heaved > 0.5 ? terrainRock(grain, p, faceNormal, vec3(0.2), vec3(0.6), vec3(0.4, 0.25, 0.2), vec3(0.7))
          : beddedRock(grain, p, faceNormal, vec3(0.2), vec3(0.6), vec3(0.4, 0.25, 0.2), vec3(0.7), 2.8);
        gl_FragColor = vec4(rock.rgb * 0.8, 0.5 + 0.4 * gRockLean.y);
      }`,
    );
    material.uniforms.heaved = { value: 0 };
    material.needsUpdate = true;
    material.uniforms.faceNormal.value.set(1, 0, 0);
    renderer.setRenderTarget(wall);
    try {
      for (const heaved of [0, 1]) {
        material.uniforms.heaved.value = heaved;
        renderer.render(scene, new THREE.Camera());
        renderer.readRenderTargetPixels(wall, 0, 0, 32, HIGH, read);
        const rows = channel =>
            Array.from({ length: HIGH }, (_, y) => {
              let sum = 0;
              for (let x = 0; x < 32; x++) sum += read[(y * 32 + x) * 4 + channel] / 32;
              return sum;
            }),
          tones = rows(0),
          mean = tones.reduce((a, b) => a + b) / HIGH,
          off = tones.map(tone => tone - mean),
          own = off.reduce((sum, v) => sum + v * v, 0) / HIGH;
        if (Math.sqrt(own) < 6) throw Error('No beds up the wall: ' + Math.sqrt(own));
        let most = 0;
        for (let lag = 12; lag < HIGH / 2; lag++) {
          let sum = 0;
          for (let y = lag; y < HIGH; y++) sum += off[y] * off[y - lag];
          most = Math.max(most, sum / (HIGH - lag) / own);
        }
        if (most > 0.62) throw Error('Beds repeat up the wall: ' + most);
        const lean = rows(3);
        if (Math.max(...lean) - Math.min(...lean) < 25) throw Error('No ledges for the sun');
      }
    } finally {
      wall.dispose();
    }
    return 'PASS resolved ground grain and relief on axial and diagonal faces at a distant origin; beds up a wall that never repeat';
  } finally {
    renderer.dispose();
    target.dispose();
    grain.dispose();
    geometry.dispose();
    material.dispose();
  }
}
