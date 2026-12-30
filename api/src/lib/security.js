'use strict';

const crypto = require('node:crypto');

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store'
};

function response(status, body) {
  return { status, headers: CORS_HEADERS, jsonBody: body };
}

function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function randomToken() {
  return crypto.randomBytes(32).toString('base64url');
}

function tokensEqual(token, expectedHash) {
  if (typeof token !== 'string' || typeof expectedHash !== 'string' || token.length < 20) return false;
  const actual = Buffer.from(sha256(token), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function header(request, name) {
  try {
    return request.headers.get(name) || '';
  } catch (error) {
    return '';
  }
}

function clientIp(request) {
  const forwarded = header(request, 'x-forwarded-for').split(',')[0].trim();
  return forwarded || header(request, 'x-client-ip') || header(request, 'x-azure-clientip') || '';
}

function clientContext(request) {
  const ip = clientIp(request) || 'unknown';
  const userAgent = header(request, 'user-agent').slice(0, 500);
  const language = header(request, 'accept-language').slice(0, 120);
  return {
    ipHash: sha256('ip|' + ip),
    deviceHash: sha256('device|' + userAgent + '|' + language)
  };
}

function hasAutomationSignals(request, signals) {
  const userAgent = header(request, 'user-agent');
  if (/HeadlessChrome|Playwright|Puppeteer|PhantomJS|Selenium|WebDriver/i.test(userAgent)) return true;
  if (!signals || typeof signals !== 'object') return false;
  return signals.webdriver === true || signals.automation === true;
}

module.exports = {
  CORS_HEADERS,
  response,
  sha256,
  randomToken,
  tokensEqual,
  clientIp,
  clientContext,
  hasAutomationSignals
};
