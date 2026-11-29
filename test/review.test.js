import test from 'node:test';
import assert from 'node:assert/strict';
import { newMemory } from '../src/store.js';
import { scheduleReview, dueReviews, reviewState } from '../src/review.js';

const DAY = 86400000;
const now = Date.now();

test('第一次答对隔 1 天，第二次 6 天，再往后按 ease 拉长', () => {
  const m = newMemory({ text: '爹地喜欢小鱼干' });
  let s = scheduleReview(m, 5, now);
  assert.equal(s.intervalDays, 1);
  s = scheduleReview(m, 5, now + DAY);
  assert.equal(s.intervalDays, 6);
  s = scheduleReview(m, 5, now + 7 * DAY);
  assert.ok(s.intervalDays > 6);
});

test('答错就从头来', () => {
  const m = newMemory({ text: '一件事' });
  scheduleReview(m, 5, now);
  scheduleReview(m, 5, now + DAY);
  const s = scheduleReview(m, 1, now + 7 * DAY);
  assert.equal(s.reps, 0);
  assert.equal(s.intervalDays, 1);
});

test('到点的复习会被列出来', () => {
  const m = newMemory({ text: '到点' });
  scheduleReview(m, 5, now - 3 * DAY);
  const rows = dueReviews([m], { now });
  assert.equal(rows.length, 1);
  const future = newMemory({ text: '没到' });
  scheduleReview(future, 5, now);
  assert.equal(dueReviews([future], { now }).length, 0);
});

test('复习状态可读', () => {
  const m = newMemory({ text: 'x' });
  scheduleReview(m, 4, now);
  const st = reviewState(m);
  assert.equal(st.reps, 1);
  assert.ok(st.dueAt > now);
});
