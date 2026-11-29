// 时间线：把记忆按天排开，再把有转折的那几天标出来。
// 和“叙事自我”不同，它不概括，只按真实顺序摆着。

import { buildNarrative } from './narrative.js';
import { retention } from './decay.js';

export function buildTimeline(memories = [], { now = Date.now(), limit = 200 } = {}) {
  const rows = memories
    .filter((m) => m.text && !m.deletedAt)
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
    .slice(-limit);
  const days = new Map();
  for (const m of rows) {
    const d = new Date(m.createdAt || now);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (!days.has(key)) days.set(key, []);
    days.get(key).push({
      id: m.id, text: m.text, kind: m.kind || 'event',
      importance: Number(m.importance) || 0.5,
      emotion: Number(m.emotion) || 0,
      retention: Math.round(retention(m, now) * 100),
      pinned: Boolean(m.pinned),
      at: m.createdAt || 0
    });
  }
  const out = [...days.entries()].map(([date, items]) => ({
    date,
    items,
    peak: items.reduce((a, b) => ((b.importance + Math.abs(b.emotion) * 0.5) > (a.importance + Math.abs(a.emotion) * 0.5) ? b : a))
  }));
  const story = buildNarrative(memories, { now });
  return { days: out, chapters: story.chapters, arc: story.arc, stats: { days: out.length, memories: rows.length } };
}
