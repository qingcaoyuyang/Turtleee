'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { energyFromCoverages, normalizeName, rankRecords } = require('../src/lib/ranking');
const {
  W0,
  DIFFS,
  buildChallenge,
  phaseAt,
  mutationAt,
  widthAtPhase,
  replayRun
} = require('../src/lib/gameplay');

function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6D2B79F5) >>> 0;
    let mixed = value;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function solveEasyRun(challenge) {
  let below = W0;
  const inputs = [];
  for (let layer = 0; layer < 10; layer++) {
    let selected = null;
    for (let aimMs = 220; aimMs <= 10250; aimMs++) {
      let width = widthAtPhase(layer, phaseAt('easy', layer, aimMs, challenge));
      let ratio = width / below;
      if (ratio > 1 && ratio <= 1.005) {
        width = below;
        ratio = 1;
      }
      if (ratio <= 1 && ratio >= DIFFS.easy.perfect) {
        width = Math.max(width, 0.975 * below);
        ratio = width / below;
      }
      if (ratio <= 1.005) {
        selected = { aimMs, width };
        break;
      }
    }
    assert.ok(selected, 'solver should find a reachable input');
    inputs.push(selected.aimMs);
    below = selected.width;
  }
  return inputs;
}

test('energy is the sum of ten coverage percentages', () => {
  assert.equal(energyFromCoverages(Array(10).fill(1)), 1000);
  assert.equal(energyFromCoverages([0.8, ...Array(9).fill(1)]), 980);
});

test('names are trimmed and limited to twelve characters', () => {
  assert.equal(normalizeName('  龟王  '), '龟王');
  assert.equal(Array.from(normalizeName('123456789012345')).length, 12);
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

test('server-generated challenge is reproducible and supports hard-mode randomness', () => {
  const challengeA = buildChallenge('hard', seededRandom(42));
  const challengeB = buildChallenge('hard', seededRandom(42));
  assert.deepEqual(challengeA, challengeB);
  assert.ok(challengeA.chaos.intervals.length > 10);
  assert.ok(challengeA.mutation.steps.length > 10);
  const mutationGaps = challengeA.mutation.steps.map((step, index, steps) =>
    step.untilMs - (index ? steps[index - 1].untilMs : 0));
  assert.ok(mutationGaps.every(gap => gap >= 520), 'mutation jumps should leave a readable dwell window');
  assert.ok(new Set(mutationGaps).size > 6, 'mutation dwell windows should remain unpredictable');
  assert.ok(mutationAt(0, challengeA.mutation).factor >= 0.38);
});

test('server replay derives coverage and energy from operation timing', () => {
  const challenge = buildChallenge('easy', seededRandom(1));
  const inputs = solveEasyRun(challenge);
  const result = replayRun({ difficulty: 'easy', challenge, inputs, coverages: Array(10).fill(1) });
  assert.equal(result.ok, true);
  assert.ok(result.energy > 900);
  assert.notDeepEqual(result.coverages, Array(10).fill(1));
});

test('server replay rejects an invalid landing instead of accepting a forged clear', () => {
  const challenge = buildChallenge('easy', seededRandom(1));
  const result = replayRun({
    difficulty: 'easy',
    challenge,
    inputs: Array(10).fill(1000),
    energy: 1000,
    perfects: 10
  });
  assert.equal(result.ok, false);
  assert.match(result.error, /未站稳/);
});

test('incomplete operation records are rejected', () => {
  const result = replayRun({
    difficulty: 'normal',
    challenge: buildChallenge('normal', seededRandom(3)),
    inputs: Array(9).fill(1000)
  });
  assert.equal(result.ok, false);
  assert.match(result.error, /操作记录无效/);
});
