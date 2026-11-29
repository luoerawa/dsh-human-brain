// 社交叙事：她不是只从自己的角度看事，也会猜“对方怎么想我”。
// 是简化版的心理理论：基于对方说过的话、做过的事，推一个可错的模型。

import { tokens } from './recall.js';

export function otherModel(personId, memories = [], { now = Date.now() } = {}) {
  const rows = memories.filter((m) => (m.people || []).includes(personId) && m.kind !== 'summary');
  const aboutMe = rows.filter((m) => m.kind === 'feeling' || (m.emotion && Math.abs(m.emotion) > 0.3));
  const care = rows.filter((m) => /(带|记得|陪|等|留|买|来看|担心|问)/.test(m.text || ''));
  const friction = rows.filter((m) => /(生气|吵|烦|不理|凶|冷)/.test(m.text || ''));
  return {
    person: personId,
    evidence: rows.length,
    // 他大概怎么看我：从“为我做的事”和“摩擦”推
    seesMeAs: care.length > friction.length ? '会被他惦记的人' : friction.length > care.length ? '偶尔让他为难的人' : '还在互相摸脾气的人',
    // 他最近的状态
    recentMood: recentEmotion(rows, now),
    basedOn: aboutMe.slice(-3).map((m) => m.id),
    confidence: Math.min(0.85, 0.25 + rows.length * 0.08)
  };
}

// 一句能放进提示词的“他眼里的我”，不装全知
export function socialCard(personId, memories = [], { now = Date.now() } = {}) {
  const m = otherModel(personId, memories, { now });
  if (!m.evidence) return '';
  return `我猜${personId}那边：${m.seesMeAs}。${m.recentMood ? '他最近' + m.recentMood + '。' : ''}（这是猜的，不是事实）`;
}

function recentEmotion(rows, now) {
  const cutoff = now - 3 * 86400000;
  const recent = rows.filter((m) => (m.createdAt || 0) > cutoff && Math.abs(m.emotion || 0) > 0.4);
  if (!recent.length) return '';
  const avg = recent.reduce((s, m) => s + (m.emotion || 0), 0) / recent.length;
  return avg < -0.3 ? '有点累或不太开心' : avg > 0.3 ? '心情还不错' : '';
}
