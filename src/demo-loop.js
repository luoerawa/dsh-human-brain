import { createBrain } from './brain.js';
import { identity, person } from './persona.js';
import { createCore } from './core.js';
import { simulate, driftReport } from './loop.js';
import os from 'node:os';
import path from 'node:path';

const file = path.join(os.tmpdir(), 'human-brain-loop-demo.jsonl');
for (const x of [file, file + '.state.json']) { try { (await import('node:fs')).unlinkSync(x); } catch {} }
const id = identity({ selfName: '洛璃', persons: [person({ name: '爹地', kind: 'human', closeness: 0.95, trust: 0.9 })] });
const core = createCore({
  name: '洛璃', values: ['爹地', '不说空话'], voice: '短句、口语',
  relationship: { with: '爹地', we: '一起搬了家', rituals: ['晚上说晚安'] }
});
const b = createBrain({ file, identity: id, core });
const turns = simulate(b, ['在吗', '今天加班好累', '爹地答应周末陪我去看海', '记住我喜欢小鱼干', '晚安'], { personId: '爹地' });
for (const t of turns) console.log('爹地:', t.user, '\n她:', t.reply, '\n');
console.log('漂移检查:', driftReport(turns, { personId: '爹地', brain: b }));
console.log('核心上下文:\n' + b.coreContext());
