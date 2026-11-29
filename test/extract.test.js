import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyUtterance, extractMemory } from '../src/extract.js';

test('问句不记成事实', () => {
  const c = classifyUtterance('爹地喜欢吃小鱼干吗？');
  assert.equal(c.kind, 'question');
  assert.equal(c.remember, false);
});

test('玩笑和梗不记', () => {
  assert.equal(classifyUtterance('哈哈我妈三天没打我了').remember, false);
  assert.equal(classifyUtterance('笑死，这也太离谱了').remember, false);
});

test('假设和梦不记成承诺', () => {
  assert.equal(classifyUtterance('如果明天不下雨就带你去').remember, false);
  assert.equal(classifyUtterance('我梦到我们去看海了').remember, false);
});

test('真的偏好和约定会记', () => {
  const pref = extractMemory('我喜欢小鱼干', { personId: '爹地' });
  assert.equal(pref.kind, 'fact');
  assert.ok(pref.people.includes('爹地'));
  const p = extractMemory('爹地答应周末带我去看海', { personId: '爹地' });
  assert.equal(p.kind, 'promise');
});
