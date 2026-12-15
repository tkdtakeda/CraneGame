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

/* ------------------------------------------------------------------ *
 * Coarse closed surface for a squishy shape's soft body (prizes/squish.js).
 * In the shape's own frame (centre at the origin; capsules run along Y like
 * Rapier's), pulled in by `inset` so particles of that radius end up with
 * their outside on the visible surface. Kinds: softBox, ball, capsule.
 * ------------------------------------------------------------------ */

/**
 * Latitude/longitude mesh with a vertex at each pole.
 * ring(θ) gives [radial scale x, y, radial scale z] at polar angle θ.
 */
function latLongMesh(rings, segments, ring) {
  const vertices = [[0, ...ring(0).slice(1, 2), 0]];
  for (const th of rings) {
    const [ax, y, az] = ring(th);
    for (let j = 0; j < segments; j++) {
      const u = (j / segments) * Math.PI * 2;
      vertices.push([ax * Math.cos(u), y, az * Math.sin(u)]);
    }
  }
  vertices.push([0, ring(Math.PI)[1], 0]);
  const indices = [];
  const at = (r, j) => 1 + r * segments + (j % segments);
  const last = vertices.length - 1;
  for (let j = 0; j < segments; j++) {
    indices.push(0, at(0, j + 1), at(0, j)); // top cap (outward winding)
    for (let r = 0; r < rings.length - 1; r++) {
      indices.push(at(r, j), at(r, j + 1), at(r + 1, j));
      indices.push(at(r, j + 1), at(r + 1, j + 1), at(r + 1, j));
    }
    indices.push(last, at(rings.length - 1, j), at(rings.length - 1, j + 1));
  }
  return { vertices, indices };
}

const range = (n, a, b) => Array.from({ length: n }, (_, i) => a + ((b - a) * (i + 1)) / (n + 1));

export function simMesh(shape, inset, { segments = 8, rings = 5 } = {}) {
  switch (shape.kind) {
    case 'ball':
    case 'softBox': {
      const [rx, ry, rz] = (shape.kind === 'ball' ? [shape.r, shape.r, shape.r] : softBoxRadii(shape)).map((r) => r - inset);
      const floor = shape.kind === 'softBox' ? -(ry + inset) * SOFT_FLAT + inset : -Infinity;
      return latLongMesh(range(rings, 0, Math.PI), segments, (th) => {
        const y = Math.max(floor, ry * Math.cos(th));
        const s = Math.sin(Math.acos(Math.max(-1, Math.min(1, y / ry)))); // keep the rim on the ellipsoid
        return [rx * s, y, rz * s];
      });
    }
    case 'capsule': {
      const r = shape.r - inset, h = shape.halfHeight;
      const half = Math.max(2, Math.round(rings / 2));
      const top = range(half - 1, 0, Math.PI / 2).concat([Math.PI / 2]);
      const ths = top.concat(top.slice().reverse().map((t) => Math.PI - t));
      // Two rings at θ = π/2: one at each end of the straight part.
      let k = 0;
      return latLongMesh(ths, segments, (th) => {
        if (th === 0) return [0, r + h, 0];
        if (th === Math.PI) return [0, -r - h, 0];
        const upper = k++ < top.length;
        return [r * Math.sin(th), r * Math.cos(th) + (upper ? h : -h), r * Math.sin(th)];
      });
    }
    default: throw new Error(`squish: unsupported shape ${shape.kind}`);
  }
}
