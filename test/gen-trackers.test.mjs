import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convert } from '../scripts/gen-trackers.mjs';

test('convert Disconnect services.json', () => {
  const list = convert({ categories: {
    Advertising: [{ Acme: { 'https://acme.test/': ['acme.test', 'ADS.acme.test'] } }],
    Analytics: [{ Acme: { 'https://acme.test/': ['stats.acme.test'] } }],
    Content: [{ Videos: { 'https://v.test/': ['v.test'] } }],
  } });
  assert.deepEqual(list, [{ company: 'Acme', category: 'ads', aliases: ['acme'], domains: ['acme.test', 'ads.acme.test', 'stats.acme.test'] }]);
});
