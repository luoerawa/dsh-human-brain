// 遗忘：以艾宾浩斯的标准测量点为骨架，再用重要度、情绪、复习拉长
export const DAY = 86400000;

export const EBBINGHAUS = [
  [20 / 1440, 0.58], [1 / 24, 0.44], [9 / 24, 0.36], [1, 0.33],
  [2, 0.28], [6, 0.25], [31, 0.21]
];

// 标准曲线：按对数时间插值
export function ebbinghaus(days) {
  const t = Math.max(Number(days) || 0, EBBINGHAUS[0][0]);
  for (let i = 1; i < EBBINGHAUS.length; i++) {
    if (t <= EBBINGHAUS[i][0]) {
      const [t0, r0] = EBBINGHAUS[i - 1];
      const [t1, r1] = EBBINGHAUS[i];
      const k = (Math.log(t) - Math.log(t0)) / (Math.log(t1) - Math.log(t0));
      return r0 + (r1 - r0) * Math.min(1, Math.max(0, k));
    }
  }
  // 31 天以后不能走平：真实记忆在长期仍缓慢衰减（Ebbinghaus 只测到 31 天）
  // 尾部用幂律外推：R(t) = R31 * (t / t31) ^ -K_TAIL
  const [tLast, rLast] = EBBINGHAUS[EBBINGHAUS.length - 1];
  const over = t / tLast;
  return Math.max(0.03, rLast * Math.pow(over, -K_TAIL));
}


/* ── FSRS 式可提取性（Wozniak & Gorzelanczyk 1994 → FSRS）────────────
   记忆有两个状态量：
     stability  能记住多少天（复习会变大）
     difficulty 这条有多难记（0~1，越大越难）
   可提取性：R = (1 + F * t / S) ^ (-D)
   没有 stability 的旧记忆仍走艾宾浩斯表，行为不变。
   ──────────────────────────────────────────────────────────── */
export const FSRS_F = 19 / 81;
export const FSRS_D = 0.5;

/** 难度：不重要、来源可疑、记混过的，更难记 */
export function difficulty(memory) {
  const imp = clamp((memory && memory.importance) ?? 0.5);
  const unc = memory && memory.uncertain ? 0.15 : 0;
  const cred = clamp((memory && memory.credibility) ?? 0.7);
  const inh = Math.min(1, (Number(memory && memory.inhibited) || 0) / 5);
  return clamp(0.55 * (1 - imp) + 0.2 * (1 - cred) + unc + 0.1 * inh);
}

/** 稳定度（天）：重要、情绪强、复习过、钉住的更稳 */
export function stability(memory) {
  if (!memory) return 1;
  if (memory.stability) return Number(memory.stability);
  return 1.2 * slowing(memory);
}

/** 复习一次，稳定度按间隔效应增长（同一间隔重复收益递减） */
export function growStability(memory, { factor = 1.8 } = {}) {
  const base = stability(memory);
  const d = difficulty(memory);
  // 相对增益随稳定度递减：越熟的东西，复习一次涨得越少（间隔效应）
  const gain = ((factor - 1) * (1 - d)) / (1 + Math.log(1 + base));
  memory.stability = Math.min(3650, base * (1 + gain));
  return memory.stability;
}

/** FSRS 可提取性；没有 stability 的旧记忆返回 null，交给艾宾浩斯 */
export function fsrsRetention(memory, now = Date.now()) {
  if (!memory || !memory.stability) return null;
  const last = Number(memory.lastSeen) || Number(memory.createdAt) || now;
  const t = Math.max(0, now - last) / DAY;
  const S = Math.max(0.2, Number(memory.stability));
  return clamp(Math.pow(1 + (FSRS_F * t) / S, -FSRS_D));
}

// 主观时间放慢：重要度 0~1、情绪 0~1，复习每次再加一点
export function slowing(memory) {
  const imp = clamp(memory.importance ?? 0.5);
  const emo = clamp(Math.abs(memory.emotion ?? 0));
  const recalled = Math.max(0, Number(memory.recalls) || 0);
  return (0.6 + 1.3 * imp + 0.4 * emo) * (1 + 0.25 * Math.log(1 + recalled));
}

export function retention(memory, now = Date.now()) {
  if (memory.pinned) return 1;
  // 程序性记忆（会做的事）不按情景记忆的曲线掉：练会了就不会忘干净（Squire 2004）
  if (memory.layer === 'procedural') {
    const S = Number(memory.stability) || 90;
    const last = Number(memory.lastSeen) || Number(memory.createdAt) || now;
    const t = Math.max(0, now - last) / DAY;
    return Math.max(0.85, Math.pow(1 + (FSRS_F * t) / S, -FSRS_D));
  }
  const fsrs = fsrsRetention(memory, now);
  if (fsrs !== null) return fsrs;
  const last = Number(memory.lastSeen) || Number(memory.createdAt) || now;
  const days = Math.max(0, now - last) / DAY;
  return Math.min(1, ebbinghaus(days / slowing(memory)));
}

// 沉底：低于阈值就不主动提，但强关联仍能捞出来
export const SINK = 0.16;

/** 31 天以后的尾部衰减指数（很小：语义记忆衰减慢） */
export const K_TAIL = 0.12;
export function isSunk(memory, now = Date.now()) {
  return !memory.pinned && retention(memory, now) < SINK;
}

function clamp(v) { return Math.min(1, Math.max(0, Number(v) || 0)); }
