import { buildVehicle } from './geometry/vehicles/vehicle-build.js';
import { vehicleKind } from './geometry/vehicles/vehicle-kinds.js';
for (const n of ['doubleDecker', 'tourBus', 'bus']) {
  const { shape } = buildVehicle(vehicleKind(n), 0);
  const h = {};
  shape.seats.forEach(s => {
    const k = s[1].toFixed(2);
    h[k] = (h[k] || 0) + 1;
  });
  console.log(
    n,
    shape.seats.length,
    h,
    shape.seats
      .slice(0, 13)
      .map(s => s[1].toFixed(1) + '@' + s[2].toFixed(1))
      .join(' '),
  );
}
