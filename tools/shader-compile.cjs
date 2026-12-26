// Whether every program of a place links: as a desk and as a phone, at each quality, smooth, instanced, tinted and in the shadow passes, and
// flat where a mesh has no normals. Each material is tried on small stand-ins that carry what its own meshes carry. With `every` all are
// tried flat too, which finds the ones that could not be: a shader that reads the smooth normal is no fault while no mesh asks it to be flat.
//
//   const { runShaderCompile } = require('roamwright/tools/shader-compile.cjs');
//   const sound = await runShaderCompile(driver, { addresses: ['place/harbour'] });
'use strict';
const { phoneContextOptions } = require('./stills.cjs');

const QUALITIES = ['low', 'medium', 'high'];

async function checkProfile(driver, browser, { label, contextOptions, addresses, materials, every }) {
  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(`[${label}] PAGEERROR: ${e.message}`));
  page.on('console', m => {
    if (m.type() === 'error') errors.push(`[${label}] CONSOLE: ${m.text()}`);
  });
  let totalCompiled = 0;
  const failures = [];
  try {
    for (const address of addresses) {
      await driver.enter(page, driver.routeUrl(address));
      await page.waitForTimeout(800);
      for (const quality of QUALITIES) {
        const result = await page.evaluate(
          ([debug, qualityName, more, every]) => {
            const game = window[debug];
            const THREE = game.THREE;
            game.holdQuality();
            game.chooseQuality(qualityName);
            if (game.state.quality !== qualityName) throw new Error(`expected quality ${qualityName}, got ${game.state.quality}`);
            const gl = game.renderer.getContext();

            // Collect every lit/custom material in the live scene along with the mesh shape(s) that draw it.
            const matInfo = new Map();
            const note = (mat, sample) => {
              if (!mat || !mat.isMaterial) return;
              let info = matInfo.get(mat);
              if (!info)
                matInfo.set(
                  mat,
                  (info = {
                    plain: false,
                    instanced: false,
                    tinted: false,
                    skinned: false,
                    flat: every || mat.flatShading,
                    attrs: new Map(),
                  }),
                );
              if (sample) {
                if (sample.isSkinnedMesh) info.skinned = true;
                else if (sample.isInstancedMesh) {
                  info.instanced = true;
                  if (sample.instanceColor) info.tinted = true;
                } else info.plain = true;
                if (!sample.geometry?.attributes.normal) info.flat = true;
                for (const [name, { itemSize }] of Object.entries(sample.geometry?.attributes ?? {}))
                  info.attrs.set(name, Math.max(itemSize, info.attrs.get(name) ?? 0));
              } else {
                info.plain = true;
              }
            };

            const kept = more && more.split('.').reduce((holder, name) => holder?.[name], window);
            for (const mat of Object.values(kept ?? {})) note(mat, null);
            gl.getExtension('WEBGL_multi_draw'); // a material of many shapes in one call asks for it; the first such mesh turns it on
            const shadowMaterials = new Map(); // each with a geometry that casts through it
            game.scene.traverse(obj => {
              if (!(obj.isMesh || obj.isPoints || obj.isLine) || !obj.material) return;
              for (const mat of [].concat(obj.material)) note(mat, obj);
              if (obj.customDepthMaterial) shadowMaterials.set(obj.customDepthMaterial, obj.geometry);
              if (obj.customDistanceMaterial) shadowMaterials.set(obj.customDistanceMaterial, obj.geometry);
            });

            function buildProbeGeo(attrs, withNormal) {
              const geometry = new THREE.BufferGeometry();
              geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
              if (withNormal) geometry.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
              // with as many parts as the meshes' own have: a shader that reads a colour's fourth is not given three
              const sizes = new Map([['color', attrs.size ? 3 : 4], ['uv', 2], ...attrs]);
              sizes.delete('position');
              sizes.delete('normal');
              for (const [name, size] of sizes)
                geometry.setAttribute(
                  name,
                  new THREE.Float32BufferAttribute(new Float32Array(3 * size).fill(name === 'color' ? 1 : 0), size),
                );
              return geometry;
            }

            const probe = new THREE.Group();
            const disposables = [];
            const clonedMats = [];
            const addMesh = (geo, mat, instanced, tinted) => {
              if (instanced) {
                const im = new THREE.InstancedMesh(geo, mat, 1);
                im.setMatrixAt(0, new THREE.Matrix4());
                if (tinted) im.setColorAt(0, new THREE.Color(1, 1, 1));
                probe.add(im);
              } else {
                probe.add(new THREE.Mesh(geo, mat));
              }
            };

            for (const [mat, info] of matInfo.entries()) {
              if (info.skinned && !info.plain && !info.instanced) continue;
              const smoothGeo = buildProbeGeo(info.attrs, true);
              const flatGeo = buildProbeGeo(info.attrs, false);
              disposables.push(smoothGeo, flatGeo);

              const variants = [mat];
              if (info.flat && (mat.isMeshStandardMaterial || mat.isMeshLambertMaterial)) {
                const flatClone = mat.clone();
                if (mat.defines) flatClone.defines = { ...mat.defines };
                if (mat.extensions) flatClone.extensions = { ...mat.extensions };
                flatClone.flatShading = true;
                flatClone.onBeforeCompile = mat.onBeforeCompile;
                flatClone.customProgramCacheKey = () => (mat.customProgramCacheKey?.() ?? mat.type) + ':probe-flat';
                clonedMats.push(flatClone);
                variants.push(flatClone);
              }

              const tryPlain = info.plain || (!info.instanced && !info.skinned);
              const tryInst = info.instanced || mat.isMeshStandardMaterial;
              for (const m of variants) {
                if (tryPlain) {
                  addMesh(smoothGeo, m, false, false);
                  if (info.flat) addMesh(flatGeo, m, false, false);
                }
                if (tryInst) {
                  addMesh(smoothGeo, m, true, true);
                  if (info.flat) addMesh(flatGeo, m, true, true);
                }
              }
            }

            // Also compile custom shadow depth / distance materials captured from scene casters.
            for (const [sm, { attributes }] of shadowMaterials) {
              const shadowGeo = buildProbeGeo(new Map(Object.entries(attributes).map(([name, { itemSize }]) => [name, itemSize])), true);
              disposables.push(shadowGeo);
              addMesh(shadowGeo, sm, false, false);
              addMesh(shadowGeo, sm, true, false);
            }

            const before = game.renderer.info.programs.length;
            game.renderer.compile(probe, game.camera, game.scene);
            const failed = [];
            for (const program of game.renderer.info.programs) {
              program.getUniforms();
              const linked = gl.getProgramParameter(program.program, gl.LINK_STATUS);
              if (!linked || program.diagnostics?.runnable === false) {
                failed.push({
                  name: program.name || '',
                  key: program.cacheKey?.slice(0, 120) || '',
                  log: (
                    program.diagnostics?.fragmentShader?.log ||
                    program.diagnostics?.vertexShader?.log ||
                    gl.getProgramInfoLog(program.program) ||
                    'link failed'
                  ).slice(0, 300),
                });
              }
            }

            for (const g of disposables) g.dispose();
            for (const m of clonedMats) m.dispose();
            return {
              quality: game.state.quality,
              materials: matInfo.size,
              programsTotal: game.renderer.info.programs.length,
              programsAdded: game.renderer.info.programs.length - before,
              failed,
            };
          },
          [driver.contract, quality, materials, every],
        );

        totalCompiled += result.programsTotal;
        console.log(
          `${label} ${address} ${result.quality}: ${result.materials} materials, ${result.programsTotal} programs (+${result.programsAdded}), ${result.failed.length} failed`,
        );
        for (const f of result.failed) {
          failures.push(`${label} ${address} ${result.quality} ${f.name || f.key}: ${f.log}`);
        }
      }
    }
  } finally {
    await context.close();
  }
  return { totalCompiled, failures, errors };
}

