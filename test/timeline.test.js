import test from 'node:test';
import assert from 'node:assert/strict';
import { newMemory } from '../src/store.js';
import { buildTimeline } from '../src/timeline.js';

test('按天分组并按时间排序', () => {
  const now = Date.now();
  const rows = [
    newMemory({ text: '第二天的事', kind: 'event', createdAt: now - 86400000 }),
    newMemory({ text: '第一天的事', kind: 'event', createdAt: now - 2 * 86400000 }),
    newMemory({ text: '同一天的晚上', kind: 'event', createdAt: now - 2 * 86400000 + 3600000 })
  ];
  const t = buildTimeline(rows, { now });
  assert.equal(t.days.length, 2);
  assert.equal(t.days[0].items.length, 2);
  assert.equal(t.days[0].date < t.days[1].date, true);
  assert.ok(t.stats.memories === 3);
});
