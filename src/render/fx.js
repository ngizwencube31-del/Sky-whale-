import * as THREE from 'three';

/** Pooled impact effects: sparks, shards, shock rings, floating damage text. */
export class FX {
  constructor(scene, { max = 64 } = {}) {
    this.scene = scene;
    this.items = [];
    this.pool = [];
    const geo = new THREE.IcosahedronGeometry(0.08, 0);
    const ringGeo = new THREE.RingGeometry(0.25, 0.34, 24);
    for (let i = 0; i < max; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 1, toneMapped: false });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      scene.add(mesh);
      this.pool.push({ mesh, mat, active: false, vel: new THREE.Vector3(), life: 0, maxLife: 0.4, spin: 0 });
    }
    this.rings = [];
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, side: THREE.DoubleSide, toneMapped: false, depthWrite: false });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      mesh.rotation.x = -Math.PI / 2;
      scene.add(mesh);
      this.rings.push({ mesh, mat, active: false, life: 0, maxLife: 0.35, scale: 1 });
    }
  }

  _get() {
    return this.pool.find((p) => !p.active) || this.pool[0];
  }

  burst(pos, color = '#ffd166', { count = 10, power = 5, size = 1, life = 0.45 } = {}) {
    for (let i = 0; i < count; i++) {
      const p = this._get();
      p.active = true;
      p.mesh.visible = true;
      p.mesh.position.copy(pos);
      p.mesh.position.x += (Math.random() - 0.5) * 0.2;
      p.mesh.position.y += (Math.random() - 0.5) * 0.2;
      p.mesh.scale.setScalar(size * (0.5 + Math.random()));
      p.mat.color.set(color);
      p.mat.opacity = 1;
      p.vel.set((Math.random() - 0.5) * power, Math.random() * power * 0.75, (Math.random() - 0.5) * power * 0.6);
      p.life = p.maxLife = life * (0.6 + Math.random() * 0.7);
      p.spin = (Math.random() - 0.5) * 12;
    }
  }

  shock(pos, color = '#ffffff', { scale = 1, life = 0.32 } = {}) {
    const r = this.rings.find((x) => !x.active) || this.rings[0];
    r.active = true;
    r.mesh.visible = true;
    r.mesh.position.copy(pos);
    r.mesh.scale.setScalar(0.3 * scale);
    r.mat.color.set(color);
    r.mat.opacity = 0.9;
    r.life = r.maxLife = life;
    r.scale = scale;
  }

  update(dt) {
    for (const p of this.pool) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vel.y -= 14 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.spin * dt;
      p.mesh.rotation.y += p.spin * dt * 0.7;
      p.mat.opacity = Math.max(0, p.life / p.maxLife);
      p.mat.transparent = true;
    }
    for (const r of this.rings) {
      if (!r.active) continue;
      r.life -= dt;
      if (r.life <= 0) { r.active = false; r.mesh.visible = false; continue; }
      const k = 1 - r.life / r.maxLife;
      r.mesh.scale.setScalar((0.3 + k * 2.2) * r.scale);
      r.mat.opacity = 0.9 * (1 - k);
    }
  }

  dispose() {
    for (const p of this.pool) { this.scene.remove(p.mesh); p.mat.dispose(); }
    for (const r of this.rings) { this.scene.remove(r.mesh); r.mat.dispose(); }
  }
}
