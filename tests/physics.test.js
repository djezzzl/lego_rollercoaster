import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as physics from '../src/physics.js';

const pieces = (...types) => types.map(type => ({ type, color: '#f2b633' }));
const run = (track, car = 'comet', launch = 1) => {
  const state = physics.createRide(track, car, launch);
  for (let i = 0; i < 18000 && state.status === 'riding'; i++) physics.stepRide(state, track, 1 / 120);
  return state;
};

test('pieces snap continuously, including rotated and elevated endpoints', () => {
  const track = physics.compileTrack(pieces('straight', 'left', 'up', 'right', 'down'));
  for (let i = 1; i < track.sections.length; i++) {
    assert.deepEqual(track.sections[i].start, track.sections[i - 1].end);
  }
  assert.ok(Math.abs(track.end.y - 1.2) < 0.0001);
  assert.ok(Math.abs(track.end.heading) < 0.0001);
  assert.ok(track.end.z < -2);
});

test('a simple track finishes and heavier vehicles have different handling', () => {
  const track = physics.compileTrack(pieces('straight', 'straight', 'straight'));
  const comet = run(track);
  const truck = run(track, 'rover');
  assert.equal(comet.status, 'finished');
  assert.equal(truck.status, 'finished');
  assert.notEqual(comet.time, truck.time);
});

test('climbing slows a car and descending speeds it up', () => {
  const flat = physics.createRide(physics.compileTrack(pieces('straight', 'straight')), 'comet', 1);
  const uphillTrack = physics.compileTrack(pieces('up', 'straight'));
  const uphill = physics.createRide(uphillTrack, 'comet', 1);
  const downhillTrack = physics.compileTrack(pieces('down', 'straight'));
  const downhill = physics.createRide(downhillTrack, 'comet', 1);
  const flatTrack = physics.compileTrack(pieces('straight', 'straight'));
  for (let i = 0; i < 30; i++) {
    physics.stepRide(flat, flatTrack, 1 / 120);
    physics.stepRide(uphill, uphillTrack, 1 / 120);
    physics.stepRide(downhill, downhillTrack, 1 / 120);
  }
  assert.ok(uphill.speed < flat.speed);
  assert.ok(downhill.speed > flat.speed);
});

test('a gap is real flight and an impossible jump crashes', () => {
  const track = physics.compileTrack(pieces('straight', 'gap', 'gap', 'gap', 'straight'));
  const state = run(track, 'rover', 0.7);
  assert.equal(state.status, 'crashed');
  assert.ok(state.airTime > 0);
});

test('the first-flight starter can land its jump and reach the finish', () => {
  const track = physics.compileTrack(physics.PRESETS.flight.pieces);
  const state = run(track);
  assert.equal(state.status, 'finished', state.reason);
  assert.ok(state.jumps >= 1);
  assert.ok(state.airTime > 0.1);
});

test('all starter tracks are finishable with the default car', () => {
  for (const preset of Object.values(physics.PRESETS)) {
    if (preset.pieces.length) assert.equal(run(physics.compileTrack(preset.pieces)).status, 'finished', preset.name);
  }
});

test('saved builds reject invalid types, colors, cars, and oversized tracks', () => {
  assert.equal(physics.validSave({ pieces: pieces('unknown'), car: 'comet' }), false);
  assert.equal(physics.validSave({ pieces: [{ type: 'straight', color: 'url(evil)' }], car: 'comet' }), false);
  assert.equal(physics.validSave({ pieces: pieces('straight'), car: 'unknown' }), false);
  assert.equal(physics.validSave({ pieces: Array(81).fill(pieces('straight')[0]), car: 'comet' }), false);
  assert.equal(physics.validSave({ pieces: pieces('up', 'gap'), car: 'comet' }), true);
  assert.equal(physics.validSave(null), false);
});
