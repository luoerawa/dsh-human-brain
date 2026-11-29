import test from 'node:test';
import assert from 'node:assert/strict';
import { newMemory } from '../src/store.js';
import { brainGraph } from '../src/graph.js';

test('记忆会摊成 3D 点，位置有限且确定', () => {
  const rows = [
    newMemory({ text: '爹地喜欢小鱼干', kind: 'fact', people: ['爹地'], importance: 0.9 }),
    newMemory({ text: '一起去看海', kind: 'promise', people: ['爹地'], importance: 0.8 }),
    newMemory({ text: '大肥鱼在口袋里睡着', kind: 'event', people: ['大肥鱼'], importance: 0.6 })
  ];
  const g = brainGraph(rows);
  assert.equal(g.nodes.length, 3);
  for (const n of g.nodes) {
    assert.ok(Number.isFinite(n.x) && Number.isFinite(n.y) && Number.isFinite(n.z));
    assert.ok(Math.hypot(n.x, n.y, n.z) < 1.5);
  }
  const again = brainGraph(rows);
  assert.deepEqual(g.nodes.map((n) => [n.id, n.x]), again.nodes.map((n) => [n.id, n.x]));
  assert.ok(g.links.length >= 1);
  assert.equal(g.regions.length, 7);
  assert.ok(Array.isArray(g.arc));
});

test('沉底的默认不显示', () => {
  const a = newMemory({ text: '旧事', importance: 0.1 });
  a.sunk = true;
  const b = newMemory({ text: '新事' });
  assert.equal(brainGraph([a, b]).nodes.length, 1);
});
