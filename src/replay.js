// 睡眠回放：不是把所有记忆再放一遍，而是优先重放“情绪重、没解决、快忘”的。
// 回放会强化记忆，并把它和当下相关的事重新连起来。

import { retention, growStability } from './decay.js';
import { tokens } from './recall.js';


/** 相似度（2-gram 重合），用来避免一夜重放八条同一个话题 */
function sim(a, b) {
  if (!a.size || !b.size) return 0;
  let n = 0;
  for (const x of a) if (b.has(x)) n++;
  return n / Math.max(a.size, b.size);
}

export function selectReplay(memories = [], { now = Date.now(), limit = 8 } = {}) {
  const candidates = memories
    .filter((m) => !m.pinned && m.kind !== 'summary')
    .map((m) => {
      const r = retention(m, now);
      const unresolved = m.kind === 'promise' && !m.done ? 1 : 0;
      const emotional = Math.abs(m.emotion || 0);
      const due = m.dueAt && m.dueAt <= now + 86400000 ? 0.6 : 0;
      // 快忘但重要的，和没解决的，优先
      const fresh = m.createdAt && (now - m.createdAt) < 2 * 86400000 ? 0.25 : 0;
      const priority = (1 - r) * (0.4 + (m.importance || 0.5)) + emotional * 0.5 + unresolved * 0.8 + due + fresh;
      return { m, priority, r };
    })
    .filter((x) => x.priority > 0.35)
    .sort((a, b) => b.priority - a.priority);

  // 贪心挑：每轮选「和已选的不像、又足够重要」的那条
  const picked = [];
  const pool = [...candidates];
  while (picked.length < limit && pool.length) {
    let best = null;
    for (const cand of pool) {
      const ct = tokens(cand.m.text || '');
      const maxSim = picked.reduce((mx, p) => Math.max(mx, sim(ct, tokens(p.m.text || ''))), 0);
      const score = cand.priority * (1 - 0.45 * maxSim);
      if (!best || score > best.score) best = { ...cand, score };
    }
    if (!best || best.score <= 0.3) break;
    picked.push(best);
    pool.splice(pool.indexOf(pool.find((x) => x.m.id === best.m.id)), 1);
  }
  return picked.sort((a, b) => b.score - a.score);
}

export function replay(memories = [], { now = Date.now(), limit = 8 } = {}) {
  const picked = selectReplay(memories, { now, limit });
  const ids = new Set(picked.map((x) => x.m.id));
  for (const x of picked) {
    x.m.recalls = (x.m.recalls || 0) + 1;
    x.m.lastSeen = now;
    try { growStability(x.m, { factor: 1.4 }); } catch {}
    x.m.importance = Math.min(1, (x.m.importance || 0.5) + 0.02);
    x.m.replayedAt = now;
  }
  return { selected: picked.map((x) => x.m), ids: [...ids] };
}

// 回放时顺手把相关的两条记忆连起来，第二天更容易顺着想起
export function linkReplayed(memories, picked = []) {
  const ids = new Set(picked.map((m) => m.id));
  for (const m of picked) {
    m.links = Array.isArray(m.links) ? m.links : [];
    for (const other of memories) {
      if (other.id === m.id) continue;
      if (!ids.has(other.id) && m.links.length >= 4) break;
      if (other.kind === 'insight' || other.kind === 'summary') continue;
      if (samePeople(m, other) && m.links.length < 4 && !m.links.includes(other.id)) m.links.push(other.id);
    }
  }
  return memories;
}
function samePeople(a, b) {
  const A = new Set(a.people || []), B = b.people || [];
  return B.some((p) => A.has(p));
}
