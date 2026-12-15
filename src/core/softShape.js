/**
 * Shared geometry for stuffed bodies ("softBox"), used by both the physics
 * collider and the mesh so what you see is exactly what the claw touches.
 *
 * A softBox is an ellipsoid with semi-axes (hx+round, hy+round, hz+round)
 * whose underside is flattened, like a plush sitting on its own weight
 * (a fully round body would roll and would leave a gap the toes slip into).
 */
export const SOFT_FLAT = 0.78; // underside cut at -0.78 × the vertical semi-axis

export function softBoxRadii(shape) {
  return [shape.hx + shape.round, shape.hy + shape.round, shape.hz + shape.round];
}

/** Points on the flattened ellipsoid (for the convex-hull collider). */
export function softBoxPoints(shape, segments = 12, rings = 8) {
  const [rx, ry, rz] = softBoxRadii(shape);
  const floor = -ry * SOFT_FLAT;
  const pts = [];
  for (let i = 0; i <= rings; i++) {
    const v = (i / rings) * Math.PI; // 0 = top, π = bottom
    const y = Math.cos(v), s = Math.sin(v);
    for (let j = 0; j < (i === 0 || i === rings ? 1 : segments); j++) {
      const u = (j / segments) * Math.PI * 2;
      pts.push([rx * s * Math.cos(u), Math.max(floor, ry * y), rz * s * Math.sin(u)]);
    }
  }
  // Rim of the flat underside, so the base is a proper flat disc.
  const k = Math.sqrt(1 - SOFT_FLAT * SOFT_FLAT);
  for (let j = 0; j < segments; j++) {
    const u = (j / segments) * Math.PI * 2;
    pts.push([rx * k * Math.cos(u), floor, rz * k * Math.sin(u)]);
  }
  return pts;
}

/** Flatten the underside of a unit-sphere-derived geometry's positions (in place). */
export function flattenUnderside(positions, ry) {
  const floor = -ry * SOFT_FLAT;
  for (let i = 1; i < positions.length; i += 3) if (positions[i] < floor) positions[i] = floor;
}
