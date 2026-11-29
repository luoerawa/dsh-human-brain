import test from 'node:test';
import assert from 'node:assert/strict';
import { newMemory } from '../src/store.js';
import { identity, person } from '../src/persona.js';
import { relationGraph, relationSummary } from '../src/relations.js';

const id = identity({ selfName: '洛璃', persons: [person({ name: '爹地', kind: 'human', closeness: 0.95 }), person({ name: '大肥鱼', kind: 'oc', closeness: 0.8 })] });
const now = Date.now();
const rows = [
  newMemory({ text: '爹地抱着大肥鱼来找洛璃', kind: 'event', people: ['爹地', '大肥鱼', '洛璃'], emotion: 0.8, createdAt: now - 1000 }),
  newMemory({ text: '爹地给大肥鱼买了零食', kind: 'event', people: ['爹地', '大肥鱼'], emotion: 0.5, createdAt: now - 500 }),
  newMemory({ text: '洛璃和爹地吵了一架', kind: 'event', people: ['洛璃', '爹地'], emotion: -0.7, createdAt: now - 2000 })
];

test('关系图能数出一起出现的次数和冷暖', () => {
  const g = relationGraph(rows, { identity: id });
  const link = g.links.find((l) => [l.source, l.target].sort().join('|') === ['大肥鱼', '爹地'].sort().join('|'));
  assert.ok(link);
  assert.equal(link.weight, 2);
  assert.ok(link.tone > 0);
  const fight = g.links.find((l) => [l.source, l.target].sort().join('|') === ['洛璃', '爹地'].sort().join('|'));
  assert.ok(fight.tone < link.tone);
});

test('文字摘要说得清楚', () => {
  const text = relationSummary(relationGraph(rows, { identity: id }));
  assert.match(text, /一起出现/);
});
