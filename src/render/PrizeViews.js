import * as THREE from 'three';
import { Materials, Draw } from './Materials.js';
import { plushGeometry } from '../prizes/types/plush.js';
import { hangerGeometry } from '../prizes/types/goods.js';

/**
 * View factories: build Three.js objects for each prize part, in the same
 * local frames used by the physics builders. Keyed by kind.viewKind so a
 * new prize kind only needs a new factory registered here.
 *
 * Each factory returns Map<partKey, THREE.Object3D>.
 */

function shapeMesh(shape, material) {
  let geo;
  switch (shape.kind) {
    case 'ball': geo = new THREE.SphereGeometry(shape.r, 20, 14); break;
    case 'capsule': geo = new THREE.CapsuleGeometry(shape.r, shape.halfHeight * 2, 6, 12); break;
    case 'cylinder': geo = new THREE.CylinderGeometry(shape.r, shape.r, shape.halfHeight * 2, 28); break;
    case 'roundCuboid': {
      // Soft, stuffed look: an ellipsoid matching the rounded box extents.
      geo = new THREE.SphereGeometry(1, 22, 16);
      geo.scale(shape.hx + shape.round, shape.hy + shape.round, shape.hz + shape.round);
      break;
    }
    default: geo = new THREE.BoxGeometry(shape.hx * 2, shape.hy * 2, shape.hz * 2); break;
  }
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function place(mesh, at = [0, 0, 0], rot = [0, 0, 0]) {
  mesh.position.set(at[0], at[1], at[2]);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  return mesh;
}

function buildPlushView(variant) {
  const geo = plushGeometry(variant);
  const s = variant.scale;
  const body = Materials.fabric(variant.color);
  const accent = Materials.fabric(variant.accent);
  const parts = new Map();

  const core = new THREE.Group();
  for (const c of geo.core) {
    const mat = c.accent ? accent : body;
    core.add(place(shapeMesh(c.shape, mat), c.at, c.rot));
    if (c.role === 'ear' && variant.ears !== 'none') {
      // inner ear tint
      const inner = shapeMesh(c.shape, accent);
      inner.scale.setScalar(0.6);
      place(inner, [c.at[0], c.at[1], c.at[2] + 0.004 * s], c.rot);
      core.add(inner);
    }
  }
  // Face: eyes + nose (or beak for the chick).
  const eyeGeo = new THREE.SphereGeometry(0.0055 * s, 10, 8);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, Materials.eye());
    eye.position.set(sx * 0.015 * s, 0.075 * s, 0.035 * s);
    core.add(eye);
  }
  if (variant.ears === 'none') {
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.008 * s, 0.016 * s, 10), Materials.fabric(variant.accent));
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.06 * s, 0.05 * s);
    core.add(beak);
  } else {
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.006 * s, 10, 8), Materials.eye());
    nose.position.set(0, 0.062 * s, 0.049 * s);
    core.add(nose);
  }
  parts.set('core', core);

  for (const l of geo.limbs) {
    const g = new THREE.Group();
    g.add(place(shapeMesh(l.shape, body), l.at, l.rot));
    parts.set(l.key, g);
  }

  // Ball-chain loop.
  const ring = new THREE.Group();
  const torus = new THREE.Mesh(
    new THREE.TorusGeometry(geo.ring.radius, geo.ring.wire * 0.8, 6, 28),
    Materials.chrome(),
  );
  torus.castShadow = true;
  ring.add(torus);
  // Beads to suggest a ball chain.
  const beadGeo = new THREE.SphereGeometry(geo.ring.wire * 1.15, 6, 5);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const bead = new THREE.Mesh(beadGeo, Materials.chrome());
    bead.position.set(Math.cos(a) * geo.ring.radius, Math.sin(a) * geo.ring.radius, 0);
    ring.add(bead);
  }
  parts.set('ring', ring);
  return parts;
}

function boxTexture(v) {
  const [c1, c2] = v.colors;
  return Materials.canvasTexture(`box:${v.id}`, 512, 512, (ctx, w, h) => {
    ctx.fillStyle = c1;
    ctx.fillRect(0, 0, w, h);
    Draw.stripes(ctx, w, h, '#ffffff', 10, 0.12);
    ctx.fillStyle = c2;
    ctx.fillRect(0, h * 0.72, w, h * 0.1);
    if (v.window) {
      ctx.fillStyle = 'rgba(220,235,250,0.9)';
      Draw.roundRect(ctx, w * 0.2, h * 0.18, w * 0.6, h * 0.48, 24);
      ctx.fill();
      ctx.fillStyle = '#6a7a8c';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.3, w * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(w * 0.4, h * 0.38, w * 0.2, h * 0.22);
    } else {
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.42, w * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c1;
      ctx.fillRect(w * 0.38, h * 0.38, w * 0.24, h * 0.08);
    }
    Draw.title(ctx, v.title, w / 2, h * 0.88, 64, '#ffffff', 'rgba(0,0,0,0.35)');
  });
}

function buildBoxView(variant) {
  const [sx, sy, sz] = variant.size;
  const tex = boxTexture(variant);
  const front = Materials.textured(`box:${variant.id}`, tex);
  const side = Materials.painted(variant.colors[0], 0.6);
  const top = Materials.painted(variant.colors[1], 0.6);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), [side, side, top, top, front, front]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const group = new THREE.Group();
  group.add(mesh);
  if (variant.hanger) {
    for (const part of hangerGeometry(variant)) {
      group.add(place(shapeMesh(part.shape, Materials.clearPlastic()), part.at));
    }
  }
  return new Map([['core', group]]);
}

function buildTinView(variant) {
  const [c1, c2] = variant.colors;
  const tex = Materials.canvasTexture(`tin:${variant.id}`, 512, 256, (ctx, w, h) => {
    ctx.fillStyle = c1;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = c2;
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      ctx.arc((i + 0.5) * (w / 12), h * 0.22, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    Draw.title(ctx, 'CANDY', w / 2, h * 0.6, 72, c2, 'rgba(0,0,0,0.25)');
  });
  const side = Materials.textured(`tin:${variant.id}`, tex, { metalness: 0.5, roughness: 0.35 });
  const lid = Materials.chrome();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(variant.r, variant.r, variant.height, 32), [side, lid, lid]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return new Map([['core', mesh]]);
}

function buildBallView(variant) {
  const g = new THREE.Group();
  const top = new THREE.Mesh(
    new THREE.SphereGeometry(variant.r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    Materials.plastic(variant.colors[0]),
  );
  const bottom = new THREE.Mesh(
    new THREE.SphereGeometry(variant.r, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    Materials.plastic(variant.colors[1], 0.75),
  );
  const seam = new THREE.Mesh(new THREE.TorusGeometry(variant.r, 0.0015, 6, 32), Materials.plastic('#ffffff'));
  seam.rotation.x = Math.PI / 2;
  for (const m of [top, bottom]) { m.castShadow = true; m.receiveShadow = true; }
  g.add(top, bottom, seam);
  return new Map([['core', g]]);
}

const FACTORIES = {
  plush: buildPlushView,
  box: buildBoxView,
  tin: buildTinView,
  ball: buildBallView,
};

export function registerPrizeView(viewKind, factory) {
  FACTORIES[viewKind] = factory;
}

/** Build part views for a runtime prize. */
export function createPrizeView(prize) {
  const factory = FACTORIES[prize.type.viewKind];
  if (!factory) throw new Error(`No view for ${prize.type.viewKind}`);
  return factory(prize.variant);
}

