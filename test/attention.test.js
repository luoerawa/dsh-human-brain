import test from 'node:test';
import assert from 'node:assert/strict';
import { salience, reconsolidate } from '../src/attention.js';
import { newMemory } from '../src/store.js';
import { identity, person } from '../src/persona.js';

const id = identity({ selfName: '洛璃', persons: [person({ name: '爹地', kind: 'human', closeness: 0.9 })] });

test('普通天气没有情绪和自我相关那么显眼', () => {
  const boring = salience('今天天气一般', { identity: id, recent: [] });
  const hot = salience('爹地难过地说他撑不住了', { identity: id, recent: [] });
  assert.ok(hot.score > boring.score);
  assert.ok(hot.reasons.length > 0);
});

test('跟旧记忆矛盾的话会特别被注意', () => {
  const old = newMemory({ text: '爹地明天不上班，在家休息' });
  const s = salience('爹地明天要上班，还得早起', { identity: id, memories: [old] });
  assert.equal(s.conflict, true);
  assert.ok(s.reasons.includes('跟记得的不一样'));
});

test('重巩固会改写并留痕，不静默篡改', () => {
  const m = newMemory({ text: '爹地周末带我去看海' });
  const before = m.text;
  const out = reconsolidate(m, '地点改成了海边小镇', { now: 123 });
  assert.notEqual(out.text, before);
  assert.equal(out.revisions.length, 1);
  assert.equal(out.revisions[0].before, before);
  assert.equal(out.updatedAt, 123);
});

test('有冲突的重巩固会标记不确定', () => {
  const m = newMemory({ text: '爹地说明天不上班' });
  const out = reconsolidate(m, '明天要上班');
  assert.equal(out.uncertain, true);
  assert.equal(out.revisions[0].conflict, true);
});
