'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { energyFromCoverages, validateSubmission, rankRecords } = require('../src/lib/ranking');

test('energy is the sum of ten coverage percentages', () => {
  assert.equal(energyFromCoverages(Array(10).fill(1)), 1000);
  assert.equal(energyFromCoverages([0.8, ...Array(9).fill(1)]), 980);
});

test('submission calculates energy on the server', () => {
  const result = validateSubmission({
    difficulty: 'hard',
    name: '  龟王  ',
    coverages: [1, 1, 1, 1, 0.8, 1, 1, 1, 1, 1],
    perfects: 9,
    runMs: 65432,
    char: 'duck',
    theme: 'night'
  });
  assert.equal(result.name, '龟王');
  assert.equal(result.energy, 980);
});

test('leaderboard ranks by energy, then completion time', () => {
  const ranked = rankRecords([
    { id: 'a', energy: 980, runMs: 50000, createdAt: '2026-01-01' },
    { id: 'b', energy: 990, runMs: 80000, createdAt: '2026-01-01' },
    { id: 'c', energy: 980, runMs: 45000, createdAt: '2026-01-02' }
  ]);
  assert.deepEqual(ranked.map(record => record.id), ['b', 'c', 'a']);
  assert.deepEqual(ranked.map(record => record.rank), [1, 2, 3]);
});

test('invalid coverage payloads are rejected', () => {
  assert.throws(() => validateSubmission({
    difficulty: 'hard',
    name: '测试',
    coverages: Array(9).fill(1),
    perfects: 9,
    runMs: 1000
  }), /覆盖率数据不完整/);
});
