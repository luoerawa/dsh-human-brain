// 睡前自动整理：每晚固定时间睡一觉，一天只睡一次。没有新记忆也照睡，情绪回基线。

export function shouldSleepNow({ now = Date.now(), lastDreamAt = 0, hour = 3 } = {}) {
  const today = new Date(now);
  const due = new Date(now);
  due.setHours(hour, 0, 0, 0);
  if (now < due.getTime()) return false;
  // 今天这个点之后没睡过
  return !lastDreamAt || lastDreamAt < due.getTime();
}

export async function sleepIfDue(brain, { now = Date.now(), hour = 3 } = {}) {
  const status = brain.status(now);
  if (!shouldSleepNow({ now, lastDreamAt: status.lastDreamAt, hour })) return null;
  return brain.sleep({ now, model: false });
}
