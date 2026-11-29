import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

const bin = path.resolve('bin/brain.js');
function run(home, args) {
  return execFileSync(process.execPath, [bin, ...args], {
    env: { ...process.env, HUMAN_BRAIN_HOME: home },
    encoding: 'utf8'
  });
}

test('命令行能初始化、记住、想起', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'hb-cli-'));
  assert.match(run(home, ['init']), /初始化好了/);
  assert.match(run(home, ['remember', '爹地喜欢小鱼干', '--kind', 'fact']), /记住了/);
  assert.match(run(home, ['recall', '小鱼干']), /小鱼干/);
  assert.match(run(home, ['context']), /我是/);
  const backup = path.join(home, 'backup.json');
  assert.match(run(home, ['export', backup]), /导出到/);
  assert.match(run(home, ['import', backup]), /导入完成/);
});
