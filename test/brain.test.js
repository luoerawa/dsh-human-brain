import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { createBrain } from '../src/brain.js';
import { identity, person } from '../src/persona.js';
import { createCore } from '../src/core.js';

function tmp() {
  const f = path.join(os.tmpdir(), 'brain-' + process.pid + '-' + Math.random().toString(36).slice(2) + '.jsonl');
  try { fs.unlinkSync(f); } catch {}
  try { fs.unlinkSync(f + '.state.json'); } catch {}
  return f;
}

const id = identity({ selfName: '洛璃', persons: [person({ name: '爹地', kind: 'human', closeness: 0.95 }), person({ name: '大肥鱼', kind: 'oc', closeness: 0.8 })] });
const core = createCore({ name: '洛璃', values: ['爹地'], voice: '短句', relationship: { with: '爹地', we: '一起搬家' } });

test('完整流程：听见、记住、想起、思考、睡一觉', async () => {
  const b = createBrain({ file: tmp(), identity: id, core });
  b.hear('爹地说周末带我去看海', { focus: 0.9 });
  assert.equal(b.status().sensory, 1);
  const m = b.remember({ text: '爹地答应周末带我去看海', kind: 'promise', importance: 0.6, emotion: 0.6 });
  assert.ok(m.importance > 0.6);
  assert.ok(m.people.includes('爹地'));

  const got = b.recall('看海');
  assert.ok(got.length >= 1);

  const thought = b.think('爹地周末带我去哪');
  assert.ok(['fast', 'slow'].includes(thought.mode));
  assert.ok(thought.confidence > 0);

  const before = b.status().memories;
  await b.sleep({ model: false });
  assert.ok(b.status().memories >= before);
});

test('睡眠会把相近碎片压成摘要', async () => {
  const b = createBrain({ file: tmp(), identity: id, core });
  const t = Date.now();
  for (let i = 1; i <= 3; i++) b.remember({ text: `爹地加班到很晚 第${i}天 很累`, kind: 'event', people: ['爹地'], createdAt: t + i * 60000, importance: 0.5 });
  const res = await b.sleep({ now: t + 600000, model: false });
  assert.ok(res.summaries.length >= 1);
});

test('情绪会推动，也会回落', () => {
  const b = createBrain({ file: tmp(), identity: id, core });
  b.hear('今天好开心，谢谢你', { focus: 1 });
  assert.ok(b.mood.valence > 0);
  const tired = b.choose([
    { id: '出门', utility: 0.6, energyCost: 0.8 },
    { id: '躺着', utility: 0.5, energyCost: 0.05, comfort: true }
  ]);
  assert.ok(tired.id === '躺着');
});

test('核心上下文始终带着自己是谁', () => {
  const b = createBrain({ file: tmp(), identity: id, core });
  const d = b.coreContext();
  assert.match(d, /我是洛璃/);
  assert.match(d, /一起搬家/);
});
