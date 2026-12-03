import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os'; import path from 'node:path'; import fs from 'node:fs';
import { createBrain } from '../src/brain.js';
import { identity } from '../src/persona.js';

const id = identity({ selfName: '洛伊', persons: [{ id: 'p_die', name: '爹地' }, { id: 'p_wang', name: '老王' }] });
const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rel-')), 'b.jsonl');

test('关系能落盘、能查某一刻、能看履历', () => {
  const b = createBrain({ file, identity: id });
  b.relate({ a: 'p_die', b: 'p_wang', type: '朋友', at: 100 });
  b.relate({ a: 'p_die', b: 'p_wang', type: '疏远', at: 300 });
  assert.equal(b.relationAt('p_die', 'p_wang', 200).type, '朋友');
  assert.equal(b.relationAt('p_die', 'p_wang', 400).type, '疏远');
  assert.equal(b.relationHistory('p_die', 'p_wang').length, 2);
});

test('重新打开（同一文件）关系还在', () => {
  const b2 = createBrain({ file, identity: id });
  assert.equal(b2.relationHistory('p_die', 'p_wang').length, 2);
});
