'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { energyFromCoverages, normalizeName, rankRecords } = require('../src/lib/ranking');
const {
  W0,
  DIFFS,
  LAYERS,
  buildChallenge,
  chaosBaseRate,
  chaosPhaseAt,
  layerGoal,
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

function solveDoomRun(challenge) {
  let below = W0;
  const inputs = [];
  for (let layerIndex = 0; layerIndex < 20; layerIndex++) {
    const reverse = layerIndex >= 10;
    const target = reverse ? 1.03 : 0.98;
    let selected = null;
    for (let aimMs = 0; aimMs <= 10250; aimMs++) {
      const rawWidth = layerIndex === 9
        ? W0 * mutationAt(aimMs, challenge.mutation).factor
        : widthAtPhase(layerIndex, phaseAt('doom', layerIndex, aimMs, challenge), 'doom');
      const rawRatio = rawWidth / below;
      const valid = reverse ? rawRatio >= 1.027 : rawRatio <= 1.005;
      if (!valid) continue;
      const error = Math.abs(rawRatio - target);
      if (!selected || error < selected.error) selected = { aimMs, rawWidth, rawRatio, error };
    }
    assert.ok(selected, 'doom solver should find a legal input for layer ' + (layerIndex + 1));
    let width = selected.rawWidth;
    let ratio = selected.rawRatio;
    if (!reverse) {
      if (ratio > 1 && ratio <= 1.005) {
        width = below;
        ratio = 1;
      }
      if (ratio <= 1 && ratio >= DIFFS.doom.perfect) {
        width = Math.max(width, 0.975 * below);
      }
    }
    inputs.push(selected.aimMs);
    below = width;
  }
  return inputs;
}

test('energy is the average coverage score scaled to one thousand', () => {
  assert.equal(energyFromCoverages(Array(10).fill(1)), 1000);
  assert.equal(energyFromCoverages([0.8, ...Array(9).fill(1)]), 980);
  assert.equal(energyFromCoverages(Array(20).fill(1)), 1000);
  assert.equal(energyFromCoverages([0.8, ...Array(19).fill(1)]), 990);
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
  assert.ok(mutationGaps.slice(0, -1).every(gap => gap >= 520), 'mutation jumps should leave a readable dwell window');
  assert.ok(new Set(mutationGaps).size > 6, 'mutation dwell windows should remain unpredictable');
  assert.ok(mutationAt(0, challengeA.mutation).factor >= 0.38);
});

test('red-turtle speed changes are small, smooth and faster than layer eight', () => {
  const challenge = buildChallenge('hard', seededRandom(42));
  const interval = challenge.chaos.intervals.find(item => item.targetRate !== item.fromRate);
  assert.ok(interval, 'chaos should change speed');
  const span = interval.endMs - interval.startMs;
  const eighthBaseRate = 1 / (LAYERS[7].period * DIFFS.hard.speedAt(8));
  const normalizedRateAt = within => (chaosPhaseAt(interval.startMs + within + 2, challenge.chaos)
    - chaosPhaseAt(interval.startMs + within, challenge.chaos)) / 2;
  const rateAt = within => normalizedRateAt(within) * chaosBaseRate('hard');
  const startRate = rateAt(Math.min(40, span * 0.08));
  const middleRate = rateAt(span / 2);
  const endRate = rateAt(Math.max(0, span - 42));
  const rising = interval.targetRate > interval.fromRate;
  assert.ok(rising ? startRate < middleRate && middleRate < endRate : startRate > middleRate && middleRate > endRate);
  for (const item of challenge.chaos.intervals.slice(0, -1)) {
    assert.ok(item.fromRate >= 1.00 && item.fromRate <= 1.06);
    assert.ok(item.targetRate >= 1.00 && item.targetRate <= 1.06);
    assert.ok(item.endMs - item.startMs >= 900);
  }
  assert.ok(Math.abs(chaosBaseRate('hard') / eighthBaseRate - 1) < 1e-12);
  for (const within of [0, span * 0.25, span * 0.5, span * 0.75, span - 1]) {
    const ratio = rateAt(within) / eighthBaseRate;
    assert.ok(ratio >= 1.00 && ratio <= 1.065, 'red turtle should stay within six percent of layer eight');
  }
});

test('doom extends hell to twenty layers and speeds up throughout the reversed half', () => {
  assert.equal(layerGoal('hard'), 10);
  assert.equal(layerGoal('doom'), 20);
  for (let n = 1; n <= 10; n++) assert.equal(DIFFS.doom.speedAt(n), DIFFS.hard.speedAt(n));
  for (let n = 11; n <= 20; n++) {
    assert.ok(DIFFS.doom.speedAt(n) < DIFFS.doom.speedAt(n - 1));
    assert.ok(DIFFS.doom.speedAt(n) >= 0.30);
  }
});

test('doom replay accepts a complete hourglass and enforces larger turtles after layer ten', () => {
  const challenge = buildChallenge('doom', seededRandom(17));
  const inputs = solveDoomRun(challenge);
  const replay = replayRun({ difficulty: 'doom', challenge, inputs });
  assert.equal(replay.ok, true);
  assert.equal(replay.goal, 20);
  assert.equal(replay.coverages.length, 20);
  assert.ok(replay.layers.slice(10).every((item, index) => item.rawWidth > replay.layers[9 + index].rawWidth));
  assert.ok(replay.energy > 950 && replay.energy <= 1000);

  const undersized = inputs.slice();
  undersized[10] = 0;
  const rejected = replayRun({ difficulty: 'doom', challenge, inputs: undersized });
  assert.equal(rejected.ok, false);
  assert.match(rejected.error, /没有比下面更大/);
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
