import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.TOKEN_SECRET ??= 'test-secret';
process.env.PAYMENT_URL ??= 'http://127.0.0.1:9';
process.env.DB_PATH = ':memory:';

const { applyCoupon, couponIsUsable } = await import('../src/discounts.ts');

const base = { code: 'SPRING', percentOff: 20, expiresAt: null, maxUses: null, uses: 0 };

test('a coupon without expiry or limit is usable', () => {
  assert.equal(couponIsUsable(base), true);
});

test('an expired coupon is not usable', () => {
  const coupon = { ...base, expiresAt: '2026-01-01T00:00:00Z' };
  assert.equal(couponIsUsable(coupon, new Date('2026-02-01T00:00:00Z')), false);
});

test('a used-up coupon is not usable', () => {
  assert.equal(couponIsUsable({ ...base, maxUses: 3, uses: 3 }), false);
});

test('applyCoupon splits discount and total', () => {
  assert.deepEqual(applyCoupon(5000, base), { discountCents: 1000, totalCents: 4000 });
});
