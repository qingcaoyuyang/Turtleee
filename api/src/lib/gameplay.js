'use strict';

const W0 = 220;
const NORMAL_LAYERS = 10;
const DOOM_LAYERS = 20;
const DOOM_TURN_LAYER = 10;
const MAX_LAYER = DOOM_LAYERS;
const MIN_FRAC = 0.24;
const MAX_MUL = 1.06;
const DOOM_MAX_MUL = 1.50;
const OVER_TOL = 1.005;
const REVERSE_MIN = 1.03;
const REVERSE_TOL = 0.003;
const REVERSE_PERFECT = 1.05;
const MAX_AIM_MS = 10250;
const CHAOS_LAMBDA = 0.018;
const MUTATION_SIZES = [0.38, 0.54, 0.72, 0.90, 1.02];
const CHAOS_RATES = [1.00, 1.02, 1.04, 1.06];
const CHAOS_START_RATE = 1.02;
const LAYERS = [
  { period: 2300, mode: 'linear' },
  { period: 2000, mode: 'linear' },
  { period: 1750, mode: 'linear' },
  { period: 1520, mode: 'linear' },
  { period: 1320, mode: 'linear' },
  { period: 1140, mode: 'linear' },
  { period: 980, mode: 'linear' },
  { period: 840, mode: 'linear' },
  { period: 700, mode: 'linear' },
  { period: 560, mode: 'pulse' }
];
const hardSpeedAt = n => n < 5 ? 1.00 : Math.max(0.42, 0.92 - (n - 5) * 0.10);
const DIFFS = {
  easy: { perfect: 0.940, speedAt: () => 1.00 },
  normal: { perfect: 0.950, speedAt: n => n < 7 ? 1.00 : Math.max(0.50, 1.00 - (n - 6) * 0.125) },
  hard: { perfect: 0.965, speedAt: hardSpeedAt },
  doom: {
    perfect: 0.965,
    speedAt: n => n <= NORMAL_LAYERS
      ? hardSpeedAt(n)
      : Math.max(0.30, 0.42 - (n - NORMAL_LAYERS) * 0.012)
  }
};

function clamp(value, lo, hi) {
  return Math.min(hi, Math.max(lo, value));
}

function frac(value) {
  return value - Math.floor(value);
}

function roundRate(value) {
  return Math.round(value * 1e6) / 1e6;
}

function shapeS(mode, p) {
  if (mode === 'linear') return p < 0.5 ? p * 2 : (1 - p) * 2;
  const s = 0.5 - 0.5 * Math.cos(2 * Math.PI * p);
  return Math.pow(s, 1.7);
}

function layerGoal(difficulty) {
  return difficulty === 'doom' ? DOOM_LAYERS : NORMAL_LAYERS;
}

function usesChaos(difficulty, layer) {
  return (difficulty === 'hard' || difficulty === 'doom') && layer === NORMAL_LAYERS - 2;
}

function usesMutation(difficulty, layer) {
  return (difficulty === 'hard' || difficulty === 'doom') && layer === NORMAL_LAYERS - 1;
}

function isDoomReverse(difficulty, layer) {
  return difficulty === 'doom' && layer >= DOOM_TURN_LAYER;
}

function widthAtPhase(layer, phase, difficulty = 'easy') {
  const cfg = LAYERS[Math.min(layer, LAYERS.length - 1)];
  const lo = W0 * MIN_FRAC;
  const hi = W0 * (isDoomReverse(difficulty, layer) ? DOOM_MAX_MUL : (layer === 0 ? 1 : MAX_MUL));
  return lo + (hi - lo) * shapeS(cfg.mode, frac(phase));
}

function buildChaos(random) {
  const intervals = [];
  let startMs = 0;
  let fromRate = CHAOS_START_RATE;
  for (let index = 0; index < 100 && startMs < 13000; index++) {
    const choices = CHAOS_RATES.filter(rate => Math.abs(rate - fromRate) >= 0.015);
    let targetRate = choices[Math.floor(random() * choices.length)];
    const durationMs = 900 + random() * 700;
    const endMs = Math.min(13000, Math.round(startMs + durationMs));
    intervals.push({
      startMs,
      endMs,
      fromRate: roundRate(fromRate),
      targetRate: roundRate(targetRate),
      durationMs: endMs - startMs,
      shape: 'smooth'
    });
    if (endMs >= 13000) break;
    startMs = endMs;
    fromRate = targetRate;
  }
  return { version: 2, intervals };
}

function chaosBaseRate(difficulty) {
  return 1 / (LAYERS[NORMAL_LAYERS - 3].period * DIFFS[difficulty].speedAt(NORMAL_LAYERS - 2));
}

function buildMutation(random) {
  const steps = [];
  let untilMs = 0;
  let nextDwell = 520 + random() * 380;
  let previous = -1;
  for (let index = 0; index < 100 && untilMs < 13000; index++) {
    const choices = MUTATION_SIZES.map((size, choiceIndex) => ({ size, choiceIndex })).filter(item => item.choiceIndex !== previous);
    const selected = choices[Math.floor(random() * choices.length)];
    previous = selected.choiceIndex;
    untilMs = Math.min(13000, Math.round(untilMs + nextDwell));
    steps.push({ untilMs, factor: selected.size });
    nextDwell = 700 + random() * 650;
  }
  return { steps };
}

function buildChallenge(difficulty, random = Math.random) {
  return {
    version: 2,
    chaos: difficulty === 'hard' || difficulty === 'doom' ? buildChaos(random) : null,
    mutation: difficulty === 'hard' || difficulty === 'doom' ? buildMutation(random) : null
  };
}

