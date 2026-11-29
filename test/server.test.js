import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { createBrainServer } from '../src/server.js';

test('HTTP 端能记住、想起、说话', async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'hb-http-'));
  const { server } = createBrainServer({ file: path.join(home, 'brain.jsonl'), config: { selfName: '洛璃', persons: [{ name: '爹地', kind: 'human', closeness: 0.9 }] } });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    let r = await fetch(base + '/remember', { method: 'POST', body: JSON.stringify({ text: '爹地喜欢小鱼干', kind: 'fact' }) });
    assert.equal(r.status, 200);
    r = await fetch(base + '/recall?q=' + encodeURIComponent('小鱼干'));
    const j = await r.json();
    assert.ok(j.rows.length >= 1);
    r = await fetch(base + '/say', { method: 'POST', body: JSON.stringify({ text: '今天好累' }) });
    const s = await r.json();
    assert.match(s.reply, /我在|歇/);

    r = await fetch(base + '/memories?q=' + encodeURIComponent('小鱼干'));
    const mem = await r.json();
    assert.equal(mem.rows.length, 1);
    const id = mem.rows[0].id;
    r = await fetch(base + '/rehearse', { method: 'POST', body: JSON.stringify({ id }) });
    assert.equal((await r.json()).ok, true);
    r = await fetch(base + '/review', { method: 'POST', body: JSON.stringify({ id, quality: 5 }) });
    assert.equal((await r.json()).ok, true);
    r = await fetch(base + '/reviews');
    assert.equal(r.status, 200);
    r = await fetch(base + '/replay-plan');
    assert.equal(r.status, 200);
    r = await fetch(base + '/fade', { method: 'POST', body: JSON.stringify({ id }) });
    assert.equal((await r.json()).ok, true);
    r = await fetch(base + '/pin', { method: 'POST', body: JSON.stringify({ id, pinned: true }) });
    assert.equal((await r.json()).pinned, true);
    r = await fetch(base + '/delete', { method: 'POST', body: JSON.stringify({ id }) });
    assert.equal((await r.json()).ok, true);
    r = await fetch(base + '/memories?q=' + encodeURIComponent('小鱼干'));
    assert.equal((await r.json()).rows.length, 0);

    r = await fetch(base + '/graph');
    const g = await r.json();
    assert.ok(g.nodes.length >= 0);

    r = await fetch(base + '/viewer/');
    const html = await r.text();
    assert.match(html, /记忆脑/);

    r = await fetch(base + '/relations');
    assert.equal(r.status, 200);
    r = await fetch(base + '/viewer/relations');
    assert.match(await r.text(), /关系图/);

    r = await fetch(base + '/export');
    const dump = await r.json();
    assert.equal(dump.format, 'human-brain/v1');

    r = await fetch(base + '/config', { method: 'POST', body: JSON.stringify({ sleepHour: 5, autoSleep: true }) });
    assert.equal((await r.json()).sleepHour, 5);

    r = await fetch(base + '/timeline');
    assert.equal(r.status, 200);
    r = await fetch(base + '/viewer/timeline');
    assert.match(await r.text(), /时间线/);
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test('token 不对会拒绝', async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'hb-http-'));
  const { server } = createBrainServer({ file: path.join(home, 'brain.jsonl'), token: 'secret' });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const r = await fetch(base + '/status');
    assert.equal(r.status, 401);
  } finally {
    await new Promise((r) => server.close(r));
  }
});
