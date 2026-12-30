'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { hasAutomationSignals } = require('../src/lib/security');

function request(userAgent) {
  return { headers: { get: name => name.toLowerCase() === 'user-agent' ? userAgent : '' } };
}

test('server rejects declared browser automation', () => {
  assert.equal(hasAutomationSignals(request('Mozilla/5.0 Chrome/131'), { webdriver: true }), true);
  assert.equal(hasAutomationSignals(request('Mozilla/5.0 HeadlessChrome/131'), {}), true);
});

test('normal browsers without automation claims are accepted', () => {
  assert.equal(hasAutomationSignals(request('Mozilla/5.0 Chrome/131 Safari/537.36'), { webdriver: false, automation: false }), false);
});
