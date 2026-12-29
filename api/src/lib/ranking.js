'use strict';

const DIFFICULTIES = new Set(['easy', 'normal', 'hard']);
const CHARACTERS = new Set(['turtle', 'duck']);
const THEMES = new Set(['park', 'candy', 'night']);

function normalizeName(value) {
  return Array.from(String(value == null ? '' : value).replace(/[\u0000-\u001f\u007f]/g, '').trim())
    .slice(0, 12)
    .join('');
}

function energyFromCoverages(coverages) {
  return Math.round(coverages.reduce((sum, value) => sum + value, 0) * 100);
}

function validateSubmission(body) {
  if (!body || typeof body !== 'object') throw new Error('请求内容无效');
  const difficulty = String(body.difficulty || '');
  const name = normalizeName(body.name);
  const coverages = body.coverages;
  const perfects = Number(body.perfects);
  const runMs = Number(body.runMs);

  if (!DIFFICULTIES.has(difficulty)) throw new Error('难度无效');
  if (!name) throw new Error('名字不能为空');
  if (!Array.isArray(coverages) || coverages.length !== 10) throw new Error('覆盖率数据不完整');
  if (coverages.some(value => typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1)) {
    throw new Error('覆盖率数据无效');
  }
  if (!Number.isInteger(perfects) || perfects < 0 || perfects > 10) throw new Error('完美次数无效');
  if (!Number.isInteger(runMs) || runMs < 1 || runMs > 3600000) throw new Error('通关用时无效');
  if (body.char != null && !CHARACTERS.has(body.char)) throw new Error('角色无效');
  if (body.theme != null && !THEMES.has(body.theme)) throw new Error('主题无效');

  const normalizedCoverages = coverages.map(value => Math.round(value * 10000) / 10000);
  return {
    difficulty,
    name,
    coverages: normalizedCoverages,
    energy: energyFromCoverages(normalizedCoverages),
    perfects,
    runMs,
    char: CHARACTERS.has(body.char) ? body.char : 'turtle',
    theme: THEMES.has(body.theme) ? body.theme : 'park'
  };
}

function rankRecords(records) {
  return records
    .slice()
    .sort((a, b) =>
      (b.energy - a.energy)
      || (a.runMs - b.runMs)
      || String(a.createdAt).localeCompare(String(b.createdAt))
      || String(a.id).localeCompare(String(b.id)))
    .map((record, index) => ({ ...record, rank: index + 1 }));
}

module.exports = {
  DIFFICULTIES,
  normalizeName,
  energyFromCoverages,
  validateSubmission,
  rankRecords
};

