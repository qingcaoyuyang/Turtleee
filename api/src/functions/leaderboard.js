'use strict';

const crypto = require('node:crypto');
const { app } = require('@azure/functions');
const { TableClient } = require('@azure/data-tables');
const { DIFFICULTIES, validateSubmission, rankRecords } = require('../lib/ranking');

const TABLE_NAME = 'leaderboard';
const TOP_LIMIT = 50;
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store'
};

let tablePromise;

function response(status, body) {
  return { status, headers: CORS_HEADERS, jsonBody: body };
}

async function getTable() {
  const connectionString = process.env.LEADERBOARD_STORAGE_CONNECTION_STRING || process.env.AzureWebJobsStorage;
  if (!connectionString) throw new Error('榜单存储尚未配置');
  if (!tablePromise) {
    tablePromise = (async () => {
      const client = TableClient.fromConnectionString(connectionString, TABLE_NAME, {
        allowInsecureConnection: false
      });
      try {
        await client.createTable();
      } catch (error) {
        if (error.statusCode !== 409 && error.code !== 'TableAlreadyExists') throw error;
      }
      return client;
    })().catch(error => {
      tablePromise = undefined;
      throw error;
    });
  }
  return tablePromise;
}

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
    queryOptions: { filter: `PartitionKey eq '${escaped}'` }
  });
  for await (const entity of entities) records.push(entityToRecord(entity));
  return rankRecords(records);
}

async function handleGet(request) {
  const difficulty = String(request.query.get('difficulty') || '');
  if (!DIFFICULTIES.has(difficulty)) return response(400, { ok: false, error: '难度无效' });
  try {
    const ranked = await readBoard(await getTable(), difficulty);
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

async function handlePost(request) {
  let submission;
  try {
    submission = validateSubmission(await request.json());
  } catch (error) {
    return response(400, { ok: false, error: error.message || '成绩数据无效' });
  }

  try {
    const client = await getTable();
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    await client.createEntity({
      partitionKey: submission.difficulty,
      rowKey: id,
      name: submission.name,
      energy: submission.energy,
      perfects: submission.perfects,
      runMs: submission.runMs,
      char: submission.char,
      theme: submission.theme,
      coverages: JSON.stringify(submission.coverages),
      createdAt
    });

    const ranked = await readBoard(client, submission.difficulty);
    const mine = ranked.find(record => record.id === id);
    return response(201, {
      ok: true,
      difficulty: submission.difficulty,
      total: ranked.length,
      rank: mine.rank,
      submitted: mine,
      records: ranked.slice(0, TOP_LIMIT)
    });
  } catch (error) {
    request.context.error('Failed to write leaderboard', error);
    return response(503, { ok: false, error: '上榜失败，请稍后重试' });
  }
}

app.http('leaderboard', {
  route: 'leaderboard',
  methods: ['GET', 'POST', 'OPTIONS'],
  authLevel: 'anonymous',
  handler: async (request) => {
    if (request.method === 'OPTIONS') return { status: 204, headers: CORS_HEADERS };
    if (request.method === 'GET') return handleGet(request);
    if (request.method === 'POST') return handlePost(request);
    return response(405, { ok: false, error: 'Method not allowed' });
  }
});