function chaosPhaseAt(ms, chaos) {
  if (!chaos || !Array.isArray(chaos.intervals) || !chaos.intervals.length) return ms * CHAOS_START_RATE;
  let elapsed = Math.max(0, ms);
  let phase = 0;
  for (const interval of chaos.intervals) {
    if (elapsed <= interval.startMs) break;
    const duration = Math.min(elapsed, interval.endMs) - interval.startMs;
    if (duration <= 0) continue;
    if (interval.shape === 'smooth' || chaos.version === 2) {
      const total = Math.max(1, interval.endMs - interval.startMs);
      const progress = clamp(duration / total, 0, 1);
      phase += interval.fromRate * duration
        + (interval.targetRate - interval.fromRate) * total
        * (Math.pow(progress, 3) - 0.5 * Math.pow(progress, 4));
    } else {
      const decay = Math.exp(-CHAOS_LAMBDA * duration);
      phase += interval.targetRate * duration
        + (interval.fromRate - interval.targetRate) * (1 - decay) / CHAOS_LAMBDA;
    }
    if (elapsed <= interval.endMs) return phase;
  }
  const last = chaos.intervals[chaos.intervals.length - 1];
  if (elapsed > last.endMs) phase += (elapsed - last.endMs) * last.targetRate;
  return phase;
}

function mutationAt(ms, mutation) {
  const steps = mutation && Array.isArray(mutation.steps) ? mutation.steps : [];
  for (let index = 0; index < steps.length; index++) {
    if (ms < steps[index].untilMs) return { index, factor: steps[index].factor };
  }
  const last = steps[steps.length - 1];
  return { index: Math.max(0, steps.length - 1), factor: last ? last.factor : 1.02 };
}

function phaseAt(difficulty, layer, aimMs, challenge) {
  if (usesChaos(difficulty, layer) && challenge && challenge.chaos) {
    return chaosPhaseAt(aimMs, challenge.chaos) * chaosBaseRate(difficulty);
  }
  const cfg = LAYERS[Math.min(layer, LAYERS.length - 1)];
  return aimMs / (cfg.period * DIFFS[difficulty].speedAt(layer + 1));
}

function validateInputs(inputs, difficulty = 'easy') {
  if (!Array.isArray(inputs) || inputs.length !== layerGoal(difficulty)) return false;
  return inputs.every(value => Number.isInteger(value) && value >= 0 && value <= MAX_AIM_MS);
}

function replayRun({ difficulty, challenge, inputs }) {
  if (!DIFFS[difficulty]) return { ok: false, error: '难度无效' };
  if (!validateInputs(inputs, difficulty)) return { ok: false, error: '操作记录无效' };

  let belowWidth = W0;
  let perfects = 0;
  let combo = 0;
  let bestCombo = 0;
  const coverages = [];
  const layers = [];

  const goal = layerGoal(difficulty);
  for (let layer = 0; layer < goal; layer++) {
    const aimMs = inputs[layer];
    let width;
    if (usesMutation(difficulty, layer)) {
      width = W0 * mutationAt(aimMs, challenge && challenge.mutation).factor;
    } else {
      width = widthAtPhase(layer, phaseAt(difficulty, layer, aimMs, challenge), difficulty);
    }

    const rawWidth = width;
    const rawRatio = rawWidth / belowWidth;
    let ratio = width / belowWidth;
    let perfect = false;
    let coverage;
    if (isDoomReverse(difficulty, layer)) {
      if (ratio < REVERSE_MIN - REVERSE_TOL) {
        return { ok: false, error: '第 ' + (layer + 1) + ' 只没有比下面更大，不能作为通关成绩' };
      }
      perfect = ratio <= REVERSE_PERFECT;
      coverage = Math.round(clamp(REVERSE_MIN / ratio, 0, 1) * 10000) / 10000;
    } else {
      if (ratio > 1 && ratio <= OVER_TOL) {
        width = belowWidth;
        ratio = 1;
      }
      if (ratio <= 1 && ratio >= DIFFS[difficulty].perfect) {
        perfect = true;
        width = Math.max(width, 0.975 * belowWidth);
        ratio = width / belowWidth;
      }
      if (ratio > OVER_TOL) {
        return { ok: false, error: '第 ' + (layer + 1) + ' 只未站稳，不能作为通关成绩' };
      }
      coverage = Math.round(clamp(ratio, 0, 1) * 10000) / 10000;
    }

    coverages.push(coverage);
    layers.push({
      rawWidth,
      rawRatio,
      width,
      coverage,
      perfect
    });
    if (perfect) {
      perfects++;
      combo++;
      bestCombo = Math.max(bestCombo, combo);
    } else {
      combo = 0;
    }
    belowWidth = width;
  }

  const energy = Math.round(coverages.reduce((sum, value) => sum + value, 0) / goal * 1000);
  return { ok: true, goal, coverages, energy, perfects, bestCombo, layers };
}

module.exports = {
  W0,
  MAX_LAYER,
  NORMAL_LAYERS,
  DOOM_LAYERS,
  DOOM_TURN_LAYER,
  MAX_AIM_MS,
  DOOM_MAX_MUL,
  REVERSE_MIN,
  REVERSE_TOL,
  REVERSE_PERFECT,
  DIFFS,
  LAYERS,
  layerGoal,
  usesChaos,
  usesMutation,
  isDoomReverse,
  buildChallenge,
  chaosBaseRate,
  chaosPhaseAt,
  mutationAt,
  phaseAt,
  widthAtPhase,
  validateInputs,
  replayRun
};
