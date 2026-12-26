// Compiles every material's WebGL programs across desktop and phone defines, every quality tier (low/medium/high),
// smooth, flatShading, missing-normal (FLAT_SHADED), instanced, tinted, and shadow depth/distance variants; fails on any shader error.
//
//   const { runShaderCompile } = require('roamwright/tools/shader-compile.cjs');
//   const sound = await runShaderCompile(driver, { addresses: ['place/harbour'] });
'use strict';
const { phoneContextOptions } = require('./stills.cjs');

const QUALITIES = ['low', 'medium', 'high'];

async function checkProfile(driver, browser, { label, contextOptions, addresses }) {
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
          ([debug, qualityName]) => {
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
              if (!info) matInfo.set(mat, (info = { plain: false, instanced: false, tinted: false, skinned: false, attrs: new Set() }));
              if (sample) {
                if (sample.isSkinnedMesh) info.skinned = true;
                else if (sample.isInstancedMesh) {
                  info.instanced = true;
                  if (sample.instanceColor) info.tinted = true;
                } else info.plain = true;
                for (const name of Object.keys(sample.geometry?.attributes ?? {})) info.attrs.add(name);
              } else {
                info.plain = true;
              }
            };

            for (const mat of Object.values(game.KMAT ?? {})) note(mat, null);
            const shadowMaterials = new Set();
            game.scene.traverse(obj => {
              if (!(obj.isMesh || obj.isPoints || obj.isLine) || !obj.material) return;
              for (const mat of [].concat(obj.material)) note(mat, obj);
              if (obj.customDepthMaterial) shadowMaterials.add(obj.customDepthMaterial);
              if (obj.customDistanceMaterial) shadowMaterials.add(obj.customDistanceMaterial);
            });

            function buildProbeGeo(attrs, withNormal) {
              const geometry = new THREE.BufferGeometry();
              geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
              if (withNormal) geometry.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
              geometry.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 1, 1, 1], 3));
              geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2));
              for (const name of attrs) {
                if (name === 'position' || name === 'normal' || name === 'color' || name === 'uv') continue;
                if (name === 'aDress' || name === 'skinIndex' || name === 'skinWeight') {
                  geometry.setAttribute(name, new THREE.Float32BufferAttribute(new Float32Array(12), 4));
                } else if (name === 'aDressDrum') {
                  geometry.setAttribute(name, new THREE.Float32BufferAttribute(new Float32Array(9), 3));
                } else {
                  geometry.setAttribute(name, new THREE.Float32BufferAttribute(new Float32Array(3), 1));
                }
              }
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
              if (mat.isMeshStandardMaterial || mat.isMeshLambertMaterial) {
                const flatClone = mat.clone();
                if (mat.defines) flatClone.defines = { ...mat.defines };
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
                  addMesh(flatGeo, m, false, false);
                }
                if (tryInst) {
                  addMesh(smoothGeo, m, true, true);
                  addMesh(flatGeo, m, true, true);
                }
              }
            }

            // Also compile custom shadow depth / distance materials captured from scene casters.
            const shadowGeo = buildProbeGeo(new Set(['aLeaf', 'aTag', 'aNear']), true);
            disposables.push(shadowGeo);
            for (const sm of shadowMaterials) {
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
          [driver.contract, quality],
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
 * @param {{ addresses?: string[] }} [options]
 * @returns {Promise<boolean>} Whether every program links and the page said no error.
 */
async function runShaderCompile(driver, { addresses = [''] } = {}) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  try {
    const desk = await checkProfile(driver, browser, {
      label: 'desk',
      contextOptions: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 },
      addresses,
    });
    const phone = await checkProfile(driver, browser, {
      label: 'phone',
      contextOptions: { ...phoneContextOptions(), screen: { width: 932, height: 430 } },
      addresses,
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
