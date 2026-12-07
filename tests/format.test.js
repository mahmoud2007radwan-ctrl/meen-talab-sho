import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatFils, parseDinarToFils, toLocalInputValue, fromLocalInputValue } from '../src/utils/format.js';

test('formatFils shows three decimals', () => {
  assert.equal(formatFils(4500), '4.500 دينار');
  assert.equal(formatFils(0), '0.000 دينار');
});

test('parseDinarToFils converts valid dinar text to fils', () => {
  assert.equal(parseDinarToFils('4.5'), 4500);
  assert.equal(parseDinarToFils('1,250'), 1250);
  assert.equal(parseDinarToFils('1،250'), 1250);
  assert.equal(parseDinarToFils('0'), 0);
});

test('parseDinarToFils rejects invalid input', () => {
  assert.equal(parseDinarToFils('abc'), null);
  assert.equal(parseDinarToFils('1.0005'), null);
  assert.equal(parseDinarToFils(''), null);
  assert.equal(parseDinarToFils('-1'), null);
});

test('local date round-trips through ISO', () => {
  const iso = '2026-11-19T12:30:00.000Z';
  const local = toLocalInputValue(iso);
  assert.equal(new Date(fromLocalInputValue(local)).toISOString(), iso);
});
