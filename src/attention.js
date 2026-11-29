// 注意：不是所有进来的东西都值得进工作记忆。
// 新异、情绪强、跟自己/亲近的人有关、跟当前目标有关的，才更容易被注意到。

import { tokens } from './recall.js';
import { referenceBoost } from './persona.js';

export function salience(text, { identity = null, recent = [], goal = '', memories = [] } = {}) {
  const t = String(text || '');
  const tt = tokens(t);
  const reasons = [];

  // 新异：跟最近听到的越不像越新鲜
  let maxSim = 0;
  for (const r of recent.slice(-6)) maxSim = Math.max(maxSim, similarity(tt, tokens(r)));
  const novelty = 1 - maxSim;
  if (novelty > 0.7) reasons.push('新');

  // 情绪强度
  const emo = Math.min(1, Math.abs(emotionalIntensity(t)));
  if (emo > 0.4) reasons.push('情绪重');

  // 自我/亲近参照
  const ref = identity ? referenceBoost(t, identity) : 0;
  if (ref > 0) reasons.push('跟自己/亲近的人有关');

  // 目标相关
  const goalHit = goal ? similarity(tt, tokens(goal)) : 0;
  if (goalHit > 0.3) reasons.push('跟正在做的事有关');

  // 跟旧记忆冲突的，也值得注意
  const conflict = memories.some((m) => m.kind !== 'insight' && similarity(tt, tokens(m.text)) > 0.35 && contradicts(t, m.text));
  if (conflict) reasons.push('跟记得的不一样');

  const score = clamp01(0.3 * novelty + 0.25 * emo + 0.25 * Math.min(1, ref / 0.2) + 0.15 * goalHit + (conflict ? 0.2 : 0));
  return { score: round(score), focus: round(Math.min(1, score * 1.4)), reasons, conflict };
}

// 重巩固：回忆会打开一个窗口，新信息可以改写旧记忆；
// 改写必须留痕：updatedAt、revisions、以及“可能记混了”的标记。
export function reconsolidate(memory, addition, { now = Date.now() } = {}) {
  const add = String(addition || '').trim();
  if (!add) return memory;
  const old = String(memory.text || '');
  const conflict = contradicts(old, add);
  memory.revisions = Array.isArray(memory.revisions) ? memory.revisions : [];
  memory.revisions.push({ at: now, before: old, addition: add, conflict });
  memory.text = conflict ? old + '（后来又听说：' + add + '）' : old + '；' + add;
  memory.updatedAt = now;
  memory.lastSeen = now;
  memory.uncertain = Boolean(memory.uncertain || conflict);
  memory.importance = Math.min(1, (memory.importance || 0.5) + 0.03);
  return memory;
}

function similarity(a, b) {
  if (!a.size || !b.size) return 0;
  let n = 0;
  for (const x of a) if (b.has(x)) n++;
  return n / Math.max(a.size, b.size);
}
function emotionalIntensity(t) {
  const pos = /(开心|高兴|喜欢|爱|太好了|哈哈|谢谢)/.test(t) ? 1 : 0;
  const neg = /(难过|伤心|哭|委屈|生气|烦|累|怕|吓|担心)/.test(t) ? 1 : 0;
  let v = 0;
  if (pos) v += 0.6;
  if (neg) v -= 0.6;
  if (/[!！]{2,}|[?？]{2,}/.test(t)) v += v >= 0 ? 0.2 : -0.2;
  return v;
}
const NEG = ['没', '不', '别', '取消', '不是', '拒绝'];
function contradicts(a, b) {
  const ta = String(a || ''), tb = String(b || '');
  const common = [...new Set(ta)].filter((c) => tb.includes(c)).length;
  if (common < 4) return false;
  return NEG.some((w) => ta.includes(w)) !== NEG.some((w) => tb.includes(w));
}
function clamp01(v) { return Math.min(1, Math.max(0, Number(v) || 0)); }
function round(v) { return Math.round(v * 1000) / 1000; }
