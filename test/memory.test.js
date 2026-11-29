import test from 'node:test';
import assert from 'node:assert/strict';
import { newMemory, retention, ebbinghaus, recall, reinforce, consolidate, createStore } from '../src/index.js';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

test('艾宾浩斯标准点', () => {
  assert.ok(Math.abs(ebbinghaus(1) - 0.33) < 0.005);
  assert.ok(Math.abs(ebbinghaus(6) - 0.25) < 0.005);
  assert.ok(Math.abs(ebbinghaus(31) - 0.21) < 0.005);
});

test('时间越久越淡，钉住不衰减', () => {
  const m = newMemory({ text: '一件普通的事', importance: 0.4, createdAt: Date.now() - 2 * 86400000 });
  const old = newMemory({ text: '一件普通的事', importance: 0.4, createdAt: Date.now() - 20 * 86400000 });
  assert.ok(retention(m) > retention(old));
  const pin = newMemory({ text: '钉住', pinned: true, createdAt: Date.now() - 365 * 86400000 });
  assert.equal(retention(pin), 1);
});

test('重要的和情绪重的事忘得慢', () => {
  const base = newMemory({ text: 'x', importance: 0.2, emotion: 0, createdAt: Date.now() - 3 * 86400000 });
  const hot = newMemory({ text: 'x', importance: 0.9, emotion: 0.9, createdAt: Date.now() - 3 * 86400000 });
  assert.ok(retention(hot) > retention(base));
});

test('回忆会强化，且能顺着链带出关联', () => {
  const a = newMemory({ text: '爹地喜欢吃小鱼干', kind: 'fact', importance: 0.9, people: ['爹地'] });
  const b = newMemory({ text: '一件无关的小事', kind: 'event', importance: 0.1, people: [] });
  a.links = [b.id];
  const got = recall([a, b], '小鱼干', { people: ['爹地'] });
  assert.ok(got.some((m) => m.id === a.id));
  assert.ok(got.some((m) => m.id === b.id && m.assoc));
  const before = a.recalls;
  reinforce([a, b], got);
  assert.equal(a.recalls, before + 1);
});

test('巩固把相近碎片压成摘要', () => {
  const t = Date.now();
  const rows = [1, 2, 3].map((i) => newMemory({ text: `爹地加班到很晚 第${i}天 很累`, kind: 'event', people: ['爹地'], createdAt: t + i * 60000 }));
  const out = consolidate(rows, { now: t + 300000 });
  assert.equal(out.length, 1);
  assert.equal(out[0].kind, 'summary');
  assert.equal(out[0].links.length, 3);
});

test('落盘可读回', () => {
  const f = path.join(os.tmpdir(), 'human-brain-test-' + process.pid + '.jsonl');
  try { fs.unlinkSync(f); } catch {}
  const s = createStore(f);
  s.append(newMemory({ text: '记住这句话' }));
  assert.equal(s.load().length, 1);
});
