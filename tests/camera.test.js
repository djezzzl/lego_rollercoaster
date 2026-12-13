import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ToyWorld } from '../src/world.js';
import { compileTrack } from '../src/physics.js';

for (const type of ['long', 'up']) {
  test(`fitting a maximum-length ${type} build keeps the track inside all clipping planes`, () => {
    const camera = new THREE.OrthographicCamera(-25, 25, 20, -20, 0.1, 400);
    const controls = {
      target: new THREE.Vector3(),
      update() { camera.lookAt(this.target); camera.updateMatrixWorld(); },
    };
    const world = {
      camera, controls,
      scene: new THREE.Scene(),
      container: { clientWidth: 1000, clientHeight: 800 },
      track: compileTrack(Array.from({ length: 80 }, () => ({ type, color: '#ef6548' }))),
    };
    world.scene.fog = new THREE.Fog('#ffffff', 100, 230);
    ToyWorld.prototype.fit.call(world);
    for (const point of world.track.samples) {
      const projected = new THREE.Vector3(point.x, point.y, point.z).project(camera);
      assert.ok(Math.abs(projected.x) <= 1, `x clipped: ${projected.x}`);
      assert.ok(Math.abs(projected.y) <= 1, `y clipped: ${projected.y}`);
      assert.ok(Math.abs(projected.z) <= 1, `depth clipped: ${projected.z}`);
    }
  });
}
