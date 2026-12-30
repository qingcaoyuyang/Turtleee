'use strict';

const W0 = 220;
const MAX_LAYER = 10;
const MIN_FRAC = 0.24;
const MAX_MUL = 1.06;
const OVER_TOL = 1.005;
const MAX_AIM_MS = 10250;
const CHAOS_LAMBDA = 0.018;
const MUTATION_SIZES = [0.38, 0.54, 0.72, 0.90, 1.02];
const CHAOS_RATES = [0.30, 0.52, 0.84, 1.24, 1.78];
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
const DIFFS = {
  easy: { perfect: 0.940, speedAt: () => 1.00 },
  normal: { perfect: 0.950, speedAt: n => n < 7 ? 1.00 : Math.max(0.50, 1.00 - (n - 6) * 0.125) },
  hard: { perfect: 0.965, speedAt: n => n < 5 ? 1.00 : Math.max(0.42, 0.92 - (n - 5) * 0.10) }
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

function widthAtPhase(layer, phase) {
  const cfg = LAYERS[Math.min(layer, LAYERS.length - 1)];
  const lo = W0 * MIN_FRAC;
  const hi = W0 * (layer === 0 ? 1 : MAX_MUL);
  return lo + (hi - lo) * shapeS(cfg.mode, frac(phase));
}

function buildChaos(random) {
  const intervals = [];
  let startMs = 0;
  let fromRate = 0.68;
  let targetRate = 0.68;
  let durationMs = 120 + random() * 240;
  for (let index = 0; index < 100 && startMs < 13000; index++) {
    const endMs = Math.min(13000, Math.round(startMs + durationMs));
    const decay = Math.exp(-CHAOS_LAMBDA * (endMs - startMs));
    const endRate = roundRate(targetRate + (fromRate - targetRate) * decay);
    intervals.push({
      startMs,
      endMs,
      fromRate: roundRate(fromRate),
      targetRate: roundRate(targetRate),
      endRate
    });
    if (endMs >= 13000) break;
    let next = CHAOS_RATES[Math.floor(random() * CHAOS_RATES.length)];
    if (Math.abs(next - targetRate) < 0.12) next = CHAOS_RATES[(CHAOS_RATES.indexOf(next) + 2) % CHAOS_RATES.length];
    startMs = endMs;
    fromRate = endRate;
    targetRate = next;
    durationMs = 140 + random() * 480;
  }
  return { intervals };
}

function buildMutation(random) {
  const steps = [];
  let untilMs = 0;
  let nextDwell = 280 + random() * 420;
  let previous = -1;
  for (let index = 0; index < 100 && untilMs < 13000; index++) {
    const choices = MUTATION_SIZES.map((size, choiceIndex) => ({ size, choiceIndex })).filter(item => item.choiceIndex !== previous);
    const selected = choices[Math.floor(random() * choices.length)];
    previous = selected.choiceIndex;
    untilMs = Math.min(13000, Math.round(untilMs + nextDwell));
    steps.push({ untilMs, factor: selected.size });
    nextDwell = 160 + random() * 580;
  }
  return { steps };
}

function buildChallenge(difficulty, random = Math.random) {
  return {
    version: 1,
    chaos: difficulty === 'hard' ? buildChaos(random) : null,
    mutation: difficulty === 'hard' ? buildMutation(random) : null
  };
}

function chaosPhaseAt(ms, chaos) {
  if (!chaos || !Array.isArray(chaos.intervals) || !chaos.intervals.length) return ms * 0.68;
  let elapsed = Math.max(0, ms);
  let phase = 0;
  for (const interval of chaos.intervals) {
    if (elapsed <= interval.startMs) break;
    const duration = Math.min(elapsed, interval.endMs) - interval.startMs;
    if (duration <= 0) continue;
    const decay = Math.exp(-CHAOS_LAMBDA * duration);
    phase += interval.targetRate * duration
      + (interval.fromRate - interval.targetRate) * (1 - decay) / CHAOS_LAMBDA;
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
  if (difficulty === 'hard' && layer === MAX_LAYER - 2 && challenge && challenge.chaos) {
    return chaosPhaseAt(aimMs, challenge.chaos);
  }
  const cfg = LAYERS[Math.min(layer, LAYERS.length - 1)];
  return aimMs / (cfg.period * DIFFS[difficulty].speedAt(layer + 1));
}

function validateInputs(inputs) {
  if (!Array.isArray(inputs) || inputs.length !== MAX_LAYER) return false;
  return inputs.every(value => Number.isInteger(value) && value >= 0 && value <= MAX_AIM_MS);
}

function replayRun({ difficulty, challenge, inputs }) {
  if (!DIFFS[difficulty]) return { ok: false, error: '难度无效' };
  if (!validateInputs(inputs)) return { ok: false, error: '操作记录无效' };

  let belowWidth = W0;
  let perfects = 0;
  let combo = 0;
  let bestCombo = 0;
  const coverages = [];
  const layers = [];

  for (let layer = 0; layer < MAX_LAYER; layer++) {
    const aimMs = inputs[layer];
    let width;
    if (difficulty === 'hard' && layer === MAX_LAYER - 1) {
      width = W0 * mutationAt(aimMs, challenge && challenge.mutation).factor;
    } else {
      width = widthAtPhase(layer, phaseAt(difficulty, layer, aimMs, challenge));
    }

    const rawWidth = width;
    const rawRatio = rawWidth / belowWidth;
    let ratio = width / belowWidth;
    let perfect = false;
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

    const coverage = Math.round(clamp(ratio, 0, 1) * 10000) / 10000;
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

  const energy = Math.round(coverages.reduce((sum, value) => sum + value, 0) * 100);
  return { ok: true, coverages, energy, perfects, bestCombo, layers };
}

module.exports = {
  W0,
  MAX_LAYER,
  MAX_AIM_MS,
  DIFFS,
  LAYERS,
  buildChallenge,
  chaosPhaseAt,
  mutationAt,
  phaseAt,
  widthAtPhase,
  validateInputs,
  replayRun
};
