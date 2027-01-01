'use strict';

const crypto = require('node:crypto');
const { app } = require('@azure/functions');
const { getTable } = require('../lib/tables');
const {
  CORS_HEADERS,
  response,
  sha256,
  randomToken,
  tokensEqual,
  clientContext,
  hasAutomationSignals
} = require('../lib/security');
const {
  MAX_LAYER,
  MAX_AIM_MS,
  buildChallenge,
  layerGoal,
  replayRun
} = require('../lib/gameplay');
const { analyzeRun, normalizeTelemetry } = require('../lib/behavior');

const TABLE_NAME = 'leaderboardruns';
const SESSION_PARTITION = 'session';
const RATE_PARTITION = 'rate';
const RUN_TTL_MS = 20 * 60 * 1000;
const RATE_WINDOW_MS = 5 * 60 * 1000;
const CLIENT_START_LIMIT = 15;
const IP_START_LIMIT = 50;
const MIN_FIRST_CHECKPOINT_MS = 350;
const MIN_LAYER_CHECKPOINT_MS = 350;
const MIN_RAGE_CHECKPOINT_MS = 2200;
const MIN_CLEAR_MS = 5000;
const MAX_TIMING_TOLERANCE_MS = 1200;
const DIFFICULTIES = new Set(['easy', 'normal', 'hard', 'doom']);
const CHARACTERS = new Set(['turtle', 'duck']);
const THEMES = new Set(['park', 'candy', 'night']);

class RateLimitError extends Error {
  constructor(message) {
    super(message);
    this.name = 'RateLimitError';
  }
}

function secureRandom() {
  return crypto.randomBytes(4).readUInt32BE(0) / 4294967296;
}

async function incrementRateCounter(client, rowKey, limit, now, expiresAt) {
  for (let attempt = 0; attempt < 6; attempt++) {
    let existing;
    try {
      existing = await client.getEntity(RATE_PARTITION, rowKey);
    } catch (error) {
      if (error.statusCode !== 404) throw error;
      try {
        await client.createEntity({
          partitionKey: RATE_PARTITION,
          rowKey,
          count: 1,
          expiresAt
        });
        return;
      } catch (createError) {
        if (createError.statusCode === 409) continue;
        throw createError;
      }
    }

    if (Number(existing.count) >= limit) throw new RateLimitError('开局过于频繁，请稍后再试');
    try {
      await client.updateEntity({
        partitionKey: RATE_PARTITION,
        rowKey,
        count: Number(existing.count) + 1,
        expiresAt
      }, 'Replace', { etag: existing.etag });
      return;
    } catch (error) {
      if (error.statusCode !== 412) throw error;
    }
  }
  throw new Error('频率计数暂时不可用');
}

async function enforceStartRateLimit(client, identity, now) {
  const bucket = Math.floor(now / RATE_WINDOW_MS);
  const expiresAt = (bucket + 2) * RATE_WINDOW_MS;
  await incrementRateCounter(client, 'client-' + bucket + '-' + identity.deviceHash, CLIENT_START_LIMIT, now, expiresAt);
  await incrementRateCounter(client, 'ip-' + bucket + '-' + identity.ipHash, IP_START_LIMIT, now, expiresAt);
}

function parseSession(session) {
  return {
    inputs: JSON.parse(session.inputs || '[]'),
    receipts: JSON.parse(session.receipts || '[]'),
    telemetry: JSON.parse(session.telemetry || '[]')
  };
}

function verifySessionIdentity(session, body, identity) {
  if (!session) return '运行会话不存在';
  if (session.deviceHash !== identity.deviceHash) return '运行会话不属于当前设备';
  if (!tokensEqual(body.token, session.tokenHash)) return '运行凭证无效';
  return '';
}

function verificationResult(session) {
  return {
    ok: true,
    runId: session.rowKey,
    difficulty: session.difficulty,
    char: session.char,
    theme: session.theme,
    coverages: JSON.parse(session.coverages || '[]'),
    energy: Number(session.energy) || 0,
    perfects: Number(session.perfects) || 0,
    bestCombo: Number(session.bestCombo) || 0,
    runMs: Number(session.runMs) || 0
  };
}

