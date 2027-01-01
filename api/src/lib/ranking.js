'use strict';

const DIFFICULTIES = new Set(['easy', 'normal', 'hard', 'doom']);

function normalizeName(value) {
  return Array.from(String(value == null ? '' : value).replace(/[\u0000-\u001f\u007f]/g, '').trim())
    .slice(0, 12)
    .join('');
}

function energyFromCoverages(coverages) {
  if (!coverages.length) return 0;
  return Math.round(coverages.reduce((sum, value) => sum + value, 0) / coverages.length * 1000);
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
  rankRecords
};

