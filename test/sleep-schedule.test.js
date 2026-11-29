import test from 'node:test';
import assert from 'node:assert/strict';
import { newMemory } from '../src/store.js';
import { promise } from '../src/prospective.js';
import { decoupleEmotion, emotionalSummary } from '../src/emotion-sleep.js';
import { planReminders, fireDue, quietShift } from '../src/scheduler.js';

const now = Date.now();

test('旧记忆的情绪会淡，但事和重要度还在', () => {
  const m = newMemory({ text: '那天吵得很凶', kind: 'event', emotion: -0.9, importance: 0.7, createdAt: now - 10 * 86400000 });
  const before = m.emotion;
  const changed = decoupleEmotion([m], { now });
  assert.deepEqual(changed, [m.id]);
  assert.ok(Math.abs(m.emotion) < Math.abs(before));
  assert.equal(m.text, '那天吵得很凶');
  assert.equal(m.importance, 0.7);
  assert.equal(m.sobered, true);
});

test('新记忆和钉住的记忆不脱钩', () => {
  const fresh = newMemory({ text: '刚刚发生', emotion: -0.8, createdAt: now - 1000 });
  const pinned = newMemory({ text: '钉住', emotion: -0.8, pinned: true, createdAt: now - 30 * 86400000 });
  const changed = decoupleEmotion([fresh, pinned], { now });
  assert.equal(changed.length, 0);
});

test('提醒会避开深夜并去重', () => {
  // 用固定的白天时刻：否则晚上跑测试会被安静时段（23:00-8:00）整体推后
  const noon = new Date(2026, 0, 1, 12, 0, 0, 0).getTime();
  const p = promise({ text: '去看海', dueAt: noon + 10 * 60000 });
  p.remindedAt = noon - 1000;
  const plans = planReminders([p], { now: noon + 60000 });
  assert.equal(plans.length, 0); // 刚提醒过
  const p2 = promise({ text: '买鱼干', dueAt: noon + 10 * 60000 });
  const plans2 = planReminders([p2], { now: noon + 60000 });
  assert.equal(plans2.length, 1);
  assert.equal(fireDue(plans2, [p2], { now: noon + 20 * 60000 }).length, 1);
});

test('安静时段会推到早上', () => {
  const late = new Date(2026, 0, 1, 23, 30).getTime();
  const shifted = quietShift(late);
  const d = new Date(shifted);
  assert.equal(d.getHours(), 8);
});
