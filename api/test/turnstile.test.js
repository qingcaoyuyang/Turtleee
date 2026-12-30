'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { verifyTurnstileToken } = require('../src/lib/turnstile');

test('Turnstile token must match hostname, action and run id', async () => {
  const originalFetch = global.fetch;
  const originalSecret = process.env.TURNSTILE_SECRET_KEY;
  process.env.TURNSTILE_SECRET_KEY = 'test-secret';
  let valid = true;
  global.fetch = async () => ({
    ok: true,
    json: async () => ({
      success: valid,
      hostname: 'tt.gesichen.top',
      action: 'leaderboard_submit',
      cdata: 'run-123'
    })
  });
  try {
    assert.equal(await verifyTurnstileToken('x'.repeat(30), '127.0.0.1', 'run-123'), true);
    assert.equal(await verifyTurnstileToken('x'.repeat(30), '127.0.0.1', 'other-run'), false);
    valid = false;
    assert.equal(await verifyTurnstileToken('x'.repeat(30), '127.0.0.1', 'run-123'), false);
  } finally {
    global.fetch = originalFetch;
    if (originalSecret == null) delete process.env.TURNSTILE_SECRET_KEY;
    else process.env.TURNSTILE_SECRET_KEY = originalSecret;
  }
});

test('Turnstile rejects missing tokens before calling the verifier', async () => {
  const originalSecret = process.env.TURNSTILE_SECRET_KEY;
  process.env.TURNSTILE_SECRET_KEY = 'test-secret';
  try {
    assert.equal(await verifyTurnstileToken('', '', 'run-123'), false);
  } finally {
    if (originalSecret == null) delete process.env.TURNSTILE_SECRET_KEY;
    else process.env.TURNSTILE_SECRET_KEY = originalSecret;
  }
});
