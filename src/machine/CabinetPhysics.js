import { CABINET, GROUP, MATERIAL, groups } from '../config/machine.js';
import { inRect, quatFromEuler } from '../core/MathUtil.js';

const STATIC_GROUPS = groups(GROUP.STATIC, GROUP.PRIZE | GROUP.CLAW);

/**
 * Computes floor tiles (the cabinet floor minus the drop holes).
 * Pure function so the view layer can reuse it.
 * @returns {{x0:number,x1:number,z0:number,z1:number}[]}
 */
export function computeFloorTiles(holes) {
  const hw = CABINET.width / 2;
  const hd = CABINET.depth / 2;
  const xs = new Set([-hw, hw]);
  const zs = new Set([-hd, hd]);
  for (const h of holes) {
    xs.add(h.x0); xs.add(h.x1);
    zs.add(h.z0); zs.add(h.z1);
  }
  const X = [...xs].sort((a, b) => a - b);
  const Z = [...zs].sort((a, b) => a - b);
  const tiles = [];
  for (let j = 0; j < Z.length - 1; j++) {
    let run = null;
    for (let i = 0; i < X.length - 1; i++) {
      const cx = (X[i] + X[i + 1]) / 2;
      const cz = (Z[j] + Z[j + 1]) / 2;
      const isHole = holes.some((h) => inRect(h, cx, cz));
      if (!isHole) {
        if (run) run.x1 = X[i + 1];
        else run = { x0: X[i], x1: X[i + 1], z0: Z[j], z1: Z[j + 1] };
      } else if (run) {
        tiles.push(run);
        run = null;
      }
    }
    if (run) tiles.push(run);
  }
  return tiles;
}

/**
 * Static colliders of the cabinet: floor, walls, pit, chute guards and
 * optional bridge bars. Built from a stage layout description so new
 * machine layouts need only data, not code (Open/Closed).
 */
export class CabinetPhysics {
  /**
   * @param {import('../physics/PhysicsWorld.js').PhysicsWorld} physics
   * @param {object} layout stage layout (see stagePresets.js)
   */
  constructor(physics, layout) {
    this.physics = physics;
    this.layout = layout;
    this.body = null;
    this.build();
  }

  build() {
    const { R } = this.physics;
    this.body = this.physics.createBody(R.RigidBodyDesc.fixed());
    const t = 0.02; // floor slab thickness

    // Floor with holes for drop zones.
    for (const tile of computeFloorTiles(this.layout.dropZones)) {
      this.box((tile.x1 - tile.x0) / 2, t / 2, (tile.z1 - tile.z0) / 2,
        (tile.x0 + tile.x1) / 2, -t / 2, (tile.z0 + tile.z1) / 2, MATERIAL.floor);
    }

    // Pit floor that catches everything that drops through.
    const hw = CABINET.width / 2, hd = CABINET.depth / 2, wt = CABINET.wallThickness;
    this.box(hw, t / 2, hd, 0, -CABINET.pitDepth - t / 2, 0, MATERIAL.floor);

    // Outer walls (glass + back panel), running from the pit to the top.
    const wallH = (CABINET.height + CABINET.pitDepth) / 2;
    const wallY = wallH - CABINET.pitDepth;
    this.box(wt / 2, wallH, hd + wt, -hw - wt / 2, wallY, 0, MATERIAL.acrylic);
    this.box(wt / 2, wallH, hd + wt, hw + wt / 2, wallY, 0, MATERIAL.acrylic);
    this.box(hw, wallH, wt / 2, 0, wallY, -hd - wt / 2, MATERIAL.acrylic);
    this.box(hw, wallH, wt / 2, 0, wallY, hd + wt / 2, MATERIAL.acrylic);

    // Hole liners: thin vertical walls so prizes drop straight down the chute.
    for (const h of this.layout.dropZones) this.lineHole(h);

    // Acrylic guards around chutes.
    for (const g of this.layout.guards || []) {
      this.box((g.x1 - g.x0) / 2, g.h / 2, (g.z1 - g.z0) / 2,
        (g.x0 + g.x1) / 2, g.h / 2, (g.z0 + g.z1) / 2, MATERIAL.acrylic);
    }

    // Bridge bars (cylinders lying along the Z axis).
    for (const b of this.layout.bars || []) {
      const len = b.z1 - b.z0;
      const desc = R.ColliderDesc.cylinder(len / 2, b.r)
        .setTranslation(b.x, b.y, (b.z0 + b.z1) / 2)
        .setRotation(quatFromEuler(Math.PI / 2, 0, 0))
        .setFriction(MATERIAL.steelBar.friction)
        .setRestitution(MATERIAL.steelBar.restitution)
        .setCollisionGroups(STATIC_GROUPS);
      this.physics.createCollider(desc, this.body);
    }
  }

  /** Vertical liner walls on hole edges that are not cabinet walls. */
  lineHole(h) {
    const hw = CABINET.width / 2, hd = CABINET.depth / 2;
    const th = 0.004;
    const depth = CABINET.pitDepth * 0.6;
    const y = -depth / 2;
    const eps = 1e-4;
    if (h.x0 > -hw + eps) this.box(th / 2, depth / 2, (h.z1 - h.z0) / 2, h.x0 - th / 2, y, (h.z0 + h.z1) / 2, MATERIAL.acrylic);
    if (h.x1 < hw - eps) this.box(th / 2, depth / 2, (h.z1 - h.z0) / 2, h.x1 + th / 2, y, (h.z0 + h.z1) / 2, MATERIAL.acrylic);
    if (h.z0 > -hd + eps) this.box((h.x1 - h.x0) / 2, depth / 2, th / 2, (h.x0 + h.x1) / 2, y, h.z0 - th / 2, MATERIAL.acrylic);
    if (h.z1 < hd - eps) this.box((h.x1 - h.x0) / 2, depth / 2, th / 2, (h.x0 + h.x1) / 2, y, h.z1 + th / 2, MATERIAL.acrylic);
  }

  box(hx, hy, hz, x, y, z, mat) {
    const { R } = this.physics;
    const desc = R.ColliderDesc.cuboid(hx, hy, hz)
      .setTranslation(x, y, z)
      .setFriction(mat.friction)
      .setRestitution(mat.restitution)
      .setCollisionGroups(STATIC_GROUPS);
    return this.physics.createCollider(desc, this.body);
  }

  /** Is the XZ point above a drop zone? */
  isOverDropZone(x, z) {
    return this.layout.dropZones.some((h) => inRect(h, x, z));
  }

  destroy() {
    this.physics.removeBody(this.body);
    this.body = null;
  }
}
