// 导出/导入：记忆是用户的，得能带走。
// 导出只含数据，不含任何 key；导入默认合并，可显式覆盖。

export function exportBrain(brain) {
  return {
    format: 'human-brain/v1',
    exportedAt: Date.now(),
    identity: {
      selfName: brain.identity?.self?.name || '',
      persons: (brain.identity?.persons || []).map((p) => ({ name: p.name, kind: p.kind, aliases: p.aliases, closeness: p.closeness, trust: p.trust, style: p.style }))
    },
    core: brain.core || null,
    mood: brain.mood ? { ...brain.mood } : null,
    memories: brain.memories.map((m) => ({ ...m }))
  };
}

export function validateImport(data) {
  if (!data || typeof data !== 'object') throw new Error('不是有效的备份');
  if (data.format && data.format !== 'human-brain/v1') throw new Error('备份版本不认识：' + data.format);
  if (!Array.isArray(data.memories)) throw new Error('备份里没有 memories');
  return true;
}

export function importBrain(brain, data, { merge = true } = {}) {
  validateImport(data);
  const existing = brain.memories;
  const byId = new Map(existing.map((m) => [m.id, m]));
  let added = 0, updated = 0;
  for (const m of data.memories) {
    if (!m || !m.id || !m.text) continue;
    if (byId.has(m.id)) { updated++; continue; }
    existing.push({ ...m });
    added++;
  }
  if (!merge) {
    // 覆盖：只留备份里的
    const keep = new Set(data.memories.map((m) => m.id));
    for (let i = existing.length - 1; i >= 0; i--) if (!keep.has(existing[i].id)) existing.splice(i, 1);
    added = existing.length;
  }
  if (data.mood && brain.mood) Object.assign(brain.mood, data.mood);
  brain.saveMood();
  return { added, updated, total: existing.length };
}
