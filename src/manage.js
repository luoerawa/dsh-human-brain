// 记忆管理：能看见、能删、能钉、能改。删除默认软删，留 revision 痕迹。

export function listMemories(memories = [], { query = '', kind = '', limit = 50, includeSunk = false, includeDeleted = false } = {}) {
  const q = String(query || '').trim();
  return memories
    .filter((m) => (includeDeleted || !m.deletedAt) && m.text)
    .filter((m) => includeSunk || !m.sunk)
    .filter((m) => !kind || m.kind === kind)
    .filter((m) => !q || String(m.text).includes(q) || (m.people || []).some((p) => p.includes(q)))
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.importance || 0) - (a.importance || 0) || (b.createdAt || 0) - (a.createdAt || 0))
    .slice(0, Math.max(1, Math.min(200, limit)));
}

export function deleteMemory(memories = [], id, { hard = false, now = Date.now() } = {}) {
  const m = memories.find((x) => x.id === id);
  if (!m) return { ok: false, error: '没有这条记忆' };
  if (hard) {
    const idx = memories.indexOf(m);
    if (idx >= 0) memories.splice(idx, 1);
    return { ok: true, hard: true, id };
  }
  m.deletedAt = now;
  m.deleted = true;
  return { ok: true, hard: false, id };
}

export function setPinned(memories = [], id, pinned = true) {
  const m = memories.find((x) => x.id === id);
  if (!m) return { ok: false, error: '没有这条记忆' };
  m.pinned = Boolean(pinned);
  if (m.pinned) m.importance = Math.max(m.importance || 0.5, 0.8);
  return { ok: true, id, pinned: m.pinned };
}

export function restoreMemory(memories = [], id) {
  const m = memories.find((x) => x.id === id);
  if (!m) return { ok: false, error: '没有这条记忆' };
  delete m.deletedAt;
  delete m.deleted;
  return { ok: true, id };
}
