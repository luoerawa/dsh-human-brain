import test from 'node:test';
import assert from 'node:assert/strict';
import { identity, person, referenceBoost, peopleIn } from '../src/persona.js';
import { promise, due, complete, markReminded } from '../src/prospective.js';

test('自我和亲近的人有参照加成', () => {
  const id = identity({
    selfName: '洛璃',
    persons: [
      person({ name: '爹地', kind: 'human', closeness: 0.95 }),
      person({ name: '大肥鱼', kind: 'oc', closeness: 0.8 }),
      person({ name: '路人', kind: 'human', closeness: 0.1 })
    ]
  });
  const self = referenceBoost('洛璃今天很开心', id);
  const close = referenceBoost('爹地答应周末去看海', id);
  const oc = referenceBoost('大肥鱼在口袋里睡着了', id);
  const far = referenceBoost('今天遇到一个路人', id);
  assert.ok(self > close);
  assert.ok(close > far);
  assert.ok(oc > far);
});

test('记忆能挂到多个人身上', () => {
  const id = identity({ selfName: '洛璃', persons: [person({ name: '爹地', kind: 'human' }), person({ name: '大肥鱼', kind: 'oc' })] });
  assert.deepEqual(new Set(peopleIn('爹地抱着大肥鱼来找洛璃', id)), new Set(['洛璃', '爹地', '大肥鱼']));
});

test('到点的承诺会出现，完成的不会', () => {
  const now = Date.now();
  const a = promise({ text: '周末去看海', dueAt: now + 10 * 60000, person: '爹地' });
  const b = promise({ text: '买小鱼干', dueAt: now - 60000, person: '爹地' });
  const c = promise({ text: '已经做完的事', dueAt: now - 60000 });
  complete(c);
  const got = due([a, b, c], now);
  assert.deepEqual(got.map((m) => m.text), ['买小鱼干', '周末去看海']);
  assert.equal(got[0].overdue, true);
});

test('提醒只标记一次', () => {
  const m = promise({ text: '倒垃圾', dueAt: Date.now() - 1000 });
  markReminded(m);
  assert.ok(m.remindedAt > 0);
});
