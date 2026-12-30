/**
 * Looks straight down on the whole land of a world and says how much of it has no ground: a visitor may be set down anywhere as soon as they are in, and must never see unlaid ground there.
 * `scripts/open-pages.mjs` asks it in each world's page as its first picture stands, and once more when a visitor has gone about in it.
 */

/**
 * Runs in the page, given to `page.evaluate`: it stands by itself. The next frame draws over what it drew.
 *
 * @returns {{ share: number, at: number[] | null }} Of all that a visitor can get to, the share where nothing is drawn, 0 to 1; and the first such place, `[x, z]`.
 */
export function bareGround() {
  const { renderer, camera, land, worldGroup } = window.world,
    { cx = 0, cz = 0, bx = land.bound, bz = land.bound } = land.border?.extent ?? land.extent ?? {},
    gl = renderer.getContext(),
    [wide, high] = [gl.drawingBufferWidth, gl.drawingBufferHeight],
    reach = Math.max(bx * (high / wide), bz),
    up = reach * 40, // so high that no hill hides what lies behind it
    eye = camera.clone(),
    NOTHING = [255, 0, 255], // a colour that no ground has
    kept = { copy: colour => (kept.colour = colour.getHex()) },
    alpha = renderer.getClearAlpha();
  eye.clearViewOffset();
  eye.position.set(cx, up, cz);
  eye.rotation.set(-Math.PI / 2, 0, 0);
  Object.assign(eye, { fov: (Math.atan(reach / up) * 360) / Math.PI, aspect: wide / high, near: up / 2, far: up * 2, zoom: 1 });
  eye.updateProjectionMatrix();
  renderer.getClearColor(kept);
  renderer.setRenderTarget(null);
  renderer.setClearColor(0xff00ff, 1);
  renderer.clear();
  renderer.render(land.mesh ?? worldGroup, eye);
  const seen = new Uint8Array(wide * high * 4);
  gl.readPixels(0, 0, wide, high, gl.RGBA, gl.UNSIGNED_BYTE, seen);
  renderer.setClearColor(kept.colour, alpha);
  let all = 0,
    bare = 0,
    at = null;
  for (let row = 0; row < high; row++)
    for (let column = 0; column < wide; column++) {
      const x = cx + ((column + 0.5) / wide - 0.5) * 2 * reach * (wide / high),
        z = cz - ((row + 0.5) / high - 0.5) * 2 * reach;
      if (Math.abs(x - cx) > bx || Math.abs(z - cz) > bz) continue;
      all++;
      if (!NOTHING.every((colour, i) => seen[(row * wide + column) * 4 + i] === colour)) continue;
      bare++;
      at ??= [Math.round(x), Math.round(z)];
    }
  return { share: bare / all, at };
}
