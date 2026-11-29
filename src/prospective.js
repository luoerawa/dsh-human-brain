// 前瞻记忆：答应过的事、约好的时间。人脑里这块最容易掉，所以要显式存。
import { newMemory } from './store.js';

export function promise({ text, dueAt, person = '', importance = 0.9, emotion = 0.3, createdAt = Date.now() }) {
  const m = newMemory({ text, kind: 'promise', importance, emotion, people: person ? [person] : [], createdAt });
  m.dueAt = Number(dueAt) || 0;
  m.done = false;
  m.remindedAt = 0;
  return m;
}

// 到点或快到的承诺；已经完成的不再冒出来
export function due(memories, now = Date.now(), { leadMs = 30 * 60000 } = {}) {
  return memories
    .filter((m) => m.kind === 'promise' && !m.done && m.dueAt && m.dueAt - leadMs <= now)
    .sort((a, b) => a.dueAt - b.dueAt)
    .map((m) => ({ ...m, overdue: m.dueAt < now }));
}

export function complete(memory, now = Date.now()) {
  memory.done = true;
  memory.doneAt = now;
  memory.lastSeen = now;
  memory.importance = Math.min(1, (memory.importance || 0.5) + 0.05);
  return memory;
}

// 到点提醒只提醒一次；再提就等下次周期
export function markReminded(memory, now = Date.now()) {
  memory.remindedAt = now;
  return memory;
}
