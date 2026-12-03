import test from 'node:test';
import assert from 'node:assert/strict';
import { createPeople, recallFor, recallAbout, relationAt, relationHistory, canSee, validAt } from '../src/multi.js';

const people = createPeople([
  { id: 'p_die', name: '爹地', aliases: ['洛尔', '哥'] },
  { id: 'p_li', name: '洛璃' },
  { id: 'p_yi', name: '洛伊' },
  { id: 'p_xi', name: '洛汐' },
  { id: 'p_wang', name: '老王' }
]);

const mem = (o) => ({ id: o.id, text: o.text || '', about: o.about || [], by: o.by || '', audience: o.audience ?? 'all', validFrom: o.validFrom ?? 0, validTo: o.validTo ?? null, ...o });

const memories = [
  mem({ id: 'm1', text: '爹地喜欢吃辣', about: ['p_die'], by: 'p_die' }),                       // 公开
  mem({ id: 'm2', text: '爹地在吃药，别催', about: ['p_die'], by: 'p_die', audience: ['p_li'] }), // 只给洛璃
  mem({ id: 'm3', text: '洛璃会做蛋炒饭', about: ['p_li'], by: 'p_li' }),
  mem({ id: 'm4', text: '洛伊在改星海', about: ['p_yi'], by: 'p_yi', audience: ['p_die'] }),
  mem({ id: 'm5', text: '洛汐怕黑', about: ['p_xi'], by: 'p_li', audience: ['p_li', 'p_die'] }),
  mem({ id: 'm6', text: '老王欠爹地一顿饭', about: ['p_wang'], by: 'p_die', audience: ['p_die'] })
];

test('别名合并：爹地/洛尔/哥 是同一个人', () => {
  assert.equal(people.resolve('洛尔'), 'p_die');
  assert.equal(people.resolve('哥'), 'p_die');
  assert.equal(people.resolve('爹地'), 'p_die');
  assert.equal(people.resolve('不存在的人'), null);
});

test('同名实体可合并，别名保留', () => {
  const p = createPeople([{ id: 'a', name: '阿婆' }, { id: 'b', name: '奶奶', aliases: ['外婆'] }]);
  p.merge('a', 'b');
  assert.equal(p.resolve('奶奶'), 'a');
  assert.equal(p.resolve('外婆'), 'a');
});

test('视角一：问洛璃只出她知道的，不串爹地私事', () => {
  const rows = recallFor(memories, 'p_li').map((m) => m.id);
  assert.ok(rows.includes('m2'), '洛璃能看到只给她的 m2');
  assert.ok(rows.includes('m3'), '洛璃自己的事');
  assert.ok(rows.includes('m5'), '她讲的事她也能看');
  assert.ok(!rows.includes('m6'), '老王欠饭是爹地私事，不能串给洛璃');
  assert.ok(!rows.includes('m4'), '洛伊的私事不串给洛璃');
});

test('视角二：谁能知道爹地的什么', () => {
  const li = recallAbout(memories, 'p_die', 'p_li').map((m) => m.id);
  assert.deepEqual(li.sort(), ['m1', 'm2']);
  const yi = recallAbout(memories, 'p_die', 'p_yi').map((m) => m.id);
  assert.deepEqual(yi, ['m1'], '洛伊只知道公开那条');
});

test('无授权不串：白名单外的人看不到', () => {
  assert.equal(canSee(memories[1], 'p_wang'), false);
  assert.equal(canSee(memories[1], 'p_li'), true);
  assert.equal(canSee(memories[0], 'p_wang'), true);
});

test('事实有效期：过期的不再召回', () => {
  const m = mem({ id: 'x', about: ['p_die'], validFrom: 100, validTo: 200 });
  assert.equal(validAt(m, 150), true);
  assert.equal(validAt(m, 250), false);
  assert.ok(!recallFor([m], 'p_die', { now: 250 }).length);
});

test('关系履历：能查到某一刻的关系', () => {
  const events = [
    { a: 'p_die', b: 'p_wang', type: '朋友', at: 100 },
    { a: 'p_die', b: 'p_wang', type: '疏远', at: 300 }
  ];
  assert.equal(relationAt(events, 'p_die', 'p_wang', 200).type, '朋友');
  assert.equal(relationAt(events, 'p_die', 'p_wang', 400).type, '疏远');
  assert.equal(relationHistory(events, 'p_die', 'p_wang').length, 2);
});

test('三十条交叉记忆：不同视角拿到的集合不同', () => {
  const big = [];
  const ids = ['p_die', 'p_li', 'p_yi', 'p_xi', 'p_wang'];
  for (let i = 0; i < 30; i++) {
    const owner = ids[i % 5];
    big.push(mem({ id: 'b' + i, text: '第' + i + '条关于' + owner, about: [owner], by: owner, audience: i % 3 === 0 ? 'all' : (i % 3 === 1 ? ['p_die'] : [owner]) }));
  }
  const sets = ids.map((id) => recallFor(big, id).map((m) => m.id).join(','));
  assert.equal(new Set(sets).size, 5, '五个人的可见集合应各不相同');
  const wangView = recallFor(big, 'p_wang');
  assert.ok(wangView.every((m) => m.audience === 'all' || (Array.isArray(m.audience) && m.audience.includes('p_wang')) || (m.about || []).includes('p_wang')));
});
