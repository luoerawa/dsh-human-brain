import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { createBrain } from '../src/brain.js';
import { identity, person } from '../src/persona.js';
import { createCore } from '../src/core.js';
import { recordExchange, contextFor } from '../src/bridge.js';

function freshBrain() {
  const f = path.join(os.tmpdir(), 'hb-bridge-' + process.pid + '-' + Math.random().toString(36).slice(2) + '.jsonl');
  const id = identity({ selfName: '洛璃', persons: [person({ name: '爹地', kind: 'human', closeness: 0.95, trust: 0.9 })] });
  return createBrain({ file: f, identity: id, core: createCore({ name: '洛璃', values: ['爹地'], relationship: { with: '爹地' } }) });
}

test('聊天里的偏好、事件、承诺会进脑', () => {
  const b = freshBrain();
  const r = recordExchange(b, { userText: '我喜欢小鱼干，爹地周末答应带我去看海', personId: '爹地' });
  assert.ok(r.remembered.length >= 1);
  assert.ok(b.recall('小鱼干').length >= 1);
});

test('情绪重的话会单独记成感受', () => {
  const b = freshBrain();
  const r = recordExchange(b, { userText: '谢谢你，今天真的有点想哭', personId: '爹地' });
  assert.ok(r.felt);
  assert.ok(r.felt.meaning);
});

test('拼给提示词的上下文带自己、社交猜测和相关记忆', () => {
  const b = freshBrain();
  recordExchange(b, { userText: '爹地喜欢小鱼干', personId: '爹地' });
  const ctx = contextFor(b, { query: '小鱼干', personId: '爹地' });
  assert.match(ctx, /我是洛璃/);
  assert.match(ctx, /小鱼干/);
});

test('插件 apply 会挂载路由', async () => {
  const { apply } = await import('../index.js');
  let mounted = null; const tools = [];
  const ctx = { webServer: { register: (r) => { mounted = r; } }, tools: { register: (d) => { tools.push(d); return () => {}; } }, effect: (fn) => fn() };
  const brain = apply(ctx, { selfName: '洛璃', home: fs.mkdtempSync(path.join(os.tmpdir(), 'hb-plugin-')) });
  assert.equal(mounted.path, '/x-human-brain');
  assert.ok(brain);
  assert.equal(tools.length, 5);  // remember / recall / think / reminders / learn
  const r = await tools[0].execute({ text: '爹地喜欢小鱼干', kind: 'fact' });
  assert.match(r.memory.text, /小鱼干/);
  const res = { writeHead(code, h) { this.code = code; }, end(t) { this.body = t; } };
  await mounted.handler({ method: 'GET', url: '/x-human-brain/status' }, res);
  assert.equal(res.code, 200);
  assert.equal(JSON.parse(res.body).memories, 1);
});
