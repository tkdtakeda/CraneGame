import * as THREE from 'three';
import { mergeGroupMeshes } from './meshMerge.js';
import { Materials, Draw } from './Materials.js';
import { hangerGeometry } from '../prizes/types/goods.js';
import { shapeMesh } from './shapeMesh.js';
import { buildSoftToyView } from './SoftToyView.js';

/**
 * View factories: build Three.js objects for each prize part, in the same
 * local frames used by the physics builders. Keyed by kind.viewKind so a
 * new prize kind only needs a new factory registered here.
 *
 * Each factory returns Map<partKey, THREE.Object3D>.
 */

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
      group.add(shapeMesh(part.shape, Materials.clearPlastic(), { at: part.at }));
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
  soft: buildSoftToyView,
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
  const parts = factory(prize.variant);
  // Fewer draw calls: one mesh per material in each part (eyes, beads, prints ...).
  for (const obj of parts.values()) if (obj.isGroup) mergeGroupMeshes(obj);
  return parts;
}

