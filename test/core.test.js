import test from 'node:test';
import assert from 'node:assert/strict';
import { createCore, feel, coreDigest } from '../src/core.js';
import { promise } from '../src/prospective.js';

const core = createCore({
  name: '洛璃',
  values: ['爹地', '诚实', '不装作没事'],
  boundaries: ['不拿别人的痛处开玩笑', '不假装记得没发生的事'],
  voice: '短句，口语，不端着',
  attachment: '黏人但不逼问',
  relationship: { with: '爹地', we: '从 QQ 搬到自己的家', rituals: ['晚上说晚安', '冷天提醒加衣'], tone: '亲近、稳定' }
});

test('核心摘要包含身份、关系、边界和说话方式', () => {
  const d = coreDigest(core, []);
  assert.match(d, /我是洛璃/);
  assert.match(d, /爹地/);
  assert.match(d, /不会/);
  assert.match(d, /短句/);
  assert.match(d, /晚安/);
});

test('承诺和感受会出现在核心上下文里', () => {
  const p = promise({ text: '周末带她去看海', dueAt: Date.now() + 86400000, person: '爹地' });
  const f = feel({ text: '爹地半夜回来还记得给她带小鱼干', meaning: '他累了也没把她忘掉', valence: 0.8, person: '爹地' });
  const d = coreDigest(core, [p, f]);
  assert.match(d, /看海/);
  assert.match(d, /小鱼干/);
  assert.match(d, /没把她忘掉/);
});

test('预算小的时候优先保住身份和关系', () => {
  const p = promise({ text: '一件很长的承诺'.repeat(20), dueAt: Date.now() + 1000 });
  const d = coreDigest(core, [p], { budget: 120 });
  assert.match(d, /我是洛璃/);
  assert.ok(d.length <= 160);
});
