// 关系图：谁和谁一起出现在记忆里，关系偏暖还是偏沉。
// 不是社交网络分析，只回答“她和这些人之间发生过什么”。

export function relationGraph(memories = [], { identity = null, minWeight = 1 } = {}) {
  const people = new Map();
  const register = (id, extra = {}) => {
    if (!people.has(id)) people.set(id, { id, name: id, kind: extra.kind || 'human', closeness: extra.closeness ?? 0.5, count: 0, emotionSum: 0, lastAt: 0, recent: [] });
    return people.get(id);
  };
  if (identity) {
    register(identity.self.id, { kind: 'self', closeness: 1 });
    for (const p of identity.persons) register(p.id, { kind: p.kind, closeness: p.closeness });
  }
  const pair = new Map();
  for (const m of memories) {
    if (m.sunk || m.deletedAt || !m.text) continue;
    const ps = [...new Set(m.people || [])].filter(Boolean);
    for (const p of ps) {
      const node = register(p);
      node.count++;
      node.emotionSum += Number(m.emotion) || 0;
      node.lastAt = Math.max(node.lastAt, m.createdAt || 0);
      node.recent.push({ text: String(m.text).slice(0, 80), at: m.createdAt || 0, emotion: Number(m.emotion) || 0 });
    }
    for (let i = 0; i < ps.length; i++) {
      for (let j = i + 1; j < ps.length; j++) {
        const k = ps[i] < ps[j] ? ps[i] + '|' + ps[j] : ps[j] + '|' + ps[i];
        if (!pair.has(k)) pair.set(k, { a: ps[i], b: ps[j], weight: 0, emotionSum: 0, lastAt: 0 });
        const e = pair.get(k);
        e.weight++;
        e.emotionSum += Number(m.emotion) || 0;
        e.lastAt = Math.max(e.lastAt, m.createdAt || 0);
      }
    }
  }
  const nodes = [...people.values()].filter((p) => p.count > 0 || p.kind === 'self')
    .map((p) => ({ ...p, tone: round(p.count ? p.emotionSum / p.count : 0), recent: p.recent.sort((a, b) => b.at - a.at).slice(0, 5) }));
  const links = [...pair.values()].filter((e) => e.weight >= minWeight)
    .map((e) => ({ source: e.a, target: e.b, weight: e.weight, tone: round(e.emotionSum / e.weight), lastAt: e.lastAt }));
  return { nodes, links, stats: { people: nodes.length, links: links.length } };
}

export function relationSummary(graph) {
  if (!graph || !graph.links.length) return '还没有把谁和谁放在一起的记忆。';
  return graph.links.slice(0, 5).map((l) => {
    const tone = l.tone > 0.25 ? '偏暖' : l.tone < -0.25 ? '偏沉' : '平常';
    return `${l.source} 和 ${l.target}：一起出现 ${l.weight} 次，${tone}`;
  }).join('\n');
}
function round(v) { return Math.round(v * 1000) / 1000; }
