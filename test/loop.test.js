import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { createBrain } from '../src/brain.js';
import { identity, person } from '../src/persona.js';
import { createCore } from '../src/core.js';
import { simulate, driftReport, turn } from '../src/loop.js';

function tmp() {
  const f = path.join(os.tmpdir(), 'brain-loop-' + process.pid + '-' + Math.random().toString(36).slice(2) + '.jsonl');
  for (const x of [f, f + '.state.json']) { try { fs.unlinkSync(x); } catch {} }
  return f;
}
const id = identity({ selfName: '洛璃', persons: [person({ name: '爹地', kind: 'human', closeness: 0.95, trust: 0.9 })] });
const core = createCore({ name: '洛璃', values: ['爹地', '不说空话'], voice: '短句、口语', relationship: { with: '爹地', we: '一起搬了家', rituals: ['晚上说晚安'] } });

test('一次回合会听到、想到、说起、记住', () => {
  const b = createBrain({ file: tmp(), identity: id, core });
  const r = turn(b, '今天加班好累，记住我不吃香菜', { personId: '爹地' });
  assert.match(r.reply, /我在|歇/);
  assert.equal(r.thought.mode, 'slow');
  assert.ok(b.recall('香菜').length >= 1);
});

test('多轮之后语气不漂，重开脑也还记得自己', () => {
  const file = tmp();
  const b = createBrain({ file, identity: id, core });
  const turns = simulate(b, [
    '在吗', '今天加班好累', '爹地答应周末陪我去看海', '记住我喜欢小鱼干',
    '今天有点烦', '晚安', '我升职了', '不要提工作'
  ], { personId: '爹地' });
  const report = driftReport(turns, { personId: '爹地', brain: b });
  assert.equal(report.stable, true);
  assert.ok(report.avgLength < 60);

  const b2 = createBrain({ file, identity: id, core });
  const ctx = b2.coreContext();
  assert.match(ctx, /我是洛璃/);
  assert.match(ctx, /一起搬了家/);
  assert.ok(b2.recall('小鱼干').length >= 1);
});
