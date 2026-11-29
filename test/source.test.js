import test from 'node:test';
import assert from 'node:assert/strict';
import { newMemory } from '../src/store.js';
import { recall } from '../src/recall.js';

test('亲眼所见比道听途说更容易被想起', () => {
  const base = { text: '爹地今天不开心', kind: 'event', importance: 0.6, emotion: -0.5 };
  const seen = newMemory({ ...base, source: 'seen', credibility: 0.9 });
  const told = newMemory({ ...base, source: 'told', credibility: 0.9 });
  const inferred = newMemory({ ...base, source: 'inferred', credibility: 0.9 });
  const rows = recall([seen, told, inferred], '爹地 不开心');
  assert.equal(rows[0].id, seen.id);
  assert.ok(rows.findIndex((r) => r.id === inferred.id) > 0);
});

test('可信度低会被压分', () => {
  const high = newMemory({ text: '一件事', importance: 0.7, source: 'told', credibility: 0.95 });
  const low = newMemory({ text: '一件事', importance: 0.7, source: 'told', credibility: 0.2 });
  const rows = recall([high, low], '一件事');
  assert.equal(rows[0].id, high.id);
});
