import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateProximityVolume,
  calculateStereoPan,
  sanitizeRoomCode,
  evaluateSmokeRingScore,
  updateChaiBalance,
  evaluateCarromPocket,
  isValidCharacterId,
  isValidZone,
  nextTimeOfDay,
} from './rules.js';

test('calculateProximityVolume returns 1.0 within close range', () => {
  const vol = calculateProximityVolume({ x: 0, z: 0 }, { x: 1, z: 1 });
  assert.equal(vol, 1.0);
});

test('calculateProximityVolume returns 0.0 outside maximum distance', () => {
  const vol = calculateProximityVolume({ x: 0, z: 0 }, { x: 25, z: 0 });
  assert.equal(vol, 0.0);
});

test('calculateProximityVolume attenuates smoothly between min and max', () => {
  const vol = calculateProximityVolume({ x: 0, z: 0 }, { x: 12.5, z: 0 }, 3.0, 22.0);
  assert.ok(vol > 0.45 && vol < 0.55);
});

test('calculateStereoPan computes left and right panning', () => {
  const rightPan = calculateStereoPan({ x: 0, z: 0 }, 0, { x: 5, z: 0 });
  const leftPan = calculateStereoPan({ x: 0, z: 0 }, 0, { x: -5, z: 0 });
  assert.ok(rightPan > 0.9);
  assert.ok(leftPan < -0.9);
});

test('sanitizeRoomCode formats room codes cleanly', () => {
  assert.equal(sanitizeRoomCode(' chatgaiya_5! '), 'CHATGAIYA_5');
  assert.equal(sanitizeRoomCode('   '), 'CHATGAIYA-5');
});

test('evaluateSmokeRingScore calculates points on hit', () => {
  const target = { x: 0, y: 2, z: 10, radius: 1.5 };
  const bullseye = evaluateSmokeRingScore({ x: 0, y: 2, z: 10 }, target);
  assert.equal(bullseye.hit, true);
  assert.equal(bullseye.points, 100);

  const miss = evaluateSmokeRingScore({ x: 5, y: 5, z: 10 }, target);
  assert.equal(miss.hit, false);
  assert.equal(miss.points, 0);
});

test('updateChaiBalance recovers and applies stability penalties', () => {
  const steady = updateChaiBalance(80, 0.05, false, true);
  assert.ok(steady > 80);

  const spilled = updateChaiBalance(10, 0.9, true, false);
  assert.equal(spilled, 0);
});

test('evaluateCarromPocket detects corner pockets accurately', () => {
  assert.equal(evaluateCarromPocket(18, 18, 220, 18), true);
  assert.equal(evaluateCarromPocket(110, 110, 220, 18), false);
});

test('isValidCharacterId, isValidZone, and nextTimeOfDay work cleanly', () => {
  assert.equal(isValidCharacterId('avro'), true);
  assert.equal(isValidCharacterId('tokey'), true);
  assert.equal(isValidCharacterId('random_stranger'), false);

  assert.equal(isValidZone('tong_street'), true);
  assert.equal(isValidZone('rooftop'), true);
  assert.equal(isValidZone('night_market'), true);
  assert.equal(isValidZone('riverbank'), true);
  assert.equal(isValidZone('mars'), false);

  assert.equal(nextTimeOfDay('sunset'), 'night');
  assert.equal(nextTimeOfDay('dawn'), 'sunset');
});
