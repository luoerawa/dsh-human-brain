// 间隔复习：SM-2 的简化版。回忆得越轻松，下次隔得越久；想不起来就从头来。
// 和“遗忘曲线”配合：曲线决定什么时候淡，复习决定什么时候该拉回来。

const DAY = 86400000;

export function reviewState(memory) {
  return {
    ease: Number(memory.ease) || 2.5,
    intervalDays: Number(memory.intervalDays) || 0,
    reps: Number(memory.reps) || 0,
    dueAt: Number(memory.reviewDueAt) || 0,
    lastReviewAt: Number(memory.lastReviewAt) || 0
  };
}

export function scheduleReview(memory, quality, now = Date.now()) {
  const q = Math.max(0, Math.min(5, Number(quality)));
  const st = reviewState(memory);
  if (q < 3) {
    st.reps = 0;
    st.intervalDays = 1;
  } else {
    st.reps += 1;
    st.intervalDays = st.reps === 1 ? 1 : st.reps === 2 ? 6 : Math.round(st.intervalDays * st.ease);
    st.ease = Math.max(1.3, st.ease + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  }
  st.lastReviewAt = now;
  st.dueAt = now + st.intervalDays * DAY;
  memory.ease = round(st.ease);
  memory.intervalDays = st.intervalDays;
  memory.reps = st.reps;
  memory.lastReviewAt = now;
  memory.reviewDueAt = st.dueAt;
  // 复习也强化记忆本身
  memory.recalls = (memory.recalls || 0) + 1;
  memory.lastSeen = now;
  memory.importance = Math.min(1, (memory.importance || 0.5) + 0.02);
  return { ...st, ease: round(st.ease) };
}

export function dueReviews(memories = [], { now = Date.now(), limit = 20 } = {}) {
  return memories
    .filter((m) => m.text && !m.deletedAt && !m.sunk && Number(m.reviewDueAt) > 0 && Number(m.reviewDueAt) <= now)
    .sort((a, b) => (a.reviewDueAt || 0) - (b.reviewDueAt || 0))
    .slice(0, limit)
    .map((m) => ({ ...m, overdueMs: now - (m.reviewDueAt || now) }));
}

function round(v) { return Math.round(v * 1000) / 1000; }
