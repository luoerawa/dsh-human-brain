#!/usr/bin/env node
// 脑农场：一个进程里养多个脑，按路径分派 /<id>/...
//   /<id>/context、/<id>/remember、/<id>/memories … 都指向 <id> 自己的脑子
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createBrain } from '../src/brain.js';
import { identity, person } from '../src/persona.js';
import { createCore } from '../src/core.js';
import { createHandler } from '../src/http-handler.js';

const ROOT = process.env.BRAINS_ROOT || '/root/brains';
const PORT = Number(process.env.BRAIN_FARM_PORT || 8139);
const TOKEN = process.env.BRAIN_TOKEN || '';

function loadBrain(id) {
  const dir = path.join(ROOT, id);
  let config = {};
  try { config = JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8')); } catch {}
  const idt = identity({
    selfName: config.selfName || id,
    persons: (config.persons || [{ name: '爹地', kind: 'human', closeness: 0.95, trust: 0.9 }]).map((p) => person(p))
  });
  const core = createCore({
    name: config.selfName || id,
    values: config.values || [],
    boundaries: config.boundaries || [],
    voice: config.voice || '短句，口语',
    attachment: config.attachment || '',
    relationship: config.relationship || {}
  });
  return createBrain({ file: path.join(dir, 'brain.jsonl'), identity: idt, core });
}

const handlers = {};
function scan() {
  let ids = [];
  try { ids = fs.readdirSync(ROOT); } catch { return; }
  for (const id of ids) {
    if (handlers[id]) continue;
    const dir = path.join(ROOT, id);
    try { if (!fs.statSync(dir).isDirectory()) continue; } catch { continue; }
    if (!fs.existsSync(path.join(dir, 'brain.jsonl'))) continue;
    try { handlers[id] = createHandler({ brain: loadBrain(id), token: TOKEN }); } catch (e) { console.error('脑加载失败', id, e.message); }
  }
}
scan();
setInterval(scan, 30000);

http.createServer((req, res) => {
  const url = req.url || '/';
  const m = /^\/([^/]+)(\/.*)?$/.exec(url);
  const id = m ? decodeURIComponent(m[1]) : '';
  const h = handlers[id];
  if (!h) {
    res.writeHead(404, { 'content-type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({ error: '没有这个脑：' + id, brains: Object.keys(handlers) }));
  }
  req.url = (m[2] || '/') + (url.includes('?') ? '' : '');
  return h(req, res);
}).listen(PORT, '127.0.0.1', () => console.log('brain farm http://127.0.0.1:' + PORT + '  brains=' + Object.keys(handlers).join(',')));
