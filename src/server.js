// 最小 HTTP 服务：给洛璃、网页版或别的进程调用这套脑。
// 不依赖框架，node:http；可选 token 鉴权。

import http from 'node:http';
import { createBrain } from './brain.js';
import { identity, person } from './persona.js';
import { createCore } from './core.js';
import { createHandler } from './http-handler.js';

export function createBrainServer({ file, config = {}, token = '' } = {}) {
  const id = identity({
    selfName: config.selfName || '她',
    persons: (config.persons || [{ name: '爹地', kind: 'human', closeness: 0.95, trust: 0.9 }]).map((p) => person(p))
  });
  const core = createCore({
    name: config.selfName || '她',
    values: config.values || [],
    boundaries: config.boundaries || [],
    voice: config.voice || '短句，口语',
    attachment: config.attachment || '',
    relationship: config.relationship || {}
  });
  const brain = createBrain({ file, identity: id, core });

  const handler = createHandler({ brain, token });
  const server = http.createServer(handler);
  return { server, brain };
}

