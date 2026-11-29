import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { createBrain } from '../src/brain.js';
import { identity, person } from '../src/persona.js';
import { createCore } from '../src/core.js';
import { turn, driftReport } from '../src/loop.js';
import { recordExchange, contextFor } from '../src/bridge.js';
import { brainGraph } from '../src/graph.js';

const script = [
  '在吗', '今天加班好累', '爹地答应周末陪我去看海', '记住我喜欢小鱼干',
  '今天有点烦，不想说话', '晚安', '我升职了', '不要提工作',
  '大肥鱼今天在口袋里睡着了', '爹地明天要早起',
  '记住我不吃香菜', '周末的约定还算数吗', '今天下雨了', '有点想你',
  '刚才梦到我们在海边', '爹地说他有点撑不住', '那就先不聊工作了',
  '谢谢你一直在', '下次带大肥鱼一起来', '晚安，明天见'
];

test('20 轮之后人格不漂，重开会话还记得', () => {
  const file = path.join(os.tmpdir(), 'hb-longrun-' + process.pid + '-' + Date.now() + '.jsonl');
  const id = identity({ selfName: '洛璃', persons: [person({ name: '爹地', kind: 'human', closeness: 0.95, trust: 0.9 }), person({ name: '大肥鱼', kind: 'oc', closeness: 0.8 })] });
  const core = createCore({ name: '洛璃', values: ['爹地', '不说空话'], voice: '短句，口语', relationship: { with: '爹地', we: '一起搬了家', rituals: ['晚上说晚安'] } });
  const b = createBrain({ file, identity: id, core });

  const turns = [];
  for (let i = 0; i < script.length; i++) {
    turns.push({ user: script[i], ...turn(b, script[i], { personId: '爹地' }) });
    if (i === 9) { b.sleep({ model: false }); }
    if (i === 12) { b.fireReminders(); }
  }
  const report = driftReport(turns, { personId: '爹地', brain: b });
  assert.equal(report.stable, true);
  assert.ok(report.avgLength < 60);

  const b2 = createBrain({ file, identity: id, core });
  const ctx = b2.coreContext();
  assert.match(ctx, /我是洛璃/);
  assert.match(ctx, /一起搬了家/);
  assert.ok(b2.recall('小鱼干').length >= 1);
  assert.ok(b2.recall('香菜').length >= 1);

  const graph = brainGraph(b2.memories);
  assert.ok(graph.nodes.length >= 5);
  assert.ok(graph.links.length >= 1);
});
