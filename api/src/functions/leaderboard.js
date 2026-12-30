'use strict';

const { app } = require('@azure/functions');
const { getTable } = require('../lib/tables');
const {
  CORS_HEADERS,
  response,
  tokensEqual,
  clientIp,
  clientContext
} = require('../lib/security');
const { DIFFICULTIES, normalizeName, rankRecords } = require('../lib/ranking');
const { verifyTurnstileToken } = require('../lib/turnstile');

const BOARD_TABLE = 'leaderboard';
const RUNS_TABLE = 'leaderboardruns';
const SESSION_PARTITION = 'session';
const TOP_LIMIT = 50;

function entityToRecord(entity) {
  return {
    id: String(entity.rowKey),
    difficulty: String(entity.partitionKey),
    name: String(entity.name || ''),
    energy: Number(entity.energy) || 0,
    perfects: Number(entity.perfects) || 0,
    runMs: Number(entity.runMs) || 0,
    char: String(entity.char || 'turtle'),
    theme: String(entity.theme || 'park'),
    createdAt: String(entity.createdAt || '')
  };
}

async function readBoard(client, difficulty) {
  const records = [];
  const escaped = difficulty.replace(/'/g, "''");
  const entities = client.listEntities({
    queryOptions: { filter: `PartitionKey eq '${escaped}' and verificationVersion eq 3` }
  });
  for await (const entity of entities) records.push(entityToRecord(entity));
  return rankRecords(records);
}

async function handleGet(request) {
  const difficulty = String(request.query.get('difficulty') || '');
  if (!DIFFICULTIES.has(difficulty)) return response(400, { ok: false, error: '难度无效' });
  try {
    const ranked = await readBoard(await getTable(BOARD_TABLE), difficulty);
    return response(200, {
      ok: true,
      difficulty,
      total: ranked.length,
      records: ranked.slice(0, TOP_LIMIT)
    });
  } catch (error) {
    request.context.error('Failed to read leaderboard', error);
    return response(503, { ok: false, error: '全服榜单暂时无法读取，请稍后重试' });
  }
}

function boardPayload(difficulty, ranked, record) {
  const mine = record && ranked.find(item => item.id === record.id);
  return {
    ok: true,
    difficulty,
    total: ranked.length,
    rank: mine ? mine.rank : 0,
    submitted: mine || record,
    records: ranked.slice(0, TOP_LIMIT)
  };
}

async function handlePost(request) {
  let body;
  try {
    body = await request.json();
  } catch (error) {
    return response(400, { ok: false, error: '请求内容无效' });
  }
  const runId = String(body && body.runId || '');
  const token = body && body.token;
  const turnstileToken = body && body.turnstileToken;
  const name = normalizeName(body && body.name);
  if (!runId) return response(400, { ok: false, error: '缺少通关凭证' });
  if (!name) return response(400, { ok: false, error: '名字不能为空' });

  try {
    const runs = await getTable(RUNS_TABLE);
    const boards = await getTable(BOARD_TABLE);
    const identity = clientContext(request);
    const session = await runs.getEntity(SESSION_PARTITION, runId).catch(error => error.statusCode === 404 ? null : Promise.reject(error));
    if (!session) return response(404, { ok: false, error: '通关凭证不存在' });
    if (session.deviceHash !== identity.deviceHash) return response(403, { ok: false, error: '通关凭证不属于当前设备' });
    if (!tokensEqual(token, session.tokenHash)) return response(403, { ok: false, error: '通关凭证无效' });

    const difficulty = String(session.difficulty || '');
    if (!DIFFICULTIES.has(difficulty)) return response(422, { ok: false, error: '通关难度无效' });
    if (session.status !== 'verified' && session.status !== 'submitted') {
      return response(422, { ok: false, error: '本局尚未通过服务器校验' });
    }
    if (session.status === 'submitted' && session.submittedName && session.submittedName !== name) {
      return response(409, { ok: false, error: '本局已经使用其他名字上榜' });
    }
    let humanVerified = false;
    try {
      const turnstileCdata = runId.replace(/-/g, '');
      humanVerified = await verifyTurnstileToken(turnstileToken, clientIp(request), turnstileCdata);
    } catch (error) {
      request.context.error('Turnstile verification unavailable', error);
      return response(503, { ok: false, error: '真人验证服务暂时不可用，请稍后重试' });
    }
    if (!humanVerified) return response(403, { ok: false, error: '真人验证未通过，请完成验证后再上榜' });

    const entity = {
      partitionKey: difficulty,
      rowKey: runId,
      name,
      energy: Number(session.energy) || 0,
      perfects: Number(session.perfects) || 0,
      runMs: Number(session.runMs) || 0,
      char: String(session.char || 'turtle'),
      theme: String(session.theme || 'park'),
      coverages: String(session.coverages || '[]'),
      verificationVersion: 3,
      createdAt: new Date(Number(session.verifiedAt) || Date.now()).toISOString()
    };

    let record;
    if (session.status === 'submitted') {
      record = entityToRecord(await boards.getEntity(difficulty, runId));
    } else {
      try {
        await boards.createEntity(entity);
        record = entityToRecord(entity);
      } catch (error) {
        if (error.statusCode !== 409) throw error;
        record = entityToRecord(await boards.getEntity(difficulty, runId));
      }
      try {
        await runs.updateEntity({
          partitionKey: SESSION_PARTITION,
          rowKey: runId,
          status: 'submitted',
          submittedName: name,
          submittedAt: Date.now()
        }, 'Merge', { etag: session.etag });
      } catch (error) {
        if (error.statusCode !== 412) throw error;
        const current = await runs.getEntity(SESSION_PARTITION, runId);
        if (current.submittedName && current.submittedName !== name) {
          return response(409, { ok: false, error: '本局已经使用其他名字上榜' });
        }
      }
    }

    const ranked = await readBoard(boards, difficulty);
    return response(session.status === 'submitted' ? 200 : 201, boardPayload(difficulty, ranked, record));
  } catch (error) {
    request.context.error('Failed to submit verified leaderboard run', error);
    return response(503, { ok: false, error: '上榜失败，请稍后重试' });
  }
}

app.http('leaderboard', {
  route: 'leaderboard',
  methods: ['GET', 'POST', 'OPTIONS'],
  authLevel: 'anonymous',
  handler: async request => {
    if (request.method === 'OPTIONS') return { status: 204, headers: CORS_HEADERS };
    if (request.method === 'GET') return handleGet(request);
    if (request.method === 'POST') return handlePost(request);
    return response(405, { ok: false, error: 'Method not allowed' });
  }
});
