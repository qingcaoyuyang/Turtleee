'use strict';

const MAX_TELEMETRY_LAYERS = 20;
const MAX_EVENTS_PER_LAYER = 32;
const EVENT_KINDS = new Set([0, 1, 2]);

function finiteNumber(value, fallback = 0) {
  return Number.isFinite(Number(value)) ? Number(value) : fallback;
}

function clamp(value, lo, hi) {
  return Math.min(hi, Math.max(lo, value));
}

function median(values) {
  if (!values.length) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

function medianAbsoluteDeviation(values, center) {
  return median(values.map(value => Math.abs(value - center)));
}

function normalizeTelemetry(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, MAX_TELEMETRY_LAYERS).map(layer => {
    if (!Array.isArray(layer)) return [];
    return layer.slice(0, MAX_EVENTS_PER_LAYER).flatMap(event => {
      if (!Array.isArray(event) || event.length < 7) return [];
      const kind = finiteNumber(event[1], -1);
      if (!EVENT_KINDS.has(kind)) return [];
      return [[
        clamp(Math.round(finiteNumber(event[0])), 0, 30000),
        kind,
        clamp(finiteNumber(event[2]), -0.2, 1.2),
        clamp(finiteNumber(event[3]), -0.2, 1.2),
        clamp(finiteNumber(event[4]), 0, 1),
        clamp(Math.round(finiteNumber(event[5])), 0, 3),
        finiteNumber(event[6]) ? 1 : 0
      ]];
    });
  });
}

function pathStats(points) {
  if (points.length < 6) return null;
  let pathLength = 0;
  let maxDeviation = 0;
  const intervals = [];
  const first = points[0];
  const last = points[points.length - 1];
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  const straightDistance = Math.hypot(dx, dy);
  const segmentLength = Math.max(straightDistance, 1e-9);

  for (let index = 1; index < points.length; index++) {
    const previous = points[index - 1];
    const current = points[index];
    pathLength += Math.hypot(current.x - previous.x, current.y - previous.y);
    intervals.push(current.t - previous.t);
    const cross = Math.abs(dx * (first.y - current.y) - dy * (first.x - current.x));
    maxDeviation = Math.max(maxDeviation, cross / segmentLength);
  }

  const meanInterval = intervals.reduce((sum, value) => sum + value, 0) / intervals.length;
  const intervalVariance = intervals.reduce((sum, value) => sum + Math.pow(value - meanInterval, 2), 0) / intervals.length;
  const intervalCv = meanInterval > 0 ? Math.sqrt(intervalVariance) / meanInterval : 1;
  return {
    straightness: pathLength > 0 ? straightDistance / pathLength : 0,
    maxDeviation,
    intervalCv,
    pathLength
  };
}

function analyzeTelemetry(input) {
  const telemetry = normalizeTelemetry(input);
  let untrustedInteractions = 0;
  let inputLayers = 0;
  let mechanicalLayers = 0;
  const stationaryMouseClicks = [];

  for (const events of telemetry) {
    const interactions = events.filter(event => event[1] === 1 || event[1] === 2);
    if (!interactions.length) continue;
    inputLayers++;
    untrustedInteractions += interactions.filter(event => event[6] !== 1).length;

    const click = interactions.find(event => event[1] === 1);
    const moves = events.filter(event => event[1] === 0);
    const stats = pathStats(moves.map(event => ({ t: event[0], x: event[2], y: event[3] })));
    if (stats
      && stats.pathLength >= 0.025
      && stats.straightness >= 0.997
      && stats.maxDeviation <= 0.0025
      && stats.intervalCv <= 0.22) {
      mechanicalLayers++;
    }

    if (click && click[5] === 0) {
      const movement = Math.max(0, ...moves.map(event => Math.hypot(event[2] - click[2], event[3] - click[3])));
      if (movement <= 0.004) stationaryMouseClicks.push([click[2], click[3]]);
    }
  }

  let fixedStationaryMouse = false;
  if (stationaryMouseClicks.length >= 7) {
    const xs = stationaryMouseClicks.map(point => point[0]);
    const ys = stationaryMouseClicks.map(point => point[1]);
    fixedStationaryMouse = Math.max(...xs) - Math.min(...xs) <= 0.004
      && Math.max(...ys) - Math.min(...ys) <= 0.004;
  }

  return {
    untrustedInteractions,
    inputLayers,
    mechanicalLayers,
    fixedStationaryMouse
  };
}

function analyzePrecision(layers, expectedLayers) {
  const rawRatios = layers.map(layer => finiteNumber(layer.rawRatio));
  const eligible = rawRatios.filter(value => value >= 0.94 && value <= 1.006);
  const rounded = eligible.map(value => Math.round(value * 10000) / 10000);
  const center = median(eligible);
  const mad = medianAbsoluteDeviation(eligible, center);
  const unique = new Set(rounded).size;
  const exactCeiling = layers.length === expectedLayers
    && layers.every(layer => finiteNumber(layer.coverage) >= 0.9995);
  const machinePrecision = eligible.length >= 8
    && mad <= 0.0015;

  return {
    exactCeiling,
    machinePrecision,
    eligible: eligible.length,
    mad,
    unique
  };
}

function analyzeRun({ replay, telemetry }) {
  const layers = Array.isArray(replay && replay.layers) ? replay.layers : [];
  const expectedLayers = finiteNumber(replay && replay.goal, layers.length);
  const precision = analyzePrecision(layers, expectedLayers);
  const input = analyzeTelemetry(telemetry);
  const evidence = [];

  if (precision.exactCeiling) {
    evidence.push({ key: 'submillisecond_ceiling', weight: 45, reason: '全部落点均贴住极限安全边界' });
  }
  if (precision.machinePrecision) {
    evidence.push({ key: 'machine_precision', weight: 70, reason: '落点误差呈机械级重复' });
  }
  if (input.untrustedInteractions >= 2) {
    evidence.push({ key: 'synthetic_events', weight: 70, reason: '关键输入由程序合成' });
  }
  if (input.mechanicalLayers >= 4) {
    evidence.push({ key: 'mechanical_pointer_path', weight: 25, reason: '鼠标轨迹呈机械直线且间隔固定' });
  }
  if (input.fixedStationaryMouse) {
    evidence.push({ key: 'fixed_stationary_pointer', weight: 15, reason: '连续多层在同一像素无移动点击' });
  }

  const score = Math.min(100, evidence.reduce((sum, item) => sum + item.weight, 0));
  const suspected = input.untrustedInteractions >= 2
    || score >= 70;
  const confidence = suspected
    ? (score >= 85 || input.untrustedInteractions >= 3 ? 'high' : 'medium')
    : 'none';

  return {
    version: 1,
    suspected,
    confidence,
    score,
    reasons: evidence.map(item => item.reason),
    evidenceKeys: evidence.map(item => item.key)
  };
}

module.exports = {
  MAX_TELEMETRY_LAYERS,
  MAX_EVENTS_PER_LAYER,
  normalizeTelemetry,
  analyzeRun
};
