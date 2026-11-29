import test from 'node:test';
import assert from 'node:assert/strict';
import { newMemory } from '../src/store.js';
import { consolidateWithModel } from '../src/consolidate-llm.js';

const t = Date.now();
const rows = [1, 2, 3].map((i) => newMemory({
  text: `爹地加班到很晚 第${i}天 回来时很累`,
  kind: 'event', people: ['爹地'], createdAt: t + i * 60000, emotion: -0.4
}));

test('模型可用时用模型摘要', async () => {
  const fake = async () => '那几天爹地一直加班到很晚，回来时很累，我有点心疼。';
  const out = await consolidateWithModel(rows, { chat: fake, now: t + 600000 });
  assert.equal(out.length, 1);
  assert.equal(out[0].by, 'model');
  assert.match(out[0].text, /心疼/);
  assert.equal(out[0].links.length, 3);
});

test('模型失败时退回规则摘要，不丢记忆', async () => {
  const bad = async () => { throw new Error('rate limit'); };
  const out = await consolidateWithModel(rows, { chat: bad, now: t + 600000 });
  assert.equal(out.length, 1);
  assert.equal(out[0].by, 'rule');
  assert.ok(out[0].text.length > 0);
});

test('没有 chat 时也能产出规则摘要', async () => {
  const out = await consolidateWithModel(rows, { now: t + 600000 });
  assert.equal(out[0].by, 'rule');
});
