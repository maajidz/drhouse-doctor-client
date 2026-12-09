import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { createDoctorClient, newIdempotencyKey } from './index.js';

describe('doctor client', () => {
  it('creates an idempotency key the API will accept', () => {
    const key = newIdempotencyKey();
    assert.ok(key.length >= 8);
    assert.ok(key.length <= 128);
  });
});

describe('doctor device token', () => {
  const originalFetch = globalThis.fetch;
  const token = 'c'.repeat(48);
  const deviceId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('posts the android token and does not expect it back', async () => {
    const calls: { url: string; body: string; authorization: string }[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({
        url: String(input),
        body: String(init?.body ?? ''),
        authorization: (init?.headers as Record<string, string>).Authorization ?? '',
      });
      const path = String(input);
      const payload = path.endsWith('/revoke') ? { revoked: true } : { device_id: deviceId, platform: 'android' };
      return new Response(JSON.stringify(payload), { status: 200, headers: { 'content-type': 'application/json' } });
    }) as typeof fetch;

    const client = createDoctorClient({
      baseUrl: 'http://127.0.0.1:4000',
      getAccessToken: async () => 'session-token',
    });
    const registered = await client.registerDevice({ platform: 'android', push_token: token });
    const revoked = await client.revokeDevice({ platform: 'android', push_token: token });
    assert.equal(registered.device_id, deviceId);
    assert.equal('push_token' in registered, false);
    assert.equal(revoked.revoked, true);
    assert.equal(calls[0]?.url, 'http://127.0.0.1:4000/v1/doctors/me/devices');
    assert.equal(calls[1]?.url, 'http://127.0.0.1:4000/v1/doctors/me/devices/revoke');
    assert.equal(calls[0]?.authorization, 'Bearer session-token');
    assert.deepEqual(JSON.parse(calls[0]?.body ?? ''), { platform: 'android', push_token: token });
  });
});
