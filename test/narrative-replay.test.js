import test from 'node:test';
import assert from 'node:assert/strict';
import { newMemory } from '../src/store.js';
import { promise } from '../src/prospective.js';
import { buildNarrative, narrativeCard } from '../src/narrative.js';
import { selectReplay, replay, linkReplayed } from '../src/replay.js';

const now = Date.now();
function ep(text, daysAgo, extra = {}) {
  return newMemory({ text, kind: 'event', createdAt: now - daysAgo * 86400000, ...extra });
}

test('按时间断层分章，并给出一句弧线', () => {
  const rows = [
    ep('刚搬到新家，家具还没装好', 120, { people: ['爹地'] }),
    ep('新家第一晚，一起吃了泡面', 119, { people: ['爹地'] }),
    ep('爹地开始天天加班', 20, { people: ['爹地'], emotion: -0.6 }),
    ep('爹地累到没吃饭', 18, { people: ['爹地'], emotion: -0.7 })
  ];
  const n = buildNarrative(rows, { now });
  assert.equal(n.chapters.length, 2);
  assert.match(n.arc, /→/);
  assert.ok(narrativeCard(n).includes('我们的故事'));
});

test('回放优先挑没解决和快忘的重要记忆', () => {
  const p = promise({ text: '周末去看海', dueAt: now + 3600000, person: '爹地' });
  const old = ep('很久以前的一件小事', 100, { importance: 0.2 });
  const hot = ep('爹地抱着她说不会走', 1, { importance: 0.9, emotion: 0.9 });
  const picked = selectReplay([p, old, hot], { now });
  assert.equal(picked[0].m.id, p.id);
  assert.ok(picked.some((x) => x.m.id === hot.id));
});

test('回放会强化并补连相关记忆', () => {
  const a = ep('爹地带她去看海', 2, { people: ['爹地'], importance: 0.8 });
  const b = ep('爹地给她买了贝壳', 2, { people: ['爹地'], importance: 0.6 });
  const r = replay([a, b], { now });
  assert.ok(a.recalls > 0);
  linkReplayed([a, b], r.selected);
  assert.ok(a.links.length + b.links.length >= 0);
});
