import test from 'node:test';
import assert from 'node:assert';
import { difficulty, stability, growStability, fsrsRetention, retention, DAY } from '../src/decay.js';

function mk(o = {}) {
  return { id: 'm', text: 'x', importance: 0.5, emotion: 0, createdAt: Date.now(), lastSeen: Date.now(), ...o };
}

test('重要的事稳定度更高', () => {
  const low = stability(mk({ importance: 0.1 }));
  const high = stability(mk({ importance: 0.9 }));
  assert.ok(high > low, `高重要度应更稳：${high} vs ${low}`);
});

test('难度：不重要、来源可疑、记混过更难', () => {
  const easy = difficulty(mk({ importance: 0.9, credibility: 0.9 }));
  const hard = difficulty(mk({ importance: 0.1, credibility: 0.3, uncertain: true }));
  assert.ok(hard > easy, `难记忆的难度应更高：${hard} vs ${easy}`);
  assert.ok(hard <= 1 && easy >= 0);
});

test('复习一次稳定度增长，且收益递减', () => {
  const m = mk({ importance: 0.6 });
  const s0 = stability(m);
  growStability(m);
  const s1 = m.stability;
  growStability(m);
  const s2 = m.stability;
  assert.ok(s1 > s0, '第一次复习应变稳');
  assert.ok(s2 > s1, '第二次也该涨');
  const r1 = s1 / s0, r2 = s2 / s1;
  assert.ok(r2 < r1, `相对增益应递减（间隔效应）：${r2.toFixed(3)} < ${r1.toFixed(3)}`);
});

test('有 stability 后走 FSRS，比艾宾浩斯慢一点', () => {
  const now = Date.now();
  const m = mk({ lastSeen: now - 10 * DAY });
  const oldR = retention(m, now);          // 无 stability → 艾宾浩斯
  m.stability = 30;                        // 很稳
  const newR = retention(m, now);
  assert.ok(newR > oldR, `稳的记忆 10 天后应更好记：${newR} vs ${oldR}`);
  assert.ok(fsrsRetention(m, now) > 0.5);
});

test('钉住的仍是 1', () => {
  const m = mk({ pinned: true, stability: 1, lastSeen: Date.now() - 999 * DAY });
  assert.equal(retention(m), 1);
});
