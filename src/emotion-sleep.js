// 睡眠里的情绪脱钩：事情还在，但不再一想起就被当时的情绪拽走。
// 只降低情绪强度，不改写事实，不动重要度和原文；钉住的记忆不脱钩。

export function decoupleEmotion(memories = [], { now = Date.now(), minAgeMs = 3 * 86400000, factor = 0.55 } = {}) {
  const changed = [];
  for (const m of memories) {
    if (m.pinned) continue;
    if (!m.emotion || Math.abs(m.emotion) < 0.15) continue;
    const age = now - (m.createdAt || now);
    if (age < minAgeMs) continue;
    // 越重要的事，情绪保留得越多；但不会原样留着
    const keep = Math.min(0.85, 0.5 + (m.importance || 0.5) * 0.35);
    const before = m.emotion;
    m.emotion = round(before * (1 - keep * (1 - factor)));
    m.emotionBefore = before;
    m.sobered = true;
    m.soberedAt = now;
    changed.push(m.id);
  }
  return changed;
}

// 记住的是“当时有情绪”，不是“现在还在那个情绪里”
export function emotionalSummary(memories = []) {
  const rows = memories.filter((m) => Math.abs(m.emotion || 0) > 0.4);
  if (!rows.length) return '';
  const avg = rows.reduce((s, m) => s + (m.emotion || 0), 0) / rows.length;
  const tone = avg > 0.2 ? '大部分是暖的' : avg < -0.2 ? '有些沉' : '有起有落';
  return `想起这些事，${tone}，但已经过去了。`;
}

function round(v) { return Math.round(v * 1000) / 1000; }
