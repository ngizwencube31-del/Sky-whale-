import * as THREE from 'three';
import { buildLobby } from '../render/stages.js';
import { buildCharacter } from '../render/character.js';
import * as A from '../render/anim.js';
import { fighterById } from '../data/fighters.js';
import { clamp, damp } from '../core/engine.js';
import { setHud } from '../core/ui.js';
import { disposeScene } from '../core/dispose.js';

/** Walkable 3D arcade lobby. Walk up to a cabinet and press E / Space to play. */
export class HubScene {
  constructor(app, { fighter = 'kael', onStation = null, onExit = null, spawn = null } = {}) {
    this.app = app;
    this.input = app.input;
    this.audio = app.audio;
    this.onStation = onStation;
    this.onExit = onExit;
    this.fighterId = fighter;
    this.spawn = spawn || { x: 12.5, z: 2.4 };
    this.t = 0;
    this.near = null;
    this.cooldown = 0.6;
  }

  mount(engine) {
    this.engine = engine;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog('#05060f', 20, 48);
    // The arcade lobby is lit by the neon photo studio HDR.
    this.scene.userData.env = 'neon';

    this.lobby = buildLobby();
    this.scene.add(this.lobby.group);

    this.rig = buildCharacter(fighterById(this.fighterId));
    this.scene.add(this.rig.root);
    this.player = {
      x: this.spawn.x, z: this.spawn.z, yaw: Math.PI,
      vx: 0, vz: 0, speed: 4.6, pose: A.poseIdle(0),
    };
    this.rig.root.position.set(this.player.x, 0, this.player.z);
    this.rig.facingYaw = this.player.yaw;

    // Highlight ring that snaps under the nearest station.
    this.marker = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 0.62, 40),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#22e6ff'), transparent: true, opacity: 0.85, side: THREE.DoubleSide, toneMapped: false }),
    );
    this.marker.rotation.x = -Math.PI / 2;
    this.marker.position.y = 0.03;
    this.marker.visible = false;
    this.scene.add(this.marker);

    this.camera = engine.camera;
    this.camera.position.set(this.player.x, 4.2, this.player.z + 8);
    this.camera.lookAt(this.player.x, 1.6, this.player.z - 2);

    this.audio.playMusic('menu');
    this._hud();
    setHud(`
      <div class="hud-top"><div class="hud-row" style="justify-content:center">
        <div class="badge">3D ARCADE HUB · WASD TO WALK · E TO PLAY</div>
      </div></div>
      <div class="hud-bottom">
        <div class="hintbar">
          <span class="hint"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk</span>
          <span class="hint"><kbd>E</kbd> interact</span>
          <span class="hint"><kbd>ESC</kbd> menu</span>
        </div>
        <div id="hub-status">ARCADE FLOOR</div>
      </div>
      <div id="hub-prompt" style="position:absolute;left:50%;bottom:16%;transform:translateX(-50%);padding:12px 22px;border-radius:99px;background:rgba(6,10,22,0.86);border:1px solid rgba(34,230,255,0.5);font-size:13px;letter-spacing:.14em;display:none"></div>
    `);
    this.prompt = document.getElementById('hub-prompt');
    this.status = document.getElementById('hub-status');
  }

  _hud() { /* HUD is built in mount */ }

  update(dt) {
    this.t += dt;
    this.cooldown = Math.max(0, this.cooldown - dt);
    const input = this.input;
    let mx = input.x;
    let mz = input.y;

    // Normalise diagonal so walking isn't faster on an angle.
    const len = Math.hypot(mx, mz);
    if (len > 1) { mx /= len; mz /= len; }

    const speed = this.player.speed;
    this.player.vx = damp(this.player.vx, mx * speed, 12, dt);
    this.player.vz = damp(this.player.vz, mz * speed, 12, dt);
    this.player.x = clamp(this.player.x + this.player.vx * dt, -16.5, 16.5);
    this.player.z = clamp(this.player.z + this.player.vz * dt, -15.5, 7.5);

    const moving = Math.hypot(this.player.vx, this.player.vz) > 0.4;
    if (moving) {
      const targetYaw = Math.atan2(this.player.vx, this.player.vz);
      this.player.yaw = this._lerpAngle(this.player.yaw, targetYaw, 1 - Math.exp(-10 * dt));
    }

    // Pose + transform
    const targetPose = moving ? A.poseRun(this.t * 1.15) : A.poseIdle(this.t);
    this.player.pose = A.blendPoses(this.player.pose, targetPose, 1 - Math.exp(-14 * dt));
    this.rig.facingYaw = this.player.yaw;
    A.applyPose(this.rig, this.player.pose);
    this.rig.root.position.set(this.player.x, 0, this.player.z);
    this.rig.update(dt);

    // Nearest station
    let best = null;
    let bestD = 3.0;
    for (const st of this.lobby.stations) {
      const d = Math.hypot(st.position.x - this.player.x, st.position.z - this.player.z);
      if (d < bestD) { bestD = d; best = st; }
    }
    this.near = best;
    if (best) {
      this.marker.visible = true;
      this.marker.position.set(best.position.x, 0.03, best.position.z);
      this.marker.material.color.set(best.color);
      this.prompt.style.display = 'block';
      this.prompt.innerHTML = `<kbd>E</kbd> &nbsp;${best.name || best.id.toUpperCase()}`;
      this.status.textContent = best.name || best.id.toUpperCase();
    } else {
      this.marker.visible = false;
      this.prompt.style.display = 'none';
      this.status.textContent = 'ARCADE FLOOR';
    }

    if (best && this.cooldown <= 0 && (input.wasPressed('action') || input.wasPressed('confirm') || input.wasPressed('special'))) {
      this.cooldown = 0.55;
      this.audio.sfx('confirm');
      this.onStation?.(best.id);
    }

    this.lobby.update(dt, this.t);
    this._updateCamera(dt);
  }

  _updateCamera(dt) {
    const cam = this.camera;
    const tx = this.player.x * 0.55;
    const tz = this.player.z + 7.6;
    cam.position.x = damp(cam.position.x, tx, 4, dt);
    cam.position.y = damp(cam.position.y, 4.3, 4, dt);
    cam.position.z = damp(cam.position.z, tz, 4, dt);
    cam.lookAt(this.player.x * 0.7, 1.5, this.player.z - 2.6);
  }

  _lerpAngle(a, b, t) {
    let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  }

  resize() {}

  unmount() {
    this.rig?.dispose();
    this.audio.stopMusic();
    disposeScene(this.scene);
  }
}
