import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { createBrain } from '../src/brain.js';
import { identity } from '../src/persona.js';

function tmp() { return path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mb-')), 'brain.jsonl'); }

test('整脑：不同的人只看到自己那份', () => {
  const id = identity({
    selfName: '洛伊',
    persons: [
      { id: 'p_die', name: '爹地', aliases: ['洛尔'], closeness: 0.95 },
      { id: 'p_li', name: '洛璃', closeness: 0.8 },
      { id: 'p_wang', name: '老王', closeness: 0.3 }
    ]
  });
  const b = createBrain({ file: tmp(), identity: id });

  b.remember({ text: '爹地喜欢吃辣', about: ['p_die'], by: 'p_die', audience: 'all' });
  b.remember({ text: '爹地在吃药这件事别外传', about: ['p_die'], by: 'p_die', audience: ['p_li'] });
  b.remember({ text: '老王欠爹地一顿饭', about: ['p_wang'], by: 'p_die', audience: ['p_die'] });

  const asLi = b.viewOf('p_li').map((m) => m.text);
  assert.ok(asLi.some((t) => t.includes('吃药')), '洛璃能看只给她那条');
  assert.ok(!asLi.some((t) => t.includes('欠爹地')), '老王那条不能串给洛璃');

  const asWang = b.viewOf('p_wang').map((m) => m.text);
  assert.ok(asWang.some((t) => t.includes('吃辣')), '公开的谁都能看');
  assert.ok(!asWang.some((t) => t.includes('吃药')), '白名单外看不到');

  const know = b.knowsAbout('p_die', 'p_li').map((m) => m.text);
  assert.equal(know.length, 2, '洛璃知道爹地两件事：公开 + 只给她');
  const knowW = b.knowsAbout('p_die', 'p_wang').map((m) => m.text);
  assert.equal(knowW.length, 1, '老王只知道公开那条');
});

test('整脑：recall 按 viewer/about 过滤', () => {
  const id = identity({ selfName: '洛伊', persons: [{ id: 'p_die', name: '爹地' }, { id: 'p_li', name: '洛璃' }] });
  const b = createBrain({ file: tmp(), identity: id });
  b.remember({ text: '爹地爱喝冰美式', about: ['p_die'], audience: ['p_die'] });
  b.remember({ text: '爹地爱吃辣', about: ['p_die'], audience: 'all' });

  const asLi = b.recall('爹地 喜欢', { viewer: 'p_li' }).map((m) => m.text);
  assert.ok(!asLi.some((t) => t.includes('冰美式')), '私事不该被洛璃召回');
  const asDie = b.recall('爹地 喜欢', { viewer: 'p_die' }).map((m) => m.text);
  assert.ok(asDie.some((t) => t.includes('冰美式')), '本人能看到');
});
