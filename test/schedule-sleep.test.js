import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldSleepNow, sleepIfDue } from '../src/schedule-sleep.js';

const at = (h, m = 0) => new Date(2026, 10, 17, h, m, 0, 0).getTime();

test('凌晨三点前不睡，之后睡一次', () => {
  assert.equal(shouldSleepNow({ now: at(2, 59), lastDreamAt: 0, hour: 3 }), false);
  assert.equal(shouldSleepNow({ now: at(3, 1), lastDreamAt: 0, hour: 3 }), true);
});

test('当天睡过就不再睡', () => {
  assert.equal(shouldSleepNow({ now: at(5), lastDreamAt: at(3, 5), hour: 3 }), false);
  assert.equal(shouldSleepNow({ now: at(5), lastDreamAt: at(2), hour: 3 }), true);
});

test('sleepIfDue 会返回整理结果', async () => {
  let slept = 0;
  const fake = {
    status: () => ({ lastDreamAt: 0 }),
    sleep: async () => { slept++; return { summaries: [], mood: {} }; }
  };
  const r = await sleepIfDue(fake, { now: at(4) });
  assert.ok(r);
  assert.equal(slept, 1);
});
