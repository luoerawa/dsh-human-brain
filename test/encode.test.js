import test from 'node:test';
import assert from 'node:assert/strict';
import { identity, person } from '../src/persona.js';
import { encode } from '../src/encode.js';

test('编码时自动挂人并加深重要度', () => {
  const id = identity({ selfName: '洛璃', persons: [person({ name: '爹地', kind: 'human', closeness: 0.9 })] });
  const a = encode({ text: '今天天气一般', identity: id, importance: 0.3 });
  const b = encode({ text: '爹地说周末带洛璃去看海', identity: id, importance: 0.3 });
  assert.ok(b.importance > a.importance);
  assert.ok(b.people.includes('爹地'));
  assert.ok(b.people.includes('洛璃'));
  assert.ok(b.tags.includes('self-reference'));
});
