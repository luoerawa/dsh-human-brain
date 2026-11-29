import test from 'node:test';
import assert from 'node:assert';
import { ebbinghaus, retention, K_TAIL } from '../src/decay.js';

test('31 天以后继续衰减，而不是走平', () => {
  const r31 = ebbinghaus(31);
  const r60 = ebbinghaus(60);
  const r180 = ebbinghaus(180);
  assert.ok(r60 < r31, '60 天应低于 31 天');
  assert.ok(r180 < r60, '180 天应低于 60 天');
  assert.ok(r180 >= 0.03, '不低于地板 0.03');
});

test('尾部温和：半年后仍不是 0', () => {
  assert.ok(ebbinghaus(365) > 0.03);
});

test('retention 对普通记忆随时间下降', () => {
  const m = { text: 'x', createdAt: Date.now() - 90 * 86400000, lastSeen: Date.now() - 90 * 86400000, importance: 0.5, emotion: 0, recalls: 0 };
  const r = retention(m);
  assert.ok(r > 0 && r < 0.3, '90 天后应在 0~0.3 之间，实际 ' + r);
});
