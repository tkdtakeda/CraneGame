import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { softBoxRadii, flattenUnderside } from '../core/softShape.js';

/**
 * Converts a shape description (same vocabulary as the physics colliders,
 * plus a few visual-only kinds) into a Three.js mesh.
 *   physics kinds: ball, capsule, cylinder, cone, cuboid, roundCuboid, softBox, hull
 *   visual-only:   ellipsoid {rx,ry,rz}, torus {radius,tube}
 */
export function shapeGeometry(shape) {
  switch (shape.kind) {
    case 'ball': return new THREE.SphereGeometry(shape.r, 20, 14);
    case 'capsule': return new THREE.CapsuleGeometry(shape.r, shape.halfHeight * 2, 6, 14);
    case 'cylinder': return new THREE.CylinderGeometry(shape.r, shape.r, shape.halfHeight * 2, 28);
    case 'cone': return new THREE.ConeGeometry(shape.r, shape.halfHeight * 2, 24);
    case 'roundCuboid':
      return new RoundedBoxGeometry(
        (shape.hx + shape.round) * 2, (shape.hy + shape.round) * 2, (shape.hz + shape.round) * 2, 3, shape.round,
      );
    case 'softBox': {
      // Stuffed body: the same flattened ellipsoid as its collider (core/softShape.js).
      const [rx, ry, rz] = softBoxRadii(shape);
      const g = new THREE.SphereGeometry(1, 22, 16);
      g.scale(rx, ry, rz);
      flattenUnderside(g.attributes.position.array, ry);
      g.computeVertexNormals();
      return g;
    }
    case 'ellipsoid': {
      const g = new THREE.SphereGeometry(1, 16, 12);
      g.scale(shape.rx, shape.ry, shape.rz);
      return g;
    }
    case 'torus': return new THREE.TorusGeometry(shape.radius, shape.tube, 12, 32);
    case 'hull': {
      const g = new ConvexGeometry(shape.points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
      g.computeVertexNormals();
      return g;
    }
    default: return new THREE.BoxGeometry(shape.hx * 2, shape.hy * 2, shape.hz * 2);
  }
}

export function shapeMesh(shape, material, { at = [0, 0, 0], rot = [0, 0, 0], scale, shadow = true } = {}) {
  const mesh = new THREE.Mesh(shapeGeometry(shape), material);
  mesh.position.set(at[0], at[1], at[2]);
  mesh.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0);
  if (scale) mesh.scale.set(scale[0], scale[1], scale[2]);
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  return mesh;
}
