import test from 'node:test';
import assert from 'node:assert/strict';
import { voicePlan, say, consistencyCheck } from '../src/speak.js';
import { person } from '../src/persona.js';

const close = person({ name: '爹地', kind: 'human', closeness: 0.95, trust: 0.9 });
const stranger = person({ name: '路人', kind: 'human', closeness: 0.2, trust: 0.3 });

test('累的时候说得短，亲近的人面前软一点', () => {
  const tired = voicePlan({ mood: { valence: 0, arousal: 0.2, energy: 0.1 }, person: close });
  assert.equal(tired.length, '一句');
  const warm = voicePlan({ mood: { valence: 0.5, arousal: 0.4, energy: 0.7 }, person: close, intent: 'comfort' });
  assert.equal(warm.tone, '软一点');
});

test('安慰和拒绝不会共用一套腔调', () => {
  const a = say('comfort', { mood: { valence: 0, arousal: 0.3, energy: 0.6 }, person: close });
  const b = say('refuse', { mood: { valence: 0, arousal: 0.3, energy: 0.6 }, person: close });
  assert.notEqual(a, b);
  assert.match(a, /我在/);
  assert.match(b, /不想/);
});

test('装深沉的句子会被检查出来', () => {
  const r = consistencyCheck('这话我记下了。这个问题，我先不接。');
  assert.equal(r.ok, false);
  assert.ok(r.issues.length >= 2);
});

test('对亲近的人用“您”会被提醒', () => {
  const r = consistencyCheck('您今天还好吗？', { person: close });
  assert.ok(r.issues.some((x) => x.includes('您')));
});
