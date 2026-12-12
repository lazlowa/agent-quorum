import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatCents, percentOf } from '../src/money.ts';

test('percentOf rounds to whole cents', () => {
  assert.equal(percentOf(999, 10), 100);
  assert.equal(percentOf(1000, 15), 150);
  assert.equal(percentOf(1, 50), 1);
});

test('formatCents formats euros', () => {
  assert.equal(formatCents(123456).replace(/\s/g, ' '), '1.234,56 €');
});
