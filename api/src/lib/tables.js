'use strict';

const { TableClient } = require('@azure/data-tables');

const tablePromises = new Map();

async function getTable(tableName) {
  const connectionString = process.env.LEADERBOARD_STORAGE_CONNECTION_STRING || process.env.AzureWebJobsStorage;
  if (!connectionString) throw new Error('榜单存储尚未配置');
  if (!tablePromises.has(tableName)) {
    const promise = (async () => {
      const client = TableClient.fromConnectionString(connectionString, tableName, {
        allowInsecureConnection: false
      });
      try {
        await client.createTable();
      } catch (error) {
        if (error.statusCode !== 409 && error.code !== 'TableAlreadyExists') throw error;
      }
      return client;
    })().catch(error => {
      tablePromises.delete(tableName);
      throw error;
    });
    tablePromises.set(tableName, promise);
  }
  return tablePromises.get(tableName);
}

module.exports = { getTable };
