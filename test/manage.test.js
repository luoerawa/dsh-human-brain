import test from 'node:test';
import assert from 'node:assert/strict';
import { newMemory } from '../src/store.js';
import { listMemories, deleteMemory, setPinned, restoreMemory } from '../src/manage.js';

const rows = [
  newMemory({ text: '爹地喜欢小鱼干', kind: 'fact', importance: 0.8, people: ['爹地'] }),
  newMemory({ text: '周末去看海', kind: 'promise', importance: 0.9, people: ['爹地'] }),
  newMemory({ text: '一件普通的事', kind: 'event', importance: 0.3 })
];

test('能按关键词和类型列出', () => {
  assert.equal(listMemories(rows, { query: '小鱼干' }).length, 1);
  assert.equal(listMemories(rows, { kind: 'promise' }).length, 1);
  assert.equal(listMemories(rows).length, 3);
});

test('软删默认保留，硬删才移除', () => {
  const r = deleteMemory(rows, rows[2].id);
  assert.equal(r.ok, true);
  assert.equal(listMemories(rows).length, 2);
  assert.equal(rows[2].deleted, true);
  restoreMemory(rows, rows[2].id);
  assert.equal(listMemories(rows).length, 3);
  deleteMemory(rows, rows[2].id, { hard: true });
  assert.equal(rows.length, 2);
});

test('钉住会把重要度抬到至少 0.8', () => {
  const one = newMemory({ text: '一件普通的事', kind: 'event', importance: 0.3 });
  const r = setPinned([one], one.id, true);
  assert.equal(r.pinned, true);
  assert.ok(one.importance >= 0.8);
});