async function handleStart(request) {
  let body;
  try {
    body = await request.json();
  } catch (error) {
    return response(400, { ok: false, error: '请求内容无效' });
  }
  const difficulty = String(body && body.difficulty || '');
  const char = String(body && body.char || '');
  const theme = String(body && body.theme || '');
  if (!DIFFICULTIES.has(difficulty)) return response(400, { ok: false, error: '难度无效' });
  if (!CHARACTERS.has(char)) return response(400, { ok: false, error: '角色无效' });
  if (!THEMES.has(theme)) return response(400, { ok: false, error: '主题无效' });
  if (hasAutomationSignals(request, body && body.clientSignals)) {
    return response(403, { ok: false, error: '检测到自动化浏览环境，无法进入正式榜' });
  }

  try {
    const client = await getTable(TABLE_NAME);
    const identity = clientContext(request);
    const now = Date.now();
    await enforceStartRateLimit(client, identity, now);

    const runId = crypto.randomUUID();
    const token = randomToken();
    const challenge = buildChallenge(difficulty, secureRandom);
    await client.createEntity({
      partitionKey: SESSION_PARTITION,
      rowKey: runId,
      tokenHash: sha256(token),
      deviceHash: identity.deviceHash,
      difficulty,
      char,
      theme,
      challenge: JSON.stringify(challenge),
      inputs: '[]',
      receipts: '[]',
      startedAt: now,
      expiresAt: now + RUN_TTL_MS,
      status: 'active'
    });
    return response(201, {
      ok: true,
      runId,
      token,
      startedAt: now,
      expiresAt: now + RUN_TTL_MS,
      challenge
    });
  } catch (error) {
    if (error instanceof RateLimitError) return response(429, { ok: false, error: error.message });
    request.context.error('Failed to start verified run', error);
    return response(503, { ok: false, error: '开局校验服务暂时不可用，请稍后重试' });
  }
}

async function handleCheckpoint(request) {
  let body;
  try {
    body = await request.json();
  } catch (error) {
    return response(400, { ok: false, error: '请求内容无效' });
  }
  const runId = String(body && body.runId || '');
  const layer = Number(body && body.layer);
  const aimMs = Number(body && body.aimMs);
  if (!runId || !Number.isInteger(layer) || layer < 0 || layer >= MAX_LAYER) {
    return response(400, { ok: false, error: '操作层数无效' });
  }
  if (!Number.isInteger(aimMs) || aimMs < 0 || aimMs > MAX_AIM_MS) {
    return response(400, { ok: false, error: '操作时间无效' });
  }

  try {
    const client = await getTable(TABLE_NAME);
    const identity = clientContext(request);
    const session = await client.getEntity(SESSION_PARTITION, runId).catch(error => error.statusCode === 404 ? null : Promise.reject(error));
    const identityError = verifySessionIdentity(session, body, identity);
    if (identityError) return response(403, { ok: false, error: identityError });
    if (session.status !== 'active') return response(409, { ok: false, error: '本局操作已经提交' });

    const now = Date.now();
    if (now > Number(session.expiresAt)) return response(410, { ok: false, error: '本局校验已过期，请重新开始' });
    const { inputs, receipts, telemetry } = parseSession(session);
    if (layer >= layerGoal(session.difficulty)) return response(400, { ok: false, error: '操作层数无效' });
    if (layer !== inputs.length) return response(409, { ok: false, error: '操作顺序无效' });

    const previousAt = receipts.length ? receipts[receipts.length - 1] : Number(session.startedAt);
    const minimumGap = inputs.length === 0
      ? MIN_FIRST_CHECKPOINT_MS
      : (layer === 5 ? MIN_RAGE_CHECKPOINT_MS : MIN_LAYER_CHECKPOINT_MS);
    const arrivedAfter = now - previousAt;
    if (arrivedAfter < minimumGap) return response(429, { ok: false, error: '操作提交过快' });
    if (aimMs > arrivedAfter + MAX_TIMING_TOLERANCE_MS) {
      return response(422, { ok: false, error: '操作时间与服务器时间不一致' });
    }

    inputs.push(aimMs);
    receipts.push(now);
    telemetry.push(normalizeTelemetry([body && body.telemetry])[0] || []);
    await client.updateEntity({
      partitionKey: SESSION_PARTITION,
      rowKey: runId,
      inputs: JSON.stringify(inputs),
      receipts: JSON.stringify(receipts),
      telemetry: JSON.stringify(telemetry)
    }, 'Merge', { etag: session.etag });
    return response(200, { ok: true, layer, nextLayer: layer + 1 });
  } catch (error) {
    if (error.statusCode === 412) return response(409, { ok: false, error: '检测到重复操作' });
    request.context.error('Failed to verify run checkpoint', error);
    return response(503, { ok: false, error: '操作校验暂时不可用，请稍后重试' });
  }
}

