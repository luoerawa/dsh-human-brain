// 提醒调度：承诺不是“到点炸一下”，要挑不吵人的时间，且同一件事不重复提醒。

import { due, markReminded } from './prospective.js';

const DEFAULT_QUIET = { start: 23 * 60, end: 8 * 60 }; // 分钟

export function planReminders(memories = [], {
  now = Date.now(),
  leadMs = 30 * 60000,
  quiet = DEFAULT_QUIET,
  max = 3
} = {}) {
  const rows = due(memories, now, { leadMs });
  const out = [];
  for (const m of rows) {
    if (m.remindedAt && now - m.remindedAt < 6 * 3600000) continue; // 6 小时内不重复
    const when = quietShift(m.dueAt || now, quiet);
    out.push({
      id: m.id,
      text: m.text,
      dueAt: m.dueAt,
      remindAt: when,
      overdue: Boolean(m.overdue),
      reason: m.overdue ? '已经到点了' : '快到了'
    });
    if (out.length >= max) break;
  }
  return out;
}

export function fireDue(plans, memories, { now = Date.now() } = {}) {
  const fired = [];
  for (const p of plans) {
    if (p.remindAt > now) continue;
    const m = memories.find((x) => x.id === p.id);
    if (!m || m.done) continue;
    markReminded(m, now);
    fired.push(p);
  }
  return fired;
}

// 安静时段里到点的，推到早上；其余原样
export function quietShift(ts, quiet = DEFAULT_QUIET) {
  const d = new Date(ts);
  const mins = d.getHours() * 60 + d.getMinutes();
  const inQuiet = quiet.start > quiet.end
    ? (mins >= quiet.start || mins < quiet.end)   // 跨午夜
    : (mins >= quiet.start && mins < quiet.end);
  if (!inQuiet) return ts;
  const next = new Date(ts);
  if (mins >= quiet.start) next.setDate(next.getDate() + 1);
  next.setHours(Math.floor(quiet.end / 60), quiet.end % 60, 0, 0);
  return next.getTime();
}
