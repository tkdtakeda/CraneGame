import * as THREE from 'three';
import { Materials } from './Materials.js';
import { shapeMesh } from './shapeMesh.js';
import { RING_DEFAULT, squishId } from '../prizes/types/softToy.js';

/**
 * Generic view for soft-toy specs (plush, dolls, robots, food, animals ...).
 * Builds one group per physics part (core, limbs, ring) from the same spec
 * the physics uses, then adds visual-only details (eyes, prints ...).
 */

/** Surface look → material. Default look follows the physics material. */
function materialFor(look, color) {
  switch (look) {
    case 'eye': return Materials.eye();
    case 'felt': return Materials.painted(color, 0.95);
    case 'wood': return Materials.painted(color, 0.35);
    case 'tin': return Materials.metal(color);
    case 'vinyl': return Materials.plastic(color);
    case 'lamp': return Materials.emissive(color, 0.8);
    case 'fabric':
    default: return Materials.fabric(color);
  }
}

const DEFAULT_LOOK = { fabric: 'fabric', wood: 'wood', tin: 'tin', vinyl: 'vinyl', plastic: 'vinyl' };

export function buildSoftToyView(variant) {
  const spec = variant.spec;
  const baseLook = DEFAULT_LOOK[spec.material] || 'fabric';
  const parts = new Map();
  const group = (key) => {
    if (!parts.has(key)) parts.set(key, new THREE.Group());
    return parts.get(key);
  };

  const add = (key, p, isDetail, index) => {
    if (p.look === 'hidden') return; // collider only (e.g. donut balls, drawn as a torus)
    const look = p.look || baseLook;
    const mesh = shapeMesh(p.shape, materialFor(look, p.color), {
      at: p.at, rot: p.rot, scale: p.scale, shadow: !isDetail || p.shape.kind !== 'ellipsoid',
    });
    if (p.squish) {
      // Bent every frame by its physics skin: keep it out of mesh merging.
      mesh.userData.squishId = squishId(key, index);
      mesh.userData.noMerge = true;
    }
    group(key).add(mesh);
  };

  spec.core.forEach((c, i) => add('core', c, false, i));
  for (const l of spec.limbs || []) l.parts.forEach((p, i) => add(l.key, p, false, i));
  for (const d of spec.details || []) add(d.part || 'core', d, true);

  if (spec.ring) parts.set('ring', buildRing(spec.ring.radius ?? RING_DEFAULT.radius, spec.ring.wire ?? RING_DEFAULT.wire));
  return parts;
}

/** Ball-chain loop: torus + beads. */
function buildRing(radius, wire) {
  const g = new THREE.Group();
  const torus = new THREE.Mesh(new THREE.TorusGeometry(radius, wire * 0.8, 6, 28), Materials.chrome());
  torus.castShadow = true;
  g.add(torus);
  const beadGeo = new THREE.SphereGeometry(wire * 1.15, 6, 5);
  const n = Math.round(18 * (radius / RING_DEFAULT.radius));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const bead = new THREE.Mesh(beadGeo, Materials.chrome());
    bead.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
    g.add(bead);
  }
  return g;
}