async function loadVerifiedResult(client, runId, body, identity) {
  const session = await client.getEntity(SESSION_PARTITION, runId).catch(error => error.statusCode === 404 ? null : Promise.reject(error));
  const identityError = verifySessionIdentity(session, body, identity);
  if (identityError) return { status: 403, error: identityError };
  if (session.status === 'verified' || session.status === 'submitted') return { session };
  return { session, unverified: true };
}

async function handleVerify(request) {
  let body;
  try {
    body = await request.json();
  } catch (error) {
    return response(400, { ok: false, error: '请求内容无效' });
  }
  const runId = String(body && body.runId || '');
  if (!runId) return response(400, { ok: false, error: '缺少运行会话' });

  try {
    const client = await getTable(TABLE_NAME);
    const identity = clientContext(request);
    let loaded = await loadVerifiedResult(client, runId, body, identity);
    if (loaded.error) return response(loaded.status, { ok: false, error: loaded.error });
    if (!loaded.unverified) return response(200, verificationResult(loaded.session));

    let session = loaded.session;
    const now = Date.now();
    if (session.status !== 'active') return response(409, { ok: false, error: '本局状态无效' });
    if (now > Number(session.expiresAt)) return response(410, { ok: false, error: '本局校验已过期，请重新开始' });

    const { inputs, telemetry } = parseSession(session);
    if (inputs.length !== layerGoal(session.difficulty)) return response(422, { ok: false, error: '操作记录不完整' });
    if (now - Number(session.startedAt) < MIN_CLEAR_MS) return response(422, { ok: false, error: '通关时间不符合游戏规则' });

    const challenge = JSON.parse(session.challenge || '{}');
    const replayed = replayRun({ difficulty: session.difficulty, challenge, inputs });
    if (!replayed.ok) return response(422, { ok: false, error: replayed.error });
    const behavior = analyzeRun({ replay: replayed, telemetry });

    const runMs = now - Number(session.startedAt);
    const update = {
      partitionKey: SESSION_PARTITION,
      rowKey: runId,
      status: 'verified',
      coverages: JSON.stringify(replayed.coverages),
      energy: replayed.energy,
      perfects: replayed.perfects,
      bestCombo: replayed.bestCombo,
      behaviorVerdict: JSON.stringify(behavior),
      runMs,
      verifiedAt: now
    };
    try {
      await client.updateEntity(update, 'Merge', { etag: session.etag });
      session = Object.assign({}, session, update);
      return response(200, verificationResult(session));
    } catch (error) {
      if (error.statusCode !== 412) throw error;
    }

    loaded = await loadVerifiedResult(client, runId, body, identity);
    if (loaded.error) return response(loaded.status, { ok: false, error: loaded.error });
    if (!loaded.unverified) return response(200, verificationResult(loaded.session));
    return response(409, { ok: false, error: '成绩校验发生冲突，请重试' });
  } catch (error) {
    request.context.error('Failed to verify completed run', error);
    return response(503, { ok: false, error: '通关校验暂时不可用，请稍后重试' });
  }
}

app.http('runsStart', {
  route: 'runs/start',
  methods: ['POST', 'OPTIONS'],
  authLevel: 'anonymous',
  handler: async request => request.method === 'OPTIONS'
    ? { status: 204, headers: CORS_HEADERS }
    : handleStart(request)
});

app.http('runsCheckpoint', {
  route: 'runs/checkpoint',
  methods: ['POST', 'OPTIONS'],
  authLevel: 'anonymous',
  handler: async request => request.method === 'OPTIONS'
    ? { status: 204, headers: CORS_HEADERS }
    : handleCheckpoint(request)
});

app.http('runsVerify', {
  route: 'runs/verify',
  methods: ['POST', 'OPTIONS'],
  authLevel: 'anonymous',
  handler: async request => request.method === 'OPTIONS'
    ? { status: 204, headers: CORS_HEADERS }
    : handleVerify(request)
});
