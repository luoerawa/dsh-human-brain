import test from 'node:test';
import assert from 'node:assert';
import { newMemory } from '../src/store.js';
import { encode } from '../src/encode.js';
import { recall } from '../src/recall.js';

test('来源和可信度真的存下来', () => {
  const m = newMemory({ text: '听说的', source: 'told', credibility: 0.5 });
  assert.equal(m.source, 'told');
  assert.equal(m.credibility, 0.5);
  const seen = encode({ text: '亲眼看到的', source: 'seen', credibility: 0.9 });
  assert.equal(seen.source, 'seen');
  assert.equal(seen.credibility, 0.9);
});

test('情绪很强时标记细节易损', () => {
  const hot = newMemory({ text: '那天吵得很凶', emotion: -0.9 });
  const calm = newMemory({ text: '普通的一天', emotion: -0.2 });
  assert.equal(hot.detailLossy, true);
  assert.equal(calm.detailLossy, false);
});

test('反复追问三次后，记忆自己开始不确定', () => {
  const m = newMemory({ text: '那天他说了几句话', source: 'told', credibility: 0.7 });
  const mems = [m];
  for (let i = 0; i < 3; i++) recall(mems, '那天他说了几句', { limit: 5 });
  assert.ok(m.asked >= 3, '应记录被问次数，实际 ' + m.asked);
  assert.equal(m.uncertain, true);
  assert.ok(String(m.uncertainWhy).includes('追问'));
});

test('只问一次不会变不确定', () => {
  const m = newMemory({ text: '昨天吃了面', source: 'told', credibility: 0.7 });
  recall([m], '昨天吃了啥', { limit: 5 });
  assert.ok(!m.uncertain, '一次追问不该标不确定');
});

test('被标不确定/细节易损的记忆，回答置信度会降', async () => {
  const { deliberate } = await import('../src/think.js');
  const base = { text: '那天在厂里搬货搬得很晚', importance: 0.6, createdAt: Date.now(), lastSeen: Date.now() };
  const solid = deliberate({ question: '厂里搬货', memories: [{ ...base, id: 'a' }] });
  const shaky = deliberate({ question: '厂里搬货', memories: [{ ...base, id: 'b', uncertain: true }] });
  assert.ok(shaky.confidence < solid.confidence, `应更保守：${shaky.confidence} < ${solid.confidence}`);
  assert.ok(String(shaky.feeling).length > 0, '应给出一句“记不太准”的说明');
});
