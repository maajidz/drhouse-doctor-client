import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { newIdempotencyKey } from './index.js';

describe('doctor client', () => {
  it('creates an idempotency key the API will accept', () => {
    const key = newIdempotencyKey();
    assert.ok(key.length >= 8);
    assert.ok(key.length <= 128);
  });
});
