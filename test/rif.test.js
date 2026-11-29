import test from 'node:test';
import assert from 'node:assert';
import { recall } from '../src/recall.js';

function mk(id, text, extra = {}) {
  return { id, text, importance: 0.5, emotion: 0, createdAt: Date.now(), lastSeen: Date.now(), recalls: 0, ...extra };
}

test('想起 A 会抑制同话题落选的 B', () => {
  const mems = [
    mk('a', '今天在厂里搬货，搬得手都麻了'),
    mk('b', '今天在厂里搬货，但是是夜班'),
    mk('c', '晚上吃了火锅')
  ];
  recall(mems, '厂里搬货', { limit: 1 });
  const b = mems.find((m) => m.id === 'b');
  assert.ok((b.inhibited || 0) >= 1, 'b 应被抑制');
  assert.ok(b.inhibitedAt > 0, '应记录抑制时间');
});

test('抑制会随时间消退，不永久压死', () => {
  const old = Date.now() - 10 * 3600000;
  const mems = [
    mk('a', '厂里搬货 手麻'),
    mk('b', '厂里搬货 夜班', { inhibited: 2, inhibitedAt: old }),
    mk('c', '火锅')
  ];
  const got = recall(mems, '厂里搬货', { limit: 2 });
  const ids = got.map((r) => r.id);
  assert.ok(ids.includes('b'), '抑制过期后 b 应能回来，实际 ' + ids.join(','));
});

test('pinned 记忆不会被抑制', () => {
  const mems = [
    mk('a', '厂里搬货 手麻'),
    mk('b', '厂里搬货 夜班', { pinned: true }),
    mk('c', '火锅')
  ];
  recall(mems, '厂里搬货', { limit: 1 });
  const b = mems.find((m) => m.id === 'b');
  assert.ok(!b.inhibited, 'pinned 不应被抑制');
});
