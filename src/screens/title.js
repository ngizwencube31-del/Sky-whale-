import * as THREE from 'three';
import { addLighting, glowMat } from '../core/engine.js';
import { buildWhale, makeParticles } from '../render/stages.js';
import { buildCharacter } from '../render/character.js';
import * as A from '../render/anim.js';
import { FIGHTERS } from '../data/fighters.js';
import { disposeScene } from '../core/dispose.js';

/** Living title backdrop: the whale mascot, three silhouetted fighters, embers. */
export class TitleScene {
  constructor(app) { this.app = app; }

  mount(engine) {
    this.engine = engine;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog('#05060f', 18, 46);
    this.t = 0;

    addLighting(this.scene, {
      hemi: ['#1b3a6b', '#05060f'],
      hemiIntensity: 0.7,
      sun: '#cfe6ff',
      sunIntensity: 1.1,
      sunPos: [4, 10, 6],
      rim: '#ff2e93',
      rimIntensity: 1.8,
    });

    const whale = buildWhale();
    whale.position.set(0, 3.4, -2);
    whale.scale.setScalar(1.35);
    whale.rotation.y = -0.5;
    this.scene.add(whale);
    this.whale = whale;

    const halo = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.03, 6, 90), glowMat('#22e6ff', 1.2));
    halo.rotation.x = Math.PI / 2.2;
    halo.position.set(0, 3.4, -2);
    this.scene.add(halo);
    this.halo = halo;

    const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 48), new THREE.MeshStandardMaterial({ color: '#080c18', roughness: 0.4, metalness: 0.6 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const rim = new THREE.Mesh(new THREE.RingGeometry(3.4, 3.5, 80), glowMat('#ff2e93', 1.1));
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.02;
    this.scene.add(rim);

    // Three fighters posed like a poster.
    this.fighters = [];
    const picks = [FIGHTERS[0], FIGHTERS[2], FIGHTERS[5]];
    picks.forEach((def, i) => {
      const rig = buildCharacter(def);
      rig.root.position.set((i - 1) * 2.5, 0, 3.6);
      rig.root.rotation.y = Math.PI + (i - 1) * 0.22;
      this.scene.add(rig.root);
      this.fighters.push({ rig, def, t: i * 1.7 });
    });

    this.embers = makeParticles({ count: 160, area: [22, 8, 16], size: 0.055, color: '#7fd6ff', vy: 0.6, opacity: 0.7, mode: 'glow' });
    this.scene.add(this.embers.object);

    this.camera = engine.camera;
    this.camera.position.set(0, 4.4, 11.5);
    this.camera.lookAt(0, 2.6, 0);
    this.audio = this.app.audio;
    this.audio.playMusic('menu');
  }

  update(dt) {
    this.t += dt;
    const t = this.t;
    this.whale.position.y = 3.4 + Math.sin(t * 0.6) * 0.18;
    this.whale.rotation.y = -0.5 + Math.sin(t * 0.22) * 0.35;
    this.halo.rotation.z += dt * 0.15;
    this.embers.update(dt, t);

    this.fighters.forEach((f, i) => {
      f.t += dt;
      const pose = A.blendPoses(A.poseIdle(f.t, i), A.poseTaunt(f.t), i === 1 ? 0.15 : 0);
      f.rig.facingYaw = Math.PI + (i - 1) * 0.22;
      A.applyPose(f.rig, pose);
      f.rig.update(dt);
    });

    // Gentle camera drift so the menu feels alive without stealing focus.
    const cam = this.camera;
    cam.position.x = Math.sin(t * 0.18) * 0.9;
    cam.position.y = 4.4 + Math.sin(t * 0.3) * 0.12;
    cam.position.z = 11.5 + Math.cos(t * 0.22) * 0.3;
    cam.lookAt(0, 2.7, 0);
  }

  unmount() {
    this.fighters.forEach((f) => f.rig.dispose());
    this.audio?.stopMusic?.();
    disposeScene(this.scene);
  }
}
