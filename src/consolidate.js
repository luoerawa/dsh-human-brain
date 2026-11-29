import { tokens } from './recall.js';

// 巩固：把同一段时间、同一批人、内容相近的碎片压成一条摘要记忆。
// 规则版，不调模型；以后可以换成模型摘要。
export function consolidate(memories, { now = Date.now(), windowMs = 6 * 3600000, minGroup = 3 } = {}) {
  const sorted = [...memories].sort((a, b) => a.createdAt - b.createdAt);
  const groups = [];
  let cur = [];
  for (const m of sorted) {
    if (!cur.length) { cur = [m]; continue; }
    const last = cur[cur.length - 1];
    const samePeople = (m.people || []).join(',') === (last.people || []).join(',');
    const near = m.createdAt - last.createdAt < windowMs;
    const similar = overlap(tokens(m.text), tokens(last.text)) >= 2;
    if (near && samePeople && similar) cur.push(m);
    else { if (cur.length) groups.push(cur); cur = [m]; }
  }
  if (cur.length) groups.push(cur);

  const out = [];
  for (const g of groups) {
    if (g.length < minGroup) continue;
    const people = [...new Set(g.flatMap((m) => m.people || []))];
    const summary = {
      id: 'c_' + g[0].id,
      text: g.map((m) => m.text).join('；').slice(0, 300),
      kind: 'summary', layer: 'longterm',
      importance: Math.min(1, Math.max(...g.map((m) => m.importance || 0.5)) + 0.05),
      emotion: g.reduce((s, m) => s + Math.abs(m.emotion || 0), 0) / g.length,
      people, tags: [...new Set(g.flatMap((m) => m.tags || []))],
      pinned: false, createdAt: g[0].createdAt, lastSeen: g[g.length - 1].lastSeen || now,
      recalls: 0, links: g.map((m) => m.id)
    };
    out.push(summary);
  }
  return out;
}
function overlap(a, b) { let n = 0; for (const x of a) if (b.has(x)) n++; return n; }
