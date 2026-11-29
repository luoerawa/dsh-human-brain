import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createBrain } from '../src/brain.js';

function tmp() {
  return path.join(os.tmpdir(), 'hb-' + Math.random().toString(36).slice(2) + '.jsonl');
}

test('学会的技能进程序性记忆，且衰减很慢', async () => {
  const b = createBrain({ file: tmp() });
  const m = b.learn({ text: '会用口琴吹小星星' });
  assert.equal(m.layer, 'procedural');
  assert.equal(m.kind, 'skill');
  assert.ok(m.stability >= 90);
  const { retention } = await import('../src/decay.js');
  const old = { ...m, lastSeen: Date.now() - 365 * 86400000 };
  assert.ok(retention(old) >= 0.85, '一年没练也不该掉到 0.85 以下，实际 ' + retention(old));
});

test('技能列表能取出来', () => {
  const b = createBrain({ file: tmp() });
  b.learn({ text: '会做蛋炒饭' });
  b.remember({ text: '昨天吃了蛋炒饭' });
  const skills = b.skills();
  assert.equal(skills.length, 1);
  assert.ok(skills[0].text.includes('蛋炒饭'));
});

test('问“怎么做”时，技能比情景记忆更容易被想起', () => {
  const b = createBrain({ file: tmp() });
  b.learn({ text: '会煮泡面' });
  b.remember({ text: '昨天煮了一碗泡面' });
  const rows = b.recall('泡面怎么做');
  assert.equal(rows[0].layer, 'procedural', '第一条应是技能，实际 ' + rows[0].text);
});
