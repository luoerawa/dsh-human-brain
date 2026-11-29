import test from 'node:test';
import assert from 'node:assert/strict';
import { workspace, fastRecall, deliberate, reconstruct } from '../src/think.js';
import { newMemory } from '../src/store.js';

test('工作记忆只有几个格子，满了先丢不重要的', () => {
  const ws = workspace({ capacity: 3 });
  ws.add('A', { focus: 0.9 });
  ws.add('B', { focus: 0.8 });
  ws.add('C', { focus: 0.1 });
  ws.add('D', { focus: 0.7 });
  assert.equal(ws.contents().length, 3);
  assert.ok(!ws.contents().includes('C'));
});

test('没证据时承认没有记忆', () => {
  const out = deliberate({ question: '我上次说想吃什么', memories: [] });
  assert.equal(out.mode, 'slow');
  assert.equal(out.confidence <= 0.2, true);
  assert.match(out.feeling, /没有记忆/);
});

test('有印象但想不全，会提示话到嘴边', () => {
  const m = newMemory({ text: '好像是一种深海生物', importance: 0.5 });
  const out = deliberate({ question: '那种鱼叫什么', memories: [m] });
  assert.equal(out.tipOfTongue, true);
  assert.equal(out.needsCheck, true);
});

test('两段记忆矛盾时进入慢想并降低置信', () => {
  const a = newMemory({ text: '爹地明天不去上班，在家休息', importance: 0.8 });
  const b = newMemory({ text: '爹地明天要上班，还得早起', importance: 0.8 });
  const out = deliberate({ question: '爹地明天去上班吗', memories: [a, b] });
  assert.equal(out.mode, 'slow');
  assert.ok(out.conflicts.length > 0);
  assert.ok(out.confidence < 0.5);
});

test('重构缺字段时标不确定，不编造', () => {
  const m = newMemory({ text: '爹地答应周末带她去看海' });
  const r = reconstruct(m, { schema: ['时间', '地点', '同去的人'] });
  assert.equal(r.uncertain, true);
  assert.ok(r.filled.every((f) => f.uncertain && f.value === null));
});
