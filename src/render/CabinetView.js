import * as THREE from 'three';
import { CABINET, CRANE } from '../config/machine.js';
import { computeFloorTiles } from '../machine/CabinetPhysics.js';
import { Materials, Draw } from './Materials.js';

/**
 * Visual cabinet: floor, glass, frame, chute guards, bridge bars, gantry
 * rails and lighting decoration. Rebuilt whenever the stage layout changes.
 */
export class CabinetView {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'cabinet';
    scene.add(this.group);
  }

  build(layout) {
    this.clear();
    const g = this.group;
    const hw = CABINET.width / 2, hd = CABINET.depth / 2, wt = CABINET.wallThickness;
    const H = CABINET.height;

    // Prize floor (felt) with holes.
    const felt = Materials.painted('#dfe7f1', 0.95);
    for (const t of computeFloorTiles(layout.dropZones)) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(t.x1 - t.x0, 0.02, t.z1 - t.z0), felt);
      m.position.set((t.x0 + t.x1) / 2, -0.01, (t.z0 + t.z1) / 2);
      m.receiveShadow = true;
      g.add(m);
    }

    // Chute / pit: dark interior with a hazard-yellow rim around each hole.
    const pit = new THREE.Mesh(new THREE.BoxGeometry(CABINET.width, 0.02, CABINET.depth), Materials.painted('#1d2736', 0.9));
    pit.position.y = -CABINET.pitDepth - 0.01;
    pit.receiveShadow = true;
    g.add(pit);
    const rim = Materials.painted('#e8a33d', 0.5);
    for (const h of layout.dropZones) {
      const w = h.x1 - h.x0, d = h.z1 - h.z0, t = 0.006;
      for (const [sx, sz, px, pz] of [
        [w, t, (h.x0 + h.x1) / 2, h.z0], [w, t, (h.x0 + h.x1) / 2, h.z1],
        [t, d, h.x0, (h.z0 + h.z1) / 2], [t, d, h.x1, (h.z0 + h.z1) / 2],
      ]) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.003, sz), rim);
        m.position.set(px, 0.0015, pz);
        g.add(m);
      }
      const liner = new THREE.Mesh(
        new THREE.BoxGeometry(w, CABINET.pitDepth, d),
        new THREE.MeshStandardMaterial({ color: '#27364a', side: THREE.BackSide, roughness: 0.9 }),
      );
      liner.position.set((h.x0 + h.x1) / 2, -CABINET.pitDepth / 2, (h.z0 + h.z1) / 2);
      liner.receiveShadow = true;
      g.add(liner);
    }

    // Acrylic guards.
    for (const gd of layout.guards || []) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(gd.x1 - gd.x0, gd.h, gd.z1 - gd.z0), Materials.acrylic());
      m.position.set((gd.x0 + gd.x1) / 2, gd.h / 2, (gd.z0 + gd.z1) / 2);
      m.renderOrder = 2;
      g.add(m);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(gd.x1 - gd.x0 + 0.002, 0.004, gd.z1 - gd.z0 + 0.002), Materials.plastic('#9cc3ea'));
      edge.position.set((gd.x0 + gd.x1) / 2, gd.h, (gd.z0 + gd.z1) / 2);
      g.add(edge);
    }

    // Bridge bars with end supports.
    for (const b of layout.bars || []) {
      const len = b.z1 - b.z0;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(b.r, b.r, len, 20), Materials.chrome());
      bar.rotation.x = Math.PI / 2;
      bar.position.set(b.x, b.y, (b.z0 + b.z1) / 2);
      bar.castShadow = true;
      bar.receiveShadow = true;
      g.add(bar);
      for (const z of [b.z0 + 0.015, b.z1 - 0.015]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.02, b.y, 0.02), Materials.darkMetal());
        post.position.set(b.x, b.y / 2 - b.r, z);
        post.castShadow = true;
        g.add(post);
      }
    }

    // Back panel artwork (calm blue gradient + soft bubbles).
    const backTex = Materials.canvasTexture('backpanel', 1024, 1024, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#3d6fa3');
      grad.addColorStop(1, '#a9c7e6');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = '#ffffff';
      const pts = [[0.15, 0.2, 90], [0.75, 0.15, 120], [0.5, 0.45, 70], [0.25, 0.65, 110], [0.85, 0.6, 80]];
      for (const [x, y, r] of pts) { ctx.beginPath(); ctx.arc(x * w, y * h, r, 0, Math.PI * 2); ctx.fill(); }
      ctx.globalAlpha = 1;
      Draw.title(ctx, 'PRIZE CATCHER', w / 2, h * 0.16, 84, '#ffffff', 'rgba(20,40,70,0.35)');
    });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(CABINET.width, H + 0.05), Materials.textured('backpanel', backTex, { roughness: 0.8 }));
    back.position.set(0, H / 2 - 0.02, -hd - wt);
    back.receiveShadow = true;
    g.add(back);

    // Glass: left, right, front.
    const glass = Materials.glass();
    const side = new THREE.PlaneGeometry(CABINET.depth, H);
    for (const sx of [-1, 1]) {
      const m = new THREE.Mesh(side, glass);
      m.rotation.y = Math.PI / 2;
      m.position.set(sx * (hw + wt / 2), H / 2, 0);
      m.renderOrder = 3;
      g.add(m);
    }
    const front = new THREE.Mesh(new THREE.PlaneGeometry(CABINET.width, H), glass);
    front.position.set(0, H / 2, hd + wt / 2);
    front.renderOrder = 3;
    g.add(front);

    this.buildFrame(hw, hd, H, wt);
    this.buildGantryRails(hw, hd);
  }

  buildFrame(hw, hd, H, wt) {
    const g = this.group;
    const frame = Materials.painted('#284b73', 0.4);
    const post = new THREE.BoxGeometry(0.035, H + CABINET.pitDepth + 0.2, 0.035);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const m = new THREE.Mesh(post, frame);
      m.position.set(sx * (hw + wt), (H - CABINET.pitDepth - 0.2) / 2 + 0.1, sz * (hd + wt));
      m.castShadow = true;
      g.add(m);
    }
    // Top canopy with a light strip.
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(CABINET.width + 0.12, 0.08, CABINET.depth + 0.12), frame);
    canopy.position.set(0, H + 0.04, 0);
    g.add(canopy);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(CABINET.width - 0.04, 0.006, 0.02), Materials.emissive('#fff6e0', 2));
    strip.position.set(0, H - 0.004, hd - 0.03);
    g.add(strip);
    // Lower cabinet body below the floor (front panel).
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(CABINET.width + 0.07, 0.3, CABINET.depth + 0.07),
      Materials.painted('#2f5d8c', 0.45),
    );
    base.position.set(0, -CABINET.pitDepth - 0.17, 0);
    g.add(base);
    // Lower front glass (shows the pit).
    const lowGlass = new THREE.Mesh(new THREE.PlaneGeometry(CABINET.width, CABINET.pitDepth), Materials.glass());
    lowGlass.position.set(0, -CABINET.pitDepth / 2, hd + wt / 2);
    g.add(lowGlass);
  }

  buildGantryRails(hw, hd) {
    const g = this.group;
    const railY = CRANE.winchTopY + 0.05;
    const rail = new THREE.BoxGeometry(CABINET.width, 0.015, 0.02);
    for (const sz of [-1, 1]) {
      const m = new THREE.Mesh(rail, Materials.darkMetal());
      m.position.set(0, railY, sz * (hd - 0.015));
      g.add(m);
    }
  }

  clear() {
    for (const child of [...this.group.children]) {
      this.group.remove(child);
      child.geometry?.dispose();
    }
  }
}
