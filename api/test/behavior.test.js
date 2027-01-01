'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { analyzeRun, normalizeTelemetry } = require('../src/lib/behavior');
const {
  W0,
  DIFFS,
  buildChallenge,
  phaseAt,
  widthAtPhase,
  replayRun
} = require('../src/lib/gameplay');

function layer(rawRatio, coverage, perfect = false) {
  return { rawWidth: 200 * rawRatio, rawRatio, width: 200 * coverage, coverage, perfect };
}

function syntheticLayer(trusted) {
  return [[
    [120, 0, 0.5, 0.5, 0, 0, trusted ? 1 : 0],
    [150, 1, 0.5, 0.5, 0, 0, trusted ? 1 : 0]
  ]];
}

test('a noisy human run stays on the regular leaderboard', () => {
  const replay = {
    layers: [
      layer(0.982, 0.982, true),
      layer(0.951, 0.951, true),
      layer(0.927, 0.927, false),
      layer(0.978, 0.978, true),
      layer(0.901, 0.901, false),
      layer(0.964, 0.964, true),
      layer(0.887, 0.887, false),
      layer(0.943, 0.943, true),
      layer(0.912, 0.912, false),
      layer(0.955, 0.955, true)
    ]
  };
  const telemetry = Array.from({ length: 10 }, () => [[
    [80, 0, 0.42, 0.81, 0, 1, 1],
    [220, 1, 0.48, 0.77, 0.32, 1, 1]
  ]]);
  const result = analyzeRun({ replay, telemetry });
  assert.equal(result.suspected, false);
  assert.equal(result.confidence, 'none');
});

test('a high-scoring human with natural aim variation is not isolated', () => {
  const ratios = [0.978, 0.989, 0.982, 0.997, 0.974, 0.991, 0.978, 0.994, 0.981, 0.988];
  const replay = { layers: ratios.map(value => layer(value, value, true)) };
  const result = analyzeRun({ replay, telemetry: [] });
  assert.equal(result.suspected, false);
  assert.equal(result.confidence, 'none');
});

test('ten sub-millisecond ceiling alignments are isolated', () => {
  const replay = { layers: Array.from({ length: 10 }, () => layer(1, 1, true)) };
  const result = analyzeRun({ replay, telemetry: [] });
  assert.equal(result.suspected, true);
  assert.equal(result.confidence, 'high');
  assert.ok(result.reasons.includes('全部落点均贴住极限安全边界'));
  assert.ok(result.reasons.includes('落点误差呈机械级重复'));
});

test('a machine-precise 980 run is isolated when its input is synthetic', () => {
  const replay = { layers: Array.from({ length: 10 }, () => layer(0.98, 0.98, true)) };
  const telemetry = Array.from({ length: 10 }, () => syntheticLayer(false)[0]);
  const result = analyzeRun({ replay, telemetry });
  assert.equal(result.suspected, true);
  assert.ok(result.reasons.includes('关键输入由程序合成'));
});

test('deleting or forging browser telemetry cannot hide numeric alignment', () => {
  const replay = {
    layers: [0.9802, 0.9803, 0.9801, 0.9802, 0.9799, 0.9801, 0.9802, 0.9800, 0.9801, 0.9802]
      .map(value => layer(value, value, true))
  };
  const result = analyzeRun({ replay, telemetry: [] });
  assert.equal(result.suspected, true);
  assert.ok(result.reasons.includes('落点误差呈机械级重复'));
});

test('a numeric solver targeting 980 energy is caught by server replay alone', () => {
  const difficulty = 'normal';
  const challenge = buildChallenge(difficulty);
  const target = 0.98;
  const inputs = [];
  let below = W0;
  for (let layerIndex = 0; layerIndex < 10; layerIndex++) {
    let best = null;
    for (let aimMs = 0; aimMs <= 10250; aimMs++) {
      const rawWidth = widthAtPhase(layerIndex, phaseAt(difficulty, layerIndex, aimMs, challenge));
      const rawRatio = rawWidth / below;
      const error = Math.abs(rawRatio - target);
      if (!best || error < best.error) best = { aimMs, rawWidth, rawRatio, error };
    }
    let width = best.rawWidth;
    let ratio = best.rawRatio;
    if (ratio > 1 && ratio <= 1.005) {
      width = below;
      ratio = 1;
    }
    if (ratio <= 1 && ratio >= DIFFS[difficulty].perfect) {
      width = Math.max(width, 0.975 * below);
      ratio = width / below;
    }
    inputs.push(best.aimMs);
    below = width;
  }

  const replay = replayRun({ difficulty, challenge, inputs });
  assert.equal(replay.ok, true);
  assert.ok(replay.energy >= 970);
  const result = analyzeRun({ replay, telemetry: [] });
  assert.equal(result.suspected, true);
  assert.ok(result.reasons.includes('落点误差呈机械级重复'));
});

test('telemetry is bounded before it is stored', () => {
  const longLayer = Array.from({ length: 150 }, (_, index) => [index, 0, 0.5, 0.5, 0, 0, 1]);
  const normalized = normalizeTelemetry(Array.from({ length: 25 }, () => longLayer));
  assert.equal(normalized.length, 20);
  assert.equal(normalized[0].length, 32);
});
