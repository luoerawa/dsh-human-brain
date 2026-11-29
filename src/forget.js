// 主动遗忘：忘不是坏掉，是给重要的东西腾地方。
// 沉底但保留原文；相似的旧记忆会被新记忆干扰，降低可提取性（检索诱发遗忘的简化）。

import { retention } from './decay.js';
import { tokens } from './recall.js';

export function adaptiveForget(memories, { now = Date.now(), maxSunk = 0.4 } = {}) {
  const candidates = memories.filter((m) => !m.pinned && m.kind !== 'promise' && m.kind !== 'insight' && !m.sunk);
  const sunk = candidates.filter((m) => (m.importance || 0.5) < 0.3 && !(m.recalls > 0) && retention(m, now) < 0.25);
  const cap = Math.max(1, Math.floor(memories.length * maxSunk));
  const chosen = sunk.slice(0, cap);
  for (const m of chosen) {
    m.sunk = true;
    m.sunkAt = now;
    m.importance = Math.max(0.05, (m.importance || 0.5) * 0.8);
  }
  return chosen;
}

// 新记忆写入时，和它高度相似的旧记忆会被压一下：
// 不是删除，是降低下一次被想起来的概率。
export function interfere(memories, fresh, { now = Date.now(), threshold = 0.62 } = {}) {
  if (!fresh) return [];
  const ft = tokens(fresh.text);
  const hit = [];
  for (const m of memories) {
    if (m.id === fresh.id || m.pinned) continue;
    const mt = tokens(m.text);
    let common = 0;
    for (const x of ft) if (mt.has(x)) common++;
    const sim = common / Math.max(1, Math.min(ft.size, mt.size));
    if (sim < threshold) continue;
    m.importance = Math.max(0.05, (m.importance || 0.5) * 0.92);
    m.interferedAt = now;
    hit.push(m.id);
  }
  return hit;
}
