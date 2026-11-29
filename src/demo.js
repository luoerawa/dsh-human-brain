import { newMemory, recall, reinforce, retention, consolidate, createStore } from './index.js';
import os from 'node:os';
import path from 'node:path';

const now = Date.now();
const mems = [
  newMemory({ text: '爹地喜欢吃小鱼干，中午会带一包', kind: 'fact', importance: 0.9, emotion: 0.6, people: ['爹地'], createdAt: now - 2 * 86400000 }),
  newMemory({ text: '爹地说周末带她去看海', kind: 'promise', importance: 0.95, emotion: 0.8, people: ['爹地'], createdAt: now - 5 * 86400000 }),
  newMemory({ text: '爹地今天加班到很晚，回来时很累', kind: 'event', importance: 0.6, emotion: -0.5, people: ['爹地'], createdAt: now - 3600000 }),
  newMemory({ text: '她给爹地讲了一个鲸鱼的笑话', kind: 'event', importance: 0.4, emotion: 0.3, people: ['爹地'], createdAt: now - 10 * 86400000 })
];
mems[0].links = [mems[1].id];
const got = recall(mems, '爹地 小鱼干', { now });
console.log('recall:', got.map((m) => [m.text, Math.round(m.retention * 100) + '%', m.assoc ? '联想' : '直接']));
reinforce(mems, got, now);
console.log('after review:', Math.round(retention(mems[0], now + 86400000) * 100) + '%');
console.log('consolidated:', consolidate(mems, { now }).map((m) => m.text.slice(0, 30)));
const store = createStore(path.join(os.tmpdir(), 'human-brain-demo.jsonl'));
store.append(mems[0]);
console.log('stored:', store.load().length);
