'use strict';

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const EXPECTED_HOSTNAME = 'tt.gesichen.top';
const EXPECTED_ACTION = 'leaderboard_submit';

async function verifyTurnstileToken(token, remoteIp, expectedCdata) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) throw new Error('真人验证服务尚未配置');
  if (typeof token !== 'string' || token.length < 20 || token.length > 4096) return false;

  const params = new URLSearchParams();
  params.set('secret', secret);
  params.set('response', token);
  if (remoteIp) params.set('remoteip', remoteIp);

  const response = await fetch(VERIFY_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params,
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error('真人验证服务暂时不可用');
  const result = await response.json();
  return result.success === true
    && result.hostname === EXPECTED_HOSTNAME
    && result.action === EXPECTED_ACTION
    && result.cdata === expectedCdata;
}

module.exports = { verifyTurnstileToken };
