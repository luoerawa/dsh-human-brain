// 多主体验收：5 个人、30 条交叉记忆，跑 5 项检查
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { createBrain } from '../src/brain.js';
import { createPeople, recallFor, recallAbout, relationAt } from '../src/multi.js';
import { identity } from '../src/persona.js';

const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'acc-')), 'brain.jsonl');
const people = createPeople([
  { id: 'p_die', name: '爹地', aliases: ['洛尔', '哥'] },
  { id: 'p_li', name: '洛璃' },
  { id: 'p_yi', name: '洛伊' },
  { id: 'p_xi', name: '洛汐' },
  { id: 'p_wang', name: '老王' }
]);
const id = identity({ selfName: '洛伊', persons: people.list().map((p) => ({ id: p.id, name: p.name, aliases: p.aliases, closeness: 0.5 })) });
const b = createBrain({ file, identity: id });

const names = ['p_die', 'p_li', 'p_yi', 'p_xi', 'p_wang'];
// 30 条：每 5 条一个主人；可见性循环 = 公开 / 只给爹地 / 只给自己
for (let i = 0; i < 30; i++) {
  const owner = names[i % 5];
  const audience = i % 3 === 0 ? 'all' : (i % 3 === 1 ? ['p_die'] : [owner]);
  b.remember({ text: `第${i}条 关于${owner} 的事`, about: [owner], by: owner, audience });
}
// 一条明确的私事：只给洛璃
b.remember({ text: '私事：爹地在吃药', about: ['p_die'], by: 'p_die', audience: ['p_li'] });
// 关系履历
const rel = [
  { a: 'p_die', b: 'p_wang', type: '朋友', at: 100 },
  { a: 'p_die', b: 'p_wang', type: '疏远', at: 300 }
];

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n); } };

const views = names.map((n) => recallFor(b.viewOf(n), n).map((m) => m.id).join(','));
ok(new Set(views).size === 5, '五个人看到的集合各不相同');

const li = b.viewOf('p_li').map((m) => m.text);
ok(li.some((t) => t.includes('吃药')), '只给洛璃的私事，洛璃能看到');

const wang = b.viewOf('p_wang').map((m) => m.text);
ok(!wang.some((t) => t.includes('吃药')), '无授权不串：老王看不到');

const know = b.knowsAbout('p_die', 'p_li').map((m) => m.text);
const knowW = b.knowsAbout('p_die', 'p_wang').map((m) => m.text);
ok(know.length > knowW.length && knowW.every((t) => !t.includes('吃药')), '「谁知道爹地什么」按权限不同');

ok(people.resolve('洛尔') === 'p_die' && people.resolve('哥') === 'p_die', '别名能合并');

ok(relationAt(rel, 'p_die', 'p_wang', 200).type === '朋友' && relationAt(rel, 'p_die', 'p_wang', 400).type === '疏远', '关系变化可追溯');

console.log(`\n通过 ${pass}，失败 ${fail}`);
process.exit(fail ? 1 : 0);
