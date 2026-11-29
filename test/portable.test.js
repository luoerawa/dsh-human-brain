import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { createBrain } from '../src/brain.js';
import { identity, person } from '../src/persona.js';
import { createCore } from '../src/core.js';
import { exportBrain, importBrain } from '../src/portable.js';

function mk() {
  const f = path.join(os.tmpdir(), 'hb-export-' + process.pid + '-' + Math.random().toString(36).slice(2) + '.jsonl');
  return createBrain({ file: f, identity: identity({ selfName: '洛璃', persons: [person({ name: '爹地', kind: 'human', closeness: 0.9 })] }), core: createCore({ name: '洛璃', values: ['爹地'] }) });
}

test('导出再导入，记忆和情绪都在', () => {
  const a = mk();
  a.remember({ text: '爹地喜欢小鱼干', kind: 'fact', importance: 0.8 });
  a.remember({ text: '周末去看海', kind: 'promise', importance: 0.9 });
  a.mood.valence = 0.6;
  const dump = exportBrain(a);
  assert.equal(dump.memories.length, 2);
  assert.equal(dump.identity.selfName, '洛璃');

  const b = mk();
  const r = importBrain(b, dump, { merge: false });
  assert.equal(r.total, 2);
  assert.ok(b.recall('小鱼干').length >= 1);
  assert.equal(b.mood.valence, 0.6);
});

test('合并导入不会重复已有 id', () => {
  const a = mk();
  a.remember({ text: '一件事' });
  const dump = exportBrain(a);
  const r = importBrain(a, dump, { merge: true });
  assert.equal(r.added, 0);
  assert.equal(a.memories.length, 1);
});
