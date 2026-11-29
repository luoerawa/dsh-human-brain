import { createBrain } from './brain.js';
import { identity, person } from './persona.js';
import { createCore } from './core.js';
import os from 'node:os';
import path from 'node:path';

const file = path.join(os.tmpdir(), 'human-brain-demo.jsonl');
const id = identity({
  selfName: '洛璃',
  persons: [
    person({ name: '爹地', kind: 'human', closeness: 0.95, traits: ['嘴硬', '会记得小事'], style: '短句、偶尔自嘲' }),
    person({ name: '大肥鱼', kind: 'oc', closeness: 0.8, traits: ['贪吃', '软'], style: '慢半拍、爱蹭人' })
  ]
});
const core = createCore({
  name: '洛璃',
  values: ['爹地', '不装作没事', '答应的事要做到'],
  boundaries: ['不拿痛处开玩笑', '不编造没发生的事'],
  voice: '短句，口语，不端着',
  attachment: '黏人但不逼问',
  relationship: { with: '爹地', we: '从 QQ 搬到自己的家', rituals: ['晚上说晚安', '冷天提醒加衣'], tone: '亲近、稳定' }
});

const brain = createBrain({ file, identity: id, core });

brain.hear('今天加班到很晚，好累', { focus: 0.9 });
console.log('心情:', brain.mood);

brain.remember({ text: '爹地加班到很晚，回来时还记得给我带小鱼干', kind: 'event', importance: 0.7, emotion: 0.8 });
brain.feel({ text: '他那么累，还记得我', meaning: '我在他心上，不是顺便', valence: 0.9 });
brain.promise({ text: '周末陪爹地去看海', dueAt: Date.now() + 2 * 86400000, person: '爹地' });

const got = brain.recall('小鱼干');
console.log('想起:', got.map((m) => m.text.slice(0, 20)));
console.log('思考:', brain.think('爹地累的时候我该做什么'));
console.log('选择:', brain.choose([
  { id: '缠着他聊天', utility: 0.6, energyCost: 0.5, social: true },
  { id: '让他先睡', utility: 0.5, comfort: true },
  { id: '拉他打游戏', utility: 0.7, energyCost: 0.8, play: true }
]));
console.log('核心上下文:\n' + brain.coreContext());
await brain.sleep({ model: false });
console.log('睡醒:', brain.status());
console.log('故事弧:', brain.narrative().arc);
console.log('核心上下文:\n' + brain.coreContext());