/**
 * Has the card compile every program of these places, as a desk and as a phone, at each quality.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} [options]
 * @param {string[]} [options.addresses=['']]
 * @param {string} [options.materials] Where the page keeps materials that no mesh of the scene may wear yet, from its window (`APP.materials`).
 * @param {boolean} [options.every=false] Each material flat too, whether a mesh asks it or not.
 * @returns {Promise<boolean>} Whether every program links and the page said no error.
 */
async function runShaderCompile(driver, { addresses = [''], materials = '', every = false } = {}) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  try {
    const desk = await checkProfile(driver, browser, {
      label: 'desk',
      contextOptions: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 },
      addresses,
      materials,
      every,
    });
    const phone = await checkProfile(driver, browser, {
      label: 'phone',
      contextOptions: { ...phoneContextOptions(), screen: { width: 932, height: 430 } },
      addresses,
      materials,
      every,
    });
    const allFailures = [...desk.failures, ...phone.failures];
    const allErrors = [...desk.errors, ...phone.errors];
    if (allFailures.length || allErrors.length) {
      for (const f of allFailures) console.error('FAIL:', f);
      for (const e of allErrors) console.error('ERROR:', e.slice(0, 500));
      return false;
    }
    console.log(`PASS shader-compile: desk=${desk.totalCompiled} phone=${phone.totalCompiled} program checks, 0 errors`);
    return true;
  } finally {
    await driver.closeBrowser(browser);
  }
}

module.exports = { runShaderCompile };
