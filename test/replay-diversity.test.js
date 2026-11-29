import test from 'node:test';
import assert from 'node:assert';
import { selectReplay } from '../src/replay.js';

function mk(id, text, extra = {}) {
  return { id, text, kind: 'event', importance: 0.7, emotion: 0, createdAt: Date.now(), lastSeen: Date.now() - 86400000, ...extra };
}

test('同话题的多条不会被一夜全重放', () => {
  const mems = [
    mk('a', '厂里搬货 搬得手麻'),
    mk('b', '厂里搬货 夜班 手也麻'),
    mk('c', '厂里搬货 又是搬货'),
    mk('d', '晚上和爹地吃了火锅')
  ];
  const picked = selectReplay(mems, { limit: 2, now: Date.now() }).map((x) => x.m.id);
  assert.ok(picked.includes('d'), '火锅那条该被选进来，实际：' + picked.join(','));
  assert.ok(picked.length <= 2);
});

test('两天内的事更容易被重放', () => {
  const now = Date.now();
  const old = mk('old', '很久以前的事', { createdAt: now - 10 * 86400000, lastSeen: now - 86400000, importance: 0.6 });
  const fresh = mk('fresh', '昨天刚发生的事', { createdAt: now - 3600000, lastSeen: now - 3600000, importance: 0.6 });
  const picked = selectReplay([old, fresh], { limit: 1, now });
  assert.equal(picked[0].m.id, 'fresh');
});

test('回放会顺手把稳定度调高一点', async () => {
  const { replay } = await import('../src/replay.js');
  const m = mk('x', '值得记住的一天', { emotion: 0.8 });
  replay([m], { limit: 1, now: Date.now() });
  assert.ok(m.stability > 0, '应长出 stability');
  assert.ok(m.recalls >= 1);
});
