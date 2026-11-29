import test from 'node:test';
import assert from 'node:assert/strict';
import { newMemory } from '../src/store.js';
import { reflect, reflectWithModel } from '../src/reflect.js';
import { adaptiveForget, interfere } from '../src/forget.js';

const now = Date.now();
const rows = [
  newMemory({ text: '爹地今天加班到很晚', kind: 'event', people: ['爹地'], emotion: -0.5, importance: 0.6, createdAt: now - 86400000 }),
  newMemory({ text: '爹地又加班，回来时没吃饭', kind: 'event', people: ['爹地'], emotion: -0.6, importance: 0.6, createdAt: now - 3600000 }),
  newMemory({ text: '爹地说项目很赶，还要忙一周', kind: 'fact', people: ['爹地'], emotion: -0.3, importance: 0.5, createdAt: now - 7200000 })
];

test('多条经历会反思成一条判断', () => {
  const out = reflect(rows, { now });
  assert.equal(out.length, 1);
  assert.equal(out[0].kind, 'insight');
  assert.match(out[0].text, /爹地/);
  assert.equal(out[0].links.length, 3);
});

test('模型反思可以替换措辞，失败保留规则版', async () => {
  for (const m of rows) delete m.reflectedAt;
  const good = await reflectWithModel(rows, { now, chat: async () => '爹地最近很累，我想让他少熬一点。' });
  assert.match(good[0].text, /少熬/);
  for (const m of rows) delete m.reflectedAt;
  const bad = await reflectWithModel(rows, { now, chat: async () => { throw new Error('x'); } });
  assert.equal(bad[0].kind, 'insight');
});

test('低价值又久不用的记忆会沉底，但不删', () => {
  const old = newMemory({ text: '很久以前的琐事', importance: 0.1, createdAt: now - 30 * 86400000 });
  const got = adaptiveForget([old], { now });
  assert.equal(got.length, 1);
  assert.equal(got[0].sunk, true);
  assert.ok(got[0].text);
});

test('新记忆会干扰高度相似的旧记忆', () => {
  const a = newMemory({ text: '爹地周末带我去看海', importance: 0.7 });
  const b = newMemory({ text: '爹地周末带我去看海了', importance: 0.7 });
  const hit = interfere([a, b], b);
  assert.deepEqual(hit, [a.id]);
  assert.ok(a.importance < 0.7);
});
