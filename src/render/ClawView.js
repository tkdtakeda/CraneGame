import * as THREE from 'three';
import { CABINET, CRANE } from '../config/machine.js';
import { Materials } from './Materials.js';

/**
 * Visual claw: gantry bridge + carriage, rope, head and arm segments.
 * Mirrors a ClawRig; call bind(rig) after the rig is (re)built.
 */
export class ClawView {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'claw';
    scene.add(this.group);
    this.rig = null;
    this.head = null;
    this.arms = [];

    // Gantry bridge spanning front-back, moving along X.
    const railY = CRANE.winchTopY + 0.05;
    this.bridge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, CABINET.depth - 0.02), Materials.darkMetal());
    this.bridge.position.y = railY - 0.015;
    this.scene.add(this.bridge);
    this.carriage = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.07), Materials.painted('#e8a33d', 0.4));
    this.carriage.castShadow = true;
    this.scene.add(this.carriage);

    const ropeGeo = new THREE.BufferGeometry();
    ropeGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3));
    this.rope = new THREE.Line(ropeGeo, new THREE.LineBasicMaterial({ color: '#333a44' }));
    this.scene.add(this.rope);
  }

  bind(rig) {
    for (const child of [...this.group.children]) this.group.remove(child);
    this.rig = rig;
    const t = rig.type;

    // Head: chrome hub with a coloured cap.
    this.head = new THREE.Group();
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(t.head.radius, t.head.radius * 0.9, t.head.halfHeight * 2, 32), Materials.chrome());
    hub.castShadow = true;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(t.head.radius * 0.55, t.head.radius, 0.02, 32), Materials.painted('#2f5d8c', 0.35));
    cap.position.y = t.head.halfHeight + 0.01;
    cap.castShadow = true;
    this.head.add(hub, cap);
    this.group.add(this.head);

    this.arms = rig.arms.map((arm) => {
      const g = new THREE.Group();
      for (const seg of arm.segments) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(seg.len + 0.004, t.armThickness, t.armHalfWidth * 2), Materials.chrome());
        m.position.set(seg.center.x, seg.center.y, seg.center.z);
        m.quaternion.set(seg.rot.x, seg.rot.y, seg.rot.z, seg.rot.w);
        m.castShadow = true;
        g.add(m);
      }
      // Rubber toe caps.
      const last = arm.segments[arm.segments.length - 1];
      const tip = new THREE.Mesh(new THREE.BoxGeometry(last.len * 0.6, t.armThickness * 1.3, t.armHalfWidth * 2.1), Materials.painted('#2b2f36', 0.9));
      tip.position.set(last.center.x, last.center.y, last.center.z);
      tip.quaternion.set(last.rot.x, last.rot.y, last.rot.z, last.rot.w);
      g.add(tip);
      this.group.add(g);
      return { g, body: arm.body };
    });
  }

  sync() {
    if (!this.rig) return;
    const h = this.rig.head.translation();
    this.head.position.set(h.x, h.y, h.z);
    for (const a of this.arms) {
      const p = a.body.translation();
      const q = a.body.rotation();
      a.g.position.set(p.x, p.y, p.z);
      a.g.quaternion.set(q.x, q.y, q.z, q.w);
    }
    const w = this.rig.winchPos;
    this.bridge.position.x = w.x;
    this.carriage.position.set(w.x, CRANE.winchTopY + 0.03, w.z);
    const pos = this.rope.geometry.attributes.position;
    pos.setXYZ(0, w.x, CRANE.winchTopY + 0.02, w.z);
    pos.setXYZ(1, h.x, h.y + this.rig.type.head.halfHeight + 0.02, h.z);
    pos.needsUpdate = true;
  }
}
