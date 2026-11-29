import { retention, isSunk, growStability } from './decay.js';

export function tokens(text) {
  const s = String(text || '').toLowerCase();
  const out = new Set();
  for (const w of s.match(/[a-z0-9_]+/g) || []) out.add(w);
  const han = s.replace(/[^\u4e00-\u9fa5]/g, '');
  for (let i = 0; i < han.length - 1; i++) out.add(han.slice(i, i + 2));
  return out;
}

function overlap(a, b) {
  let n = 0;
  for (const x of a) if (b.has(x)) n++;
  return n;
}

// 回忆：关键词是主力，留存率/重要度/情绪只做微调；
// 想起来之后，再顺着同一条链、同一个人带出相邻的记忆（差序联想）。
export function recall(memories, query, { now = Date.now(), limit = 8, people = [] } = {}) {
  const sig = tokens(query);
  const scored = [];
  for (const m of memories) {
    const hit = overlap(sig, tokens(m.text));
    const r = retention(m, now);
    let score = hit * 6 + r * 0.9 + (m.importance || 0.5) * 0.5;
    // 提取引发遗忘（RIF）：上次被别的记忆压下去的，这次更难冒头；
    // 抑制会随时间自然消退（每小时恢复一档）。
    const inh = Number(m.inhibited) || 0;
    if (inh > 0) {
      const ageH = Math.max(0, now - (Number(m.inhibitedAt) || 0)) / 3600000;
      const eff = Math.max(0, inh - ageH);
      if (eff > 0) score *= Math.max(0.55, 1 - 0.12 * eff);
    }
    // 来源监控：亲眼所见 > 被告知 > 自己推的；可信度低的少给分
    const sourceW = m.source === 'seen' ? 1.15 : m.source === 'inferred' ? 0.7 : 1;
    score *= sourceW * (0.7 + 0.3 * (m.credibility ?? 0.7));
    score += Math.min(0.6, Math.abs(m.emotion || 0) * 0.35) * (hit > 0 ? 1 : 0.25);
    if (people.length && (m.people || []).some((p) => people.includes(p))) score += 0.8;
    // 问「怎么做/会不会」时，程序性记忆更容易被取到
    if (m.layer === 'procedural' && /怎么|如何|会不会|会不会做|教我|步骤/.test(String(query || ''))) score += 0.9;
    if (m.pinned || m.kind === 'promise') score += 0.6;
    if (hit === 0 && isSunk(m, now)) continue;
    if (hit === 0 && score < 1.6) continue;
    if (score < 1.0) continue;
    scored.push({ memory: m, score, hit, retention: r });
  }
  scored.sort((a, b) => b.score - a.score);
  const primary = scored.slice(0, limit);

  // 想起 A，会压住和 A 竞争却没被想起的 B（Anderson, Bjork & Bjork 1994）
  try {
    const chosen = new Set(primary.map((x) => x.memory.id));
    for (const x of scored) {
      if (chosen.has(x.memory.id)) continue;
      if (x.hit <= 0) continue;
      const m = x.memory;
      if (m.pinned) continue;
      m.inhibited = Math.min(5, (Number(m.inhibited) || 0) + 1);
      m.inhibitedAt = now;
    }
  } catch {}

  // 反复追问同一件事：记忆开始「不确定」（不是它变了，是提问带来了污染）
  try {
    for (const x of primary) {
      const m = x.memory;
      if (x.hit <= 0) continue;
      m.asked = (Number(m.asked) || 0) + 1;
      m.askedAt = now;
      if (m.asked >= 3 && !m.uncertain) {
        m.uncertain = true;
        m.uncertainAt = now;
        m.uncertainWhy = '被反复追问过，细节可能受提问影响';
      }
    }
  } catch {}

  const seen = new Set(primary.map((x) => x.memory.id));
  const assoc = [];
  for (const x of primary) {
    const m = x.memory;
    const linked = (m.links || []).filter((id) => !seen.has(id));
    for (const id of linked.slice(0, 1)) {
      const nb = memories.find((y) => y.id === id);
      if (!nb) continue;
      seen.add(id);
      assoc.push({ memory: nb, score: x.score * 0.4, hit: 0, retention: retention(nb, now), assoc: true });
    }
    if (assoc.length >= 4) break;
  }
  return [...primary, ...assoc].slice(0, limit + 4).map((x) => ({ ...x.memory, score: x.score, retention: x.retention, assoc: !!x.assoc }));
}

// 回忆即复习：被取到的记忆拉长时间、加一点重要度
export function reinforce(memories, got, now = Date.now()) {
  const ids = new Set(got.map((g) => g.id));
  let n = 0;
  for (const m of memories) {
    if (!ids.has(m.id)) continue;
    m.recalls = (m.recalls || 0) + 1;
    m.lastSeen = now;
    m.importance = Math.min(1, (m.importance || 0.5) + 0.02);
    // 复习让稳定度增长（间隔效应），之后走 FSRS 曲线而不是固定曲线
    try { growStability(m); } catch {}
    n++;
  }
  return n;
}
