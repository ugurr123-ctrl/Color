import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseProgressSnapshot } from '../src/native/storageRecovery.ts';

const snapshot = (updatedAt) => JSON.stringify({ updatedAt, progressByArtwork: { cat: { percent: 10 } } });

test('recovers a valid native snapshot if WebView progress is missing, truncated, or invalid', () => {
  for (const web of [null, '{"progress', '{}', '{"progressByArtwork":[]}']) {
    assert.equal(chooseProgressSnapshot(web, snapshot(7)), 'native');
  }
});
test('keeps the newest valid snapshot, and prefers the current WebView on ties', () => {
  assert.equal(chooseProgressSnapshot(snapshot(1), snapshot(5)), 'native');
  assert.equal(chooseProgressSnapshot(snapshot(5), snapshot(1)), 'web');
  assert.equal(chooseProgressSnapshot(snapshot(5), snapshot(5)), 'web');
  assert.equal(chooseProgressSnapshot(snapshot(1), '{"updatedAt":99}'), 'web');
  assert.equal(chooseProgressSnapshot('{}', null), 'neither');
});
