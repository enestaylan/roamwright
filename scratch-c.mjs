import { CityFaces } from './geometry/builder/city-surface.js';
import { CART_FORMS } from './geometry/towns/cart-forms.js';
import { buildStreetCart } from './geometry/towns/street-cart.js';
for (const f of Object.keys(CART_FORMS)) {
  try {
    const faces = new CityFaces(),
      t = Date.now(),
      s = buildStreetCart(faces, f);
    buildStreetCart(faces, f, { plain: true, x: 9 });
    const o = Object.entries(faces)
      .filter(([, v]) => Array.isArray(v) || ArrayBuffer.isView(v))
      .map(([k, v]) => k + ':' + v.length + (v.some?.(n => typeof n === 'number' && !Number.isFinite(n)) ? ' NAN' : ''));
    console.log(f, faces.faces, o.join(' '), JSON.stringify(s).slice(0, 300), Date.now() - t + 'ms');
  } catch (e) {
    console.log(f, e.stack.slice(0, 400));
  }
}
