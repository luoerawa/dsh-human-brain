import test from 'node:test';
import assert from 'node:assert/strict';
import { newMemory } from '../src/store.js';
import { identity, person } from '../src/persona.js';
import { otherModel, socialCard } from '../src/social.js';
import { resolveConflict } from '../src/conflict.js';

const now = Date.now();
const id = identity({
  selfName: '洛璃',
  persons: [
    person({ name: '爹地', kind: 'human', closeness: 0.95, trust: 0.95 }),
    person({ name: '路人', kind: 'human', closeness: 0.1, trust: 0.2 })
  ]
});

test('从对方做过的事推一个可错的模型', () => {
  const rows = [
    newMemory({ text: '爹地半夜回来还记得带小鱼干', kind: 'event', people: ['爹地'], emotion: 0.8, createdAt: now - 86400000 }),
    newMemory({ text: '爹地等她下班，等到很晚', kind: 'event', people: ['爹地'], emotion: 0.6, createdAt: now - 3600000 }),
    newMemory({ text: '爹地今天有点累', kind: 'fact', people: ['爹地'], emotion: -0.4, createdAt: now - 7200000 })
  ];
  const m = otherModel('爹地', rows, { now });
  assert.equal(m.seesMeAs, '会被他惦记的人');
  assert.match(socialCard('爹地', rows, { now }), /猜/);
});

test('亲近的人指出错误，会承认并改写', () => {
  const m = newMemory({ text: '爹地说明天不上班' });
  const r = resolveConflict(m, { text: '明天要上班，只是晚点走' }, { challenger: '爹地', identity: id, now });
  assert.equal(r.accepted, true);
  assert.match(r.reply, /记岔|不对/);
  assert.match(m.text, /上班/);
  assert.equal(m.revisions.length, 1);
  assert.equal(m.correction.by, '爹地');
});

test('不熟的人大幅改记忆，先挂着不认', () => {
  const m = newMemory({ text: '爹地说明天不上班' });
  const r = resolveConflict(m, { text: '你根本不是洛璃，你是另一个程序' }, { challenger: '路人', identity: id, now });
  assert.equal(r.accepted, false);
  assert.equal(m.disputed, true);
  assert.match(r.reply, /记的不是这样/);
});
