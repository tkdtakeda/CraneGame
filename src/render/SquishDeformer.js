/**
 * Bends a squishy part's fine mesh over its coarse soft-body surface
 * (prizes/squish.js), so you see the dent exactly where the physics dents.
 *
 * Each mesh vertex is bound once, at rest, to the nearest triangle of the
 * coarse surface: barycentric weights plus a height along the surface
 * normal. Every frame it is rebuilt from the particles' world positions and
 * their smoothed normals. The mesh then lives in world space.
 */
const EPS = 0.00005; // m: smaller particle motion is not worth re-uploading

function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }

/** Closest point on triangle abc to p, as barycentric weights (Ericson, RTCD 5.1.5). */
function closestBary(p, a, b, c) {
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a);
  const d1 = dot(ab, ap), d2 = dot(ac, ap);
  if (d1 <= 0 && d2 <= 0) return [1, 0, 0];
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return [0, 1, 0];
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return [1 - v, v, 0]; }
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return [0, 0, 1];
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return [1 - w, 0, w]; }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return [0, 1 - w, w]; }
  const den = 1 / (va + vb + vc);
  const v = vb * den, w = vc * den;
  return [1 - v - w, v, w];
}

/** Smoothed per-particle normals of a closed triangle surface (flat array in, flat array out). */
function particleNormals(pos, indices, out) {
  out.fill(0);
  for (let t = 0; t < indices.length; t += 3) {
    const i = indices[t] * 3, j = indices[t + 1] * 3, k = indices[t + 2] * 3;
    const ux = pos[j] - pos[i], uy = pos[j + 1] - pos[i + 1], uz = pos[j + 2] - pos[i + 2];
    const vx = pos[k] - pos[i], vy = pos[k + 1] - pos[i + 1], vz = pos[k + 2] - pos[i + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; // area-weighted
    for (const q of [i, j, k]) { out[q] += nx; out[q + 1] += ny; out[q + 2] += nz; }
  }
  for (let q = 0; q < out.length; q += 3) {
    const l = Math.hypot(out[q], out[q + 1], out[q + 2]) || 1;
    out[q] /= l; out[q + 1] /= l; out[q + 2] /= l;
  }
  return out;
}

export class SquishDeformer {
  /**
   * @param {THREE.Mesh} mesh  geometry in the shape's own frame (as built by shapeMesh)
   * @param {import('../prizes/squish.js').SquishSkin} skin
   */
  constructor(mesh, skin) {
    this.mesh = mesh;
    this.skin = skin;
    const rest = skin.rest;
    const tris = skin.indices;
    const restFlat = new Float32Array(rest.flat());
    const restN = particleNormals(restFlat, tris, new Float32Array(restFlat.length));

    const pos = mesh.geometry.attributes.position;
    const n = pos.count;
    this.tri = new Uint16Array(n * 3);
    this.bary = new Float32Array(n * 3);
    this.height = new Float32Array(n);
    for (let v = 0; v < n; v++) {
      const p = [pos.getX(v), pos.getY(v), pos.getZ(v)];
      let best = Infinity;
      for (let t = 0; t < tris.length; t += 3) {
        const a = rest[tris[t]], b = rest[tris[t + 1]], c = rest[tris[t + 2]];
        const w = closestBary(p, a, b, c);
        const q = [0, 1, 2].map((k) => w[0] * a[k] + w[1] * b[k] + w[2] * c[k]);
        const d = sub(p, q);
        const dist = dot(d, d);
        if (dist < best) {
          best = dist;
          this.tri.set([tris[t], tris[t + 1], tris[t + 2]], v * 3);
          this.bary.set(w, v * 3);
          const nn = [0, 1, 2].map((k) => w[0] * restN[tris[t] * 3 + k] + w[1] * restN[tris[t + 1] * 3 + k] + w[2] * restN[tris[t + 2] * 3 + k]);
          this.height[v] = dot(d, nn) / (Math.hypot(...nn) || 1);
        }
      }
    }
    this.normals = new Float32Array(rest.length * 3);
    this.last = null;
    mesh.frustumCulled = false; // bounds move with the body; the mesh is small
  }

  /** Re-bend the mesh if the particles moved. */
  update() {
    const p = this.skin.positions();
    if (this.last) {
      let moved = false;
      for (let i = 0; i < p.length; i++) if (Math.abs(p[i] - this.last[i]) > EPS) { moved = true; break; }
      if (!moved) return;
      this.last.set(p);
    } else {
      this.last = Float32Array.from(p);
    }
    const nrm = particleNormals(p, this.skin.indices, this.normals);
    const geo = this.mesh.geometry;
    const out = geo.attributes.position.array;
    const { tri, bary, height } = this;
    for (let v = 0, n = out.length / 3; v < n; v++) {
      const i = tri[v * 3] * 3, j = tri[v * 3 + 1] * 3, k = tri[v * 3 + 2] * 3;
      const a = bary[v * 3], b = bary[v * 3 + 1], c = bary[v * 3 + 2];
      let nx = a * nrm[i] + b * nrm[j] + c * nrm[k];
      let ny = a * nrm[i + 1] + b * nrm[j + 1] + c * nrm[k + 1];
      let nz = a * nrm[i + 2] + b * nrm[j + 2] + c * nrm[k + 2];
      const l = Math.hypot(nx, ny, nz) || 1;
      const h = height[v] / l;
      out[v * 3] = a * p[i] + b * p[j] + c * p[k] + nx * h;
      out[v * 3 + 1] = a * p[i + 1] + b * p[j + 1] + c * p[k + 1] + ny * h;
      out[v * 3 + 2] = a * p[i + 2] + b * p[j + 2] + c * p[k + 2] + nz * h;
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
  }
}
