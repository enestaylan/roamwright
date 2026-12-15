/**
 * The lot grid and the street texture sample the same metre centres. Cross
 * the wall once per row, using the same half-open ray as insideOutline.
 * Splitting at every crossing also handles concavities and coincident legs.
 */
export function paintInterior({ p, nu, nv }, cells, outside, inside, stride = 1, offset = 0) {
  const crossings = [];
  for (let j = 0; j < nv; j++) {
    const v = j + 0.5;
    crossings.length = 0;
    for (const {
      a: [ax, av],
      b: [bx, bv],
    } of p.outline) {
      if (av > v !== bv > v) crossings.push(((bx - ax) * (v - av)) / (bv - av) + ax);
    }
    crossings.sort((a, b) => a - b);
    let i = 0;
    for (let n = 0; n <= crossings.length; n++) {
      const value = (crossings.length - n) % 2 ? inside : outside;
      while (i < nu && (n === crossings.length || i + 0.5 - p.half < crossings[n])) {
        cells[(j * nu + i) * stride + offset] = value;
        i++;
      }
    }
  }
}
